/**
 * Revert clearly wrong matches from batch-9 shop mapping.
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

  // Tropical Sun brand rule matched wrong products
  if (/tropical sun pencoco/i.test(t) && /cock flavoured|seasoning/.test(rl)) return true;
  if (/^ts honey$/i.test(t) && /plantain|chips|chip/.test(rl)) return true;
  if (/squeezy honey/i.test(t) && /maize meal|meal/.test(rl)) return true;
  if (/^ts chips$/i.test(t) && /poundo|iyan/.test(rl)) return true;
  if (/powdered milk/i.test(t) && /rice|basmati|sella/.test(rl)) return true;
  if (/khadus peanuts/i.test(t) && /seasoning/.test(rl)) return true;

  if (/dried shawa|shawa fish/i.test(t) && (/fillet|shawarma|spice/.test(rl) || /bonga/.test(rl)))
    return true;
  if (/banana custard/i.test(t) && /checkers/.test(rl) && !/banana/.test(rl)) return true;
  if (/bitter leaves/i.test(t) && /frozen|fresh/.test(rl) && /25g/.test(tl)) return true;
  if (/fufu pack/i.test(t) && /plantain fufu|instant.*fufu/.test(rl)) return true;
  if (/tomatoes/i.test(t) && /peeled|plum|tin|can|ktc/.test(rl)) return true;
  if (/^ts chips$/i.test(t)) return true;
  if (/powdered milk/i.test(t) && /peak/.test(rl) && !/tropical sun/.test(rl)) return true;
  if (/^ts honey$/i.test(t) && /chip|plantain|cerelac/.test(rl)) return true;

  // Generic: Tropical Sun remote must share product type tokens with TS SKU
  if (/tropical sun/i.test(rl) && /^(ts |tropical sun)/i.test(t)) {
    const typeWords = [
      "honey",
      "oil",
      "rice",
      "milk",
      "chips",
      "chip",
      "curry",
      "seasoning",
      "maize",
      "poundo",
      "pencoco",
      "squeezy",
    ];
    const shared = typeWords.filter((w) => tl.includes(w) && rl.includes(w));
    if (shared.length === 0 && !/tropical sun/.test(tl)) {
      // TS-prefixed SKU without overlapping type word → bad brand-only match
      if (/^ts /i.test(t) || /^ts_/i.test(t) || /^ts[a-z]/i.test(t.replace(/\s/g, ""))) {
        // already covered specific cases; keep fillets etc.
      }
    }
  }

  return false;
}

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch9-shop-matches.json");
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
