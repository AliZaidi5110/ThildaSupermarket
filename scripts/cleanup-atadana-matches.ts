/**
 * Revert clearly wrong Atadana image matches.
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const BAD = [
  /mr-chef-jollof/,
  /geisha-mackeral-tomato/, // Africa Queen wrongly mapped
  /gino-tomato-paste-800g/, // De Rica
  /rs-tomato-puree/, // De Rica 70g
  /gino-tomato-800/, // De Rica 850g onto GINO TOMATO
  /gino-pepper/, // Gino paste onto pepper
  /half-tomato/, // Gino paste onto half tomato
  /smoked-cat-fish-fillet/, // hake onto catfish
  /tomatoes-800/, // canned onto fresh tomatoes
  /nido-1800g/, // 400g onto 1800g
  /singapore-milo/, // 1.4kg onto 400g
  /tropical-sun-powdered-milk/, // condensed onto powdered
  /stockfish-trimming/, // head onto trimming
  /cocoyam-box/, // loose onto box
];

async function main() {
  const matchesPath = path.join(process.cwd(), "menu-data", "atadana-matches.json");
  const matches = JSON.parse(fs.readFileSync(matchesPath, "utf8")) as {
    thildaId: string;
    thildaName: string;
    remoteName: string;
    imageUrl: string;
    score: number;
  }[];

  const keep = [];
  let reverted = 0;
  for (const m of matches) {
    if (BAD.some((re) => re.test(m.imageUrl)) || m.score < 70) {
      if (!m.thildaId.startsWith("local-")) {
        await prisma.product.update({
          where: { id: m.thildaId },
          data: { imageUrl: null },
        });
      }
      console.log(`reverted: ${m.thildaName} ← ${m.remoteName}`);
      reverted++;
    } else {
      keep.push(m);
    }
  }

  fs.writeFileSync(matchesPath, JSON.stringify(keep, null, 2));

  // Rebuild product-images.json from DB
  const rows = await prisma.product.findMany({
    where: { imageUrl: { contains: "/images/products/" } },
    select: { name: true, slug: true, imageUrl: true },
    orderBy: { name: "asc" },
  });
  fs.writeFileSync(
    path.join(process.cwd(), "menu-data", "product-images.json"),
    JSON.stringify(rows, null, 2)
  );
  console.log(`Reverted ${reverted}; kept ${keep.length}; image map ${rows.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
