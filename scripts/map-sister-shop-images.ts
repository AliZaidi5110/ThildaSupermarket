/**
 * Fetch related product images from sister shops (user-owned) and map onto
 * Thilda products that still lack custom photos.
 *
 * Sources:
 *  - https://alphansofoods.co.uk/          (WooCommerce)
 *  - https://freshandexotic.co.uk/         (Shopify)
 *  - https://rileystropicalfood.co.uk/     (Shopify)
 *  - https://www.bluemountainpeak.com/     (HTML scrape if API blocked)
 *
 * Does NOT change prices. Skips hair/beauty accessories.
 *
 * Run: npx tsx scripts/map-sister-shop-images.ts
 */
import fs from "fs";
import path from "path";
import https from "https";
import http from "http";
import sharp from "sharp";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const SRC = path.join(process.cwd(), "public", "images", "sister-shops");
const FULL = path.join(process.cwd(), "public", "images", "products", "full");
const THUMBS = path.join(process.cwd(), "public", "images", "products", "thumbs");
const MAP_JSON = path.join(process.cwd(), "menu-data", "product-images.json");

const SKIP =
  /hair\s*care|shampoo|conditioner|braid|wig|weave|ponytail|leave-?in|scalp|cantu|ors\b|difeel|creme of nature|african pride|candle|rum\b|alcohol|beer\b|wine\b/i;

const MIN_SCORE = 72;

type RemoteProduct = {
  name: string;
  image: string;
  source: string;
  link?: string;
};

function normalize(s: string) {
  return s
    .toUpperCase()
    .replace(/&amp;/g, "&")
    .replace(/&#\d+;/g, " ")
    .replace(/&#821[67];/g, "'")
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
    "ORIGINAL", "CLASSIC", "INSTANT", "FINEST", "AFRICA", "AFRICAS",
    "TROPICAL", "SUN", "APPROX",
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
  const brandHit = bt[0] && at.has(bt[0]) ? 10 : 0;
  if (ratio >= 0.7 && hit >= 2)
    return Math.min(99, Math.round(70 + ratio * 25 + brandHit));
  if (ratio >= 0.55 && hit >= 2)
    return Math.min(92, Math.round(60 + ratio * 25 + brandHit));

  const brands = [
    "MILO", "MALTINA", "MALTA", "GUINNESS", "PEAK", "NIDO", "GEISHA", "GINO",
    "KNORR", "CHECKERS", "OVALTINE", "AYOOLA", "SEMOVITA", "TILDA", "PEACOCK",
    "GOLDEN", "MORN", "PALM", "GARRI", "GARI", "PLANTAIN", "YAM", "STOCKFISH",
    "CATFISH", "HAKE", "BONGA", "GRACE", "SPUR", "TREE", "DALGETY", "LASCO",
    "VITA", "MALT", "MAGGI", "OCEAN", "PRIDE", "HONEY", "BEANS", "BLACKEYE",
    "COCONUT", "MILK", "SARDINE", "SARDINES", "MACKEREL", "EGUSI", "OGBONO",
    "CRAYFISH", "FUFU", "POUNDO", "CERELAC", "BLUEBAND", "MARGARINE",
  ];
  const sharedBrand = brands.filter((br) => a.includes(br) && b.includes(br));
  if (sharedBrand.length >= 2 && hit >= 1)
    return Math.min(90, 60 + sharedBrand.length * 8 + hit * 4);
  if (sharedBrand.length >= 1 && hit >= 2)
    return Math.min(85, 55 + sharedBrand.length * 6 + hit * 5);
  return Math.round(ratio * 50);
}

function httpGet(
  url: string
): Promise<{ status: number; body: Buffer; headers: http.IncomingHttpHeaders }> {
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
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            Accept: "application/json,text/html,*/*",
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
            decode(
              Buffer.concat(chunks),
              res.headers["content-encoding"]
            ).then((body) =>
              resolve({
                status: res.statusCode || 0,
                body,
                headers: res.headers,
              })
            )
          );
        }
      )
      .on("error", reject);
  });
}

async function decode(buf: Buffer, encoding?: string | string[]): Promise<Buffer> {
  const enc = Array.isArray(encoding) ? encoding[0] : encoding;
  if (enc === "gzip") {
    const zlib = await import("zlib");
    return zlib.gunzipSync(buf);
  }
  if (enc === "br") {
    try {
      const zlib = await import("zlib");
      return zlib.brotliDecompressSync(buf);
    } catch {
      return buf;
    }
  }
  return buf;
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

function preferLargeImage(url: string) {
  return url
    .replace(/_\d+x\d+(\.\w+)(\?.*)?$/, "$1$2")
    .replace(/-\d+x\d+(\.\w+)$/, "$1")
    .replace(/(\.(jpg|jpeg|png|webp))(\?.*)?$/i, "$1");
}

async function fetchShopify(base: string, source: string): Promise<RemoteProduct[]> {
  const out: RemoteProduct[] = [];
  for (let page = 1; page <= 40; page++) {
    const url = `${base}/products.json?limit=250&page=${page}`;
    console.log(`  Shopify ${source} page ${page}`);
    const { status, body } = await httpGet(url);
    if (status !== 200) break;
    const json = JSON.parse(body.toString("utf8")) as {
      products?: {
        title: string;
        handle: string;
        images?: { src: string }[];
        image?: { src: string };
      }[];
    };
    const products = json.products || [];
    if (!products.length) break;
    for (const p of products) {
      const img = p.images?.[0]?.src || p.image?.src;
      if (!img || SKIP.test(p.title)) continue;
      out.push({
        name: p.title,
        image: preferLargeImage(img),
        source,
        link: `${base}/products/${p.handle}`,
      });
    }
    if (products.length < 250) break;
  }
  return out;
}

async function fetchWooStore(base: string, source: string): Promise<RemoteProduct[]> {
  const out: RemoteProduct[] = [];
  for (let page = 1; page <= 30; page++) {
    const url = `${base}/wp-json/wc/store/v1/products?per_page=100&page=${page}`;
    console.log(`  Woo ${source} page ${page}`);
    const { status, body } = await httpGet(url);
    if (status !== 200) break;
    const batch = JSON.parse(body.toString("utf8")) as {
      name: string;
      permalink?: string;
      images?: { src: string }[];
    }[];
    if (!Array.isArray(batch) || !batch.length) break;
    for (const p of batch) {
      const img = p.images?.[0]?.src;
      const name = p.name.replace(/&#\d+;/g, " ").replace(/&amp;/g, "&");
      if (!img || SKIP.test(name)) continue;
      out.push({
        name,
        image: preferLargeImage(img),
        source,
        link: p.permalink,
      });
    }
    if (batch.length < 100) break;
  }
  return out;
}

async function fetchBlueMountain(): Promise<RemoteProduct[]> {
  const out: RemoteProduct[] = [];
  const base = "https://www.bluemountainpeak.com";
  // Try common Magento/OpenCart/Shopify-ish endpoints then HTML
  const tries = [
    `${base}/products.json?limit=250`,
    `${base}/index.php?route=product/catalog`,
    `${base}/shop/`,
  ];
  for (const url of tries) {
    try {
      console.log(`  Trying Blue Mountain: ${url}`);
      const { status, body } = await httpGet(url);
      if (status !== 200) {
        console.log(`    status ${status}`);
        continue;
      }
      const text = body.toString("utf8");
      if (url.includes("products.json")) {
        const json = JSON.parse(text) as {
          products?: { title: string; images?: { src: string }[]; handle: string }[];
        };
        for (const p of json.products || []) {
          const img = p.images?.[0]?.src;
          if (!img || SKIP.test(p.title)) continue;
          out.push({
            name: p.title,
            image: preferLargeImage(img),
            source: "bluemountainpeak",
            link: `${base}/products/${p.handle}`,
          });
        }
        if (out.length) return out;
      }
      // HTML product cards: img alt + src
      const re =
        /<(?:a)[^>]+href="([^"]*(?:product|\/p\/)[^"]+)"[^>]*>[\s\S]{0,600}?<img[^>]+(?:alt="([^"]*)"[^>]*src="([^"]+)"|src="([^"]+)"[^>]*alt="([^"]*)")/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text))) {
        const link = m[1].startsWith("http") ? m[1] : `${base}${m[1]}`;
        const name = (m[2] || m[5] || "").trim();
        const image = preferLargeImage(m[3] || m[4] || "");
        if (!name || !image || SKIP.test(name)) continue;
        out.push({ name, image, source: "bluemountainpeak", link });
      }
      if (out.length) return out;
    } catch (e) {
      console.log(`    fail: ${(e as Error).message}`);
    }
  }
  return out;
}

async function main() {
  console.log("Fetching sister-shop catalogs...");
  const remote: RemoteProduct[] = [];

  try {
    const a = await fetchWooStore("https://alphansofoods.co.uk", "alphanso");
    console.log(`  alphanso: ${a.length}`);
    remote.push(...a);
  } catch (e) {
    console.warn("alphanso failed", e);
  }

  try {
    const f = await fetchShopify("https://freshandexotic.co.uk", "freshandexotic");
    console.log(`  freshandexotic: ${f.length}`);
    remote.push(...f);
  } catch (e) {
    console.warn("freshandexotic failed", e);
  }

  try {
    const r = await fetchShopify("https://rileystropicalfood.co.uk", "rileys");
    console.log(`  rileys: ${r.length}`);
    remote.push(...r);
  } catch (e) {
    console.warn("rileys failed", e);
  }

  try {
    const b = await fetchBlueMountain();
    console.log(`  bluemountainpeak: ${b.length}`);
    remote.push(...b);
  } catch (e) {
    console.warn("bluemountainpeak failed", e);
  }

  // Deduplicate by normalized name (prefer first = alphanso then others)
  const byName = new Map<string, RemoteProduct>();
  for (const p of remote) {
    const key = normalize(p.name);
    if (!byName.has(key)) byName.set(key, p);
  }
  const unique = Array.from(byName.values());
  console.log(`Unique remote products with images: ${unique.length}`);

  fs.mkdirSync(path.join(process.cwd(), "menu-data"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "sister-shop-products.json"),
    JSON.stringify(unique, null, 2)
  );

  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      imageUrl: true,
      barcode: true,
    },
  });

  // Only fill products that still lack custom photos
  const needing = products.filter(
    (p) => !p.imageUrl || !p.imageUrl.includes("/images/products/")
  );
  console.log(`Thilda products needing photos: ${needing.length}`);

  const used = new Set<string>();
  const mappings: {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    source: string;
    score: number;
    imageUrl: string;
  }[] = [];

  for (const remoteP of unique) {
    let best: (typeof needing)[0] | null = null;
    let bestScore = 0;
    for (const p of needing) {
      if (used.has(p.id)) continue;
      const s = scoreMatch(p.name, remoteP.name);
      if (s > bestScore) {
        bestScore = s;
        best = p;
      }
    }
    if (!best || bestScore < MIN_SCORE) continue;

    used.add(best.id);
    const ext =
      path.extname(new URL(remoteP.image).pathname).split("?")[0] || ".jpg";
    const rawPath = path.join(
      SRC,
      remoteP.source,
      `${slugify(remoteP.name).slice(0, 50)}${ext}`
    );

    try {
      if (!fs.existsSync(rawPath) || fs.statSync(rawPath).size < 800) {
        console.log(`Downloading [${remoteP.source}] ${remoteP.name}`);
        await downloadFile(remoteP.image, rawPath);
      }
      const imageUrl = await optimize(rawPath, slugify(best.slug || best.name));
      await prisma.product.update({
        where: { id: best.id },
        data: { imageUrl },
      });
      mappings.push({
        thildaId: best.id,
        thildaName: best.name,
        remoteName: remoteP.name,
        source: remoteP.source,
        score: bestScore,
        imageUrl,
      });
      console.log(
        `✓ ${best.name} ← [${remoteP.source}] ${remoteP.name} (${bestScore})`
      );
    } catch (e) {
      console.warn(`Failed ${remoteP.name}:`, (e as Error).message);
      used.delete(best.id);
    }
  }

  // Rebuild product-images.json from DB
  const rows = await prisma.product.findMany({
    where: { imageUrl: { contains: "/images/products/" } },
    select: { name: true, slug: true, imageUrl: true },
    orderBy: { name: "asc" },
  });
  fs.writeFileSync(MAP_JSON, JSON.stringify(rows, null, 2));
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "sister-shop-matches.json"),
    JSON.stringify(mappings, null, 2)
  );

  const bySource: Record<string, number> = {};
  for (const m of mappings) {
    bySource[m.source] = (bySource[m.source] || 0) + 1;
  }
  console.log(`\nMatched & published: ${mappings.length}`);
  console.log("By source:", bySource);
  console.log(`Total custom photos now: ${rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
