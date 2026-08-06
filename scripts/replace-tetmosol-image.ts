import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import sharp from "sharp";

const prisma = new PrismaClient();
const ROOT = process.cwd();
const SRC = path.join(
  process.env.USERPROFILE || "",
  ".cursor",
  "projects",
  "c-Users-LENOVO-OneDrive-Desktop-HildaSupermarket",
  "assets",
  "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-b87af00e-cf4a-468c-a6dc-d6b114255956.png",
);

async function withDbRetry<T>(fn: () => Promise<T>, attempts = 8): Promise<T> {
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
  if (!fs.existsSync(SRC)) throw new Error(`Missing: ${SRC}`);

  const prod = await withDbRetry(() =>
    prisma.product.findFirst({
      where: { name: { contains: "TETMOSOL", mode: "insensitive" } },
    }),
  );
  if (!prod) throw new Error("TETMOSOL not found");

  // New filename so browsers / CDN / next-image cache cannot keep the old asset
  const slug = "tetmosol-medicated-soap-v2";
  const fullDir = path.join(ROOT, "public", "images", "products", "full");
  const thumbDir = path.join(ROOT, "public", "images", "products", "thumbs");
  fs.mkdirSync(fullDir, { recursive: true });
  fs.mkdirSync(thumbDir, { recursive: true });

  const meta = await sharp(SRC).metadata();
  console.log("Source:", meta.width, "x", meta.height, meta.format, fs.statSync(SRC).size);

  await sharp(SRC)
    .rotate()
    .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88, effort: 6 })
    .toFile(path.join(fullDir, `${slug}-800.webp`));
  await sharp(SRC)
    .rotate()
    .resize(500, 500, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 6 })
    .toFile(path.join(thumbDir, `${slug}-400.webp`));

  const imageUrl = `/images/products/full/${slug}-800.webp`;
  console.log(
    "New full size:",
    fs.statSync(path.join(fullDir, `${slug}-800.webp`)).size,
  );

  await withDbRetry(() =>
    prisma.product.update({
      where: { id: prod.id },
      data: { imageUrl },
    }),
  );

  // Remove old cached filename so it cannot be served by mistake
  for (const old of [
    path.join(fullDir, "tetmosol-medicated-soap-800.webp"),
    path.join(thumbDir, "tetmosol-medicated-soap-400.webp"),
  ]) {
    if (fs.existsSync(old)) {
      fs.unlinkSync(old);
      console.log("Removed old:", path.basename(old));
    }
  }

  const rows = await withDbRetry(() =>
    prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  );
  fs.writeFileSync(
    path.join(ROOT, "menu-data", "product-images.json"),
    JSON.stringify(rows, null, 2),
  );

  const verified = await withDbRetry(() =>
    prisma.product.findUnique({
      where: { id: prod.id },
      select: { name: true, imageUrl: true },
    }),
  );
  console.log("DB now:", verified);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
