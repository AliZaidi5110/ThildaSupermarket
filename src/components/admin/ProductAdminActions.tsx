"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";

export function ProductAdminActions({ id }: { id: string }) {
  const router = useRouter();

  async function onDelete() {
    if (!confirm("Delete this product?")) return;
    await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="flex gap-2">
      <Link
        href={`/admin/products/${id}`}
        className="text-[var(--leaf)] hover:underline"
      >
        Edit
      </Link>
      <button
        type="button"
        onClick={onDelete}
        className="text-red-700 hover:underline"
      >
        Delete
      </button>
    </div>
  );
}
