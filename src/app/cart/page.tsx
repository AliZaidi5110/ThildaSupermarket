"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import { formatPrice, STORE } from "@/lib/store";
import { CategoryImage } from "@/components/CategoryImage";

export default function CartPage() {
  const { items, setQuantity, removeItem, subtotal } = useCart();
  const total = subtotal();

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-bold">Your cart</h1>
        <p className="mt-3 text-[var(--muted)]">Your basket is empty.</p>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-lg bg-[var(--orange)] px-6 py-3 text-sm font-bold text-white"
        >
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold">Your cart</h1>
      <ul className="mt-8 divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {items.map((item) => (
          <li key={item.productId} className="flex gap-4 py-5">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-[var(--sand)]">
              <CategoryImage
                category={item.category}
                imageUrl={item.imageUrl}
                alt={item.name}
                variant="thumb"
                fill
                sizes="96px"
              />
            </div>
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Link
                  href={`/product/${item.slug}`}
                  className="font-semibold hover:text-[var(--orange)]"
                >
                  {item.name}
                </Link>
                <p className="text-sm text-[var(--muted)]">
                  {formatPrice(item.price)} each
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-lg border border-[var(--border)]">
                  <button
                    type="button"
                    className="px-3 py-1"
                    onClick={() =>
                      setQuantity(item.productId, item.quantity - 1)
                    }
                  >
                    −
                  </button>
                  <span className="min-w-8 text-center text-sm font-semibold">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    className="px-3 py-1"
                    onClick={() =>
                      setQuantity(item.productId, item.quantity + 1)
                    }
                  >
                    +
                  </button>
                </div>
                <p className="min-w-20 text-right font-bold">
                  {formatPrice(item.price * item.quantity)}
                </p>
                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  className="text-sm text-red-700 hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col items-end gap-4">
        <div className="text-right">
          <p className="text-sm text-[var(--muted)]">Subtotal</p>
          <p className="text-3xl font-bold text-[var(--leaf)]">
            {formatPrice(total)}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Delivery from {formatPrice(STORE.deliveryFee)} · free over{" "}
            {formatPrice(STORE.freeDeliveryThreshold)}
          </p>
        </div>
        <Link
          href="/checkout"
          className="rounded-xl bg-[var(--orange)] px-8 py-3.5 text-sm font-bold uppercase tracking-wider text-white hover:bg-[var(--orange-dark)]"
        >
          Proceed to checkout
        </Link>
      </div>
    </div>
  );
}
