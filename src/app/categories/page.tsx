import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { blurDataUrl, categoryImageUrl } from "@/lib/images";
import { pageOpenGraph } from "@/lib/seo";
import { STORE } from "@/lib/store";

export const metadata: Metadata = pageOpenGraph({
  title: "Categories",
  description: `Browse grocery categories at ${STORE.name} — rice, swallow flours, oils, spices, frozen fish, drinks and more.`,
  path: "/categories",
});

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const groups = await prisma.product.groupBy({
    by: ["category"],
    _count: { _all: true },
    orderBy: { category: "asc" },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <h1 className="font-display text-4xl font-bold">Categories</h1>
      <p className="mt-2 text-[var(--muted)]">
        Find African, Caribbean and international staples by aisle.
      </p>
      <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {groups
          .filter((g) => g.category)
          .map((g) => (
            <Link
              key={g.category}
              href={`/shop?category=${encodeURIComponent(g.category!)}`}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--sand)]"
            >
              <Image
                src={categoryImageUrl(g.category)}
                alt={g.category!}
                fill
                sizes="(max-width:768px) 50vw, 25vw"
                placeholder="blur"
                blurDataURL={blurDataUrl(g.category)}
                className="object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
              <div className="absolute bottom-0 p-3 text-white">
                <p className="font-display font-bold">{g.category}</p>
                <p className="text-xs text-white/70">
                  {g._count._all} products
                </p>
              </div>
            </Link>
          ))}
      </div>
    </div>
  );
}
