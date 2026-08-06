/**
 * Revert clearly wrong sister-shop image matches.
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const BAD_PATTERNS: RegExp[] = [
  /honey-bunches|post honey/i,
  /eucalyptus/i,
  /beard oil/i,
  /flora pure sunflower.*palm|sunflower oil.*palm/i,
  /pepper sauce.*scotch bonnet per box|scotch bonnet pepper sauce/i,
  /peeled plum tomatoes|italian peeled/i,
  /seasoning salt.*chow mein|chow mein seasoning/i,
  /oxtail seasoning.*curry goat/i,
  /adobo seasoning.*cock flavoured|cock flavoured/i,
  /efo seasoning.*everyday/i,
  /cerelac.*honey.*1st|nestle cerelac infant/i,
  /smoked bbq.*chicken seasoning 600/i,
];

async function main() {
  const matchesPath = path.join(
    process.cwd(),
    "menu-data",
    "sister-shop-matches.json"
  );
  const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    source: string;
    score: number;
    imageUrl: string;
  }[];

  const keep = [];
  let reverted = 0;

  for (const m of matches) {
    const blob = `${m.thildaName} || ${m.remoteName}`;
    const bad =
      BAD_PATTERNS.some((re) => re.test(blob)) ||
      m.score < 74 ||
      // fresh tomatoes should not get canned tomato images
      (/^tomatoes$/i.test(m.thildaName) && /tin|peeled|plum|paste|can/i.test(m.remoteName)) ||
      // oil type mismatch
      (/palm oil/i.test(m.thildaName) && /sunflower|eucalyptus|beard|coconut oil/i.test(m.remoteName)) ||
      (/coconut oil/i.test(m.thildaName) && /beard|eucalyptus/i.test(m.remoteName)) ||
      (/ktc pure coconut oil/i.test(m.thildaName) && /creamed coconut/i.test(m.remoteName));

    if (bad) {
      await prisma.product.update({
        where: { id: m.thildaId },
        data: { imageUrl: null },
      });
      console.log(`reverted: ${m.thildaName} ← ${m.remoteName}`);
      reverted++;
    } else {
      keep.push(m);
    }
  }

  fs.writeFileSync(matchesPath, JSON.stringify(keep, null, 2));

  const rows = await prisma.product.findMany({
    where: { imageUrl: { contains: "/images/products/" } },
    select: { name: true, slug: true, imageUrl: true },
    orderBy: { name: "asc" },
  });
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "product-images.json"),
    JSON.stringify(rows, null, 2)
  );

  console.log(`\nReverted ${reverted}; kept ${keep.length}`);
  console.log(`Custom photos now: ${rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
