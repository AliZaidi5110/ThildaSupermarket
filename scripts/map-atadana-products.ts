/**
 * Scrape Atadanafricans shop for grocery products related to Thilda catalog,
 * download images, optimize, map to matching Thilda products, update DB.
 *
 * Keeps Thilda POS prices. Skips luxury hair / perfume / wigs.
 *
 * Run: npx tsx scripts/map-atadana-products.ts
 */
import fs from "fs";
import path from "path";
import https from "https";
import http from "http";
import sharp from "sharp";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const SRC = path.join(process.cwd(), "public", "images", "atadana");
const FULL = path.join(process.cwd(), "public", "images", "products", "full");
const THUMBS = path.join(process.cwd(), "public", "images", "products", "thumbs");
const MAP_JSON = path.join(process.cwd(), "menu-data", "product-images.json");

const SKIP =
  /luxury\s*hair|perfume|wig|bone\s*straight|hairline|donor\s*bounce|hair\s*clip|hair\s*extension|braid|kinky\s*twist|waist\s*bead|passion\s*twist|orchid\s*hair/i;

type RemoteProduct = { name: string; link: string; image: string };

function normalize(s: string) {
  return s
    .toUpperCase()
    .replace(/&amp;/g, "&")
    .replace(/&#\d+;/g, " ")
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function significantTokens(s: string) {
  const stop = new Set([
    "A", "OF", "THE", "AND", "X", "PACK", "BAG", "TIN", "TUB", "BOX",
    "PACKAGE", "PREMIUM", "QUALITY", "NON", "ALCOHOLIC", "DRINK",
    "FLAVORED", "FLAVOUR", "IN", "FOR", "WITH", "PCS", "PER", "KILO",
    "KG", "G", "ML", "LTR", "L", "SIZE", "BIG", "SMALL", "MEDIUM",
  ]);
  return normalize(s)
    .split(" ")
    .filter((t) => t.length > 1 && !stop.has(t) && !/^\d+$/.test(t));
}

function scoreMatch(thilda: string, remote: string): number {
  const a = normalize(thilda);
  const b = normalize(remote);
  if (a === b) return 100;
  if (a.includes(b) || b.includes(a)) {
    if (Math.min(a.length, b.length) >= 8) return 88;
  }
  const at = new Set(significantTokens(thilda));
  const bt = significantTokens(remote);
  if (!bt.length || !at.size) return 0;
  const hit = bt.filter((t) => at.has(t)).length;
  const ratio = hit / Math.max(bt.length, 1);
  const brandHit =
    bt[0] && at.has(bt[0]) ? 10 : 0;
  if (ratio >= 0.65 && hit >= 2) return Math.min(99, Math.round(68 + ratio * 25 + brandHit));
  if (ratio >= 0.5 && hit >= 2) return Math.min(90, Math.round(58 + ratio * 25 + brandHit));
  // Shared distinctive brand tokens
  const brands = ["MILO", "MALTINA", "MALTA", "GUINNESS", "PEAK", "NIDO", "GEISHA", "GINO", "KNORR", "TOMTTOM", "TOM", "CHECKERS", "OVALTINE", "AYOOLA", "SEMOVITA", "TILDA", "PEACOCK", "GOLDEN", "MORN", "PALM", "GARRI", "GARI", "PLANTAIN", "YAM", "STOCKFISH", "CATFISH", "HAKE", "BONGA"];
  const sharedBrand = brands.filter((br) => a.includes(br) && b.includes(br));
  if (sharedBrand.length && hit >= 1) return 55 + sharedBrand.length * 8 + hit * 5;
  return Math.round(ratio * 50);
}

function httpGet(url: string): Promise<{ status: number; body: Buffer; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https") ? https : http;
    const agent = url.startsWith("https")
      ? new https.Agent({ rejectUnauthorized: false })
      : undefined;
    lib
      .get(
        url,
        {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (compatible; ThildaSupermarketBot/1.0)",
            Accept: "text/html,application/json",
          },
          ...(agent ? { agent } : {}),
        },
        (res) => {
          if (
            res.statusCode &&
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            httpGet(res.headers.location).then(resolve, reject);
            return;
          }
          const chunks: Buffer[] = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () =>
            resolve({
              status: res.statusCode || 0,
              body: Buffer.concat(chunks),
              headers: res.headers,
            })
          );
        }
      )
      .on("error", reject);
  });
}

async function downloadFile(url: string, dest: string) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const { status, body } = await httpGet(url);
  if (status !== 200) throw new Error(`HTTP ${status} ${url}`);
  fs.writeFileSync(dest, body);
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
  const fullPath = path.join(FULL, `${slug}-800.webp`);
  const thumbPath = path.join(THUMBS, `${slug}-400.webp`);
  await sharp(srcFile)
    .rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78, effort: 5 })
    .toFile(fullPath);
  await sharp(srcFile)
    .rotate()
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 72, effort: 5 })
    .toFile(thumbPath);
  return `/images/products/full/${slug}-800.webp`;
}

function fullImageUrl(thumbOrFull: string) {
  // Prefer larger original if we got a -300x300 crop
  return thumbOrFull.replace(/-\d+x\d+(\.\w+)$/, "$1");
}

function parseShopHtml(html: string): RemoteProduct[] {
  const out: RemoteProduct[] = [];
  const seen = new Set<string>();
  // href + aria-label + img (Atadana shop card order)
  const cardRe =
    /href="(https:\/\/atadanafricans\.com\/product\/[^"]+)"[^>]*aria-label="Image link for Product:\s*([^"]+)"[\s\S]{0,1200}?src="(https:\/\/atadanafricans\.com\/wp-content\/uploads\/[^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = cardRe.exec(html))) {
    const link = m[1];
    const name = m[2].replace(/&amp;/g, "&").trim();
    const image = fullImageUrl(m[3]);
    if (seen.has(link)) continue;
    seen.add(link);
    out.push({ name, link, image });
  }
  // Fallback: img alt + parent link
  if (!out.length) {
    const altRe =
      /href="(https:\/\/atadanafricans\.com\/product\/[^"]+)"[^>]*>\s*<img[^>]+src="(https:\/\/atadanafricans\.com\/wp-content\/uploads\/[^"]+)"[^>]*alt="([^"]+)"/gi;
    while ((m = altRe.exec(html))) {
      const link = m[1];
      if (seen.has(link)) continue;
      seen.add(link);
      out.push({
        name: m[3].replace(/&amp;/g, "&").trim(),
        link,
        image: fullImageUrl(m[2]),
      });
    }
  }
  return out;
}

async function scrapeAll(): Promise<RemoteProduct[]> {
  const byLink = new Map<string, RemoteProduct>();
  for (let page = 1; page <= 20; page++) {
    const url =
      page === 1
        ? "https://atadanafricans.com/shop/"
        : `https://atadanafricans.com/shop/page/${page}/`;
    console.log("Scraping", url);
    try {
      const { status, body } = await httpGet(url);
      if (status !== 200) {
        console.log("  status", status);
        break;
      }
      const html = body.toString("utf8");
      const items = parseShopHtml(html);
      console.log(`  found ${items.length}`);
      if (!items.length) break;
      for (const item of items) byLink.set(item.link, item);
    } catch (e) {
      console.warn("  fail", e);
      break;
    }
  }
  return Array.from(byLink.values());
}

async function main() {
  const remoteAll = await scrapeAll();
  const remote = remoteAll.filter((p) => !SKIP.test(p.name));
  console.log(`Scraped ${remoteAll.length}, grocery-related ${remote.length}`);

  fs.mkdirSync(path.join(process.cwd(), "menu-data"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "atadana-scraped.json"),
    JSON.stringify(remote, null, 2)
  );

  // Prefer live DB; fall back to products.json
  let products: { id: string; name: string; slug: string; imageUrl: string | null; barcode: string }[] = [];
  try {
    products = await prisma.product.findMany({
      select: { id: true, name: true, slug: true, imageUrl: true, barcode: true },
    });
    console.log(`DB products: ${products.length}`);
  } catch (e) {
    console.warn("DB unavailable, matching against products.json only (no publish)");
    const raw = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "menu-data", "products.json"), "utf8")
    ) as { name: string; barcode: string | null }[];
    products = raw.map((r, i) => ({
      id: `local-${i}`,
      name: r.name,
      slug: slugify(r.name),
      imageUrl: null,
      barcode: r.barcode || "",
    }));
  }

  const used = new Set<string>();
  const mappings: {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    score: number;
    imageUrl: string;
  }[] = [];

  // Sort remotes with images first; prefer filling products without custom photos
  const sortedProducts = [...products].sort((a, b) => {
    const aCustom = a.imageUrl?.includes("/images/products/") ? 1 : 0;
    const bCustom = b.imageUrl?.includes("/images/products/") ? 1 : 0;
    return aCustom - bCustom;
  });

  for (const remoteP of remote) {
    if (!remoteP.image) continue;
    let best: (typeof products)[0] | null = null;
    let bestScore = 0;
    for (const p of sortedProducts) {
      if (used.has(p.id)) continue;
      const s = scoreMatch(p.name, remoteP.name);
      if (s > bestScore) {
        bestScore = s;
        best = p;
      }
    }
    if (!best || bestScore < 62) continue;

    used.add(best.id);
    const ext =
      path.extname(new URL(remoteP.image).pathname).split("?")[0] || ".jpg";
    const rawPath = path.join(SRC, `${slugify(remoteP.name).slice(0, 40)}${ext}`);
    try {
      if (!fs.existsSync(rawPath) || fs.statSync(rawPath).size < 1000) {
        console.log(`Downloading ${remoteP.name}...`);
        await downloadFile(remoteP.image, rawPath);
      }
      const imageUrl = await optimize(rawPath, slugify(best.slug || best.name));
      if (!best.id.startsWith("local-")) {
        await prisma.product.update({
          where: { id: best.id },
          data: { imageUrl },
        });
      }
      mappings.push({
        thildaId: best.id,
        thildaName: best.name,
        remoteName: remoteP.name,
        score: bestScore,
        imageUrl,
      });
      console.log(
        `✓ ${best.name} ← ${remoteP.name} (${bestScore}) → ${imageUrl}`
      );
    } catch (e) {
      console.warn(`Failed ${remoteP.name}:`, e);
      used.delete(best.id);
    }
  }

  type ImgRow = { name: string; slug: string; imageUrl: string };
  let existing: ImgRow[] = [];
  if (fs.existsSync(MAP_JSON)) {
    const parsed = JSON.parse(fs.readFileSync(MAP_JSON, "utf8"));
    if (Array.isArray(parsed)) existing = parsed;
  }
  const bySlug = new Map(existing.map((r) => [r.slug, r]));
  for (const m of mappings) {
    const p = products.find((x) => x.id === m.thildaId);
    if (!p) continue;
    bySlug.set(p.slug, { name: p.name, slug: p.slug, imageUrl: m.imageUrl });
  }
  // Also merge any DB custom images
  try {
    const withImg = await prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
    });
    for (const row of withImg) {
      if (row.imageUrl)
        bySlug.set(row.slug, {
          name: row.name,
          slug: row.slug,
          imageUrl: row.imageUrl,
        });
    }
  } catch {
    /* ignore */
  }
  fs.writeFileSync(
    MAP_JSON,
    JSON.stringify(
      Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name)),
      null,
      2
    )
  );
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "atadana-matches.json"),
    JSON.stringify(mappings, null, 2)
  );
  console.log(`\nMatched & published images: ${mappings.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
