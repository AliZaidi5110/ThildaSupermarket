"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import { formatPrice, STORE } from "@/lib/store";

export default function CheckoutPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { items, subtotal, clear } = useCart();
  const [fulfillment, setFulfillment] = useState<"COLLECTION" | "DELIVERY">(
    "COLLECTION"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const sub = subtotal();
  const deliveryFee =
    fulfillment === "DELIVERY"
      ? sub >= STORE.freeDeliveryThreshold
        ? 0
        : STORE.deliveryFee
      : 0;
  const total = sub + deliveryFee;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold">Checkout</h1>
        <p className="mt-2 text-[var(--muted)]">Your cart is empty.</p>
        <Link href="/shop" className="mt-4 inline-block text-[var(--orange)]">
          Back to shop
        </Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const fd = new FormData(e.currentTarget);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          phone: fd.get("phone"),
          fulfillment,
          shippingName: fd.get("shippingName"),
          shippingLine1: fd.get("shippingLine1"),
          shippingLine2: fd.get("shippingLine2"),
          shippingCity: fd.get("shippingCity"),
          shippingCounty: fd.get("shippingCounty"),
          shippingPostcode: fd.get("shippingPostcode"),
          notes: fd.get("notes"),
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");

      if (data.url) {
        clear();
        window.location.href = data.url;
        return;
      }
      if (data.orderNumber) {
        clear();
        router.push(`/checkout/success?order=${data.orderNumber}`);
        return;
      }
      throw new Error("Unexpected response");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold">Checkout</h1>
      {!session && (
        <p className="mt-2 text-sm text-[var(--muted)]">
          Guest checkout available — or{" "}
          <Link href="/login?callbackUrl=/checkout" className="text-[var(--orange)]">
            sign in
          </Link>{" "}
          to save your details.
        </p>
      )}

      <form onSubmit={onSubmit} className="mt-8 grid gap-8 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <fieldset className="space-y-3">
            <legend className="font-display text-xl font-semibold">
              Contact
            </legend>
            <input
              name="email"
              type="email"
              required
              defaultValue={session?.user?.email || ""}
              placeholder="Email"
              className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5"
            />
            <input
              name="phone"
              type="tel"
              placeholder="Phone (optional)"
              className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5"
            />
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="font-display text-xl font-semibold">
              Fulfillment
            </legend>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-[var(--border)] p-4 has-[:checked]:border-[var(--orange)] has-[:checked]:bg-[var(--sand)]/50">
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === "COLLECTION"}
                onChange={() => setFulfillment("COLLECTION")}
              />
              <span>
                <span className="font-semibold">Collect from store</span>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  {STORE.address.full}
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-[var(--border)] p-4 has-[:checked]:border-[var(--orange)] has-[:checked]:bg-[var(--sand)]/50">
              <input
                type="radio"
                name="fulfillment"
                checked={fulfillment === "DELIVERY"}
                onChange={() => setFulfillment("DELIVERY")}
              />
              <span>
                <span className="font-semibold">UK delivery</span>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  From {formatPrice(STORE.deliveryFee)} · free over{" "}
                  {formatPrice(STORE.freeDeliveryThreshold)}
                </span>
              </span>
            </label>
          </fieldset>

          {fulfillment === "DELIVERY" && (
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="mb-2 font-display text-xl font-semibold sm:col-span-2">
                Delivery address
              </legend>
              <input
                name="shippingName"
                required
                placeholder="Full name"
                className="rounded-lg border border-[var(--border)] px-3 py-2.5 sm:col-span-2"
              />
              <input
                name="shippingLine1"
                required
                placeholder="Address line 1"
                className="rounded-lg border border-[var(--border)] px-3 py-2.5 sm:col-span-2"
              />
              <input
                name="shippingLine2"
                placeholder="Address line 2"
                className="rounded-lg border border-[var(--border)] px-3 py-2.5 sm:col-span-2"
              />
              <input
                name="shippingCity"
                required
                placeholder="Town / city"
                className="rounded-lg border border-[var(--border)] px-3 py-2.5"
              />
              <input
                name="shippingCounty"
                placeholder="County"
                className="rounded-lg border border-[var(--border)] px-3 py-2.5"
              />
              <input
                name="shippingPostcode"
                required
                placeholder="Postcode"
                className="rounded-lg border border-[var(--border)] px-3 py-2.5 sm:col-span-2"
              />
            </fieldset>
          )}

          <textarea
            name="notes"
            rows={3}
            placeholder="Order notes (optional)"
            className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5"
          />
        </div>

        <aside className="lg:col-span-2">
          <div className="sticky top-24 rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm">
            <h2 className="font-display text-lg font-semibold">Summary</h2>
            <ul className="mt-4 max-h-60 space-y-2 overflow-auto text-sm">
              {items.map((i) => (
                <li key={i.productId} className="flex justify-between gap-2">
                  <span className="line-clamp-1">
                    {i.quantity}× {i.name}
                  </span>
                  <span className="shrink-0 font-medium">
                    {formatPrice(i.price * i.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-1 border-t border-[var(--border)] pt-4 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatPrice(sub)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>
                  {fulfillment === "COLLECTION"
                    ? "Free (collection)"
                    : formatPrice(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="text-[var(--leaf)]">{formatPrice(total)}</span>
              </div>
            </div>
            {error && (
              <p className="mt-3 text-sm text-red-700">{error}</p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="mt-5 w-full rounded-xl bg-[var(--orange)] py-3.5 text-sm font-bold uppercase tracking-wider text-white hover:bg-[var(--orange-dark)] disabled:opacity-60"
            >
              {loading ? "Processing…" : "Place order"}
            </button>
            <p className="mt-2 text-center text-xs text-[var(--muted)]">
              Demo checkout (Stripe can be added later) · GBP
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
