import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import sharp from "sharp";

const prisma = new PrismaClient();
const ROOT = process.cwd();
const FULL = path.join(ROOT, "public", "images", "products", "full");
const THUMBS = path.join(ROOT, "public", "images", "products", "thumbs");
const MAP_JSON = path.join(ROOT, "menu-data", "product-images.json");

const ASSETS = path.join(
  process.env.USERPROFILE || "",
  ".cursor",
  "projects",
  "c-Users-LENOVO-OneDrive-Desktop-HildaSupermarket",
  "assets",
);

/** User-provided Gemini images → product name matchers */
const MAPPINGS: { file: string; match: RegExp; label: string }[] = [
  {
    file: "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-0a611a81-1242-4ce9-888f-2c8d60c4d563.png",
    match: /^Lagos Braid Expression$/i,
    label: "Lagos Braid Expression (standard)",
  },
  {
    file: "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-17e54fc8-a30d-46a8-9958-5b3a877f5246.png",
    match: /Lagos Braid Expression 3X/i,
    label: "Lagos Braid Expression 3X",
  },
  {
    // 2x variant — reuse standard packaging (closest available)
    file: "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-0a611a81-1242-4ce9-888f-2c8d60c4d563.png",
    match: /Lagos Braid Expression 2x/i,
    label: "Lagos Braid Expression 2x (from standard)",
  },
  {
    file: "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-fd09bd64-b19e-4373-b892-f39edb002a76.png",
    match: /ULTRA BRAID EXPRESSION/i,
    label: "Ultra Braid Expression",
  },
  {
    file: "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-8061fe58-dc9b-4166-b126-a21286691f66.png",
    match: /^TURA SOAP$/i,
    label: "Tura Soap",
  },
  {
    file: "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-a58aba85-6f99-44f3-a887-ff45d2aa7df3.png",
    match: /^RELAXER$/i,
    label: "Relaxer kit",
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
    .webp({ quality: 78, effort: 5 })
    .toFile(path.join(FULL, `${slug}-800.webp`));
  await sharp(srcFile)
    .rotate()
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 72, effort: 5 })
    .toFile(path.join(THUMBS, `${slug}-400.webp`));
  return `/images/products/full/${slug}-800.webp`;
}

async function main() {
  console.log("Assets dir:", ASSETS);
  console.log("Exists:", fs.existsSync(ASSETS));
  if (fs.existsSync(ASSETS)) {
    console.log(
      "Files:",
      fs.readdirSync(ASSETS).filter((f) => f.endsWith(".png")).length,
    );
  }

  const products = await withDbRetry(() =>
    prisma.product.findMany({
      select: { id: true, name: true, slug: true, imageUrl: true },
    }),
  );

  const beauty = products.filter((p) =>
    /braid|relaxer|tura|tetmosol|lagos|ultra braid/i.test(p.name),
  );
  console.log("\nHair & Beauty candidates:");
  for (const p of beauty) {
    console.log(`  ${p.name} | ${p.slug} | ${p.imageUrl ? "HAS" : "NEED"}`);
  }

  const applied: { name: string; slug: string; imageUrl: string; label: string }[] = [];

  for (const m of MAPPINGS) {
    const src = path.join(ASSETS, m.file);
    if (!fs.existsSync(src)) {
      console.warn(`Missing file: ${m.file}`);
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

  // Image 6 (hand wash) — only if a matching product exists
  const handWashFile =
    "c__Users_LENOVO_AppData_Roaming_Cursor_User_workspaceStorage_448fd77996c8215713c9f0b5e2e18903_images_image-8d5aad4c-5c7a-484c-95e9-91b2f33e8d4c.png";
  const handWashSrc = path.join(ASSETS, handWashFile);
  const handWashProduct = products.find((p) =>
    /hand\s*wash|black\s*soap|shea/i.test(p.name),
  );
  if (fs.existsSync(handWashSrc) && handWashProduct) {
    const slug = slugify(handWashProduct.slug || handWashProduct.name);
    const imageUrl = await optimize(handWashSrc, slug);
    await withDbRetry(() =>
      prisma.product.update({
        where: { id: handWashProduct.id },
        data: { imageUrl },
      }),
    );
    applied.push({
      name: handWashProduct.name,
      slug,
      imageUrl,
      label: "Shea Butter Hand Wash (image 6)",
    });
    console.log(`✓ ${handWashProduct.name} ← Image 6 hand wash`);
  } else {
    console.log("Image 6 (hand wash): no matching Thilda SKU — skipped");
  }

  const rows = await withDbRetry(() =>
    prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  );
  fs.writeFileSync(MAP_JSON, JSON.stringify(rows, null, 2));
  fs.writeFileSync(
    path.join(ROOT, "menu-data", "gemini-hair-beauty-matches.json"),
    JSON.stringify(applied, null, 2),
  );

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
