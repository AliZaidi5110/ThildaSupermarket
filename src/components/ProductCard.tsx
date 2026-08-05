"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/store";
import { CategoryImage } from "./CategoryImage";

export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  price: number | string;
  barcode: string;
  category: string | null;
  imageUrl: string | null;
  stock: number;
  weight?: string | null;
};

export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductCardData;
  /** First above-the-fold cards only */
  priority?: boolean;
}) {
  const addItem = useCart((s) => s.addItem);
  const price =
    typeof product.price === "string"
      ? parseFloat(product.price)
      : Number(product.price);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <Link
        href={`/product/${product.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-[var(--sand)]"
        prefetch={false}
      >
        <CategoryImage
          category={product.category}
          imageUrl={product.imageUrl}
          alt={product.name}
          variant="thumb"
          fill
          priority={priority}
          sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw"
          className="transition duration-500 group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        {product.category && (
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {product.category}
          </p>
        )}
        <Link
          href={`/product/${product.slug}`}
          className="line-clamp-2 font-display text-base font-semibold leading-snug text-[var(--ink)] hover:text-[var(--orange)]"
          prefetch={false}
        >
          {product.name}
        </Link>
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <div>
            <p className="text-lg font-bold text-[var(--leaf)]">
              {formatPrice(price)}
            </p>
            {product.weight && (
              <p className="text-xs text-[var(--muted)]">{product.weight}</p>
            )}
          </div>
          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() =>
              addItem({
                productId: product.id,
                slug: product.slug,
                name: product.name,
                price,
                barcode: product.barcode,
                imageUrl: product.imageUrl,
                category: product.category,
                stock: product.stock,
              })
            }
            className="rounded-lg bg-[var(--orange)] px-3 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[var(--orange-dark)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {product.stock <= 0 ? "Out of stock" : "Add to Cart"}
          </button>
        </div>
      </div>
    </article>
  );
}
