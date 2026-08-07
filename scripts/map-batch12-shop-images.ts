/**
 * Fetch related product images from specialty African/Caribbean shops (batch 12).
 * Run: $env:BATCH12_REFETCH='1'; npx tsx scripts/map-batch12-shop-images.ts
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
const MATCHES_JSON = path.join(process.cwd(), "menu-data", "batch12-shop-matches.json");
const CATALOG_JSON = path.join(process.cwd(), "menu-data", "batch12-shop-products.json");

const SKIP =
  /hair\s*care|shampoo|conditioner|braid|wig|weave|ponytail|leave-?in|scalp|cantu|balm\b|serum|soap\b|candle|rum\b|alcohol|beer\b|wine\b|bb\s*\d|gift|hamper|ebook|cookbook|clothing|apparel|care package|shipping only/i;

const MIN_SCORE = 88;

type RemoteProduct = {
  name: string;
  image: string;
  source: string;
  link?: string;
};

/** Prefer NEW catalogs from the latest shop list */
const WOO_SITES = [
  { base: "https://ileoja.ca", source: "ileoja" },
  { base: "https://enatmerkato.com", source: "enatmerkato" },
  { base: "https://fremu.co.uk", source: "fremu" },
  { base: "https://ogbongeh.com", source: "ogbongeh" },
  { base: "https://www.4wayfoods.com", source: "fourway" },
  { base: "https://afrobasket.co.uk", source: "afrobasketuk" },
  { base: "https://africansupermarket.ca", source: "africansuperca" },
  { base: "https://jebfoods.com", source: "jebfoods" },
  { base: "https://geminifoods.co.uk", source: "gemini" },
  { base: "https://afrogrocery.com", source: "afrogrocery" },
  { base: "https://lagosgroceries.com", source: "lagosgroceries" },
  { base: "https://diasporafoods.com", source: "diasporafoods" },
  { base: "https://africanvillagemarket.com", source: "africavillage" },
  { base: "https://africanchoicemarket.com", source: "africchoice" },
  { base: "https://islandsun.com", source: "islandsun" },
];

const SHOPIFY_SITES = [
  { base: "https://www.surulerefoods.com", source: "surulere" },
  { base: "https://niyis.co.uk", source: "niyis" },
  { base: "https://shopafricausa.com", source: "shopafricausa" },
  { base: "https://www.nigerianstore.com", source: "nigerianstore" },
  { base: "https://originsfamilyfoods.com", source: "origins" },
  { base: "https://mysasun.com", source: "mysasun" },
  { base: "https://africanhut.com", source: "africanhut" },
  { base: "https://tropicalsunfoods.com", source: "tropicalsun" },
  { base: "https://africanmarketonline.com", source: "africanmarket" },
  { base: "https://freshtodommot.com", source: "freshtodommot" },
  { base: "https://jamaicancarepackages.com", source: "jamaicancare" },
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
    "OZ", "LB", "LBS", "AUTHENTIC", "NATURAL", "JAMAICAN", "CARIBBEAN",
  ]);
  return normalize(s)
    .split(" ")
    .filter((t) => t.length > 1 && !stop.has(t) && !/^\d+$/.test(t));
}

function scoreMatch(thilda: string, remote: string): number {
  const a = normalize(thilda);
  const b = normalize(remote);

  // Hard exclusions first (before includes shortcut)
  if (/^TS CHIPS$/i.test(thilda) || a === "TS CHIPS") return 0;
  if (/TOMATOES/.test(a) && /PEELED|PLUM|TIN|CANNED|KTC/.test(b)) return 0;
  if (/POWDERED MILK/.test(a) && /PEAK/.test(b) && /TROPICAL SUN/.test(a)) return 0;
  if (/TS HONEY|SQUEEZY HONEY/.test(a) && /CERELAC|CHIP|PLANTAIN/.test(b)) return 0;
  if (/SHAWA/.test(a) && (/FILLET/.test(b) || /SHAWARMA/.test(b))) return 0;
  if (/BITTER LEAVES/.test(a) && /25G|DRIED/.test(a) && /FROZEN|FRESH/.test(b)) return 0;
  if (/FUFU PACK/.test(a) && /PLANTAIN FUFU|INSTANT.*FUFU/.test(b)) return 0;
  if (/PRAWN|SHRIMP/.test(a) && /CHICKEN|TURKEY|BEEF|GOAT|HEN/.test(b)) return 0;
  if (/HOT PEPPER/.test(a) && /WHITE PEPPER/.test(b)) return 0;
  if (/WHITE PEPPER/.test(a) && /HOT PEPPER|CHILLI|CHILI/.test(b)) return 0;
  if (/GROUND HOT PEPPER|GROUND PEPPER/.test(a) && /FRESH HOT PEPPER|FRESH PEPPER/.test(b))
    return 0;
  if (/^TOMATOES$/.test(a) && /PLUM|TIN|CAN|CHOPPED|PEELED|PUREE|PASTE/.test(b)) return 0;
  if (/COCONUT OIL/.test(a) && /COCONUT CREAM|COCONUT MILK/.test(b)) return 0;
  if (/COCONUT FRUIT|FRESH COCONUT/.test(a) && /CREAM|MILK|OIL/.test(b)) return 0;
  if (/ECOOK|EASY ?COOK|LGRAIN|LONG GRAIN/.test(a) && /BASMATI|SELLA/.test(b)) return 0;
  if (/Y PAP|YELLOW PAP/.test(a) && /WHITE PAP|PAP WHITE/.test(b)) return 0;
  if (/NOODLE/.test(a) && /SOUP/.test(b) && !/NOODLE/.test(b)) return 0;
  if (/COCK FLAVOURED|COCK FLAVOUR/.test(a) && /JERK|SOUP/.test(b)) return 0;
  if (/PEPPER CHICKEN NOODLES/.test(a) && /ONION CHICKEN/.test(b)) return 0;
  if (/CHOW MEIN SEASONING/.test(a) && /LO MEIN|NOODLE/.test(b)) return 0;
  if (/GROUND OGBONO/.test(a) && /UNGROUNDED|WHOLE/.test(b)) return 0;
  if (/GROUND EGUSI|G EGUSI|JS GROUND EGUSI/.test(a) && /SOUP|SAVOURY|WHOLE EGUSI/.test(b))
    return 0;
  if (/FUFU PACK/.test(a) && /EFO RIRO|SAVOURY|COMES WITH|PLANTAIN FUFU/.test(b)) return 0;
  if (/TILAPIA/.test(a) && /SEASONING|SPICE/.test(b)) return 0;
  if (/SMOKE\s*DRY|SMOKED/.test(a) && /FROZEN/.test(b) && !/SMOKE|SMOKED|DRY/.test(b))
    return 0;
  if (/^CAT FISH$/.test(a) && /SMOKED/.test(b)) return 0;
  if (/COCOYAM/.test(a) && !/FLOUR|FUFU|POWDER/.test(a) && /FLOUR|FUFU|POWDER/.test(b))
    return 0;
  if (/BANANA CUSTARD/.test(a) && /VANILLA/.test(b)) return 0;
  if (/UGWU|UGU/.test(a) && /DEHYDRATED/.test(b) && !/DEHYDRAT|DRY|DRIED/.test(a)) return 0;

  if (a === b) return 100;
  if (a.includes(b) || b.includes(a)) {
    if (Math.min(a.length, b.length) >= 8) return 94;
  }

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
    "ABACHA", "OGIRI", "AYOOLA", "GRANDIOS", "SPICITY", "TROPICAL",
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
          resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks) }),
        );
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
  { thilda: /INDOMIE|ONION CHICKEN NOODLES|PEPPER CHICKEN NOODLES|GHANA NOODLE/i, remote: /indomie/i },
  { thilda: /MILO$/i, remote: /\bmilo\b(?! biscuit)/i },
  { thilda: /PEAK/i, remote: /peak.*(milk|powder)/i },
  { thilda: /NIDO/i, remote: /\bnido\b/i },
  { thilda: /GEISHA/i, remote: /geisha/i },
  { thilda: /GINOJOLLOF|GINO JOLLOF/i, remote: /gino.*jollof|jollof.*gino/i },
  { thilda: /GINO PEPPER/i, remote: /gino pepper(?!ed chicken tomato mix)|^gino pepper/i },
  { thilda: /KNORR/i, remote: /knorr/i },
  { thilda: /CHECKERS.*CUSTARD/i, remote: /checkers.*custard/i },
  { thilda: /BANANA CUSTARD/i, remote: /custard.*banana|banana.*custard/i },
  { thilda: /SEMOVITA/i, remote: /semovita/i },
  { thilda: /GOLDERN MORN|GOLDEN MORN/i, remote: /golden morn/i },
  { thilda: /CERELAC/i, remote: /cerelac/i },
  { thilda: /BOURN\s*VITA|BOURNVITA/i, remote: /bournvita|bourn.?vita/i },
  { thilda: /COCACOLA|COCA.?COLA/i, remote: /coca.?cola|\bcoke\b/i },
  { thilda: /MALTINA/i, remote: /maltina/i },
  { thilda: /CASERA|LACASERA/i, remote: /lacasera|la casera|casera/i },
  { thilda: /FAYROUZ|FAYROUS/i, remote: /fayrouz/i },
  { thilda: /DERICA|DE RICA|deric a/i, remote: /de.?rica/i },
  { thilda: /TITUS/i, remote: /titus/i },
  { thilda: /EXETER/i, remote: /exeter/i },
  { thilda: /OLOYIN|HONEY BEANS/i, remote: /oloyin|honey beans/i },
  { thilda: /IJEBU|GARRI ORI|10kg garri/i, remote: /ijebu garri|ijebu gari/i },
  { thilda: /MAMA FINEST GARI|YELLOW GARI|Y GARI|TS GARI|^G GARI$|^GARI$/i, remote: /mama.?s? finest gari|yellow gari|yellow garri|\bgari\b|\bgarri\b/i },
  { thilda: /POUNDO|OAT POUNDO|OLAOLA/i, remote: /poundo|pounded yam|iyan|ola.?ola/i },
  { thilda: /JS GROUND EGUSI/i, remote: /ground egusi|egusi.*ground|milled egusi/i },
  { thilda: /EGUSI/i, remote: /egusi(?! soup)|melon seed|ground egusi/i },
  { thilda: /OGBONO/i, remote: /ogbono(?! seed unground)|ground ogbono/i },
  { thilda: /CRAYFISH|CRAY FISH/i, remote: /crayfish|cray fish/i },
  { thilda: /STOCKFISH|STOCK FISH/i, remote: /stockfish|stock fish/i },
  { thilda: /ABACHA/i, remote: /abacha/i },
  { thilda: /OGIRI/i, remote: /ogiri/i },
  { thilda: /SHITO/i, remote: /shito/i },
  { thilda: /PALM OIL|ZOMI|OLUOLU PALM/i, remote: /palm oil|zomi/i },
  { thilda: /SUYA/i, remote: /suya (spice|mix|seasoning)/i },
  { thilda: /ACHI/i, remote: /\bachi\b(?!cha)/i },
  { thilda: /IRU|LOCUST/i, remote: /\biru\b|locust bean|dadawa/i },
  { thilda: /GRANDIOS/i, remote: /grandios/i },
  { thilda: /SPICITY/i, remote: /spicity/i },
  { thilda: /READY MADE FUFU|^FUFU$/i, remote: /plantain fufu|cassava fufu|mama.?s choice fufu|fufu mix/i },
  { thilda: /SCOTCH BONNET|ATA RODO|WHOLEHOTPEPPER/i, remote: /scotch bonnet|ata rodo|whole.?hot.?pepper/i },
  { thilda: /UGWU|Ugu/i, remote: /ugwu|ugu leaf(?!.*dried)|fresh.?ugu/i },
  { thilda: /OKRA|OKRO|OKASI|ewedu/i, remote: /\bokra\b|\bokro\b|okazi|ewedu/i },
  { thilda: /BITTER LEAVES/i, remote: /dried bitter leaf|dried bitter leaves|bitter leaf.*dried/i },
  { thilda: /TILAPIA/i, remote: /tilapia(?! seasoning)/i },
  { thilda: /CATFISH|CAT FISH/i, remote: /catfish|cat fish/i },
  { thilda: /BONGA/i, remote: /bonga(?!.*fillet)/i },
  { thilda: /COWFOOT|COW FOOT|ponmo/i, remote: /cow.?foot|cow.?feet|ponmo|cow.?skin/i },
  { thilda: /GOAT/i, remote: /goat meat|frozen goat/i },
  { thilda: /TURKEY WING|Smoke Hen Wings/i, remote: /turkey wing|hen wing|smoked.?wing/i },
  { thilda: /PLANTAIN CHIB|PLANTAIN CHIP/i, remote: /plantain chip/i },
  { thilda: /TS CURRY GOAT|TSUN JAMAICAN CURRY/i, remote: /jamaican curry|curry powder|curry goat seasoning/i },
  { thilda: /TS VEGETABLE OIL|VEGETABLE OIL/i, remote: /vegetable oil/i },
  { thilda: /TS COCONUT OIL/i, remote: /coconut oil(?! cream)/i },
  { thilda: /TS HONEY$/i, remote: /tropical sun.*\bhoney\b|^(?!.*(cerelac|chip|plantain|wheat)).*\b(pure |clear |organic )?honey\b(?! beans)/i },
  { thilda: /TS SQUEEZY HONEY/i, remote: /squeezy honey/i },
  { thilda: /MAGGI|magi star/i, remote: /maggi/i },
  { thilda: /ONGA/i, remote: /onga/i },
  { thilda: /JUMBO/i, remote: /jumbo.*(cube|stock|aroma)/i },
  { thilda: /IWISA/i, remote: /iwisa/i },
  { thilda: /BLUEBAND|BLUE BAND/i, remote: /blue.?band/i },
  { thilda: /RIBENA/i, remote: /ribena/i },
  { thilda: /CARNATION/i, remote: /carnation/i },
  { thilda: /GRACE/i, remote: /\bgrace\b/i },
  { thilda: /TROPICAL SUN PENCOCO|PENCOCO/i, remote: /pencoco|pen.?coco|coconut punch/i },
  { thilda: /TROPICAL SUN POWDERED MILK/i, remote: /tropical sun.*(powdered milk|milk powder)/i },
  { thilda: /KILISHI/i, remote: /kilishi/i },
  { thilda: /KULIKULI/i, remote: /kulikuli/i },
  { thilda: /SHOMBO/i, remote: /shombo|atarodo|ata rodo/i },
  { thilda: /PANGASIUS/i, remote: /pangasius/i },
  { thilda: /PEACOCK/i, remote: /peacock.*(rice|basmati)|basmati.*peacock/i },
  { thilda: /PRESIDENTGOLDEN|PRESIDENT GOLDEN|GOLDEN SELLA/i, remote: /president.*sella|golden sella|sella.*rice/i },
  { thilda: /TILDA/i, remote: /\btilda\b/i },
  { thilda: /THAI HOM MALI|HOM MALI/i, remote: /hom mali|thai fragrant|jasmine rice/i },
  { thilda: /BEVELINI/i, remote: /bevelini/i },
  { thilda: /Accentric|ACCENTRIC/i, remote: /accentric/i },
  { thilda: /KHADUS PEANUTS BIG|KHADUS PEANUT/i, remote: /khadus.*peanut/i },
  { thilda: /MORINGA/i, remote: /moringa/i },
  { thilda: /ZOBO/i, remote: /\bzobo\b|hibiscus drink|sorrel/i },
  { thilda: /UTAZI/i, remote: /utazi/i },
  { thilda: /UGBA|OIL BEAN/i, remote: /ugba|ukpaka|oil bean/i },
  { thilda: /WATERLEAF|waterleaf/i, remote: /water.?leaf|waterleaf/i },
  { thilda: /MOIMOI LEAF|MOI MOI LEAF/i, remote: /moi.?moi.?leaf|moimoi.?leaf/i },
  { thilda: /BAYLEAF|bayleaf/i, remote: /bay.?leaf/i },
  { thilda: /Ginger \(Uganda/i, remote: /\bginger\b/i },
  { thilda: /^ONIONS$|ONIONS PER KG/i, remote: /\bonions?\b/i },
  { thilda: /MACKEREL/i, remote: /mackerel/i },
  { thilda: /AF G PRAWN|MIL PEALED|OCEANXPRESS PRAWN|^PRAWN$/i, remote: /ground prawn|smoked prawn|peeled prawn|\bprawns?\b(?! cracker)/i },
  { thilda: /RS TOMATO PUREE|TOMO PLUM|HALF TOMATO/i, remote: /tomato puree|plum tomato|tomato paste/i },
  { thilda: /DR EVERYDAY|EVERYDAY SEASON/i, remote: /everyday season|dr\.?\s*everyday/i },
  { thilda: /TASTY CHICKEN/i, remote: /tasty.*chicken|chicken.*(flavor|flavour)/i },
  { thilda: /PALMSOUP|PALM SOUP/i, remote: /palm.?soup/i },
  { thilda: /OGI YELL|MAIZE POWDER/i, remote: /yellow.*ogi|ogi.*yellow|maize.*powder|yellow pap/i },
  { thilda: /COCOYAM/i, remote: /cocoyam(?! flour)|\btaro\b/i },
  { thilda: /dutch pepper/i, remote: /dutch.*pepper/i },
  { thilda: /TSUN COCONUT PEANUT|COCONUT PEANUT/i, remote: /coconut.*peanut|peanut.*coconut/i },
  { thilda: /TL SUGAR/i, remote: /\bsugar\b/i },
  { thilda: /UBE PEAR|avocado/i, remote: /avocado/i },
  { thilda: /Tete vegetables/i, remote: /\btete\b|amaranth/i },
  { thilda: /good night sleap/i, remote: /sleep.*tea|night.*tea|good.?night/i },
  { thilda: /^LIVER$/i, remote: /\bliver\b/i },
  { thilda: /IS EASYCOOCK|EASY.?COOK RICE/i, remote: /easy.?cook.*rice/i },
  { thilda: /Round About/i, remote: /round.?about|roundabout/i },
  { thilda: /HENKO/i, remote: /henko/i },
  { thilda: /PEANUT$/i, remote: /\bpeanuts?\b(?! butter)/i },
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
  const rawPath = path.join(
    SRC,
    remoteP.source,
    `${slugify(remoteP.name).slice(0, 50)}${ext}`,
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
      }),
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
  console.log("Fetching batch-12 catalogs...");
  let unique: RemoteProduct[] = [];

  if (fs.existsSync(CATALOG_JSON) && process.env.BATCH12_REFETCH !== "1") {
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
    const byName = new Map<string, RemoteProduct>();
    for (const p of remote) {
      const key = `${normalize(p.name)}|${p.source}`;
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
    }),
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

  const stillNeeding = needing.filter(
    (p) => !mappings.some((m) => m.thildaId === p.id),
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
