"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/store";

type Props = {
  product: {
    id: string;
    slug: string;
    name: string;
    price: number;
    barcode: string;
    imageUrl: string | null;
    category: string | null;
    stock: number;
  };
};

export function AddToCartPanel({ product }: Props) {
  const [qty, setQty] = useState(1);
  const addItem = useCart((s) => s.addItem);
  const [added, setAdded] = useState(false);

  return (
    <div className="mt-6 space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium text-[var(--muted)]">Qty</label>
        <div className="inline-flex items-center rounded-lg border border-[var(--border)]">
          <button
            type="button"
            className="px-3 py-2 text-lg"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
          >
            −
          </button>
          <span className="min-w-10 text-center font-semibold">{qty}</span>
          <button
            type="button"
            className="px-3 py-2 text-lg"
            onClick={() =>
              setQty((q) => Math.min(product.stock, q + 1))
            }
          >
            +
          </button>
        </div>
        <span className="text-sm text-[var(--muted)]">
          {product.stock > 0
            ? `${product.stock} in stock`
            : "Out of stock"}
        </span>
      </div>

      <button
        type="button"
        disabled={product.stock <= 0}
        onClick={() => {
          addItem(
            {
              productId: product.id,
              slug: product.slug,
              name: product.name,
              price: product.price,
              barcode: product.barcode,
              imageUrl: product.imageUrl,
              category: product.category,
              stock: product.stock,
            },
            qty
          );
          setAdded(true);
          setTimeout(() => setAdded(false), 2000);
        }}
        className="w-full rounded-xl bg-[var(--orange)] py-3.5 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-[var(--orange-dark)] disabled:opacity-50 sm:w-auto sm:px-10"
      >
        {added ? "Added!" : `Add to Cart — ${formatPrice(product.price * qty)}`}
      </button>
    </div>
  );
}
