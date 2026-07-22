/**
 * Generate optimized WebP (+ AVIF) catalog images with sharp.
 *
 * Outputs under public/images/:
 *   categories/{key}.webp|.avif   — 1200x800, <120KB
 *   full/{key}.webp|.avif         — 800x800,  <60KB
 *   thumbs/{key}.webp|.avif       — 400x400,  <25KB
 *   hero.webp|.avif
 *   blur-map.json                 — tiny blurDataURLs
 *
 * Run: npm run images:optimize
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";

const ROOT = path.join(process.cwd(), "public", "images");

type Palette = { a: string; b: string; c: string; label: string };

const CATEGORIES: Record<string, Palette> = {
  "rice-grains": {
    a: "#d4a574",
    b: "#8b5a2b",
    c: "#f5e6d3",
    label: "Rice & Grains",
  },
  "swallow-flours": {
    a: "#e8d5a3",
    b: "#c4a35a",
    c: "#5c4033",
    label: "Swallow & Flours",
  },
  oils: { a: "#f0c040", b: "#c45c26", c: "#7a3b12", label: "Oils" },
  "spices-seasoning": {
    a: "#c45c26",
    b: "#8b1e1e",
    c: "#e8a06a",
    label: "Spices",
  },
  "frozen-fish-meat": {
    a: "#2c4a6e",
    b: "#1a2f45",
    c: "#7eb6d9",
    label: "Fish & Meat",
  },
  "fresh-produce": {
    a: "#2f6b3a",
    b: "#1f4a28",
    c: "#8fbf6a",
    label: "Fresh Produce",
  },
  "drinks-beverages": {
    a: "#1e5a8a",
    b: "#0d3a5c",
    c: "#5eb3e4",
    label: "Drinks",
  },
  "hair-beauty": {
    a: "#6b3a5c",
    b: "#3d2235",
    c: "#d4a0c0",
    label: "Hair & Beauty",
  },
  snacks: { a: "#d4a017", b: "#8a6810", c: "#f5e6a3", label: "Snacks" },
  "baby-dairy": {
    a: "#f5f0e6",
    b: "#d4c4a8",
    c: "#8a7a60",
    label: "Baby & Dairy",
  },
  "tinned-packaged": {
    a: "#5a6b3a",
    b: "#3a4528",
    c: "#c4d4a0",
    label: "Tinned Goods",
  },
  "tea-hot-drinks": {
    a: "#5c3a1e",
    b: "#2e1c0e",
    c: "#c4a06a",
    label: "Tea",
  },
  grocery: { a: "#2f6b3a", b: "#c45c26", c: "#e8a06a", label: "Thilda" },
};

function escapeXml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function svgGradient(
  w: number,
  h: number,
  p: Palette,
  showLabel = true
): Buffer {
  const label = showLabel
    ? `<text x="40" y="${h - 40}" font-family="Georgia,serif" font-size="${Math.round(
        w / 22
      )}" fill="#faf6f0" opacity="0.92">${escapeXml(p.label)}</text>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.a}"/>
      <stop offset="55%" stop-color="${p.b}"/>
      <stop offset="100%" stop-color="${p.c}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <circle cx="${Math.round(w * 0.78)}" cy="${Math.round(h * 0.22)}" r="${Math.round(
    w * 0.14
  )}" fill="${p.c}" opacity="0.35"/>
  <circle cx="${Math.round(w * 0.18)}" cy="${Math.round(h * 0.78)}" r="${Math.round(
    w * 0.18
  )}" fill="${p.b}" opacity="0.4"/>
  ${label}
</svg>`;
  return Buffer.from(svg);
}

async function writeVariants(
  baseName: string,
  dir: string,
  svg: Buffer,
  opts: { width: number; height: number; webpQuality: number; maxBytes: number }
) {
  fs.mkdirSync(dir, { recursive: true });
  const webpPath = path.join(dir, `${baseName}.webp`);
  const avifPath = path.join(dir, `${baseName}.avif`);

  let quality = opts.webpQuality;
  let webp = await sharp(svg)
    .resize(opts.width, opts.height, { fit: "cover" })
    .webp({ quality, effort: 6 })
    .toBuffer();

  while (webp.length > opts.maxBytes && quality > 55) {
    quality -= 5;
    webp = await sharp(svg)
      .resize(opts.width, opts.height, { fit: "cover" })
      .webp({ quality, effort: 6 })
      .toBuffer();
  }
  fs.writeFileSync(webpPath, webp);

  const avif = await sharp(svg)
    .resize(opts.width, opts.height, { fit: "cover" })
    .avif({ quality: Math.max(40, quality - 10), effort: 4 })
    .toBuffer();
  fs.writeFileSync(avifPath, avif);

  const blur = await sharp(svg)
    .resize(8, 8, { fit: "cover" })
    .webp({ quality: 40 })
    .toBuffer();

  return {
    webpBytes: webp.length,
    avifBytes: avif.length,
    quality,
    blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
  };
}

async function main() {
  const blurMap: Record<string, string> = {};
  console.log("Generating optimized catalog images…\n");

  for (const [key, palette] of Object.entries(CATEGORIES)) {
    const cat = await writeVariants(
      key,
      path.join(ROOT, "categories"),
      svgGradient(1200, 800, palette),
      { width: 1200, height: 800, webpQuality: 78, maxBytes: 120 * 1024 }
    );
    const full = await writeVariants(
      key,
      path.join(ROOT, "full"),
      svgGradient(800, 800, palette),
      { width: 800, height: 800, webpQuality: 78, maxBytes: 60 * 1024 }
    );
    const thumb = await writeVariants(
      key,
      path.join(ROOT, "thumbs"),
      svgGradient(400, 400, palette, false),
      { width: 400, height: 400, webpQuality: 75, maxBytes: 25 * 1024 }
    );

    blurMap[key] = thumb.blurDataUrl;
    console.log(
      `${key.padEnd(20)} cat=${(cat.webpBytes / 1024).toFixed(1)}KB full=${(
        full.webpBytes / 1024
      ).toFixed(1)}KB thumb=${(thumb.webpBytes / 1024).toFixed(1)}KB`
    );
  }

  const hero = await writeVariants(
    "hero",
    ROOT,
    svgGradient(1600, 900, CATEGORIES.grocery),
    { width: 1600, height: 900, webpQuality: 78, maxBytes: 180 * 1024 }
  );
  blurMap.hero = hero.blurDataUrl;
  console.log(
    `\nhero                 ${(hero.webpBytes / 1024).toFixed(1)}KB webp / ${(
      hero.avifBytes / 1024
    ).toFixed(1)}KB avif`
  );

  fs.writeFileSync(
    path.join(ROOT, "blur-map.json"),
    JSON.stringify(blurMap, null, 2)
  );

  const imagesTsPath = path.join(process.cwd(), "src", "lib", "images.ts");
  if (fs.existsSync(imagesTsPath)) {
    let src = fs.readFileSync(imagesTsPath, "utf8");
    const entries = Object.entries(blurMap)
      .filter(([k]) => k !== "hero")
      .map(([k, v]) => `  "${k}":\n    "${v}",`)
      .join("\n");
    src = src.replace(
      /export const BLUR_DATA_URLS: Record<CategoryImageKey, string> = \{[\s\S]*?\};/,
      `export const BLUR_DATA_URLS: Record<CategoryImageKey, string> = {\n${entries}\n};`
    );
    src = src.replace(
      /export const HERO_BLUR =\s*"[^"]*";/,
      `export const HERO_BLUR =\n  "${blurMap.hero}";`
    );
    fs.writeFileSync(imagesTsPath, src);
    console.log("\nUpdated src/lib/images.ts blur data URLs.");
  }

  console.log("\nDone. Images in public/images/");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
