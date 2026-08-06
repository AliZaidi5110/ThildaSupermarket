/**
 * Revert clearly wrong matches from batch-8 shop mapping.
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

  if (t === "Small tilapia 500" && /seasoning|spice/.test(rl)) return true;
  if (t === "FUFU PACK OF 5" && /plantain fufu|fufu flour/.test(rl)) return true;
  if (t === "smoke dry catfish" && /frozen/.test(rl) && !/smoke|smoked|dry/.test(rl)) return true;
  if (t === "ts chips") return true;
  if (t === "cocoyam box per box" && /flour|fufu|powder/.test(rl)) return true;
  if (t === "COCONUT FRUIT" && /cream|milk/.test(rl)) return true;
  if (t === "GHANA NOODLE CHICKEN 10001" && /soup/.test(rl)) return true;
  if (t === "BANANA CUSTARD" && /vanilla/.test(rl)) return true;
  if (t === "TS HONEY" && /cerelac/.test(rl)) return true;
  if (t === "JS GROUND EGUSI" && /whole egusi/.test(rl)) return true;
  if (/^CAT FISH$/i.test(t) && /smoked/.test(rl) && !/smoked|smoke/.test(tl)) return true;
  if (t === "DRIED SHAWA FISH 1KG" && /fillets/.test(rl)) return true;
  if (t === "AFRICAN BITTER LEAVES 25G" && /fresh/.test(rl)) return true;
  if (t === "Tilapia 2kg" && /fillets/.test(rl)) return true;
  if (/ugwu leaf/i.test(t) && /dehydrated/.test(rl)) return true;
  return false;
}

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch8-shop-matches.json");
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
