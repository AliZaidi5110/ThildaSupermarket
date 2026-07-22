import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, "..", "menu-data");

const files = [
  {
    file: "Grocery .html",
    col3: "barcode",
    defaultCategory: "Tinned & Packaged Goods",
  },
  {
    file: "Fresh Fruit and Vegetables.html",
    col3: "weight",
    defaultCategory: "Fresh Produce",
  },
  {
    file: "Raw Meat & Fish.html",
    col3: "weight",
    defaultCategory: "Frozen Fish & Meat",
  },
];

function parseHtml(html: string) {
  const rows: { name: string; price: string; col3: string }[] = [];
  const re =
    /<td class="s\d+">([^<]*)<\/td>\s*<td class="s\d+">([^<]*)<\/td>\s*<td class="s\d+">([^<]*)<\/td>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    rows.push({
      name: decodeHtml(m[1].trim()),
      price: m[2].trim(),
      col3: m[3].trim(),
    });
  }
  return rows.filter(
    (r) =>
      r.name &&
      r.name.toLowerCase() !== "product name" &&
      r.price &&
      !["price", "barcode", "weight"].includes(r.price.toLowerCase())
  );
}

function decodeHtml(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

const all = [];
for (const f of files) {
  const html = fs.readFileSync(path.join(dir, f.file), "utf8");
  const rows = parseHtml(html);
  for (const r of rows) {
    const priceNum = parseFloat(r.price.replace(/[£$,]/g, ""));
    if (!r.name || Number.isNaN(priceNum)) continue;
    all.push({
      name: r.name,
      price: priceNum,
      barcode: f.col3 === "barcode" ? r.col3 : null,
      weight: f.col3 === "weight" ? r.col3 : null,
      source: f.file,
      defaultCategory: f.defaultCategory,
    });
  }
}

fs.writeFileSync(
  path.join(dir, "products.json"),
  JSON.stringify(all, null, 2)
);
console.log(`Wrote ${all.length} products to menu-data/products.json`);
