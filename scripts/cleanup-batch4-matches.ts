/**
 * Revert clearly wrong matches from batch-4 shop mapping.
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch4-shop-matches.json");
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
      (t === "GRANDIOS Y PAP" && /white/i.test(r)) ||
      (t === "AS WHOLE CRAY FISH" && /grounded|ground/i.test(r)) ||
      (t === "TS COCONUT OIL" && /coconut cream|coconut milk/i.test(r)) ||
      (t === "GINO PEPPER" && /peppered chicken|tomato mix/i.test(r)) ||
      (t === "Tomatoes" && /shito|sauce|chilli/i.test(r)) ||
      (t === "cocoyam box per box" && /flour|fufu|powder/i.test(r)) ||
      (t === "Chilli Small Red Pepper Tatashe" && /bell pepper/i.test(r)) ||
      (t === "SMOKED CAT FISH FILLET" && /kini/i.test(r)) ||
      (t === "READY MADE FUFU" && /instant|mix|flour/i.test(r)) ||
      (t === "TS HONEY" && /guatemalan|miel/i.test(r)) ||
      (t === "AFRICAN BITTER LEAVES 25G" && /fresh bitter/i.test(r)) ||
      (t === "FUFU PACK OF 5" && /mama.?s choice|plantain fufu mix/i.test(r)) ||
      (t === "10kg garri ORI SMALL" && /ijebu garri/i.test(r) && m.score < 95) ||
      (t === "10kg garri ORI BEE" && /yellow garri/i.test(r) && m.score < 95) ||
      (t === "PEPPER CHICKEN NOODLES" && /onion chicken/i.test(r));

    if (bad) {
      await prisma.product.update({
        where: { id: m.thildaId },
        data: { imageUrl: null },
      });
      console.log(`reverted: ${t} ← ${r.slice(0, 80)}`);
      reverted++;
    } else {
      keep.push(m);
    }
  }

  fs.writeFileSync(matchesPath, JSON.stringify(keep, null, 2));
  const rows = await prisma.product.findMany({
    where: { imageUrl: { contains: "/images/products/" } },
    select: { name: true, slug: true, imageUrl: true },
    orderBy: { name: "asc" },
  });
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "product-images.json"),
    JSON.stringify(rows, null, 2)
  );

  console.log(`\nReverted: ${reverted}`);
  console.log(`Kept: ${keep.length}`);
  console.log(`Total custom photos now: ${rows.length}`);
  console.log(`Still need: ${(await prisma.product.count()) - rows.length}`);
  for (const m of keep) {
    console.log(`keep: ${m.thildaName} ← [${m.source}] ${m.remoteName.slice(0, 60)} (${m.score})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
