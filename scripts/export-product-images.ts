import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

/** Persist current product imageUrl map so seed/deploy can re-apply. */
const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.product.findMany({
    where: { imageUrl: { contains: "/images/products/" } },
    select: { name: true, slug: true, imageUrl: true },
    orderBy: { name: "asc" },
  });
  const out = path.join(process.cwd(), "menu-data", "product-images.json");
  fs.writeFileSync(out, JSON.stringify(rows, null, 2));
  console.log(`Wrote ${rows.length} mappings to ${out}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
