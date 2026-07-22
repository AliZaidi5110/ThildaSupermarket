import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { ProductForm } from "@/components/admin/ProductForm";

export const metadata: Metadata = { title: "Admin · New product" };

export default async function NewProductPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin/products" className="text-sm text-[var(--orange)]">
        ← Products
      </Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Add product</h1>
      <div className="mt-8">
        <ProductForm />
      </div>
    </div>
  );
}
