/**
 * Fetch related product images from Caribbean grocery shops
 * for Thilda products still missing custom photos.
 *
 * Run: npx tsx scripts/map-batch7-shop-images.ts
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
const MATCHES_JSON = path.join(process.cwd(), "menu-data", "batch7-shop-matches.json");
const CATALOG_JSON = path.join(process.cwd(), "menu-data", "batch7-shop-products.json");

const SKIP =
  /hair\s*care|shampoo|conditioner|braid|wig|weave|ponytail|leave-?in|scalp|cantu|balm\b|serum|soap\b|candle|rum\b|alcohol|beer\b|wine\b|bitters|glacial|limacol|castor oil|jbco|herbal tea|3 ballerina|bb\s*\d|gift|hamper|wellness|detox|tonic|ointment|clothing|ebook|vegan delights cookbook/i;

const MIN_SCORE = 88;

type RemoteProduct = {
  name: string;
  image: string;
  source: string;
  link?: string;
};

const WOO_SITES = [
  { base: "https://zionfoodsmart.com", source: "zion" },
  { base: "https://dennismarket.com", source: "dennis" },
];

const SHOPIFY_SITES = [
  { base: "https://sams24-7.com", source: "sams247" },
  { base: "https://www.windrushbay.com", source: "windrush" },
  { base: "https://caribbeanminimarkt.eu", source: "minimarkt" },
  { base: "https://caribbeanmarket.ca", source: "caribmarketca" },
  { base: "https://mojamafrocaribbeanonline.com", source: "mojam" },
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
    "CARIBBEAN", "JAMAICAN", "CHOICE", "BRAND",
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
    if (Math.min(a.length, b.length) >= 8) return 94;
  }

  if (/PRAWN|SHRIMP/.test(a) && /CHICKEN|TURKEY|BEEF|GOAT|HEN/.test(b)) return 0;
  if (/HOT PEPPER/.test(a) && /WHITE PEPPER/.test(b)) return 0;
  if (/WHITE PEPPER/.test(a) && /HOT PEPPER|CHILLI|CHILI/.test(b)) return 0;
  if (/^TOMATOES$/.test(a) && /PLUM|TIN|CAN|CHOPPED|PEELED|PUREE|PASTE/.test(b)) return 0;
  if (/COCONUT OIL/.test(a) && /COCONUT CREAM|COCONUT MILK|COCONUT WATER/.test(b)) return 0;
  if (/ECOOK|EASY ?COOK|LGRAIN|LONG GRAIN/.test(a) && /BASMATI|SELLA/.test(b)) return 0;
  if (/Y PAP|YELLOW PAP/.test(a) && /WHITE PAP|PAP WHITE/.test(b)) return 0;
  if (/NOODLE/.test(a) && /SOUP/.test(b) && !/NOODLE/.test(b)) return 0;
  if (/COCK FLAVOURED|COCK FLAVOUR/.test(a) && /JERK/.test(b)) return 0;
  if (/PEPPER CHICKEN NOODLES/.test(a) && /ONION CHICKEN/.test(b)) return 0;
  if (/CINNAMON SUGAR/.test(a) && /^CINNAMON$/.test(b)) return 0;

  const at = new Set(significantTokens(thilda));
  const bt = significantTokens(remote);
  if (!bt.length || !at.size) return 0;
  const hit = bt.filter((t) => at.has(t)).length;
  const ratio = hit / Math.max(bt.length, 1);
  const brandHit = bt[0] && at.has(bt[0]) ? 12 : 0;
  if (ratio >= 0.8 && hit >= 2)
    return Math.min(99, Math.round(76 + ratio * 18 + brandHit));
  if (ratio >= 0.7 && hit >= 2)
    return Math.min(95, Math.round(70 + ratio * 18 + brandHit));

  const brands = [
    "MILO", "MALTINA", "PEAK", "NIDO", "GEISHA", "GINO", "KNORR", "CHECKERS",
    "SEMOVITA", "TILDA", "PEACOCK", "GOLDEN", "MORN", "GARRI", "GARI", "IJEBU",
    "PLANTAIN", "YAM", "STOCKFISH", "CATFISH", "BONGA", "GRACE", "MAGGI",
    "EGUSI", "OGBONO", "CRAYFISH", "FUFU", "POUNDO", "CERELAC", "BLUEBAND",
    "IWISA", "INDOMIE", "ZOMI", "SHITO", "IRU", "TATASE", "SCOTCH", "BONNET",
    "COCONUT", "OLOYIN", "CUSTARD", "DERICA", "BANGA", "BOURNVITA", "FAYROUZ",
    "CASERA", "MACKEREL", "TILAPIA", "COWFOOT", "NESTLE", "SUYA", "ACHI",
    "EHURU", "TITUS", "EXETER", "RIBENA", "ONGA", "JUMBO", "DUNN", "RIVER",
    "ACKEE", "CALLALOO", "SORREL", "SALTFISH", "JERK", "LASCO", "EXCELSIOR",
    "WALKERSWOOD", "CHIEF", "BETAPAC", "D G", "DG", "VITA", "MALT", "SUPERMALT",
    "BROWNING", "GUNGO", "PIGEON", "HARD DOUGH", "SPICE BUN", "ABACHA",
  ];
  const sharedBrand = brands.filter((br) => a.includes(br) && b.includes(br));
  if (sharedBrand.length >= 2 && hit >= 2)
    return Math.min(95, 68 + sharedBrand.length * 8 + hit * 4);
  if (sharedBrand.length >= 1 && hit >= 2)
    return Math.min(91, 62 + sharedBrand.length * 6 + hit * 5);
  return Math.round(ratio * 48);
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

async function withDbRetry<T>(fn: () => Promise<T>, attempts = 6): Promise<T> {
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
  for (let page = 1; page <= 50; page++) {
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

async function fetchWooStore(base: string, source: string): Promise<RemoteProduct[]> {
  const out: RemoteProduct[] = [];
  for (let page = 1; page <= 30; page++) {
    const url = `${base}/wp-json/wc/store/v1/products?per_page=100&page=${page}`;
    console.log(`  Woo ${source} page ${page}`);
    try {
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
    } catch (e) {
      console.warn(`  ${source} fail:`, (e as Error).message);
      break;
    }
  }
  return out;
}

const BRAND_RULES: { thilda: RegExp; remote: RegExp }[] = [
  { thilda: /GRACE.*COCK|COCK FLAVOURED|TS COCK/i, remote: /grace cock flavou?red|cock flavou?red soup/i },
  { thilda: /GRACE.*CHICKEN NOODLE|GHANA NOODLE CHICKEN|CHICKEN NOODLE/i, remote: /grace chicken noodle/i },
  { thilda: /GRACE.*PUMPKIN|PUMPKIN SOUP/i, remote: /grace pumpkin soup/i },
  { thilda: /ACKEE/i, remote: /ackee/i },
  { thilda: /CALLALOO/i, remote: /callaloo/i },
  { thilda: /GUNGO|PIGEON PEA/i, remote: /gungo|pigeon pea/i },
  { thilda: /BROWNING/i, remote: /browning/i },
  { thilda: /JERK/i, remote: /jerk (seasoning|marinade|paste)/i },
  { thilda: /SALTFISH|SALT FISH/i, remote: /salt.?fish|saltfish/i },
  { thilda: /SORREL/i, remote: /sorrel/i },
  { thilda: /VITA MALT|SUPERMALT|MALTINA/i, remote: /vita malt|supermalt|maltina/i },
  { thilda: /LASCO/i, remote: /lasco/i },
  { thilda: /EXCELSIOR/i, remote: /excelsior/i },
  { thilda: /WALKERSWOOD/i, remote: /walkerswood/i },
  { thilda: /CHIEF.*CURRY|CHIEF/i, remote: /chief (curry|green seasoning|chicken)/i },
  { thilda: /SCOTCH BONNET/i, remote: /scotch bonnet/i },
  { thilda: /YELLOW YAM|PUNA YAM|WHITE YAM/i, remote: /yellow yam|puna|white yam/i },
  { thilda: /PLANTAIN(?! CHIB| CHIP| FUFU)/i, remote: /plantain(s)? x|green plantain|ripe plantain/i },
  { thilda: /IJEBU GARRI|GARRI IJEBU|10kg garri/i, remote: /ijebu garri/i },
  { thilda: /YELLOW GARI|Y GARI|AFRO PRIDE.*GARI/i, remote: /yellow garri|yellow gari/i },
  { thilda: /STOCKFISH|STOCK FISH/i, remote: /stockfish/i },
  { thilda: /EGUSI/i, remote: /egusi|melon seed/i },
  { thilda: /OGBONO/i, remote: /ogbono/i },
  { thilda: /ABACHA/i, remote: /abacha/i },
  { thilda: /PALM OIL|ZOMI|BANGA.*OIL/i, remote: /palm oil|banga palm oil|zomi/i },
  { thilda: /FUFU|POUNDO/i, remote: /plantain fufu|cassava fufu|poundo|mama.?s choice fufu/i },
  { thilda: /BOURNVITA/i, remote: /bournvita/i },
  { thilda: /CASERA|LACASERA/i, remote: /lacasera|la casera/i },
  { thilda: /MAGGI.*CRAY|CRAYFISH.*MAGGI/i, remote: /maggi crayfish/i },
  { thilda: /SUYA/i, remote: /suya/i },
  { thilda: /OKAZI|ERU|FUMBWA/i, remote: /okazi|eru|fumbwa/i },
  { thilda: /COCONUT MILK/i, remote: /coconut milk(?! powder)/i },
  { thilda: /COCONUT POWDER|COCONUT MILK POWDER/i, remote: /coconut milk powder/i },
  { thilda: /CHOW MEIN|CHOWMEIN/i, remote: /chowmein|chow mein|lo mein/i },
  { thilda: /CORNED.*MUTTON|GLOBE/i, remote: /corned mutton|globe/i },
];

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

async function main() {
  console.log("Fetching batch-7 catalogs...");
  let unique: RemoteProduct[] = [];

  if (fs.existsSync(CATALOG_JSON) && process.env.BATCH7_REFETCH !== "1") {
    unique = JSON.parse(fs.readFileSync(CATALOG_JSON, "utf8")) as RemoteProduct[];
    console.log(`Loaded cached catalog: ${unique.length}`);
  } else {
    const remote: RemoteProduct[] = [];
    for (const site of WOO_SITES) {
      try {
        const items = await fetchWooStore(site.base, site.source);
        console.log(`  ${site.source}: ${items.length}`);
        remote.push(...items);
      } catch (e) {
        console.warn(`${site.source} failed`, e);
      }
    }
    for (const site of SHOPIFY_SITES) {
      try {
        const items = await fetchShopify(site.base, site.source);
        console.log(`  ${site.source}: ${items.length}`);
        remote.push(...items);
      } catch (e) {
        console.warn(`${site.source} failed`, e);
      }
    }
    // Caribbean Store RSS (known working)
    try {
      console.log("  RSS caribbeanstore");
      const { status, body } = await httpGet(
        "https://caribbeanstore.co.uk/shop?format=feed"
      );
      if (status === 200) {
        const xml = body.toString("utf8");
        const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
        for (const item of items) {
          const titleM = item.match(/<title>([\s\S]*?)<\/title>/);
          const descM = item.match(/<description>([\s\S]*?)<\/description>/);
          if (!titleM || !descM) continue;
          const name = titleM[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim();
          const desc = descM[1].replace(/<!\[CDATA\[|\]\]>/g, "");
          const imgM = desc.match(/src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
          if (!name || !imgM || SKIP.test(name)) continue;
          remote.push({
            name,
            image: preferLargeImage(imgM[1].replace(/&amp;/g, "&")),
            source: "caribbeanstore",
          });
        }
        console.log(`  caribbeanstore: ${items.length}`);
      }
    } catch (e) {
      console.warn("caribbeanstore failed", e);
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

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
