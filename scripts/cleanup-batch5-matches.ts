/**
 * Revert clearly wrong matches from batch-5 shop mapping.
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
  const matchesPath = path.join(process.cwd(), "menu-data", "batch5-shop-matches.json");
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
      (/ECOOK|EASY ?COOK|LGRAIN|LONG GRAIN/i.test(t) && /basmati|sella/i.test(r)) ||
      (t === "GHANA NOODLE CHICKEN 10001" && /noodle soup/i.test(r)) ||
      (t === "GRANDIOS Y PAP" && /pap white|white/i.test(r)) ||
      (t === "Tomatoes" && /plum|tin|can/i.test(r)) ||
      (t === "Spicity Stew Jollof" && /jollof rice/i.test(r) && !/stew/i.test(r)) ||
      (t === "TILDA RICE 20KG" && /5kg/i.test(r));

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
