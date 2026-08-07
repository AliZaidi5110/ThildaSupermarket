/**
 * Apply brand-site / sister-shop images for identifiable leftover SKUs.
 * Skip fresh produce and unclear brands per user guidance.
 */
import fs from "fs";
import path from "path";
import https from "https";
import http from "http";
import sharp from "sharp";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const ROOT = process.cwd();
const SRC = path.join(ROOT, "public", "images", "sister-shops", "brand-pass");
const FULL = path.join(ROOT, "public", "images", "products", "full");
const THUMBS = path.join(ROOT, "public", "images", "products", "thumbs");
const MAP_JSON = path.join(ROOT, "menu-data", "product-images.json");
const MATCHES_JSON = path.join(ROOT, "menu-data", "brand-leftover-matches.json");

type Mapping = {
  thildaMatch: RegExp;
  remoteName: string;
  imageUrl: string;
  source: string;
  note: string;
};

/** Only products the user marked as brand-identifiable (or clear Tropical Sun SKUs). */
const MAPPINGS: Mapping[] = [
  {
    thildaMatch: /^BEVELINI PASTA$/i,
    remoteName: "Bevelini Spaghetti 500g",
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0855/9424/3420/files/1723639047304210.jpg?v=1756450893",
    source: "surulere",
    note: "bevelini.com pasta line via Surulere catalog",
  },
  {
    thildaMatch: /^COCACOLA$/i,
    remoteName: "Coca-Cola Original Taste 330ml",
    imageUrl: "https://4wayfoods.com/wp-content/uploads/2024/12/coke.jpg",
    source: "fourway",
    note: "coca-cola.com classic via 4 Way Foods",
  },
  {
    thildaMatch: /^TILDA ECOOK LGRAIN RICE$/i,
    remoteName: "Tilda Easy Cook Long Grain Rice 20kg",
    imageUrl:
      "https://4wayfoods.com/wp-content/uploads/2025/11/Tilda-Easy-Cook-Long-Grain-Rice-20kg-2.jpg",
    source: "fourway",
    note: "tilda.com easy cook via 4 Way Foods",
  },
  {
    thildaMatch: /^AF G PRAWN$/i,
    remoteName: "Niyis Ground Prawn 200g",
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0807/4903/5848/files/Screenshot_2021-02-04_at_22_58_58__61935_1697130905_1280_1280.png?v=1746199804",
    source: "niyis",
    note: "ground prawn seasoning pack",
  },
  {
    thildaMatch: /^TROPICAL SUN PENCOCO 330GMS$/i,
    remoteName: "Tropical Sun Crunchy Coconut Peanuts 330g",
    imageUrl:
      "https://geminifoods.co.uk/wp-content/uploads/2020/08/Tropical-Sun-Crunchy-Coconut-Peanuts-330g.jpg",
    source: "gemini",
    note: "PENCOCO 330g ≈ Tropical Sun Crunchy Coconut Peanuts 330g",
  },
  {
    thildaMatch: /^FUFU PACK OF 5$/i,
    remoteName: "Plantain Fufu Flour",
    imageUrl:
      "https://cdn.shopify.com/s/files/1/1569/1929/files/Tropical_Sun_Plantain_Fufu_Flour_680g_Box.jpg?v=1763731853",
    source: "tropicalsun",
    note: "tropicalsunfoods.com Plantain Fufu Flour",
  },
  {
    thildaMatch: /^ts chips$/i,
    remoteName: "Plantain Chips - Lightly Salted",
    imageUrl:
      "https://cdn.shopify.com/s/files/1/1569/1929/files/ljijqn2fipt.jpg?v=1755262474",
    source: "tropicalsun",
    note: "TS chips ≈ Tropical Sun plantain chips",
  },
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
          Accept: "image/*,*/*",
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
    req.setTimeout(60000, () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

async function withDbRetry<T>(fn: () => Promise<T>, attempts = 8): Promise<T> {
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

async function main() {
  const products = await withDbRetry(() =>
    prisma.product.findMany({
      select: { id: true, name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  );

  const applied: {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    source: string;
    imageUrl: string;
    note: string;
  }[] = [];

  // Track which Tilda SKU index we've filled (two same-name products)
  let tildaIdx = 0;
  const tildaAlts = [
    {
      remoteName: "Tilda Easy Cook Long Grain Rice 20kg",
      imageUrl:
        "https://4wayfoods.com/wp-content/uploads/2025/11/Tilda-Easy-Cook-Long-Grain-Rice-20kg-2.jpg",
    },
    {
      remoteName: "Tilda Easy Cook Long Grain Rice 5kg",
      imageUrl:
        "https://geminifoods.co.uk/wp-content/uploads/2020/08/Tilda-Easy-Cook-Long-Grain-5kg.jpg",
    },
  ];

  for (const m of MAPPINGS) {
    const targets = products.filter(
      (p) =>
        m.thildaMatch.test(p.name) &&
        (!p.imageUrl || !p.imageUrl.includes("/images/products/")),
    );
    if (!targets.length) {
      console.log(`skip (already has / no product): ${m.thildaMatch}`);
      continue;
    }

    for (const product of targets) {
      let remoteName = m.remoteName;
      let imageUrlRemote = m.imageUrl;
      if (/^TILDA ECOOK/i.test(product.name)) {
        const alt = tildaAlts[Math.min(tildaIdx, tildaAlts.length - 1)];
        remoteName = alt.remoteName;
        imageUrlRemote = alt.imageUrl;
        tildaIdx++;
      }

      const slug = slugify(product.slug || product.name);
      const ext = path.extname(new URL(imageUrlRemote).pathname).split("?")[0] || ".jpg";
      const rawPath = path.join(SRC, `${slug}${ext}`);
      fs.mkdirSync(path.dirname(rawPath), { recursive: true });

      console.log(`Downloading ${remoteName}`);
      const { status, body } = await httpGet(imageUrlRemote);
      if (status !== 200 || body.length < 500) {
        console.warn(`Failed download ${remoteName}: HTTP ${status}`);
        continue;
      }
      fs.writeFileSync(rawPath, body);
      const imageUrl = await optimize(rawPath, slug);
      await withDbRetry(() =>
        prisma.product.update({
          where: { id: product.id },
          data: { imageUrl },
        }),
      );
      applied.push({
        thildaId: product.id,
        thildaName: product.name,
        remoteName,
        source: m.source,
        imageUrl,
        note: m.note,
      });
      console.log(`✓ ${product.name} ← ${remoteName}`);
    }
  }

  const rows = await withDbRetry(() =>
    prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  );
  fs.writeFileSync(MAP_JSON, JSON.stringify(rows, null, 2));
  fs.writeFileSync(MATCHES_JSON, JSON.stringify(applied, null, 2));

  const total = await withDbRetry(() => prisma.product.count());
  const needing = total - rows.length;
  console.log(`\nApplied: ${applied.length}`);
  console.log(`Custom photos now: ${rows.length}`);
  console.log(`Still need: ${needing}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
