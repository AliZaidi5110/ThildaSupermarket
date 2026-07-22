"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORIES } from "@/lib/store";

export type ProductFormValues = {
  id?: string;
  name: string;
  price: number;
  barcode: string;
  category: string;
  stock: number;
  weight: string;
  description: string;
};

export function ProductForm({ initial }: { initial?: ProductFormValues }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [barcode, setBarcode] = useState(initial?.barcode || "");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get("name")),
      price: Number(fd.get("price")),
      barcode: String(fd.get("barcode")),
      category: String(fd.get("category")) || null,
      stock: Number(fd.get("stock")),
      weight: String(fd.get("weight")) || null,
      description: String(fd.get("description")) || null,
    };

    const url = initial?.id
      ? `/api/admin/products/${initial.id}`
      : "/api/admin/products";
    const method = initial?.id ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Save failed");
      return;
    }
    router.push("/admin/products");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-xl space-y-4">
      <input
        name="name"
        required
        defaultValue={initial?.name}
        placeholder="Product name"
        className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          name="price"
          type="number"
          step="0.01"
          min="0"
          required
          defaultValue={initial?.price}
          placeholder="Price (GBP)"
          className="rounded-lg border border-[var(--border)] px-3 py-2.5"
        />
        <input
          name="stock"
          type="number"
          min="0"
          required
          defaultValue={initial?.stock ?? 50}
          placeholder="Stock"
          className="rounded-lg border border-[var(--border)] px-3 py-2.5"
        />
      </div>
      <input
        name="barcode"
        required
        value={barcode}
        onChange={(e) => setBarcode(e.target.value)}
        placeholder="Barcode (EAN/UPC)"
        className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5 font-mono"
      />
      {barcode && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/barcode/${encodeURIComponent(barcode)}`}
          alt="Barcode preview"
          className="h-auto max-w-xs bg-white"
        />
      )}
      <select
        name="category"
        defaultValue={initial?.category || ""}
        className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5"
      >
        <option value="">Select category</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <input
        name="weight"
        defaultValue={initial?.weight}
        placeholder="Weight / size (optional)"
        className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5"
      />
      <textarea
        name="description"
        rows={3}
        defaultValue={initial?.description}
        placeholder="Description"
        className="w-full rounded-lg border border-[var(--border)] px-3 py-2.5"
      />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="rounded-xl bg-[var(--orange)] px-6 py-3 font-bold text-white disabled:opacity-60"
      >
        {loading ? "Saving…" : "Save product"}
      </button>
    </form>
  );
}
