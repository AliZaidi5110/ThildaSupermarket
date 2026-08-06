/**
 * Map Gemini catalogue images onto products still missing photos.
 * Run: npx tsx scripts/map-gemini-batch10.ts
 */
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import sharp from "sharp";

const prisma = new PrismaClient();
const ROOT = process.cwd();
const FULL = path.join(ROOT, "public", "images", "products", "full");
const THUMBS = path.join(ROOT, "public", "images", "products", "thumbs");
const MAP_JSON = path.join(ROOT, "menu-data", "product-images.json");
const MATCHES_JSON = path.join(ROOT, "menu-data", "gemini-batch10-matches.json");
const ASSETS = path.join(
  process.env.USERPROFILE || "",
  ".cursor",
  "projects",
  "c-Users-LENOVO-OneDrive-Desktop-HildaSupermarket",
  "assets",
);

const PREFIX =
  "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_";

const MAPPINGS: { file: string; match: RegExp; label: string }[] = [
  {
    file: `${PREFIX}image-48263d0d-a987-46e4-afd5-1fe357b53ae0.png`,
    match: /^AF BANGA SOUP$/i,
    label: "AF Banga Soup seasoning",
  },
  {
    file: `${PREFIX}image-c2121ec9-e19b-4d59-8bd6-1aabf1a5e368.png`,
    match: /^DAWN GROUND PRAWN$/i,
    label: "Dawn Ground Prawn",
  },
  {
    file: `${PREFIX}image-f2f7e3f6-6bd0-4ef4-9b81-46b18fc206ef.png`,
    match: /^DRIED SHAWA FISH 1KG$/i,
    label: "Dried Shawa Fish 1kg",
  },
  {
    file: `${PREFIX}image-9fb7eb58-8f70-49c0-8788-d101385d55f4.png`,
    match: /^COCONUT FRUIT$/i,
    label: "Coconut Fruit",
  },
  {
    file: `${PREFIX}image-ffd61312-4204-4107-8e61-9940b4c2b8c6.png`,
    match: /^COFFE MATE BIG$/i,
    label: "Coffee Mate Big",
  },
  {
    file: `${PREFIX}image-b6439c12-e27d-42c6-a955-139b672b4a62.png`,
    match: /^COCKTAIL PEANUTS$/i,
    label: "Cocktail Peanuts",
  },
  {
    file: `${PREFIX}image-4dbae72d-37b1-4200-9abf-ba0170fa7293.png`,
    match: /^CHECKER CUSTERD VANNILA$/i,
    label: "Checker Vanilla Custard",
  },
  {
    file: `${PREFIX}image-f0dc050f-2019-4486-beb8-a40ab8d250b8.png`,
    match: /^BROWN B 1\.5KG$/i,
    label: "Brown Beans 1.5kg",
  },
];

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

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

async function optimize(srcFile: string, slug: string) {
  fs.mkdirSync(FULL, { recursive: true });
  fs.mkdirSync(THUMBS, { recursive: true });
  await sharp(srcFile)
    .rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toFile(path.join(FULL, `${slug}-800.webp`));
  await sharp(srcFile)
    .rotate()
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 76, effort: 5 })
    .toFile(path.join(THUMBS, `${slug}-400.webp`));
  return `/images/products/full/${slug}-800.webp`;
}

async function main() {
  const products = await withDbRetry(() =>
    prisma.product.findMany({
      select: { id: true, name: true, slug: true, imageUrl: true },
    }),
  );

  const applied: { name: string; slug: string; imageUrl: string; label: string }[] = [];

  for (const m of MAPPINGS) {
    const src = path.join(ASSETS, m.file);
    if (!fs.existsSync(src)) {
      console.warn(`Missing: ${m.file}`);
      continue;
    }
    const product = products.find((p) => m.match.test(p.name));
    if (!product) {
      console.warn(`No product for: ${m.label}`);
      continue;
    }
    const slug = slugify(product.slug || product.name);
    const imageUrl = await optimize(src, slug);
    await withDbRetry(() =>
      prisma.product.update({
        where: { id: product.id },
        data: { imageUrl },
      }),
    );
    applied.push({ name: product.name, slug, imageUrl, label: m.label });
    console.log(`✓ ${product.name} ← ${m.label}`);
  }

  const rows = await withDbRetry(() =>
    prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  );
  fs.writeFileSync(MAP_JSON, JSON.stringify(rows, null, 2));
  fs.writeFileSync(MATCHES_JSON, JSON.stringify(applied, null, 2));

  const total = await withDbRetry(() => prisma.product.count());
  console.log(`\nApplied: ${applied.length}`);
  console.log(`Custom photos now: ${rows.length}`);
  console.log(`Still need: ${total - rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
