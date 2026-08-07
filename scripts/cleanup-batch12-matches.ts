/**
 * Revert clearly wrong matches from batch-12 shop mapping.
 */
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
      console.warn(`DB attempt ${i}/${attempts}:`, (e as Error).message.split("\n")[0]);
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
  const t = m.thildaName;
  const r = m.remoteName;
  const tl = t.toLowerCase();
  const rl = r.toLowerCase();

  if (/tilapia/.test(tl) && /seasoning|spice/.test(rl)) return true;
  if (/fufu pack/.test(tl) && /plantain fufu|fufu flour|instant.*fufu/.test(rl)) return true;
  if (/smoke\s*dry|smoked/.test(tl) && /frozen/.test(rl) && !/smoke|smoked|dry/.test(rl))
    return true;
  if (/^ts chips$/i.test(t)) return true;
  if (/cocoyam/.test(tl) && !/flour|fufu|powder/.test(tl) && /flour|fufu|powder/.test(rl))
    return true;
  if (/coconut fruit|fresh coconut/.test(tl) && /cream|milk|oil/.test(rl)) return true;
  if (/noodle/.test(tl) && /soup/.test(rl) && !/noodle/.test(rl)) return true;
  if (/banana custard/.test(tl) && /vanilla/.test(rl) && !/banana/.test(rl)) return true;
  if (/ts honey/.test(tl) && /cerelac|chip|plantain/.test(rl)) return true;
  if (/ground egusi/.test(tl) && /whole egusi/.test(rl)) return true;
  if (/^cat fish$/i.test(t) && /smoked/.test(rl)) return true;
  if (/shawa/.test(tl) && (/fillet|shawarma|spice/.test(rl) || /bonga/.test(rl))) return true;
  if (/tomatoes/.test(tl) && /peeled|plum|tin|can|ktc/.test(rl)) return true;
  if (/bitter leaves/.test(tl) && /frozen|fresh/.test(rl) && /25g/.test(tl)) return true;
  if (/powdered milk/.test(tl) && /peak/.test(rl) && /tropical sun/.test(tl)) return true;
  if (/ugwu/.test(tl) && /dehydrated|dried|\(dried\)/.test(rl) && !/dry|dried|dehydrat/.test(tl))
    return true;
  if (/ground egusi|js ground egusi/i.test(t) && /egusi \(melon\)|melon seed|whole/.test(rl) && !/ground/.test(rl))
    return true;
  // brand-only Tropical Sun mismatches
  if (/tropical sun/.test(rl) && /^(ts |tropical sun)/i.test(t)) {
    const types = ["honey", "oil", "rice", "milk", "chip", "curry", "seasoning", "maize", "poundo"];
    if (!types.some((w) => tl.includes(w) && rl.includes(w))) return true;
  }
  return false;
}

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch12-shop-matches.json");
  if (!fs.existsSync(matchesPath)) {
    console.log("No matches file");
    return;
  }
  const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as Match[];
  const keep: Match[] = [];
  let reverted = 0;

  for (const m of matches) {
    if (isBad(m)) {
      await withDbRetry(() =>
        prisma.product.update({
          where: { id: m.thildaId },
          data: { imageUrl: null },
        }),
      );
      const slug = m.imageUrl
        .replace(/^\/images\/products\/full\//, "")
        .replace(/-800\.webp$/, "");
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
    } else {
      keep.push(m);
    }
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
  console.log(`\nReverted: ${reverted}`);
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
