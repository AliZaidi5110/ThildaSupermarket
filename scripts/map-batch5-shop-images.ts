/**
 * Fetch related product images from YorubaFoods + 4 Continents Stores
 * and map onto Thilda products still missing custom photos.
 *
 * Run: npx tsx scripts/map-batch5-shop-images.ts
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
const MATCHES_JSON = path.join(process.cwd(), "menu-data", "batch5-shop-matches.json");
const CATALOG_JSON = path.join(process.cwd(), "menu-data", "batch5-shop-products.json");

const SKIP =
  /hair\s*care|shampoo|conditioner|braid|wig|weave|ponytail|leave-?in|scalp|cantu|balm\b|serum|soap\b|candle|rum\b|alcohol|beer\b|wine\b|bitter|heineken|orijin|odogwu|alomo|dettol|toothbrush|whot|card game|carrier bag|mortar|pestle|gift card|bb\s*\d/i;

const MIN_SCORE = 86;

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
    "TROPICAL", "SUN", "APPROX", "FRESH", "PRE", "ORDER", "WAS",
    "PIECES", "SINGLE", "COMBO", "HALF",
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
    if (Math.min(a.length, b.length) >= 8) return 93;
  }

  if (/PRAWN|SHRIMP/.test(a) && /CHICKEN|TURKEY|BEEF|GOAT|HEN/.test(b)) return 0;
  if (/CHICKEN|TURKEY|HEN/.test(a) && /PRAWN|SHRIMP/.test(b)) return 0;
  if (/HOT PEPPER/.test(a) && /WHITE PEPPER/.test(b)) return 0;
  if (/GROUND HOT PEPPER|GROUND PEPPER/.test(a) && /FRESH HOT PEPPER|FRESH PEPPER/.test(b))
    return 0;
  if (/^TOMATOES$/.test(a) && /PLUM|TIN|CAN|CHOPPED|PEELED|PUREE|PASTE|SHITO/.test(b))
    return 0;
  if (/COCONUT OIL/.test(a) && /COCONUT CREAM|COCONUT MILK/.test(b)) return 0;
  if (/VEGETABLE OIL/.test(a) && /PALM OIL|COCONUT OIL/.test(b)) return 0;
  if (/PALM OIL|ZOMI/.test(a) && /PALM CREAM|SAUCE GRAINE/.test(b)) return 0;
  if (/COCOYAM/.test(a) && /FLOUR|FUFU|POWDER/.test(b) && !/FLOUR|FUFU/.test(a)) return 0;
  if (/PEPPER CHICKEN NOODLES/.test(a) && /ONION CHICKEN/.test(b)) return 0;
  if (/Y PAP|YELLOW PAP/.test(a) && /WHITE PAP|PAP - WHITE/.test(b)) return 0;
  if (/WHOLE CRAY/.test(a) && /GROUND|GROUNDED/.test(b)) return 0;
  if (/CAT FISH|CATFISH/.test(a) && /KINI/.test(b)) return 0;
  if (/TATASHE|BELL/.test(a) && /BELL PEPPER/.test(b) && /TATASHE/.test(a)) return 0;

  const at = new Set(significantTokens(thilda));
  const bt = significantTokens(remote);
  if (!bt.length || !at.size) return 0;
  const hit = bt.filter((t) => at.has(t)).length;
  const ratio = hit / Math.max(bt.length, 1);
  const brandHit = bt[0] && at.has(bt[0]) ? 12 : 0;
  if (ratio >= 0.8 && hit >= 2)
    return Math.min(99, Math.round(74 + ratio * 20 + brandHit));
  if (ratio >= 0.65 && hit >= 2)
    return Math.min(94, Math.round(68 + ratio * 20 + brandHit));

  const brands = [
    "MILO", "MALTINA", "PEAK", "NIDO", "GEISHA", "GINO", "KNORR", "CHECKERS",
    "OVALTINE", "AYOOLA", "SEMOVITA", "TILDA", "PEACOCK", "GOLDEN", "MORN",
    "GARRI", "GARI", "IJEBU", "PLANTAIN", "YAM", "STOCKFISH", "CATFISH",
    "BONGA", "GRACE", "MAGGI", "EGUSI", "OGBONO", "CRAYFISH", "FUFU", "POUNDO",
    "CERELAC", "BLUEBAND", "IWISA", "INDOMIE", "ZOMI", "SHITO", "IRU", "UGWU",
    "OKRA", "TATASE", "SCOTCH", "BONNET", "COCONUT", "OLOYIN", "SEMOLINA",
    "CUSTARD", "DERICA", "BANGA", "SIMBA", "BOURNVITA", "FAYROUZ", "CASERA",
    "OGIRI", "ABACHA", "MACKEREL", "TILAPIA", "COWFOOT", "NESTLE", "SUYA",
    "ACHI", "EHURU", "UDA", "TITUS", "EXETER", "RIBENA", "ONGA", "NSALA",
    "PUNA", "LAFUN", "SEMOVITA", "SPICITY",
  ];
  const sharedBrand = brands.filter((br) => a.includes(br) && b.includes(br));
  if (sharedBrand.length >= 2 && hit >= 2)
    return Math.min(94, 66 + sharedBrand.length * 8 + hit * 4);
  if (sharedBrand.length >= 1 && hit >= 2)
    return Math.min(90, 60 + sharedBrand.length * 6 + hit * 5);
  return Math.round(ratio * 50);
}

function httpGet(url: string): Promise<{ status: number; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https") ? https : http;
    const agent = url.startsWith("https")
      ? new https.Agent({ rejectUnauthorized: false })
      : undefined;
    const req = lib.get(
      url,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
          Accept: "*/*",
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
          const next = res.headers.location.startsWith("http")
            ? res.headers.location
            : new URL(res.headers.location, url).toString();
          httpGet(next).then(resolve, reject);
          return;
        }
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks) })
        );
      }
    );
    req.setTimeout(90000, () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

async function downloadFile(url: string, dest: string) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const { status, body } = await httpGet(url);
  if (status !== 200 || body.length < 500) throw new Error(`HTTP ${status} ${url}`);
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

function preferLargeImage(url: string) {
  return url
    .replace(/&amp;/g, "&")
    .replace(/_\d+x\d+(\.\w+)(\?.*)?$/, "$1$2")
    .replace(/-\d+x\d+(\.\w+)(\?.*)?$/, "$1$2");
}

async function fetchShopify(base: string, source: string): Promise<RemoteProduct[]> {
  const out: RemoteProduct[] = [];
  for (let page = 1; page <= 40; page++) {
    const url = `${base}/products.json?limit=250&page=${page}`;
    console.log(`  Shopify ${source} page ${page}`);
    try {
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
    } catch (e) {
      console.warn(`  ${source} fail:`, (e as Error).message);
      break;
    }
  }
  return out;
}

async function fetchYorubaFoods(): Promise<RemoteProduct[]> {
  console.log("  Scraping YorubaFoods categories...");
  const home = await httpGet("https://www.yorubafoods.co.uk/");
  const html = home.body.toString("utf8");
  const cats = Array.from(
    new Set(
      Array.from(html.matchAll(/category=([a-z0-9\-]+)/g)).map((m) => m[1])
    )
  );
  console.log(`  categories: ${cats.length}`);
  const out: RemoteProduct[] = [];
  const seen = new Set<string>();

  for (const cat of cats) {
    try {
      const { status, body } = await httpGet(
        `https://www.yorubafoods.co.uk/products.php?category=${cat}`
      );
      if (status !== 200) continue;
      const page = body.toString("utf8");
      const re =
        /product\.php\?slug=([a-z0-9\-]+)[\s\S]{0,400}?uploads\/(prod_[a-z0-9_]+\.(?:jpg|jpeg|png|webp))[\s\S]{0,400}?alt="([^"]+)"|uploads\/(prod_[a-z0-9_]+\.(?:jpg|jpeg|png|webp))"[\s\S]{0,120}?alt="([^"]+)"[\s\S]{0,400}?product\.php\?slug=([a-z0-9\-]+)/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(page))) {
        const slug = m[1] || m[6];
        const file = m[2] || m[4];
        const alt = (m[3] || m[5] || "").trim();
        if (!slug || !file || !alt || SKIP.test(alt)) continue;
        const key = normalize(alt);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          name: alt,
          image: `https://www.yorubafoods.co.uk/uploads/${file}`,
          source: "yorubafoods",
          link: `https://www.yorubafoods.co.uk/product.php?slug=${slug}`,
        });
      }
      // also match simpler alt-before pattern used on cards
      const re2 =
        /<a href="https:\/\/www\.yorubafoods\.co\.uk\/product\.php\?slug=([a-z0-9\-]+)"\s*>\s*<img src="https:\/\/www\.yorubafoods\.co\.uk\/uploads\/(prod_[^"]+)"\s+alt="([^"]+)"/gi;
      while ((m = re2.exec(page))) {
        const [, slug, file, alt] = m;
        if (!alt || SKIP.test(alt)) continue;
        const key = normalize(alt);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          name: alt.trim(),
          image: `https://www.yorubafoods.co.uk/uploads/${file}`,
          source: "yorubafoods",
          link: `https://www.yorubafoods.co.uk/product.php?slug=${slug}`,
        });
      }
    } catch (e) {
      console.warn(`  category ${cat} fail:`, (e as Error).message);
    }
  }
  return out;
}

const BRAND_RULES: { thilda: RegExp; remote: RegExp }[] = [
  { thilda: /^PEAK/i, remote: /peak.*(milk|powder)/i },
  { thilda: /KNORR/i, remote: /knorr/i },
  { thilda: /YELLOW GARI|Y GARI|TS GARI/i, remote: /yellow gari/i },
  { thilda: /OLOYIN/i, remote: /oloyin|honey beans/i },
  { thilda: /PUNA YAM|NEW YAM/i, remote: /puna yam/i },
  { thilda: /INDOMIE|ONION CHICKEN NOODLES/i, remote: /indomie|onion chicken/i },
  { thilda: /GINO PEPPER/i, remote: /gino pepper(?!ed chicken)/i },
  { thilda: /TILDA/i, remote: /tilda/i },
  { thilda: /DE RICA/i, remote: /de rica/i },
  { thilda: /PLANTAIN/i, remote: /yellow plantain|green plantain|plantain \(3/i },
  { thilda: /NSALA/i, remote: /nsala/i },
  { thilda: /ONGA/i, remote: /onga/i },
  { thilda: /SEMOVITA/i, remote: /semovita/i },
  { thilda: /GOLDEN MORN/i, remote: /golden morn/i },
  { thilda: /MILO/i, remote: /\bmilo\b/i },
];

async function withDbRetry<T>(fn: () => Promise<T>, attempts = 5): Promise<T> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      console.warn(`DB attempt ${i}/${attempts} failed:`, (e as Error).message);
      await new Promise((r) => setTimeout(r, 3000 * i));
    }
  }
  throw last;
}

async function main() {
  console.log("Fetching batch-5 catalogs...");
  let unique: RemoteProduct[] = [];

  if (fs.existsSync(CATALOG_JSON) && process.env.BATCH5_REFETCH !== "1") {
    unique = JSON.parse(fs.readFileSync(CATALOG_JSON, "utf8")) as RemoteProduct[];
    console.log(`Loaded cached catalog: ${unique.length}`);
  } else {
    const remote: RemoteProduct[] = [];
    try {
      const items = await fetchShopify(
        "https://www.4continentsstores.com",
        "4continents"
      );
      console.log(`  4continents: ${items.length}`);
      remote.push(...items);
    } catch (e) {
      console.warn("4continents failed", e);
    }

    try {
      const items = await fetchYorubaFoods();
      console.log(`  yorubafoods: ${items.length}`);
      remote.push(...items);
    } catch (e) {
      console.warn("yorubafoods failed", e);
    }

    const byName = new Map<string, RemoteProduct>();
    for (const p of remote) {
      const key = normalize(p.name);
      if (!byName.has(key)) byName.set(key, p);
    }
    unique = Array.from(byName.values());
    fs.mkdirSync(path.join(process.cwd(), "menu-data"), { recursive: true });
    fs.writeFileSync(CATALOG_JSON, JSON.stringify(unique, null, 2));
  }
  console.log(`Unique remote products: ${unique.length}`);

  const products = await withDbRetry(() =>
    prisma.product.findMany({
      select: { id: true, name: true, slug: true, imageUrl: true },
    })
  );
  const needing = products.filter(
    (p) => !p.imageUrl || !p.imageUrl.includes("/images/products/")
  );
  console.log(`Thilda needing photos: ${needing.length}`);

  const usedRemote = new Set<string>();
  const mappings: {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    source: string;
    score: number;
    imageUrl: string;
  }[] = [];

  // Brand-rule pass first
  for (const p of needing) {
    const rule = BRAND_RULES.find((r) => r.thilda.test(p.name));
    if (!rule) continue;
    const remoteP = unique.find(
      (c) => rule.remote.test(c.name) && !usedRemote.has(normalize(c.name))
    );
    if (!remoteP) continue;
    usedRemote.add(normalize(remoteP.name));
    await publish(p, remoteP, 96, mappings);
  }

  // Fuzzy pass for remaining
  const stillNeeding = needing.filter(
    (p) => !mappings.some((m) => m.thildaId === p.id)
  );
  for (const p of stillNeeding) {
    let best: RemoteProduct | null = null;
    let bestScore = 0;
    for (const remoteP of unique) {
      const key = normalize(remoteP.name);
      if (usedRemote.has(key)) continue;
      const s = scoreMatch(p.name, remoteP.name);
      if (s > bestScore) {
        bestScore = s;
        best = remoteP;
      }
    }
    if (!best || bestScore < MIN_SCORE) continue;
    usedRemote.add(normalize(best.name));
    await publish(p, best, bestScore, mappings);
  }

  const rows = await withDbRetry(() =>
    prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    })
  );
  fs.writeFileSync(MAP_JSON, JSON.stringify(rows, null, 2));
  fs.writeFileSync(MATCHES_JSON, JSON.stringify(mappings, null, 2));

  const bySource: Record<string, number> = {};
  for (const m of mappings) bySource[m.source] = (bySource[m.source] || 0) + 1;
  console.log(`\nMatched & published: ${mappings.length}`);
  console.log("By source:", bySource);
  console.log(`Total custom photos now: ${rows.length}`);
  console.log(`Still need: ${products.length - rows.length}`);
}

async function publish(
  p: { id: string; name: string; slug: string | null },
  remoteP: RemoteProduct,
  score: number,
  mappings: {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    source: string;
    score: number;
    imageUrl: string;
  }[]
) {
  const imgUrl = preferLargeImage(remoteP.image);
  const ext = path.extname(new URL(imgUrl).pathname).split("?")[0] || ".jpg";
  const rawPath = path.join(
    SRC,
    remoteP.source,
    `${slugify(remoteP.name).slice(0, 50)}${ext}`
  );
  try {
    if (!fs.existsSync(rawPath) || fs.statSync(rawPath).size < 800) {
      console.log(`Downloading [${remoteP.source}] ${remoteP.name}`);
      await downloadFile(imgUrl, rawPath);
    }
    const imageUrl = await optimize(rawPath, slugify(p.slug || p.name));
    await withDbRetry(() =>
      prisma.product.update({
        where: { id: p.id },
        data: { imageUrl },
      })
    );
    mappings.push({
      thildaId: p.id,
      thildaName: p.name,
      remoteName: remoteP.name,
      source: remoteP.source,
      score,
      imageUrl,
    });
    console.log(`✓ ${p.name} ← [${remoteP.source}] ${remoteP.name} (${score})`);
  } catch (e) {
    console.warn(`Failed ${remoteP.name}:`, (e as Error).message);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
