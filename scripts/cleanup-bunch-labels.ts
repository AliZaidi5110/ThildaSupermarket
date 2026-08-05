/**
 * Clear remaining false "per bunch" labels on packaged/spice items.
 */
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

const CLEAR =
  /\b(juice|seasoning|soup mix|crushed|coarse|dried|100g|25g|tee|tea|dalgety|moringa|bay leaves|chopped tomatoes|vegetable seasoning|pepper soup|lemon seasoning)\b/i;

async function main() {
  const bunch = await prisma.product.findMany({
    where: { weight: "per bunch" },
    select: { id: true, name: true, price: true, barcode: true },
  });

  let cleared = 0;
  for (const p of bunch) {
    if (!CLEAR.test(p.name) && !/^MORINGA$/i.test(p.name) && !/^aani bay leaves$/i.test(p.name)) {
      continue;
    }
    await prisma.product.update({ where: { id: p.id }, data: { weight: null } });
    console.log("cleared", p.name);
    cleared++;
  }

  // Fix Tomatoes if it picked up box price (£16 instead of £3)
  const tomatoes = await prisma.product.findMany({
    where: { name: { equals: "Tomatoes", mode: "insensitive" } },
    select: { id: true, name: true, price: true, barcode: true, weight: true },
  });
  console.log("Tomatoes products:", tomatoes);

  for (const t of tomatoes) {
    if (Number(t.price) > 10) {
      await prisma.product.update({
        where: { id: t.id },
        data: { price: 3.0, weight: "per bunch" },
      });
      console.log("Fixed Tomatoes price → £3.00 per bunch");
    } else {
      await prisma.product.update({
        where: { id: t.id },
        data: { weight: "per bunch" },
      });
    }
  }

  // Tomatoes box should stay as box item, not bunch
  const tomatoBox = await prisma.product.findMany({
    where: { name: { contains: "Tomatoes box", mode: "insensitive" } },
  });
  for (const t of tomatoBox) {
    await prisma.product.update({
      where: { id: t.id },
      data: { price: 16.0, weight: null },
    });
    console.log("Restored Tomatoes box £16");
  }

  // Sync json
  const productsPath = path.join(process.cwd(), "menu-data", "products.json");
  const raw = JSON.parse(fs.readFileSync(productsPath, "utf8")) as Array<{
    barcode: string | null;
    price: number;
    weight: string | null;
  }>;
  const byBarcode = new Map(
    (
      await prisma.product.findMany({
        select: { barcode: true, price: true, weight: true },
      })
    ).map((x) => [x.barcode, x])
  );
  for (const item of raw) {
    if (!item.barcode) continue;
    const db = byBarcode.get(item.barcode);
    if (!db) continue;
    item.price = Number(db.price);
    item.weight = db.weight;
  }
  fs.writeFileSync(productsPath, JSON.stringify(raw, null, 2));

  const final = await prisma.product.findMany({
    where: { weight: "per bunch" },
    select: { name: true, price: true },
    orderBy: { name: "asc" },
  });
  console.log(`\ncleared ${cleared}; per bunch now ${final.length}`);
  console.log(final.map((f) => `${f.name} £${f.price}`).join("\n"));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
