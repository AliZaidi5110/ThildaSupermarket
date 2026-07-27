import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

async function main() {
  const withCustom = await prisma.product.findMany({
    where: { imageUrl: { contains: "/images/products/" } },
    select: { name: true, imageUrl: true, slug: true },
  });
  console.log("custom image count:", withCustom.length);

  const samples = await prisma.product.findMany({
    where: {
      OR: [
        { name: { contains: "MILO" } },
        { name: { contains: "PEAK" } },
        { name: { contains: "AMSTEL" } },
      ],
    },
    select: { name: true, imageUrl: true },
  });
  console.log("samples:", samples);

  let missing = 0;
  for (const p of withCustom) {
    const rel = p.imageUrl!.replace(/^\//, "");
    const full = path.join(process.cwd(), "public", rel);
    const thumb = full
      .replace(`${path.sep}full${path.sep}`, `${path.sep}thumbs${path.sep}`)
      .replace("-800.webp", "-400.webp");
    const okFull = fs.existsSync(full);
    const okThumb = fs.existsSync(thumb);
    if (!okFull || !okThumb) {
      missing++;
      console.log("MISSING", p.name, { full: okFull, thumb: okThumb, imageUrl: p.imageUrl });
    }
  }
  console.log("missing files:", missing);

  const anyCategoryPlaceholder = await prisma.product.count({
    where: { imageUrl: { contains: "/images/full/" } },
  });
  console.log("still on category placeholders:", anyCategoryPlaceholder);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
