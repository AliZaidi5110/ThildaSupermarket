import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatPrice, STORE } from "@/lib/store";

export const metadata: Metadata = { title: "Order confirmed" };
export const dynamic = "force-dynamic";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: { order?: string; session_id?: string };
}) {
  const order = searchParams.order
    ? await prisma.order.findUnique({
        where: { orderNumber: searchParams.order },
        include: { items: true },
      })
    : null;

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-[var(--leaf)]">
        Thank you
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold">Order confirmed</h1>
      {order ? (
        <div className="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6 text-left">
          <p className="text-sm text-[var(--muted)]">Order number</p>
          <p className="font-mono text-lg font-bold">{order.orderNumber}</p>
          <p className="mt-4 text-sm">
            Fulfillment:{" "}
            <strong>
              {order.fulfillmentType === "COLLECTION"
                ? `Collect — ${STORE.address.full}`
                : "UK delivery"}
            </strong>
          </p>
          <ul className="mt-4 space-y-1 text-sm">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-2">
                <span>
                  {i.quantity}× {i.name}
                </span>
                <span>{formatPrice(Number(i.price) * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-right text-xl font-bold text-[var(--leaf)]">
            {formatPrice(Number(order.total))}
          </p>
          <p className="mt-3 text-xs text-[var(--muted)]">
            Confirmation will be emailed to {order.email} when email is
            configured.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-[var(--muted)]">
          Your payment was received. Check your email for details.
        </p>
      )}
      <Link
        href="/shop"
        className="mt-8 inline-block rounded-lg bg-[var(--orange)] px-6 py-3 text-sm font-bold text-white"
      >
        Continue shopping
      </Link>
    </div>
  );
}
