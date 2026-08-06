/**
 * Second pass: exact brand matches from batch-6 catalog onto remaining SKUs.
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
const MATCHES_JSON = path.join(process.cwd(), "menu-data", "batch6-shop-matches.json");
const CATALOG_JSON = path.join(process.cwd(), "menu-data", "batch6-shop-products.json");

type Remote = { name: string; image: string; source: string };

const RULES: { thilda: RegExp; remote: RegExp }[] = [
  { thilda: /^ONION CHICKEN NOODLES/i, remote: /indomie noodles onion chicken/i },
  { thilda: /PEAK.*(MILK|POWDER|FULL)|PEAK FULL/i, remote: /peak instant full cream milk powder/i },
  { thilda: /CARNATION/i, remote: /carnation evaporated/i },
  { thilda: /TS CURRY GOAT SEASONING/i, remote: /tropical sun curry goat seasoning/i },
  { thilda: /TS.*FISH SEASONING|FISH SEASONING/i, remote: /tropical sun fish seasoning|village pride fish seasoning/i },
  { thilda: /TS.*ADOBO|ADOBO SEASONING/i, remote: /tropical sun adobo/i },
  { thilda: /TS.*BEEF.*STEAK|BEEF AND STEAK/i, remote: /tropical sun beef and steak/i },
  { thilda: /TS.*GARLIC GRANULE|GARLIC GRANULE/i, remote: /tropical sun garlic granules/i },
  { thilda: /TS.*MIXED HERBS|MIXED HERBS/i, remote: /tropical sun mixed herbs|village pride mixed herbs/i },
  { thilda: /TS.*JAMAICA.*CURRY|JAMAICAN CURRY/i, remote: /tropical sun jamaican curry/i },
  { thilda: /TS.*HOT CURRY|HOT CURRY POWDER/i, remote: /tropical sun hot curry powder/i },
  { thilda: /TS.*MILD CURRY|MILD CURRY POWDER/i, remote: /tropical sun mild curry powder|village pride mild curry/i },
  { thilda: /TS.*MILD MADRAS|MILD MADRAS/i, remote: /tropical sun mild madras|rayah mild madras/i },
  { thilda: /TS.*WHITE PEPPER|GROUND WHITE PEPPER/i, remote: /tropical sun ground white pepper/i },
  { thilda: /JUMBO.*(AROMA|STOCK)/i, remote: /jumbo aroma seasoning stock|jumbo chicken stock/i },
  { thilda: /THYME/i, remote: /village pride thyme/i },
  { thilda: /PERI PERI/i, remote: /peri peri/i },
  { thilda: /PLANTAIN CHIBS|PLANTAIN CHIPS/i, remote: /olu-?olu plantain chips|plantain chips/i },
];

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
  if (status !== 200 || body.length < 500) throw new Error(`HTTP ${status}`);
  fs.writeFileSync(dest, body);
}

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function preferLargeImage(url: string) {
  return url
    .replace(/_\d+x\d+(\.\w+)(\?.*)?$/, "$1$2")
    .replace(/-\d+x\d+(\.\w+)(\?.*)?$/, "$1$2");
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

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_JSON, "utf8")) as Remote[];
  const existing = JSON.parse(fs.readFileSync(MATCHES_JSON, "utf8")) as {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    source: string;
    score: number;
    imageUrl: string;
  }[];
  const usedRemote = new Set(existing.map((m) => m.remoteName.toUpperCase()));
  const usedThilda = new Set(existing.map((m) => m.thildaId));

  const products = await withDbRetry(() =>
    prisma.product.findMany({
      select: { id: true, name: true, slug: true, imageUrl: true },
    })
  );
  const needing = products.filter(
    (p) =>
      (!p.imageUrl || !p.imageUrl.includes("/images/products/")) &&
      !usedThilda.has(p.id)
  );

  const mappings = [...existing];

  for (const p of needing) {
    const rule = RULES.find((r) => r.thilda.test(p.name));
    if (!rule) continue;
    const remote = catalog.find(
      (c) => rule.remote.test(c.name) && !usedRemote.has(c.name.toUpperCase())
    );
    if (!remote) continue;

    usedRemote.add(remote.name.toUpperCase());
    const imgUrl = preferLargeImage(remote.image);
    const ext = path.extname(new URL(imgUrl).pathname).split("?")[0] || ".jpg";
    const rawPath = path.join(
      SRC,
      remote.source,
      `${slugify(remote.name).slice(0, 50)}${ext}`
    );

    try {
      if (!fs.existsSync(rawPath) || fs.statSync(rawPath).size < 800) {
        console.log(`Downloading [${remote.source}] ${remote.name}`);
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
        remoteName: remote.name,
        source: remote.source,
        score: 96,
        imageUrl,
      });
      console.log(`✓ ${p.name} ← [${remote.source}] ${remote.name}`);
    } catch (e) {
      console.warn(`Failed ${remote.name}:`, (e as Error).message);
      usedRemote.delete(remote.name.toUpperCase());
    }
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
  console.log(`\nTotal batch6 mappings: ${mappings.length}`);
  console.log(`Total custom photos now: ${rows.length}`);
  console.log(`Still need: ${products.length - rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
