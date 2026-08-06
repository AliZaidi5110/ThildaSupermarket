/**
 * Revert clearly wrong matches from batch-6 shop mapping.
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

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch6-shop-matches.json");
  const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    score: number;
    imageUrl: string;
    source: string;
  }[];

  const keep = [];
  let reverted = 0;

  for (const m of matches) {
    const t = m.thildaName;
    const r = m.remoteName;
    const bad =
      (t === "DR EVERYDAY SEASON" && /curry powder/i.test(r)) ||
      (t === "TILDA ECOOK LGRAIN RICE" && /tolly boy/i.test(r)) ||
      (t === "TS COCK FLAVOURED SEASONING 100G" && /jerk/i.test(r)) ||
      (t === "TS Cinnamon Sugar" && /^cinnamon$/i.test(r)) ||
      (t === "AF BANGA SOUP" && /palm cream/i.test(r) && !/banga/i.test(r));

    if (bad) {
      await withDbRetry(() =>
        prisma.product.update({
          where: { id: m.thildaId },
          data: { imageUrl: null },
        })
      );
      console.log(`reverted: ${t} ← ${r}`);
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
    })
  );
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "product-images.json"),
    JSON.stringify(rows, null, 2)
  );

  const total = await withDbRetry(() => prisma.product.count());
  console.log(`\nReverted: ${reverted}`);
  console.log(`Kept: ${keep.length}`);
  console.log(`Total custom photos now: ${rows.length}`);
  console.log(`Still need: ${total - rows.length}`);
  for (const m of keep) {
    console.log(`keep: ${m.thildaName} ← [${m.source}] ${m.remoteName} (${m.score})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
