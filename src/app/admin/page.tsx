import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { formatPrice, STORE } from "@/lib/store";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();

  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    productCount,
    lowStock,
    ordersToday,
    ordersWeek,
    recentOrders,
    topItems,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.product.findMany({
      where: { stock: { lte: STORE.lowStockThreshold } },
      orderBy: { stock: "asc" },
      take: 8,
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: dayAgo }, paidAt: { not: null } },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: weekAgo }, paidAt: { not: null } },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { items: true },
    }),
    prisma.orderItem.groupBy({
      by: ["name"],
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  const dailyRevenue = ordersToday.reduce((s, o) => s + Number(o.total), 0);
  const weeklyRevenue = ordersWeek.reduce((s, o) => s + Number(o.total), 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold">Admin</h1>
          <p className="text-[var(--muted)]">Thilda Supermarket dashboard</p>
        </div>
        <nav className="flex flex-wrap gap-2 text-sm font-semibold">
          <Link href="/admin/products" className="rounded-lg bg-[var(--leaf)] px-3 py-2 text-white">
            Products
          </Link>
          <Link href="/admin/orders" className="rounded-lg border border-[var(--border)] px-3 py-2">
            Orders
          </Link>
          <Link href="/admin/scanner" className="rounded-lg border border-[var(--border)] px-3 py-2">
            Barcode scanner
          </Link>
        </nav>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Products", value: String(productCount) },
          { label: "Daily revenue", value: formatPrice(dailyRevenue) },
          { label: "Weekly revenue", value: formatPrice(weeklyRevenue) },
          {
            label: "Low stock",
            value: String(lowStock.length),
            warn: lowStock.length > 0,
          },
        ].map((s) => (
          <div
            key={s.label}
            className={`rounded-xl border p-4 ${
              s.warn
                ? "border-amber-400 bg-amber-50"
                : "border-[var(--border)] bg-white"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              {s.label}
            </p>
            <p className="mt-1 font-display text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-xl font-semibold">
            Low stock alerts
          </h2>
          <ul className="mt-3 space-y-2">
            {lowStock.length === 0 && (
              <li className="text-sm text-[var(--muted)]">All stock healthy</li>
            )}
            {lowStock.map((p) => (
              <li
                key={p.id}
                className="flex justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm"
              >
                <span className="line-clamp-1">{p.name}</span>
                <span className="font-bold text-amber-800">{p.stock}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold">
            Top-selling products
          </h2>
          <ul className="mt-3 space-y-2">
            {topItems.length === 0 && (
              <li className="text-sm text-[var(--muted)]">No sales yet</li>
            )}
            {topItems.map((t) => (
              <li
                key={t.name}
                className="flex justify-between rounded-lg border border-[var(--border)] px-3 py-2 text-sm"
              >
                <span className="line-clamp-1">{t.name}</span>
                <span className="font-semibold">{t._sum.quantity || 0} sold</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Recent orders</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((o) => (
                <tr key={o.id} className="border-b border-[var(--border)]/60">
                  <td className="py-2 pr-4 font-mono">{o.orderNumber}</td>
                  <td className="py-2 pr-4">{o.status}</td>
                  <td className="py-2 pr-4">{formatPrice(Number(o.total))}</td>
                  <td className="py-2">
                    {new Date(o.createdAt).toLocaleString("en-GB")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
