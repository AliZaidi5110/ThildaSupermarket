import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { ProductForm } from "@/components/admin/ProductForm";

export const metadata: Metadata = { title: "Admin · Edit product" };
export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: { id: string };
}) {
  await requireAdmin();
  const product = await prisma.product.findUnique({ where: { id: params.id } });
  if (!product) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin/products" className="text-sm text-[var(--orange)]">
        ← Products
      </Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Edit product</h1>
      <div className="mt-8">
        <ProductForm
          initial={{
            id: product.id,
            name: product.name,
            price: Number(product.price),
            barcode: product.barcode,
            category: product.category || "",
            stock: product.stock,
            weight: product.weight || "",
            description: product.description || "",
          }}
        />
      </div>
    </div>
  );
}
