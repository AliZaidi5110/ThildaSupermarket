/**
 * Parse iPOS stock PDFs and update product sell prices + unit labels.
 * Vegetables → "per bunch"; Frozen Fish & Meat → "per kg".
 *
 * Run: npx tsx scripts/update-stock-prices.ts
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PDFParse } from "pdf-parse";

const prisma = new PrismaClient();

const PDFS = [
  path.join(
    process.env.USERPROFILE || "",
    "Downloads",
    "https-cloud.iposg.comstock-manager-newstock.pdf"
  ),
  path.join(
    process.env.USERPROFILE || "",
    "Downloads",
    "https-cloud.iposg.comstock-manager-newstock (1).pdf"
  ),
];

type StockRow = { plu: string; name: string; price: number; stock: number };

const PACKAGED =
  /\b(chips|paste|powder|tea|tee|milk|dough|cube|puree|geisha|cerelac|custard|chocolate|sauce|oil|garri|gari|rice|noodles|fufu|yam flour|plantain chips|coconut milk|peanut|seasoning|soup mix|soup spice|crushed|coarse|juice|dried|flavor|flavour|gino|ground|dalgety|moringa|bay leaves)\b/i;

const VEGETABLE =
  /\b(leaf|leaves|leafs|vegetable|ugwu|ewedu|waterleaf|scent|shoko|oha|uziza|utazi|bitter leaf|tete|okra|pepper|peppers|chilli|chillies|chili|tomato|tomatoes|garlic|ginger|onion|onions|spinach|shombo|bawa|tatase|tatashes|scotch|ugu|efirin|okazi|okasi)\b/i;

function normalize(s: string) {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isVegetable(name: string, category: string | null) {
  if (/\bPER\s*KG\b/i.test(name)) return false;
  if (PACKAGED.test(name)) return false;
  if (/\b(box|half\s+box|half\s+tomato|half\s+plantain)\b/i.test(name))
    return false;
  if (/\d+\s*(G|KG|ML|LTR|L)\b/i.test(name)) return false;
  if (VEGETABLE.test(name)) return true;
  if (category === "Fresh Produce") {
    const n = normalize(name);
    const vegOnly = [
      "OKRA",
      "TOMATOES",
      "GARLIC",
      "GINGER UGANDA",
      "GREEN PEPPERS BAWA",
      "HOT PEPPERS DUTCH",
      "RED LONG PEPPERS",
      "BELL RED PEPPERS",
      "CHILLI SMALL RED PEPPER TATASHE",
      "WATERLEAF VEGETABLE",
      "TETE VEGETABLES",
      "BITTER LEAF",
      "EWEDU",
      "UGWU LEAF",
      "SCENT LEAF",
      "SHOKO LEAF",
      "OHA LEAF",
      "UZIZA LEAF",
      "UTAZI LEAFS",
      "MOIMOI LEAF",
      "ONIONS",
      "SHOMBO HALF",
    ];
    return vegOnly.includes(n);
  }
  return false;
}

function unitForProduct(name: string, category: string | null): string | null {
  if (category === "Frozen Fish & Meat") return "per kg";
  if (isVegetable(name, category)) return "per bunch";
  if (/\bPER\s*KG\b/i.test(name)) return "per kg";
  return null;
}

function parseStockText(text: string): StockRow[] {
  const rows: StockRow[] = [];
  const lines = text.split(/\r?\n/);

  for (const raw of lines) {
    const line = raw.replace(/\t/g, " ").replace(/\s+/g, " ").trim();
    if (!line) continue;
    if (/^(Stock List|Quatity|PLU|Quantity|--|\d+\s+of\s+\d+)/i.test(line))
      continue;
    // Skip summary header numbers
    if (/^\d+\s+\d+(\.\d+)?\s+\d/.test(line) && /%/.test(line)) continue;

    // PLU BARCODEHINT NAME STOCK PRICE VAT
    // e.g. 3254 5061... Just African Poundo Yam 3 13.99 0
    let m = line.match(
      /^(\d{2,4})\s+(\S+)\s+(.+?)\s+(-?\d+)\s+(\d+\.\d{2})\s+(\d+)\s*$/
    );
    if (m) {
      const name = m[3].trim();
      const price = Number(m[5]);
      if (name && price > 0 && price < 500 && !/^AMZN/i.test(name)) {
        rows.push({
          plu: m[1],
          name,
          price,
          stock: Number(m[4]),
        });
      }
      continue;
    }

    // Produce-style: "54 54 AGBALUMO CHERY -20668 10.50 0"
    m = line.match(
      /^(\d{1,3})\s+(\d{1,3})\s+(.+?)\s+(-?\d+)\s+(\d+\.\d{2})\s+(\d+)\s*$/
    );
    if (m) {
      const name = m[3].trim();
      const price = Number(m[5]);
      if (name && price > 0 && price < 500) {
        rows.push({
          plu: m[1],
          name,
          price,
          stock: Number(m[4]),
        });
      }
    }
  }
  return rows;
}

function scoreMatch(productName: string, stockName: string): number {
  const a = normalize(productName);
  const b = normalize(stockName);
  if (a === b) return 100;
  // Ignore trailing ellipsis truncation in either name
  const a2 = a.replace(/\s*\.\.\.$/, "");
  const b2 = b.replace(/\s*\.\.\.$/, "");
  if (a2 === b2) return 98;
  if (a2.startsWith(b2) || b2.startsWith(a2)) {
    if (Math.min(a2.length, b2.length) >= 8) return 90;
  }
  if (a.includes(b) || b.includes(a)) {
    if (Math.min(a.length, b.length) >= 10) return 82;
  }
  const at = new Set(a.split(" ").filter((t) => t.length > 1));
  const bt = b.split(" ").filter((t) => t.length > 1);
  if (!bt.length) return 0;
  const hit = bt.filter((t) => at.has(t)).length;
  const ratio = hit / bt.length;
  if (ratio >= 0.85 && hit >= 2) return 75;
  return Math.round(ratio * 60);
}

async function main() {
  const allRows: StockRow[] = [];
  for (const pdfPath of PDFS) {
    if (!fs.existsSync(pdfPath)) {
      console.warn("Missing PDF:", pdfPath);
      continue;
    }
    const parser = new PDFParse({ data: fs.readFileSync(pdfPath) });
    const result = await parser.getText();
    await parser.destroy?.();
    const parsed = parseStockText(result.text);
    console.log(`${path.basename(pdfPath)}: ${parsed.length} rows`);
    allRows.push(...parsed);
  }

  // Deduplicate: keep last occurrence per PLU (more reliable than name alone)
  const byPlu = new Map<string, StockRow>();
  for (const row of allRows) {
    byPlu.set(row.plu, row);
  }
  const unique = Array.from(byPlu.values());
  console.log(`Unique PLUs: ${unique.length}`);

  fs.mkdirSync(path.join(process.cwd(), "menu-data"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "stock-prices.json"),
    JSON.stringify(unique, null, 2)
  );

  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      price: true,
      category: true,
      weight: true,
      barcode: true,
    },
  });

  let updated = 0;
  let unmatchedStock = 0;
  const usedProductIds = new Set<string>();
  const changes: Array<{
    barcode: string;
    name: string;
    oldPrice: number;
    newPrice: number;
    weight: string | null;
  }> = [];

  // Pass 1: exact name matches (handle duplicates by closest price)
  for (const stock of unique) {
    const candidates = products.filter(
      (p) =>
        !usedProductIds.has(p.id) &&
        scoreMatch(p.name, stock.name) >= 98
    );
    if (!candidates.length) continue;

    candidates.sort(
      (a, b) =>
        Math.abs(Number(a.price) - stock.price) -
        Math.abs(Number(b.price) - stock.price)
    );
    const best = candidates[0];
    usedProductIds.add(best.id);

    const weight = unitForProduct(best.name, best.category) ?? best.weight;
    await prisma.product.update({
      where: { id: best.id },
      data: {
        price: stock.price,
        ...(weight ? { weight } : {}),
      },
    });
    changes.push({
      barcode: best.barcode,
      name: best.name,
      oldPrice: Number(best.price),
      newPrice: stock.price,
      weight: weight ?? null,
    });
    console.log(
      `✓ ${best.name}  £${Number(best.price).toFixed(2)} → £${stock.price.toFixed(2)}${weight ? ` (${weight})` : ""}`
    );
    updated++;
  }

  // Pass 2: fuzzy matches for remaining stock rows
  for (const stock of unique) {
    let best: (typeof products)[0] | null = null;
    let bestScore = 0;
    for (const p of products) {
      if (usedProductIds.has(p.id)) continue;
      const s = scoreMatch(p.name, stock.name);
      if (s > bestScore) {
        bestScore = s;
        best = p;
      }
    }
    if (!best || bestScore < 82) {
      unmatchedStock++;
      continue;
    }

    usedProductIds.add(best.id);
    const weight = unitForProduct(best.name, best.category) ?? best.weight;
    await prisma.product.update({
      where: { id: best.id },
      data: {
        price: stock.price,
        ...(weight ? { weight } : {}),
      },
    });
    changes.push({
      barcode: best.barcode,
      name: best.name,
      oldPrice: Number(best.price),
      newPrice: stock.price,
      weight: weight ?? null,
    });
    console.log(
      `~ ${best.name} ← ${stock.name}  £${Number(best.price).toFixed(2)} → £${stock.price.toFixed(2)} (score ${bestScore})${weight ? ` (${weight})` : ""}`
    );
    updated++;
  }

  // Category-wide unit labels
  const allFresh = await prisma.product.findMany({
    where: { category: "Fresh Produce" },
    select: { id: true, name: true, weight: true, category: true },
  });
  let vegUnits = 0;
  for (const p of allFresh) {
    const unit = unitForProduct(p.name, p.category);
    if (!unit || p.weight === unit) continue;
    await prisma.product.update({
      where: { id: p.id },
      data: { weight: unit },
    });
    vegUnits++;
  }

  const frozen = await prisma.product.findMany({
    where: { category: "Frozen Fish & Meat" },
    select: { id: true, weight: true, name: true },
  });
  let frozenUpdated = 0;
  for (const f of frozen) {
    // Keep explicit pack sizes like "2kg" / "400g"
    if (f.weight && /^\d+(\.\d+)?\s*(kg|g)$/i.test(f.weight.trim())) {
      // Normalize "1kg" → "per kg" per shop policy
      if (/^1\s*kg$/i.test(f.weight.trim())) {
        await prisma.product.update({
          where: { id: f.id },
          data: { weight: "per kg" },
        });
        frozenUpdated++;
      }
      continue;
    }
    if (f.weight === "per kg") continue;
    await prisma.product.update({
      where: { id: f.id },
      data: { weight: "per kg" },
    });
    frozenUpdated++;
  }

  // Sync menu-data/products.json so seed keeps prices
  const productsPath = path.join(process.cwd(), "menu-data", "products.json");
  if (fs.existsSync(productsPath)) {
    const raw: Array<{
      name: string;
      price: number;
      barcode: string | null;
      weight: string | null;
      source: string;
      defaultCategory: string;
    }> = JSON.parse(fs.readFileSync(productsPath, "utf8"));

    const byBarcode = new Map(
      (
        await prisma.product.findMany({
          select: { barcode: true, price: true, weight: true, name: true },
        })
      ).map((p) => [p.barcode, p])
    );

    let synced = 0;
    for (const item of raw) {
      if (!item.barcode) continue;
      const db = byBarcode.get(item.barcode);
      if (!db) continue;
      const newPrice = Number(db.price);
      if (item.price !== newPrice || item.weight !== db.weight) {
        item.price = newPrice;
        item.weight = db.weight;
        synced++;
      }
    }
    fs.writeFileSync(productsPath, JSON.stringify(raw, null, 2));
    console.log(`Synced products.json rows: ${synced}`);
  }

  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "stock-price-changes.json"),
    JSON.stringify(changes, null, 2)
  );

  console.log(`\nUpdated prices: ${updated}`);
  console.log(`Unmatched stock rows (approx): ${unmatchedStock}`);
  console.log(`Vegetable units set to per bunch: ${vegUnits}`);
  console.log(`Frozen units set to per kg: ${frozenUpdated}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
