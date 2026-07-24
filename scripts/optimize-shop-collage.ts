/**
 * Optimize shop "Taste of Africa" collage images to WebP/AVIF.
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";

const RAW = path.join(process.cwd(), "public", "images", "shop-collage", "_raw");
const OUT = path.join(process.cwd(), "public", "images", "shop-collage");

const FILES = ["noodles-malt", "breakfast", "fufu", "africomfort", "rice-van"];

async function optimize(name: string) {
  const input = path.join(RAW, `${name}.png`);
  const meta = await sharp(input).metadata();
  const targetW = Math.min(1600, Math.max(meta.width || 1024, 1200));

  let quality = 88;
  const make = (q: number) =>
    sharp(input)
      .rotate()
      .resize(targetW, null, {
        fit: "inside",
        withoutEnlargement: false,
        kernel: sharp.kernel.lanczos3,
      })
      .sharpen({ sigma: 0.8 })
      .webp({ quality: q, effort: 6 });

  let webp = await make(quality).toBuffer();
  while (webp.length > 280 * 1024 && quality > 72) {
    quality -= 3;
    webp = await make(quality).toBuffer();
  }
  fs.writeFileSync(path.join(OUT, `${name}.webp`), webp);

  const avif = await sharp(input)
    .rotate()
    .resize(targetW, null, { fit: "inside", kernel: sharp.kernel.lanczos3 })
    .avif({ quality: Math.max(50, quality - 8), effort: 4 })
    .toBuffer();
  fs.writeFileSync(path.join(OUT, `${name}.avif`), avif);

  const blur = await sharp(input)
    .rotate()
    .resize(20, 20, { fit: "cover" })
    .webp({ quality: 40 })
    .toBuffer();

  const out = await sharp(webp).metadata();
  console.log(
    `${name}: ${meta.width}x${meta.height} → ${out.width}x${out.height} ${(webp.length / 1024).toFixed(1)}KB`
  );
  return {
    blur: `data:image/webp;base64,${blur.toString("base64")}`,
    width: out.width || targetW,
    height: out.height || targetW,
  };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const meta: Record<string, { blur: string; width: number; height: number }> =
    {};
  for (const name of FILES) {
    meta[name] = await optimize(name);
  }
  fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify(meta, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
