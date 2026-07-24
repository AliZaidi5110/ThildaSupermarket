/**
 * Upscale lifestyle photos with Lanczos + sharpen for the best look
 * from the available sources, then export high-quality WebP/AVIF.
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";

const RAW = path.join(process.cwd(), "public", "images", "lifestyle", "_raw");
const OUT = path.join(process.cwd(), "public", "images", "lifestyle");

const FILES: { name: string; alt: string }[] = [
  {
    name: "cart",
    alt: "Happy shopper with blue braids leaning on a shopping cart while on the phone",
  },
  {
    name: "checkout",
    alt: "Shopper smiling at a supermarket self-checkout with an orange basket",
  },
  {
    name: "produce",
    alt: "Staff arranging fresh fruit and vegetables in the produce aisle",
  },
  {
    name: "greens",
    alt: "Customer holding a bag of fresh leafy greens in the produce aisle",
  },
  {
    name: "aisle",
    alt: "Couple shopping together in a supermarket aisle",
  },
  {
    name: "bag",
    alt: "Happy shopper holding a paper bag of fresh peppers",
  },
  {
    name: "family",
    alt: "Grandfather and granddaughter smiling with fresh produce after shopping",
  },
];

async function processOne(name: string, alt: string) {
  const input = path.join(RAW, `${name}.png`);
  if (!fs.existsSync(input)) {
    console.warn("skip missing", name);
    return null;
  }

  const meta = await sharp(input).metadata();
  const targetW = 1600; // retina-friendly width for large UI slots

  const pipeline = () =>
    sharp(input)
      .rotate()
      .resize(targetW, null, {
        fit: "inside",
        kernel: sharp.kernel.lanczos3,
        withoutEnlargement: false,
      })
      .sharpen({ sigma: 1.2, m1: 1.0, m2: 0.7 })
      .modulate({ brightness: 1.02, saturation: 1.05 });

  let quality = 88;
  let webp = await pipeline().webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
  while (webp.length > 220 * 1024 && quality > 70) {
    quality -= 3;
    webp = await pipeline().webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
  }
  fs.writeFileSync(path.join(OUT, `${name}.webp`), webp);

  const avif = await pipeline()
    .avif({ quality: Math.max(50, quality - 8), effort: 5 })
    .toBuffer();
  fs.writeFileSync(path.join(OUT, `${name}.avif`), avif);

  const blur = await sharp(input)
    .rotate()
    .resize(24, 16, { fit: "cover" })
    .webp({ quality: 40 })
    .toBuffer();

  const out = await sharp(webp).metadata();
  console.log(
    `${name}: ${meta.width}x${meta.height} → ${out.width}x${out.height}, ${(webp.length / 1024).toFixed(1)}KB q${quality}`
  );

  return {
    alt,
    blur: `data:image/webp;base64,${blur.toString("base64")}`,
    width: out.width || targetW,
    height: out.height || 900,
  };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const result: Record<
    string,
    { alt: string; blur: string; width: number; height: number }
  > = {};

  for (const f of FILES) {
    const r = await processOne(f.name, f.alt);
    if (r) result[f.name] = r;
  }

  fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify(result, null, 2));

  // Patch src/lib/lifestyle.ts
  const lines = Object.entries(result)
    .map(
      ([k, v]) =>
        `  ${k}: {\n    src: "/images/lifestyle/${k}.webp",\n    alt: ${JSON.stringify(v.alt)},\n    blur:\n      ${JSON.stringify(v.blur)},\n    width: ${v.width},\n    height: ${v.height},\n  },`
    )
    .join("\n");

  const ts = `export const LIFESTYLE = {\n${lines}\n} as const;\n\nexport type LifestyleKey = keyof typeof LIFESTYLE;\n`;
  fs.writeFileSync(path.join(process.cwd(), "src", "lib", "lifestyle.ts"), ts);
  console.log("Updated src/lib/lifestyle.ts");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
