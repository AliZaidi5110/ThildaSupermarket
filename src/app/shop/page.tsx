import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/ProductCard";
import { ShopFilters } from "@/components/ShopFilters";
import { PrefetchNextPage } from "@/components/PrefetchNextPage";
import { ShopTasteSection } from "@/components/ShopTasteSection";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Browse African, Caribbean and international groceries at Thilda Supermarket, Aberdeen.",
};

export const dynamic = "force-dynamic";

/** 24 products/page — avoids loading ~400 images into the DOM at once */
const PAGE_SIZE = 24;

type SearchParams = {
  q?: string;
  category?: string;
  min?: string;
  max?: string;
  page?: string;
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where: Prisma.ProductWhereInput = {};

  if (searchParams.q) {
    where.name = { contains: searchParams.q };
  }
  if (searchParams.category) {
    where.category = searchParams.category;
  }
  if (searchParams.min || searchParams.max) {
    where.price = {};
    if (searchParams.min) where.price.gte = Number(searchParams.min);
    if (searchParams.max) where.price.lte = Number(searchParams.max);
  }

  const [total, products, categoryGroups] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.product.groupBy({
      by: ["category"],
      _count: { _all: true },
      orderBy: { category: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const categories = categoryGroups
    .filter((c) => c.category)
    .map((c) => ({ name: c.category as string, count: c._count._all }));

  const qs = new URLSearchParams();
  if (searchParams.q) qs.set("q", searchParams.q);
  if (searchParams.category) qs.set("category", searchParams.category);
  if (searchParams.min) qs.set("min", searchParams.min);
  if (searchParams.max) qs.set("max", searchParams.max);

  const showCollage =
    page === 1 &&
    !searchParams.q &&
    !searchParams.category &&
    !searchParams.min &&
    !searchParams.max;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {showCollage && <ShopTasteSection />}

      <div className="mb-8">
        <h1 className="font-display text-4xl font-bold">Shop</h1>
        <p className="mt-1 text-[var(--muted)]">
          {total} product{total === 1 ? "" : "s"}
          {searchParams.category ? ` in ${searchParams.category}` : ""}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <Suspense fallback={<div className="h-40 animate-pulse rounded bg-[var(--sand)]" />}>
          <ShopFilters categories={categories} />
        </Suspense>

        <div>
          {products.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] p-10 text-center text-[var(--muted)]">
              No products match your filters.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {products.map((p, i) => (
                <ProductCard
                  key={p.id}
                  priority={i < 4}
                  product={{ ...p, price: Number(p.price) }}
                />
              ))}
            </div>
          )}

          {page < totalPages && (
            <PrefetchNextPage
              href={`/shop?${(() => {
                const n = new URLSearchParams(qs);
                n.set("page", String(page + 1));
                return n.toString();
              })()}`}
            />
          )}

          {totalPages > 1 && (
            <nav className="mt-10 flex flex-wrap items-center justify-center gap-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - page) <= 2
                )
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  const showEllipsis = prev && p - prev > 1;
                  const linkQs = new URLSearchParams(qs);
                  linkQs.set("page", String(p));
                  return (
                    <span key={p} className="flex items-center gap-2">
                      {showEllipsis && (
                        <span className="text-[var(--muted)]">…</span>
                      )}
                      <Link
                        href={`/shop?${linkQs.toString()}`}
                        className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-semibold ${
                          p === page
                            ? "bg-[var(--orange)] text-white"
                            : "border border-[var(--border)] hover:bg-[var(--sand)]"
                        }`}
                      >
                        {p}
                      </Link>
                    </span>
                  );
                })}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
