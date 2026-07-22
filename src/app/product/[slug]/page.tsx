import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatPrice, STORE } from "@/lib/store";
import { productFullUrl } from "@/lib/images";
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
  return {
    title: product.name,
    description:
      product.description ||
      `${product.name} for ${formatPrice(Number(product.price))} at ${STORE.name}`,
  };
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
  const image = productFullUrl(product.category, product.imageUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: product.barcode,
    gtin13: product.barcode.length === 13 ? product.barcode : undefined,
    image,
    category: product.category,
    offers: {
      "@type": "Offer",
      priceCurrency: "GBP",
      price: price.toFixed(2),
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: STORE.name },
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="mb-6 text-sm text-[var(--muted)]">
        <Link href="/shop" className="hover:text-[var(--orange)]">
          Shop
        </Link>
        {product.category && (
          <>
            <span className="mx-2">/</span>
            <Link
              href={`/shop?category=${encodeURIComponent(product.category)}`}
              className="hover:text-[var(--orange)]"
            >
              {product.category}
            </Link>
          </>
        )}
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
              Weight / size: {product.weight}
            </p>
          )}
          <p className="mt-4 leading-relaxed text-[var(--muted)]">
            {product.description}
          </p>

          <div className="mt-6 rounded-xl border border-[var(--border)] bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Barcode / SKU
            </p>
            <p className="mt-1 font-mono text-sm">{product.barcode}</p>
            {/* Barcode PNG from API — keep native img (dynamic generated) */}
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
