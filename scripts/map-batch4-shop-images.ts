/**
 * Fetch related product images from USA African grocery shops
 * and map onto Thilda products still missing custom photos.
 *
 * Run: npx tsx scripts/map-batch4-shop-images.ts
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
const MATCHES_JSON = path.join(process.cwd(), "menu-data", "batch4-shop-matches.json");
const CATALOG_JSON = path.join(process.cwd(), "menu-data", "batch4-shop-products.json");

const SKIP =
  /hair\s*care|shampoo|conditioner|braid|wig|weave|ponytail|leave-?in|scalp|cantu|ors\b|difeel|creme of nature|african pride|candle|rum\b|alcohol|beer\b|wine\b|bb\s*\d|best before|gift\s*box|balm\b|serum|body\s*scrub|pomade|soap\b|jersey|dvd|movie|apparel|t-shirt|tshirt|skincare|carotone|dudu osun|virgin hair|fertilizer|net sponge|gardening seed|biltong|droewors/i;

const MIN_SCORE = 84;

type RemoteProduct = {
  name: string;
  image: string;
  source: string;
  link?: string;
};

const SHOPIFY_SITES = [
  { base: "https://africanmarketonline.com", source: "africanmarket" },
  { base: "https://www.erafricanonlinestore.com", source: "erafrican" },
  { base: "https://africandelightstore.com", source: "africandelight" },
  { base: "https://www.osiafrik.com", source: "osiafrik" },
  { base: "https://auberginefoods.com", source: "aubergine" },
  { base: "https://dutchys.com", source: "dutchys" },
  { base: "https://www.mamajonesafrica.com", source: "mamajones" },
  { base: "https://www.nigerianstore.com", source: "nigerianstore" },
];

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
    "HOME", "FROM", "EACH", "RANGE", "PRODUCT", "ITEMS", "ITEM",
    "FROZEN", "CUT", "UNCUT", "BONELESS", "OZ", "LB", "LBS", "BREAK",
    "STOP", "AUTHENTIC", "NATURAL", "WHOLE", "GROUND", "ONLINE",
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
    if (Math.min(a.length, b.length) >= 8) return 92;
  }

  // Hard mismatches
  if (/PRAWN|SHRIMP/.test(a) && /CHICKEN|TURKEY|BEEF|GOAT|HEN/.test(b)) return 0;
  if (/CHICKEN|TURKEY|HEN/.test(a) && /PRAWN|SHRIMP/.test(b)) return 0;
  if (/HOT PEPPER/.test(a) && /WHITE PEPPER/.test(b)) return 0;
  if (/WHITE PEPPER/.test(a) && /HOT PEPPER/.test(b)) return 0;
  if (/GROUND HOT PEPPER|GROUND PEPPER/.test(a) && /FRESH HOT PEPPER|FRESH PEPPER/.test(b))
    return 0;
  if (/^TOMATOES$/.test(a) && /PLUM|TIN|CAN|CHOPPED|PEELED|PUREE|PASTE/.test(b))
    return 0;
  if (/TUSK/.test(a) && /STOCK/.test(b) && !/TUSK/.test(b)) return 0;
  if (/COCK FLAVOURED|COCK FLAVOUR/.test(a) && /JERK|LAMB/.test(b)) return 0;
  if (/CHOW MEIN/.test(a) && /CHOW CHOW|CHAYOTE|LAMB/.test(b)) return 0;
  if (/OFADA/.test(b) && /EASYCOOK|EASYCOOCK/.test(a) && !/OFADA/.test(a)) return 0;
  if (/UNCUT/.test(a) && /CUT/.test(b) && !/UNCUT/.test(b)) return 0;
  if (/DRIED /.test(a) && /FROZEN /.test(b) && !/DRIED/.test(b)) {
    // allow scent leaf / nchanwu style synonyms below via token hit
  }
  if (/PALM OIL|ZOMI/.test(a) && /PALM CREAM|SAUCE GRAINE|CREAM/.test(b) && !/OIL|ZOMI/.test(b))
    return 0;
  if (/VEGETABLE OIL/.test(a) && /PALM OIL|COCONUT OIL/.test(b)) return 0;
  if (/PEPPER CHICKEN NOODLES/.test(a) && /ONION CHICKEN|CHICKEN FLAVOU?R/.test(b) && !/PEPPER/.test(b))
    return 0;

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
    "MILO", "MALTINA", "MALTA", "GUINNESS", "PEAK", "NIDO", "GEISHA", "GINO",
    "KNORR", "CHECKERS", "OVALTINE", "AYOOLA", "SEMOVITA", "TILDA", "PEACOCK",
    "GOLDEN", "MORN", "PALM", "GARRI", "GARI", "IJEBU", "PLANTAIN", "YAM",
    "STOCKFISH", "CATFISH", "HAKE", "BONGA", "GRACE", "MAGGI", "EGUSI",
    "OGBONO", "CRAYFISH", "FUFU", "POUNDO", "CERELAC", "BLUEBAND", "IWISA",
    "INDOMIE", "ZOMI", "SHITO", "IRU", "UGWU", "OKRA", "TATASE", "SCOTCH",
    "BONNET", "COCONUT", "BEANS", "OLOYIN", "HONEY", "SEMOLINA", "CUSTARD",
    "DERICA", "BANGA", "SIMBA", "BOURNVITA", "FAYROUZ", "CASERA", "OGIRI",
    "ABACHA", "MACKEREL", "TILAPIA", "COWFOOT", "NESTLE", "SUYA", "ACHI",
    "EHURU", "UDA", "BANKU", "TITUS", "EXETER", "RIBENA", "ROYCO", "ONGA",
  ];
  const sharedBrand = brands.filter((br) => a.includes(br) && b.includes(br));
  if (sharedBrand.length >= 2 && hit >= 2)
    return Math.min(93, 64 + sharedBrand.length * 8 + hit * 4);
  if (sharedBrand.length >= 1 && hit >= 3)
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
          Accept: "application/json,*/*",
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

async function main() {
  console.log("Fetching batch-4 catalogs...");
  const remote: RemoteProduct[] = [];

  for (const site of SHOPIFY_SITES) {
    try {
      const items = await fetchShopify(site.base, site.source);
      console.log(`  ${site.source}: ${items.length}`);
      remote.push(...items);
    } catch (e) {
      console.warn(`${site.source} failed`, e);
    }
  }

  const byName = new Map<string, RemoteProduct>();
  for (const p of remote) {
    const key = normalize(p.name);
    if (!byName.has(key)) byName.set(key, p);
  }
  const unique = Array.from(byName.values());
  console.log(`Unique remote products: ${unique.length}`);
  fs.mkdirSync(path.join(process.cwd(), "menu-data"), { recursive: true });
  fs.writeFileSync(CATALOG_JSON, JSON.stringify(unique, null, 2));

  const products = await prisma.product.findMany({
    select: { id: true, name: true, slug: true, imageUrl: true },
  });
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

  for (const p of needing) {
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
    const imgUrl = preferLargeImage(best.image);
    const ext = path.extname(new URL(imgUrl).pathname).split("?")[0] || ".jpg";
    const rawPath = path.join(
      SRC,
      best.source,
      `${slugify(best.name).slice(0, 50)}${ext}`
    );

    try {
      if (!fs.existsSync(rawPath) || fs.statSync(rawPath).size < 800) {
        console.log(`Downloading [${best.source}] ${best.name}`);
        await downloadFile(imgUrl, rawPath);
      }
      const imageUrl = await optimize(rawPath, slugify(p.slug || p.name));
      await prisma.product.update({
        where: { id: p.id },
        data: { imageUrl },
      });
      mappings.push({
        thildaId: p.id,
        thildaName: p.name,
        remoteName: best.name,
        source: best.source,
        score: bestScore,
        imageUrl,
      });
      console.log(`✓ ${p.name} ← [${best.source}] ${best.name} (${bestScore})`);
    } catch (e) {
      console.warn(`Failed ${best.name}:`, (e as Error).message);
      usedRemote.delete(normalize(best.name));
    }
  }

  const rows = await prisma.product.findMany({
    where: { imageUrl: { contains: "/images/products/" } },
    select: { name: true, slug: true, imageUrl: true },
    orderBy: { name: "asc" },
  });
  fs.writeFileSync(MAP_JSON, JSON.stringify(rows, null, 2));
  fs.writeFileSync(MATCHES_JSON, JSON.stringify(mappings, null, 2));

  const bySource: Record<string, number> = {};
  for (const m of mappings) bySource[m.source] = (bySource[m.source] || 0) + 1;
  console.log(`\nMatched & published: ${mappings.length}`);
  console.log("By source:", bySource);
  console.log(`Total custom photos now: ${rows.length}`);
  console.log(`Still need: ${products.length - rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
