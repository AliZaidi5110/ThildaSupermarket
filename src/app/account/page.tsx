import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/store";
import { AddressForm } from "@/components/AddressForm";

export const metadata: Metadata = { title: "My account" };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/account");

  const [orders, addresses] = await Promise.all([
    prisma.order.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: { items: true },
      take: 20,
    }),
    prisma.address.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold">My account</h1>
      <p className="mt-1 text-[var(--muted)]">
        Signed in as {session.user.email}
        {session.user.role === "ADMIN" && (
          <>
            {" · "}
            <Link href="/admin" className="text-[var(--orange)]">
              Admin dashboard
            </Link>
          </>
        )}
      </p>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-semibold">Order history</h2>
        {orders.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            No orders yet.{" "}
            <Link href="/shop" className="text-[var(--orange)]">
              Start shopping
            </Link>
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {orders.map((o) => (
              <li
                key={o.id}
                className="rounded-xl border border-[var(--border)] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono font-semibold">{o.orderNumber}</p>
                  <span className="rounded-full bg-[var(--sand)] px-2 py-0.5 text-xs font-semibold uppercase">
                    {o.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {new Date(o.createdAt).toLocaleDateString("en-GB")} ·{" "}
                  {o.items.length} item(s) · {formatPrice(Number(o.total))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-semibold">
          Saved addresses
        </h2>
        <ul className="mt-4 space-y-2">
          {addresses.map((a) => (
            <li
              key={a.id}
              className="rounded-xl border border-[var(--border)] p-4 text-sm"
            >
              {a.label && (
                <p className="font-semibold text-[var(--orange)]">{a.label}</p>
              )}
              <p>
                {a.line1}
                {a.line2 ? `, ${a.line2}` : ""}
              </p>
              <p>
                {a.city}
                {a.county ? `, ${a.county}` : ""} {a.postcode}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <AddressForm />
        </div>
      </section>
    </div>
  );
}
