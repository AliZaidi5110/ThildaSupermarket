/**
 * Revert clearly wrong matches from more-shop mapping.
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "more-shop-matches.json");
  const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    score: number;
    imageUrl: string;
  }[];

  const keep = [];
  let reverted = 0;

  for (const m of matches) {
    const t = m.thildaName;
    const r = m.remoteName;
    const bad =
      m.score < 76 ||
      (/^tomatoes$/i.test(t) && /peeled|plum|tin|can|chopped/i.test(r)) ||
      (/coconut oil/i.test(t) && /scrub|serum|body|palmer/i.test(r)) ||
      (/tilapia/i.test(t) && /catfish/i.test(r)) ||
      (/cat\s*fish|catfish/i.test(t) && /tilapia/i.test(r)) ||
      (/turkey drumstick|drumstick/i.test(r) && /uncut turkey wings/i.test(t)) ||
      (/hake/i.test(r) && /shawa/i.test(t)) ||
      (/fish stock/i.test(r) && /stock fish tusk/i.test(t)) ||
      (/adobo/i.test(r) && /chow mein/i.test(t)) ||
      (/jollof/i.test(r) && /cock flavoured/i.test(t)) ||
      (/vegetable seasoning/i.test(r) && /curry goat/i.test(t)) ||
      (/bbq seasoning/i.test(r) && /smoked bbq/i.test(t) && m.score < 90) ||
      (/ground white pepper/i.test(r) && /ground hot pepper/i.test(t)) ||
      (/okazi|ugu/i.test(r) && /bitter leaves/i.test(t)) ||
      (/dried uziza/i.test(r) && /efirin|scent leaf/i.test(t)) ||
      (/bay leaves/i.test(r) && /aani bay/i.test(t) === false && /dried efirin/i.test(t));

    // specific swaps we saw
    const specific =
      (t === "SMOKED TILAPIA FILLET" && /catfish/i.test(r)) ||
      (t === "SMOKED CAT FISH FILLET" && /tilapia/i.test(r)) ||
      (t === "Dried Efirin Scent Leaf" && /uziza/i.test(r)) ||
      (t === "AFRICAN BITTER LEAVES 25G" && /okasi|ugu/i.test(r)) ||
      (t === "Uncut Turkey Wings 1kg" && /drumstick/i.test(r)) ||
      (t === "DRIED SHAWA FISH 1KG" && /hake/i.test(r)) ||
      (t === "AF STOCK FISH TUSK" && /jumbo fish stock/i.test(r)) ||
      (t === "CHOW MEIN SEASONING 100G" && /adobo/i.test(r)) ||
      (t === "TS COCK FLAVOURED SEASONING 100G" && /jollof/i.test(r)) ||
      (t === "TS CURRY GOAT SEASONING 100G" && /vegetable seasoning/i.test(r)) ||
      (t === "TS COCONUT OIL" && /palmer|scrub/i.test(r)) ||
      (t === "Tomatoes" && /peeled plum/i.test(r)) ||
      (t === "AF GROUND HOT PEPPER" && /white pepper/i.test(r));

    if (bad || specific) {
      await prisma.product.update({
        where: { id: m.thildaId },
        data: { imageUrl: null },
      });
      console.log(`reverted: ${t} ← ${r}`);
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
  console.log(`Still need: ${480 - rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
