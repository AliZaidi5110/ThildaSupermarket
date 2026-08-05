/**
 * Refresh thin templated product descriptions in-place (keeps imageUrl / stock).
 * Run: npx tsx scripts/enrich-product-descriptions.ts
 */
import { PrismaClient } from "@prisma/client";
import { enrichProductDescription } from "../src/lib/seo";

const prisma = new PrismaClient();

async function main() {
  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      category: true,
      weight: true,
      price: true,
      description: true,
    },
  });

  let updated = 0;
  for (const p of products) {
    const next = enrichProductDescription({
      name: p.name,
      category: p.category,
      weight: p.weight,
      price: Number(p.price),
    });
    if (p.description === next) continue;
    await prisma.product.update({
      where: { id: p.id },
      data: { description: next },
    });
    updated++;
  }
  console.log(`Updated ${updated}/${products.length} product descriptions`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
