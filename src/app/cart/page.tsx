"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { formatPrice, STORE } from "@/lib/store";
import { CategoryImage } from "@/components/CategoryImage";
import { LIFESTYLE } from "@/lib/lifestyle";

export default function CartPage() {
  const { items, setQuantity, removeItem, subtotal } = useCart();
  const total = subtotal();
  const hero = LIFESTYLE.cart;

  if (items.length === 0) {
    return (
      <div className="mx-auto grid max-w-6xl gap-0 lg:grid-cols-2">
        <div className="relative min-h-[320px] overflow-hidden bg-[var(--sand)] lg:min-h-[70vh]">
          <Image
            src={hero.src}
            alt={hero.alt}
            fill
            priority
            quality={90}
            sizes="(max-width:1024px) 100vw, 50vw"
            placeholder="blur"
            blurDataURL={hero.blur}
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-black/20" />
        </div>
        <div className="flex flex-col justify-center px-6 py-14 sm:px-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--orange)]">
            Your basket
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl">
            Your cart is empty
          </h1>
          <p className="mt-4 max-w-md text-[var(--muted)]">
            Add African, Caribbean and everyday groceries from Thilda — then
            checkout for collection in Torry or UK delivery.
          </p>
          <Link
            href="/shop"
            className="mt-8 inline-flex w-fit rounded-xl bg-[var(--orange)] px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-[var(--orange-dark)]"
          >
            Start shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="grid gap-10 lg:grid-cols-[1fr_340px] lg:items-start">
        <div>
          <h1 className="font-display text-4xl font-bold">Your cart</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {items.reduce((n, i) => n + i.quantity, 0)} item
            {items.reduce((n, i) => n + i.quantity, 0) === 1 ? "" : "s"}
          </p>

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
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[var(--sand)]">
            <Image
              src={hero.src}
              alt={hero.alt}
              fill
              quality={90}
              sizes="(max-width:1024px) 100vw, 340px"
              placeholder="blur"
              blurDataURL={hero.blur}
              className="object-cover"
            />
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm">
            <p className="text-sm text-[var(--muted)]">Subtotal</p>
            <p className="mt-1 text-3xl font-bold text-[var(--leaf)]">
              {formatPrice(total)}
            </p>
            <p className="mt-2 text-xs text-[var(--muted)]">
              Delivery from {formatPrice(STORE.deliveryFee)} · free over{" "}
              {formatPrice(STORE.freeDeliveryThreshold)}
            </p>
            <Link
              href="/checkout"
              className="mt-5 flex w-full items-center justify-center rounded-xl bg-[var(--orange)] px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-white hover:bg-[var(--orange-dark)]"
            >
              Proceed to checkout
            </Link>
            <Link
              href="/shop"
              className="mt-3 flex w-full items-center justify-center text-sm font-semibold text-[var(--leaf)] hover:underline"
            >
              Continue shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
