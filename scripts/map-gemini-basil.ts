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
  "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-7f10c991-82af-41e2-8bc1-a1c9da15525b.png",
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
    prisma.product.findFirst({ where: { name: { equals: "BASIL 30G", mode: "insensitive" } } }),
  );
  if (!prod) throw new Error("BASIL 30G not found");

  const slug = (prod.slug || "basil-30g").slice(0, 60);
  const full = path.join(ROOT, "public", "images", "products", "full");
  const thumbs = path.join(ROOT, "public", "images", "products", "thumbs");
  fs.mkdirSync(full, { recursive: true });
  fs.mkdirSync(thumbs, { recursive: true });

  await sharp(SRC)
    .rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toFile(path.join(full, `${slug}-800.webp`));
  await sharp(SRC)
    .rotate()
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 76, effort: 5 })
    .toFile(path.join(thumbs, `${slug}-400.webp`));

  const imageUrl = `/images/products/full/${slug}-800.webp`;
  await withDbRetry(() =>
    prisma.product.update({ where: { id: prod.id }, data: { imageUrl } }),
  );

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
  console.log(`✓ ${prod.name} ← Dried Basil Herbs`);
  console.log(`Custom photos now: ${rows.length}`);
  console.log(`Still need: ${(await withDbRetry(() => prisma.product.count())) - rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
