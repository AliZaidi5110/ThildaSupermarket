/**
 * Map Eyio drink images → Thilda products, optimize WebP thumbs/full, update DB.
 *
 * Run: npx tsx scripts/map-eyio-drink-images.ts
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const SRC = path.join(process.cwd(), "public", "images", "eyio-drinks");
const FULL = path.join(process.cwd(), "public", "images", "products", "full");
const THUMBS = path.join(process.cwd(), "public", "images", "products", "thumbs");

/** filename → product name matchers (case-insensitive substring / regex) */
const IMAGE_MATCHERS: { file: string; match: RegExp; priority?: number }[] = [
  // Peak
  { file: "dry_whole_milk_2500g-1.jpg", match: /PEAK.*2500|PEAK MILK POWDER 2500/i, priority: 10 },
  { file: "22001-milkpowder-1.jpg", match: /PEAK.*900|PEAK POWDER 900/i, priority: 8 },
  { file: "mieak-Powder-1.webp", match: /PEAK MILK POWDER 400|PEAK.*400G/i, priority: 8 },
  { file: "qewwf-1.webp", match: /PEAK EVAPORATED/i, priority: 10 },

  // Amstel
  { file: "2vamstel-malta-1.webp", match: /^AMSTEL MALT$/i, priority: 10 },
  { file: "amstel-malta-24-x-33cl-1-1.jpg", match: /AMSTEL/i, priority: 5 },

  // Malta Guinness
  { file: "malta-guinness-can-330ml-1-1.jpg", match: /^MALTA GUINNESS$/i, priority: 10 },
  { file: "malta-guinness-can-24-x-330ml-1.png", match: /MALTA GUINESS CAN BOX|MALTA GUINNESS.*BOX|MALTA.*BOX/i, priority: 10 },

  // Maltina
  { file: "maltina-can-6-x-33cl-1.png", match: /^MALTINA CAN$/i, priority: 10 },
  { file: "maltina-can-24-x-33cl-1-1.png", match: /MALTINA/i, priority: 4 },
  { file: "maltina-plastic-bottle-12-x-33cl-1-1.png", match: /MALTINA/i, priority: 3 },
  { file: "ssvbb-1.webp", match: /MALTINA/i, priority: 2 },

  // Schweppes
  { file: "schweppes-chapman33cl-1.jpg", match: /^SCHWEPPES$/i, priority: 9 },
  { file: "schweppes-chapman-can-33cl-x-6-1.jpg", match: /SCHWEPPES 6|SCHWEPPES.*6 PACK/i, priority: 10 },
  { file: "schweppes-chapman-can-33cl-x-24-1.jpg", match: /SCHWEPPES PACK/i, priority: 10 },
  { file: "shwep-1-1.webp", match: /SCHWEPPES half|SCHWEPPES HALF/i, priority: 8 },
  { file: "swhwep-6.png", match: /SCHWEPPES 6/i, priority: 7 },
  { file: "teem-bitter-lemon-1.jpg", match: /SCHWEPPES BITTYER|SCHWEPPES BITTER|BITTER LEMON/i, priority: 6 },

  // Milo
  { file: "milo-sachet-600x600-1-1.jpg", match: /^MILO$|NIG MILO 400|SINGAPORE MILO 400/i, priority: 9 },
  { file: "s-l1600-9-1.jpg", match: /MILO REFILL 800|MILO.*800/i, priority: 10 },
  { file: "71oHtwYPjGL._AC_SL1500_-1-1.jpg", match: /MILO REFILL|MILO.*800|NIG MILO/i, priority: 6 },

  // Nido
  { file: "download-resizehood.com-78-1.jpg", match: /^NESTLE NIDO$|^NIDO MILK POWDER$/i, priority: 9 },
  { file: "download-resizehood.com-80-1.jpg", match: /NIDO 1800/i, priority: 10 },
  { file: "img_9534-1.jpg", match: /NIDO/i, priority: 4 },

  // Malt packs / supermalt / grace
  { file: "supermalt-can-500ml-1.jpg", match: /supermalt|SUPER MALT|^malt half$/i, priority: 7 },
  { file: "supermalt-can-330ml-x-24-1.jpg", match: /malt pack of 6|^malt /i, priority: 5 },
  { file: "GRACE-MIGHTY-MALT-ORG-330ML-PACK-OF-6.webp", match: /malt pack of 6|GRACE|MIGHTY MALT/i, priority: 8 },
  { file: "single_bottle-1.jpg", match: /^malt half$/i, priority: 6 },

  // Vamino
  { file: "vamino-soyabean-drink-300-ml-1-1.jpg", match: /VAMINO/i, priority: 10 },

  // Ovaltine / Bournvita-ish
  { file: "img_8734-1.jpg", match: /OVALTINE/i, priority: 8 },
  { file: "img_8768-1.jpg", match: /OVALTINE|BOURNVITA|MILO/i, priority: 3 },

  // Tea / Lipton-like — use word boundaries so "STEAK" ≠ "TEA"
  { file: "s-l1600-29-1.jpg", match: /\bLIPTON\b|\bGINGER TEA\b|\bgreen tea\b|\bCAMOMILE\b|\bCINNAMON PEPPERMINT\b|\bHERBAL TEA\b/i, priority: 5 },
  { file: "s-l1600-30-1.jpg", match: /\bLIPTON\b|\bGINGER TEA\b|\bgreen tea\b|\bCAMOMILE\b|\bHERBAL TEA\b/i, priority: 4 },
  { file: "steem-1.webp", match: /\bTEEM\b|BITTER LEMON/i, priority: 5 },

  // Coconut milk etc leftovers – map if names match
  { file: "il_1140xN.4115544751_8ycc-1.jpg", match: /COCONUT MILK/i, priority: 6 },
  { file: "il_1140xN.5710600772_b88j-1.jpg", match: /EVAPORATED MILK|TS EVAPORATED/i, priority: 5 },
  { file: "21-1.png", match: /TROPICAL SUN POWDERED MILK|Tropical Sun Milk/i, priority: 6 },
  { file: "OIP-1.jpg", match: /Checkers Milk Custard/i, priority: 5 },
];

async function optimize(srcFile: string, slug: string) {
  fs.mkdirSync(FULL, { recursive: true });
  fs.mkdirSync(THUMBS, { recursive: true });
  const input = path.join(SRC, srcFile);
  if (!fs.existsSync(input)) throw new Error(`Missing ${srcFile}`);

  const fullPath = path.join(FULL, `${slug}-800.webp`);
  const thumbPath = path.join(THUMBS, `${slug}-400.webp`);

  await sharp(input)
    .rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78, effort: 5 })
    .toFile(fullPath);

  await sharp(input)
    .rotate()
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 72, effort: 5 })
    .toFile(thumbPath);

  return {
    full: `/images/products/full/${slug}-800.webp`,
    thumb: `/images/products/thumbs/${slug}-400.webp`,
  };
}

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, name: true, imageUrl: true },
  });

  // Best match per product
  type Hit = { file: string; priority: number };
  const best = new Map<string, Hit>();

  for (const p of products) {
    for (const rule of IMAGE_MATCHERS) {
      if (!rule.match.test(p.name)) continue;
      const pri = rule.priority ?? 1;
      const prev = best.get(p.id);
      if (!prev || pri > prev.priority) {
        best.set(p.id, { file: rule.file, priority: pri });
      }
    }
  }

  console.log(`Matched ${best.size} products to Eyio images`);

  let updated = 0;
  for (const [id, hit] of Array.from(best.entries())) {
    const product = products.find((p) => p.id === id)!;
    const slug = slugify(product.name) || id.slice(0, 12);
    try {
      const urls = await optimize(hit.file, slug);
      await prisma.product.update({
        where: { id },
        data: { imageUrl: urls.full },
      });
      console.log(`✓ ${product.name} ← ${hit.file}`);
      updated++;
    } catch (e) {
      console.error(`✗ ${product.name}:`, e);
    }
  }

  console.log(`Done. Updated ${updated} products.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
