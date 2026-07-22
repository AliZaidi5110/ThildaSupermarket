import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/store";
import { ProductAdminActions } from "@/components/admin/ProductAdminActions";
import { CsvImportForm } from "@/components/admin/CsvImportForm";

export const metadata: Metadata = { title: "Admin · Products" };
export const dynamic = "force-dynamic";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  await requireAdmin();
  const q = searchParams.q?.trim();
  const products = await prisma.product.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q } },
            { barcode: { contains: q } },
          ],
        }
      : undefined,
    orderBy: { name: "asc" },
    take: 100,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin" className="text-sm text-[var(--orange)]">
            ← Dashboard
          </Link>
          <h1 className="font-display text-3xl font-bold">Products</h1>
        </div>
        <Link
          href="/admin/products/new"
          className="rounded-lg bg-[var(--orange)] px-4 py-2 text-sm font-bold text-white"
        >
          Add product
        </Link>
      </div>

      <form className="mt-6">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search name or barcode…"
          className="w-full max-w-md rounded-lg border border-[var(--border)] px-3 py-2 text-sm"
        />
      </form>

      <div className="mt-8">
        <CsvImportForm />
      </div>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-[var(--muted)]">
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Price</th>
              <th className="py-2 pr-3">Stock</th>
              <th className="py-2 pr-3">Barcode</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-[var(--border)]/50">
                <td className="py-2 pr-3">
                  <Link
                    href={`/admin/products/${p.id}`}
                    className="font-medium hover:text-[var(--orange)]"
                  >
                    {p.name}
                  </Link>
                  <p className="text-xs text-[var(--muted)]">{p.category}</p>
                </td>
                <td className="py-2 pr-3">{formatPrice(Number(p.price))}</td>
                <td className="py-2 pr-3">{p.stock}</td>
                <td className="py-2 pr-3 font-mono text-xs">{p.barcode}</td>
                <td className="py-2">
                  <ProductAdminActions id={p.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
