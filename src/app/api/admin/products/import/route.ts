import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  categorizeProduct,
  generateBarcode,
  slugifyName,
} from "@/lib/store";

function parseCsv(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = (cols[idx] || "").trim();
    });
    rows.push(row);
  }
  return rows;
}

function splitCsvLine(line: string) {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === "," && !inQuotes) {
      result.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  result.push(cur);
  return result;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { csv } = await req.json();
    if (!csv || typeof csv !== "string") {
      return NextResponse.json({ error: "csv required" }, { status: 400 });
    }
    const rows = parseCsv(csv);
    let imported = 0;
    let updated = 0;
    let gen = Date.now() % 100000;

    for (const row of rows) {
      const name = row.name || row["product name"] || row.product;
      const price = parseFloat(
        (row.price || "0").replace(/[£$,]/g, "")
      );
      if (!name || Number.isNaN(price)) continue;

      let barcode = (row.barcode || "").replace(/\D/g, "");
      if (!barcode) barcode = generateBarcode(gen++);

      const category =
        row.category || categorizeProduct(name, "Tinned & Packaged Goods");
      const stock = row.stock ? parseInt(row.stock, 10) : 50;
      const weight = row.weight || null;

      const existing = await prisma.product.findUnique({ where: { barcode } });
      if (existing) {
        await prisma.product.update({
          where: { id: existing.id },
          data: {
            name,
            price,
            category,
            stock: Number.isNaN(stock) ? existing.stock : stock,
            weight,
          },
        });
        updated++;
      } else {
        let slug = slugifyName(name);
        const slugHit = await prisma.product.findUnique({ where: { slug } });
        if (slugHit) slug = `${slug}-${gen++}`;
        await prisma.product.create({
          data: {
            name,
            slug,
            price,
            barcode,
            category,
            stock: Number.isNaN(stock) ? 50 : stock,
            weight,
            description: `${name} — available at Thilda Supermarket.`,
          },
        });
        imported++;
      }
    }

    return NextResponse.json({ imported, updated });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
