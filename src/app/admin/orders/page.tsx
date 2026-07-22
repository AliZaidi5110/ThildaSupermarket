import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/store";
import { OrderStatusForm } from "@/components/admin/OrderStatusForm";

export const metadata: Metadata = { title: "Admin · Orders" };
export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  await requireAdmin();
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: { items: true },
    take: 50,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin" className="text-sm text-[var(--orange)]">
        ← Dashboard
      </Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Orders</h1>

      <ul className="mt-8 space-y-4">
        {orders.map((o) => (
          <li
            key={o.id}
            className="rounded-xl border border-[var(--border)] bg-white p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono font-bold">{o.orderNumber}</p>
                <p className="text-sm text-[var(--muted)]">
                  {o.email} · {new Date(o.createdAt).toLocaleString("en-GB")}
                </p>
                <p className="text-sm">
                  {o.fulfillmentType} · {formatPrice(Number(o.total))}
                  {!o.paidAt && " · unpaid"}
                </p>
              </div>
              <OrderStatusForm id={o.id} status={o.status} />
            </div>
            <ul className="mt-3 text-sm text-[var(--muted)]">
              {o.items.map((i) => (
                <li key={i.id}>
                  {i.quantity}× {i.name}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
