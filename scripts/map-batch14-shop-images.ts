/**
 * Batch 14: new specialty shops from latest URL lists.
 * Run: $env:BATCH14_REFETCH='1'; npx tsx scripts/map-batch14-shop-images.ts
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
const MATCHES_JSON = path.join(process.cwd(), "menu-data", "batch14-shop-matches.json");
const CATALOG_JSON = path.join(process.cwd(), "menu-data", "batch14-shop-products.json");

const SKIP =
  /hair\s*care|shampoo|conditioner|braid|wig|weave|ponytail|leave-?in|scalp|cantu|balm\b|serum|soap\b|candle|rum\b|alcohol|beer\b|wine\b|bb\s*\d|gift|hamper|ebook|cookbook|clothing|apparel|care package|shipping only/i;

const MIN_SCORE = 90;

type RemoteProduct = { name: string; image: string; source: string; link?: string };

const WOO_SITES = [
  { base: "https://www.africanpantry.com", source: "africanpantry" },
  { base: "https://www.africanheritagemarket.com", source: "heritage" },
  { base: "https://www.africanfreshmarket.com", source: "freshmarket" },
  { base: "https://gittofoods.com", source: "gitto" },
  { base: "https://cozemexpress.co.uk", source: "cozem" },
  { base: "https://trulyafrican.co.uk", source: "trulyafrican" },
  { base: "https://yourownafricanstore.com", source: "yourown" },
  { base: "https://diasporamarketplace.com", source: "diasporampl" },
  { base: "https://caribbeanmarket.com", source: "caribbeanmkt" },
  { base: "https://nigerianmarket.com", source: "nigerianmkt" },
  { base: "https://naijamarket.com", source: "naijamkt" },
];

const SHOPIFY_SITES = [
  { base: "https://www.arinka.ca", source: "arinka" },
  { base: "https://afrocaribbeanfoodstore.myshopify.com", source: "afrocaribfs" },
  { base: "https://www.mychopchop.ca", source: "mychopchop" },
  { base: "https://africanfoodshop.com", source: "africanfoodshop" },
  { base: "https://www.africanfoodsupermarket.com", source: "afoodsuper" },
  { base: "https://www.africansuperstore.com", source: "asuperstore" },
  { base: "https://www.africangroceryonline.com", source: "africangrocery" },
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
    "PACKAGE", "PREMIUM", "QUALITY", "IN", "FOR", "WITH", "PCS", "PER",
    "KG", "G", "ML", "LTR", "L", "SIZE", "BIG", "SMALL", "MEDIUM",
    "ORIGINAL", "CLASSIC", "INSTANT", "FINEST", "AFRICA", "AFRICAS",
    "TROPICAL", "SUN", "FRESH", "OZ", "LB", "AUTHENTIC", "NATURAL",
  ]);
  return normalize(s)
    .split(" ")
    .filter((t) => t.length > 1 && !stop.has(t) && !/^\d+$/.test(t));
}

function scoreMatch(thilda: string, remote: string): number {
  const a = normalize(thilda);
  const b = normalize(remote);
  if (/POWDER/.test(b) && !/POWDER|PUREE|PASTE|SEASON/.test(a) && /ONION|GINGER|TOMATO|AVOCADO/.test(a))
    return 0;
  if (/OIL/.test(b) && /FRUIT|AVOCADO|PEAR/.test(a) && !/OIL/.test(a)) return 0;
  if (/VINEGAR|CALPOL|PARACETAMOL|NOODLE|CURRY MIX/.test(b) && !/VINEGAR|NOODLE|CURRY/.test(a))
    return 0;
  if (/TURKEY/.test(b) && /HEN|CHICKEN/.test(a)) return 0;
  if (/COCONUT GARRI|COCONUT GARI/.test(b) && !/COCONUT/.test(a)) return 0;
  if (a === b) return 100;
  if (a.includes(b) || b.includes(a)) {
    if (Math.min(a.length, b.length) >= 8) return 94;
  }
  const at = new Set(significantTokens(thilda));
  const bt = significantTokens(remote);
  if (!bt.length || !at.size) return 0;
  const hit = bt.filter((t) => at.has(t)).length;
  const ratio = hit / Math.max(bt.length, 1);
  if (ratio >= 0.8 && hit >= 2) return Math.min(99, Math.round(76 + ratio * 18));
  if (ratio >= 0.7 && hit >= 2) return Math.min(95, Math.round(70 + ratio * 18));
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
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const next = res.headers.location.startsWith("http")
            ? res.headers.location
            : new URL(res.headers.location, url).toString();
          httpGet(next).then(resolve, reject);
          return;
        }
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks) }));
      },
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
    .webp({ quality: 82, effort: 5 })
    .toFile(path.join(FULL, `${slug}-800.webp`));
  await sharp(srcFile)
    .rotate()
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 76, effort: 5 })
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
  for (let page = 1; page <= 20; page++) {
    console.log(`  Shopify ${source} page ${page}`);
    try {
      const { status, body } = await httpGet(`${base}/products.json?limit=250&page=${page}`);
      if (status !== 200) break;
      const json = JSON.parse(body.toString("utf8")) as {
        products?: { title: string; handle: string; images?: { src: string }[]; image?: { src: string } }[];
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
  for (let page = 1; page <= 20; page++) {
    console.log(`  Woo ${source} page ${page}`);
    try {
      const { status, body } = await httpGet(
        `${base}/wp-json/wc/store/v1/products?per_page=100&page=${page}`,
      );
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
        out.push({ name, image: preferLargeImage(img), source, link: p.permalink });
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
  { thilda: /COCACOLA|COCA.?COLA/i, remote: /^coca.?cola|coca.?cola (classic|original|can|bottle)/i },
  { thilda: /TILDA ECOOK|TILDA RICE/i, remote: /tilda.*(easy.?cook|long.?grain|pure basmati)(?!.*peri|chilli|pilau|microwave)/i },
  { thilda: /BEVELINI/i, remote: /bevelini.*(pasta|spaghetti|penne|macaroni)/i },
  { thilda: /RS TOMATO PUREE/i, remote: /tomato puree|tomato paste/i },
  { thilda: /TOMO PLUM|HALF TOMATO/i, remote: /fresh.*(tomato|plum)|plum tomato(?! paste)/i },
  { thilda: /AF G PRAWN/i, remote: /ground prawn|prawn.*ground/i },
  { thilda: /MIL PEALED|PEELED.*PRAWN/i, remote: /peeled.*prawn|prawn.*peeled|cooked prawn/i },
  { thilda: /OCEANXPRESS PRAWN|^PRAWN$/i, remote: /\bprawns?\b(?! curry|mix|cracker)/i },
  { thilda: /FUFU PACK/i, remote: /fufu pack|ready.?made fufu|pounded yam fufu/i },
  { thilda: /^G GARI$|^GARI$/i, remote: /^(?!.*coconut).*\b(gari|garri)\b/i },
  { thilda: /GOLDERN MORN|GOLDEN MORN/i, remote: /golden morn/i },
  { thilda: /ONIONS/i, remote: /fresh onion|^onions?\b(?! powder)/i },
  { thilda: /Ginger/i, remote: /fresh ginger|^ginger\b(?! powder)/i },
  { thilda: /avocado|UBE PEAR/i, remote: /fresh avocado|^avocado\b(?! oil)/i },
  { thilda: /Smoke Hen Wings/i, remote: /hen wing|chicken wing|smoked.*wing/i },
  { thilda: /MACKEREL/i, remote: /mackerel/i },
  { thilda: /TL SUGAR/i, remote: /^(?!.*(calpol|free|paracetamol)).*\bsugar\b/i },
  { thilda: /TASTY CHICKEN/i, remote: /tasty.*(seasoning|flavour|flavor|chicken seasoning)/i },
  { thilda: /OGI YELL/i, remote: /yellow.*(ogi|pap|maize)|ogi.*yellow/i },
  { thilda: /THAI HOM MALI/i, remote: /hom mali|jasmine rice|thai fragrant/i },
  { thilda: /Accentric/i, remote: /accentric/i },
  { thilda: /DR EVERYDAY/i, remote: /everyday season/i },
  { thilda: /dutch pepper/i, remote: /dutch.*pepper/i },
  { thilda: /corn per one/i, remote: /\bcorn\b|maize cob|sweet corn/i },
  { thilda: /Half egg/i, remote: /\beggs?\b|egg tray|crate.*egg/i },
  { thilda: /O\.F BREAD|prestine bread/i, remote: /\bbread\b(?! fruit)/i },
  { thilda: /bayleaf/i, remote: /bay.?leaf/i },
  { thilda: /MOIMOI LEAF/i, remote: /moi.?moi.?leaf/i },
  { thilda: /cocoyam/i, remote: /cocoyam(?! flour)|\btaro\b/i },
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
  }[],
) {
  const imgUrl = preferLargeImage(remoteP.image);
  const ext = path.extname(new URL(imgUrl).pathname).split("?")[0] || ".jpg";
  const rawPath = path.join(SRC, remoteP.source, `${slugify(remoteP.name).slice(0, 50)}${ext}`);
  try {
    if (!fs.existsSync(rawPath) || fs.statSync(rawPath).size < 800) {
      console.log(`Downloading [${remoteP.source}] ${remoteP.name}`);
      await downloadFile(imgUrl, rawPath);
    }
    const imageUrl = await optimize(rawPath, slugify(p.slug || p.name));
    await withDbRetry(() =>
      prisma.product.update({ where: { id: p.id }, data: { imageUrl } }),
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
  console.log("Fetching batch-14 catalogs...");
  let unique: RemoteProduct[] = [];
  if (fs.existsSync(CATALOG_JSON) && process.env.BATCH14_REFETCH !== "1") {
    unique = JSON.parse(fs.readFileSync(CATALOG_JSON, "utf8"));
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
    const byName = new Map<string, RemoteProduct>();
    for (const p of remote) {
      const key = `${normalize(p.name)}|${p.source}`;
      if (!byName.has(key)) byName.set(key, p);
    }
    unique = Array.from(byName.values());
    fs.writeFileSync(CATALOG_JSON, JSON.stringify(unique, null, 2));
  }
  console.log(`Unique remote products: ${unique.length}`);

  const products = await withDbRetry(() =>
    prisma.product.findMany({ select: { id: true, name: true, slug: true, imageUrl: true } }),
  );
  const needing = products.filter(
    (p) => !p.imageUrl || !p.imageUrl.includes("/images/products/"),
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
      (c) => rule.remote.test(c.name) && !usedRemote.has(normalize(c.name)),
    );
    if (!remoteP) continue;
    usedRemote.add(normalize(remoteP.name));
    await publish(p, remoteP, 96, mappings);
  }

  for (const p of needing.filter((x) => !mappings.some((m) => m.thildaId === x.id))) {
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
    }),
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
