/**
 * Fix unit labels after stock price update:
 * - Vegetables → per bunch
 * - Frozen Fish & Meat → per kg
 * - Clear false "per bunch" on packaged goods
 */
import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

const PACKAGED =
  /\b(paste|powder|tea|milk|dough|cube|puree|geisha|cerelac|custard|chips|sauce|soup spice|flavor|flavour|gino|ground|tin|can|box of|per box|noodles|fufu|flour|garri|gari|oil|beans|rice)\b/i;

const VEGETABLE =
  /\b(leaf|leaves|leafs|vegetable|ugwu|ewedu|waterleaf|scent|shoko|oha|uziza|utazi|bitter leaf|tete|okra|pepper|peppers|chilli|chillies|chili|tomato|tomatoes|garlic|ginger|onion|onions|spinach|shombo|bawa|tatase|tatashes|scotch|ugu|efirin|okazi|okasi|moringa)\b/i;

function isVegetable(name: string, category: string | null) {
  if (/\bPER\s*KG\b/i.test(name)) return false;
  if (PACKAGED.test(name)) return false;
  // Wholesale boxes / halves are not retail bunches
  if (/\b(box|half\s+box|half\s+tomato|half\s+plantain)\b/i.test(name)) return false;
  if (VEGETABLE.test(name)) return true;
  if (category !== "Fresh Produce") return false;
  const n = name.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  return [
    "OKRA",
    "TOMATOES",
    "GARLIC",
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
    "HOT PEPPERS DUTCH",
    "RED LONG PEPPERS",
    "BELL RED PEPPERS",
    "GREEN PEPPERS BAWA",
    "CHILLI SMALL RED PEPPER TATASHE",
    "GINGER UGANDA",
  ].includes(n);
}

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, name: true, category: true, weight: true, barcode: true, price: true },
  });

  let veg = 0;
  let frozen = 0;
  let cleared = 0;

  for (const p of products) {
    if (p.category === "Frozen Fish & Meat") {
      // Keep multi-kg / gram pack sizes; normalize 1kg → per kg
      if (p.weight && /^\d+(\.\d+)?\s*kg$/i.test(p.weight.trim()) && !/^1\s*kg$/i.test(p.weight.trim())) {
        continue;
      }
      if (p.weight && /^\d+(\.\d+)?\s*g$/i.test(p.weight.trim())) continue;
      if (p.weight !== "per kg") {
        await prisma.product.update({ where: { id: p.id }, data: { weight: "per kg" } });
        frozen++;
      }
      continue;
    }

    if (isVegetable(p.name, p.category)) {
      if (p.weight !== "per bunch") {
        await prisma.product.update({ where: { id: p.id }, data: { weight: "per bunch" } });
        veg++;
        console.log(`bunch: ${p.name}`);
      }
      continue;
    }

    // Clear false per bunch on non-veg
    if (p.weight === "per bunch") {
      await prisma.product.update({ where: { id: p.id }, data: { weight: null } });
      cleared++;
      console.log(`cleared: ${p.name}`);
    }
  }

  // Sync products.json
  const productsPath = path.join(process.cwd(), "menu-data", "products.json");
  if (fs.existsSync(productsPath)) {
    const raw = JSON.parse(fs.readFileSync(productsPath, "utf8")) as Array<{
      barcode: string | null;
      price: number;
      weight: string | null;
    }>;
    const byBarcode = new Map(
      (
        await prisma.product.findMany({
          select: { barcode: true, price: true, weight: true },
        })
      ).map((x) => [x.barcode, x])
    );
    for (const item of raw) {
      if (!item.barcode) continue;
      const db = byBarcode.get(item.barcode);
      if (!db) continue;
      item.price = Number(db.price);
      item.weight = db.weight;
    }
    fs.writeFileSync(productsPath, JSON.stringify(raw, null, 2));
  }

  const bunchList = await prisma.product.findMany({
    where: { weight: "per bunch" },
    select: { name: true, category: true, price: true },
    orderBy: { name: "asc" },
  });
  console.log(`\nSet per bunch: ${veg}`);
  console.log(`Set frozen per kg: ${frozen}`);
  console.log(`Cleared false bunch: ${cleared}`);
  console.log(`Total per bunch now: ${bunchList.length}`);
  console.log(bunchList.map((b) => `${b.name} (£${b.price})`).join("\n"));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
