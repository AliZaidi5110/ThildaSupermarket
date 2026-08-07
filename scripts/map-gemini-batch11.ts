/**
 * Map Gemini images: Banga, Bawa, smoked prawn, Ayoola, 10L veg oil.
 * Run: npx tsx scripts/map-gemini-batch11.ts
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
const MATCHES_JSON = path.join(ROOT, "menu-data", "gemini-batch11-matches.json");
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
    file: `${PREFIX}image-134e7ed3-6298-46ab-aa14-9d41fead73c7.png`,
    match: /^BANGA$/i,
    label: "Banga Palm Fruit Concentrate",
  },
  {
    file: `${PREFIX}image-f8ef260f-a83c-4477-af0f-d01daf7d7194.png`,
    match: /^BAWA BIG per box$/i,
    label: "Bawa Premium Grains box",
  },
  {
    file: `${PREFIX}image-fcac248a-3493-413c-8ca9-3f5f525d6211.png`,
    match: /^AFRICA FINEST WHOLE SMOKED PRAWN$/i,
    label: "Africa Finest Whole Smoked Prawns",
  },
  {
    file: `${PREFIX}image-bd91b315-1bd0-414a-9bc9-4e35aa55c46c.png`,
    match: /^AYOOLA 1\.8KG$/i,
    label: "Ayoola Poundo Yam 1.8kg",
  },
  {
    file: `${PREFIX}image-b2d36b52-979c-4b1f-a417-b66f9ab74bbe.png`,
    match: /^10L VEG OIL$/i,
    label: "10L Vegetable Oil",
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
      select: { id: true, name: true, slug: true },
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
