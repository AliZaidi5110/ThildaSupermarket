/**
 * Revert clearly wrong matches from batch-3 shop mapping.
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch3-shop-matches.json");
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
      (t === "AFRICA FINEST WHOLE SMOKED PRAWN" && /hen|chicken/i.test(r)) ||
      (t === "CHOW MEIN SEASONING 100G" && /chow chow|chayote/i.test(r)) ||
      (t === "Tomatoes" && /plum|tin|can/i.test(r)) ||
      (t === "AF GROUND HOT PEPPER" && /fresh hot pepper/i.test(r)) ||
      (t === "TS COCK FLAVOURED SEASONING 100G" && /lamb/i.test(r)) ||
      (t === "T S SMOKED BBQ SEASONING 600G" && /tex bbq/i.test(r)) ||
      (t === "Uncut Turkey Wings 1kg" && /cut 1kg|mid-wings cut/i.test(r)) ||
      (t === "PEPPER CHICKEN NOODLES" &&
        /indomie noodles chicken/i.test(r) &&
        !/pepper/i.test(r)) ||
      (t === "OLUOLU PALM OIL" && /poa palm/i.test(r)) ||
      (t === "TS VEGETABLE OIL 5 LITRE" && /disha/i.test(r)) ||
      (t === "OAT POUNDO 1.5kg" && /tropical sun poundo/i.test(r));

    if (bad) {
      await prisma.product.update({
        where: { id: m.thildaId },
        data: { imageUrl: null },
      });
      console.log(`reverted: ${t} ← ${r}`);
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
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
