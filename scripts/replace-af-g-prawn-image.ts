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
  "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-0931f85c-806d-42c5-b7f5-b6155f6c11f5.png",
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
      where: { name: { equals: "AF G PRAWN" } },
    }),
  );
  if (!prod) throw new Error("AF G PRAWN not found");

  const slug = "af-g-prawn-v2";
  const fullDir = path.join(ROOT, "public", "images", "products", "full");
  const thumbDir = path.join(ROOT, "public", "images", "products", "thumbs");
  fs.mkdirSync(fullDir, { recursive: true });
  fs.mkdirSync(thumbDir, { recursive: true });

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
  await withDbRetry(() =>
    prisma.product.update({
      where: { id: prod.id },
      data: { imageUrl },
    }),
  );

  for (const old of [
    path.join(fullDir, "af-g-prawn-800.webp"),
    path.join(thumbDir, "af-g-prawn-400.webp"),
  ]) {
    if (fs.existsSync(old)) {
      fs.unlinkSync(old);
      console.log("Removed old:", path.basename(old));
    }
  }

  const matchesPath = path.join(ROOT, "menu-data", "brand-leftover-matches.json");
  if (fs.existsSync(matchesPath)) {
    const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as {
      thildaName: string;
      remoteName?: string;
      source?: string;
      note?: string;
      imageUrl?: string;
    }[];
    for (const m of matches) {
      if (m.thildaName === "AF G PRAWN") {
        m.remoteName = "African Finest Ground Prawn Seasoning 100g";
        m.source = "user-supplied";
        m.note = "African Finest brand pack shot";
        m.imageUrl = imageUrl;
      }
    }
    fs.writeFileSync(matchesPath, JSON.stringify(matches, null, 2));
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

  console.log("Updated AF G PRAWN →", imageUrl);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
