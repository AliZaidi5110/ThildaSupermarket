import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function withDbRetry<T>(fn: () => Promise<T>, attempts = 6): Promise<T> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 2500 * i));
    }
  }
  throw last;
}

type Match = {
  thildaId: string;
  thildaName: string;
  remoteName: string;
  score: number;
  imageUrl: string;
  source: string;
};

function isBad(m: Match): boolean {
  const t = m.thildaName.toLowerCase();
  const r = m.remoteName.toLowerCase();
  if (/tl sugar/.test(t) && /tea|pure leaf|peach/.test(r)) return true;
  if (/tomo plum/.test(t) && /puree|paste/.test(r)) return true;
  if (/half egg/.test(t) && /substitute|neat egg/.test(r)) return true;
  if (/cocacola/.test(t) && /raspberry|cherry|vanilla|zero/.test(r)) return true;
  return false;
}

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch14-shop-matches.json");
  const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as Match[];
  const keep: Match[] = [];
  let reverted = 0;
  for (const m of matches) {
    if (isBad(m)) {
      await withDbRetry(() =>
        prisma.product.update({ where: { id: m.thildaId }, data: { imageUrl: null } }),
      );
      const slug = m.imageUrl.replace(/^\/images\/products\/full\//, "").replace(/-800\.webp$/, "");
      for (const size of ["800", "400"] as const) {
        const f = path.join(
          process.cwd(),
          "public",
          "images",
          "products",
          size === "800" ? "full" : "thumbs",
          `${slug}-${size}.webp`,
        );
        if (fs.existsSync(f)) fs.unlinkSync(f);
      }
      console.log(`reverted: ${m.thildaName} ← ${m.remoteName}`);
      reverted++;
    } else keep.push(m);
  }
  fs.writeFileSync(matchesPath, JSON.stringify(keep, null, 2));
  const rows = await withDbRetry(() =>
    prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  );
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "product-images.json"),
    JSON.stringify(rows, null, 2),
  );
  const total = await withDbRetry(() => prisma.product.count());
  console.log(`Reverted: ${reverted}`);
  console.log(`Kept: ${keep.length}`);
  console.log(`Custom photos now: ${rows.length}`);
  console.log(`Still need: ${total - rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
