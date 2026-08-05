import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/store";
import {
  breadcrumbJsonLd,
  enrichProductDescription,
  productJsonLd,
  productOpenGraph,
} from "@/lib/seo";
import { ProductHeroImage } from "@/components/ProductHeroImage";
import { ProductCard } from "@/components/ProductCard";
import { AddToCartPanel } from "@/components/AddToCartPanel";

export const dynamic = "force-dynamic";

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await prisma.product.findUnique({
    where: { slug: params.slug },
  });
  if (!product) return { title: "Product not found" };

  const price = Number(product.price);
  const description =
    product.description &&
    !product.description.includes("— available at Thilda Supermarket")
      ? product.description
      : enrichProductDescription({
          name: product.name,
          category: product.category,
          weight: product.weight,
          price,
        });

  return productOpenGraph({
    name: product.name,
    description,
    slug: product.slug,
    price,
    category: product.category,
    imageUrl: product.imageUrl,
  });
}

export default async function ProductPage({ params }: Props) {
  const product = await prisma.product.findUnique({
    where: { slug: params.slug },
  });
  if (!product) notFound();

  const related = await prisma.product.findMany({
    where: {
      category: product.category,
      NOT: { id: product.id },
    },
    take: 4,
  });

  const price = Number(product.price);
  const displayDescription =
    product.description &&
    !product.description.includes("— available at Thilda Supermarket")
      ? product.description
      : enrichProductDescription({
          name: product.name,
          category: product.category,
          weight: product.weight,
          price,
        });

  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Shop", path: "/shop" },
    ...(product.category
      ? [
          {
            name: product.category,
            path: `/shop?category=${encodeURIComponent(product.category)}`,
          },
        ]
      : []),
    { name: product.name, path: `/product/${product.slug}` },
  ];

  const schemas = [
    productJsonLd({
      name: product.name,
      description: displayDescription,
      barcode: product.barcode,
      slug: product.slug,
      price,
      stock: product.stock,
      category: product.category,
      imageUrl: product.imageUrl,
      weight: product.weight,
    }),
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {schemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-[var(--muted)]">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/shop" className="hover:text-[var(--orange)]">
              Shop
            </Link>
          </li>
          {product.category && (
            <li className="flex items-center gap-1">
              <span aria-hidden className="mx-1">
                /
              </span>
              <Link
                href={`/shop?category=${encodeURIComponent(product.category)}`}
                className="hover:text-[var(--orange)]"
              >
                {product.category}
              </Link>
            </li>
          )}
          <li className="flex items-center gap-1">
            <span aria-hidden className="mx-1">
              /
            </span>
            <span className="text-[var(--ink)]">{product.name}</span>
          </li>
        </ol>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-[var(--sand)]">
          <ProductHeroImage
            category={product.category}
            imageUrl={product.imageUrl}
            alt={product.name}
          />
        </div>

        <div>
          {product.category && (
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--orange)]">
              {product.category}
            </p>
          )}
          <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-3 text-3xl font-bold text-[var(--leaf)]">
            {formatPrice(price)}
          </p>
          {product.weight && (
            <p className="mt-1 text-sm text-[var(--muted)]">
              {/^per\s/i.test(product.weight)
                ? product.weight
                : `Weight / size: ${product.weight}`}
            </p>
          )}
          <p className="mt-4 leading-relaxed text-[var(--muted)]">
            {displayDescription}
          </p>

          <div className="mt-6 rounded-xl border border-[var(--border)] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Barcode / SKU
            </p>
            <p className="mt-1 font-mono text-sm">{product.barcode}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/barcode/${encodeURIComponent(product.barcode)}`}
              alt={`Barcode ${product.barcode}`}
              width={320}
              height={80}
              className="mt-3 h-auto w-full max-w-xs bg-white"
              loading="lazy"
            />
          </div>

          <AddToCartPanel
            product={{
              id: product.id,
              slug: product.slug,
              name: product.name,
              price,
              barcode: product.barcode,
              imageUrl: product.imageUrl,
              category: product.category,
              stock: product.stock,
            }}
          />
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl font-bold">Related products</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={{ ...p, price: Number(p.price) }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
