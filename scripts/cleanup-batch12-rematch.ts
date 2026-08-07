/**
 * Revert bad matches from batch-12 rematch.
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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

type Match = {
  thildaId: string;
  thildaName: string;
  remoteName: string;
  score: number;
  imageUrl: string;
  source: string;
};

function isBad(m: Match): boolean {
  const t = m.thildaName;
  const r = m.remoteName;
  const tl = t.toLowerCase();
  const rl = r.toLowerCase();

  if (/tl sugar/i.test(t) && /calpol|paracetamol|medicine|suspension/.test(rl)) return true;
  if (/bevelini pasta/i.test(t) && /vinegar|balsamic/.test(rl)) return true;
  if (/^g gari$/i.test(t) && /coconut/.test(rl)) return true;
  if (/tilda rice 20kg/i.test(t) && /chilli|peri|pilau|microwave|250g/.test(rl)) return true;
  if (/tilda ecook/i.test(t) && /peri|pilau|chilli|microwave|sweet/.test(rl)) return true;
  if (/tomo plum/i.test(t) && /paste|de rica|puree/.test(rl)) return true;
  if (/rs tomato puree/i.test(t) && /plum tomato|canned plum/.test(rl)) return true;
  if (/half tomato/i.test(t) && /canned|plum|laila/.test(rl)) return true;
  if (/tasty chicken/i.test(t) && /noodle|koka|oriental/.test(rl)) return true;
  if (/oceanxpress prawn/i.test(t) && /curry mix|suhana|rte/.test(rl)) return true;
  if (/onions/.test(tl) && /powder|seasoning/.test(rl)) return true;
  if (/ginger/i.test(t) && /powder/.test(rl)) return true;
  if (/avocado/i.test(t) && /oil/.test(rl)) return true;
  if (/smoke hen wings/i.test(t) && /turkey/.test(rl)) return true;
  if (/ogi yell|yellow/.test(tl) && /white maize|white.*ogi|white pap/.test(rl)) return true;
  if (/fufu pack/i.test(t) && /oat fufu|plantain fufu|flour/.test(rl)) return true;
  if (/af g prawn/i.test(t) && /whole smoked|smoked prawn/.test(rl) && !/ground/.test(rl))
    return true;
  if (/thai hom mali/i.test(t) && /tilda/.test(rl) && !/jasmine|hom mali|fragrant/.test(rl))
    return true;
  if (/cocacola/i.test(t) && /schweppes|variety|made to mix/.test(rl)) return true;
  if (/mil pealed|peeled/i.test(tl) && /smoked whole|whole smoked/.test(rl)) return true;
  if (/khadus peanuts big/i.test(t) && /roasted/.test(rl) && !/big|large/.test(rl)) {
    // roasted is ok for peanuts
  }
  if (/mackerel pack/i.test(t) && /titus/.test(rl)) return true; // titus ≠ mackerel pack branding usually OK as fish - keep
  if (/henko/i.test(t) && /whole henko chicken/.test(rl)) return false; // ok
  return false;
}

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "batch12-shop-matches.json");
  const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as Match[];
  const keep: Match[] = [];
  let reverted = 0;

  for (const m of matches) {
    if (isBad(m)) {
      await withDbRetry(() =>
        prisma.product.update({
          where: { id: m.thildaId },
          data: { imageUrl: null },
        }),
      );
      const slug = m.imageUrl
        .replace(/^\/images\/products\/full\//, "")
        .replace(/-800\.webp$/, "");
      for (const size of ["800", "400"] as const) {
        const f = path.join(
          process.cwd(),
          "public",
          "images",
          "products",
          size === "800" ? "full" : "thumbs",
          `${slug}-${size}.webp`,
        );
        if (fs.existsSync(f)) fs.unlinkSync(f);
      }
      console.log(`reverted: ${m.thildaName} ← ${m.remoteName}`);
      reverted++;
    } else {
      keep.push(m);
    }
  }

  fs.writeFileSync(matchesPath, JSON.stringify(keep, null, 2));
  const rows = await withDbRetry(() =>
    prisma.product.findMany({
      where: { imageUrl: { contains: "/images/products/" } },
      select: { name: true, slug: true, imageUrl: true },
      orderBy: { name: "asc" },
    }),
  );
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "product-images.json"),
    JSON.stringify(rows, null, 2),
  );
  const total = await withDbRetry(() => prisma.product.count());
  console.log(`\nReverted: ${reverted}`);
  console.log(`Kept this rematch file: ${keep.length}`);
  console.log(`Custom photos now: ${rows.length}`);
  console.log(`Still need: ${total - rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
