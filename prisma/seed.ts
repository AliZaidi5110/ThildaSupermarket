import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import {
  categorizeProduct,
  generateBarcode,
  slugifyName,
} from "../src/lib/store";
import { productFullUrl } from "../src/lib/images";
import { enrichProductDescription } from "../src/lib/seo";

const prisma = new PrismaClient();

type RawProduct = {
  name: string;
  price: number;
  barcode: string | null;
  weight: string | null;
  source: string;
  defaultCategory: string;
};

async function main() {
  const dataPath = path.join(__dirname, "..", "menu-data", "products.json");
  if (!fs.existsSync(dataPath)) {
    throw new Error(
      "menu-data/products.json missing. Run: npx tsx scripts/parse-menu.ts"
    );
  }

  const raw: RawProduct[] = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  console.log(`Seeding ${raw.length} products...`);

  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.product.deleteMany();

  const usedSlugs = new Set<string>();
  const usedBarcodes = new Set<string>();
  let genIndex = 1;

  const products = raw.map((item, i) => {
    let slug = slugifyName(item.name) || `product-${i + 1}`;
    let n = 2;
    while (usedSlugs.has(slug)) {
      slug = `${slugifyName(item.name)}-${n++}`;
    }
    usedSlugs.add(slug);

    let barcode = (item.barcode || "").replace(/\D/g, "");
    if (!barcode || usedBarcodes.has(barcode)) {
      do {
        barcode = generateBarcode(genIndex++);
      } while (usedBarcodes.has(barcode));
    }
    usedBarcodes.add(barcode);

    const category = categorizeProduct(item.name, item.defaultCategory);
    const stock = Math.floor(20 + Math.random() * 80);

    return {
      name: item.name,
      slug,
      price: item.price,
      barcode,
      category,
      weight: item.weight,
      stock,
      description: enrichProductDescription({
        name: item.name,
        category,
        weight: item.weight,
        price: item.price,
      }),
      imageUrl: productFullUrl(category),
    };
  });

  const batchSize = 50;
  for (let i = 0; i < products.length; i += batchSize) {
    const batch = products.slice(i, i + batchSize);
    await prisma.product.createMany({ data: batch });
    console.log(`  inserted ${Math.min(i + batchSize, products.length)}/${products.length}`);
  }

  const adminEmail = process.env.ADMIN_EMAIL || "admin@thildasupermarket.co.uk";
  const adminPassword = process.env.ADMIN_PASSWORD || "ThildaAdmin123!";
  const hash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { password: hash, role: "ADMIN", name: "Store Admin" },
    create: {
      email: adminEmail,
      password: hash,
      role: "ADMIN",
      name: "Store Admin",
    },
  });

  const demoHash = await bcrypt.hash("customer123", 12);
  await prisma.user.upsert({
    where: { email: "customer@example.com" },
    update: {},
    create: {
      email: "customer@example.com",
      password: demoHash,
      role: "CUSTOMER",
      name: "Demo Customer",
    },
  });

  const count = await prisma.product.count();

  // Re-apply curated product photos (from Eyio / local mapping)
  const imageMapPath = path.join(__dirname, "..", "menu-data", "product-images.json");
  if (fs.existsSync(imageMapPath)) {
    const mapped: { name: string; slug: string; imageUrl: string }[] = JSON.parse(
      fs.readFileSync(imageMapPath, "utf8")
    );
    let applied = 0;
    for (const row of mapped) {
      const res = await prisma.product.updateMany({
        where: { OR: [{ slug: row.slug }, { name: row.name }] },
        data: { imageUrl: row.imageUrl },
      });
      applied += res.count;
    }
    console.log(`Applied ${applied} product image mappings`);
  }

  console.log(`Done. ${count} products. Admin: ${adminEmail}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
