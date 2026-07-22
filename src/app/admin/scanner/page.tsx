"use client";

import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { formatPrice } from "@/lib/store";

type LookupResult = {
  id: string;
  name: string;
  price: number;
  stock: number;
  barcode: string;
  category: string | null;
  slug: string;
};

export default function ScannerPage() {
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState("");
  const [stock, setStock] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function lookup(code: string) {
    setError("");
    setResult(null);
    const res = await fetch(
      `/api/admin/products/lookup?barcode=${encodeURIComponent(code)}`
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Not found");
      return;
    }
    setResult(data);
    setStock(data.stock);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const code = String(fd.get("barcode") || "").trim();
    if (!code) return;
    lookup(code);
    e.currentTarget.reset();
    inputRef.current?.focus();
  }

  async function saveStock() {
    if (!result || stock === null) return;
    const res = await fetch(`/api/admin/products/${result.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stock }),
    });
    if (!res.ok) {
      setError("Could not update stock");
      return;
    }
    setResult({ ...result, stock });
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <Link href="/admin" className="text-sm text-[var(--orange)]">
        ← Dashboard
      </Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Barcode scanner</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Scan with a USB/Bluetooth barcode scanner (types digits + Enter), or
        type a barcode manually.
      </p>

      <form onSubmit={onSubmit} className="mt-8">
        <input
          ref={inputRef}
          name="barcode"
          autoFocus
          autoComplete="off"
          placeholder="Scan or type barcode…"
          className="w-full rounded-xl border-2 border-[var(--orange)] px-4 py-4 font-mono text-lg outline-none focus:ring-2 focus:ring-[var(--orange)]/30"
        />
      </form>

      {error && <p className="mt-4 text-red-700">{error}</p>}

      {result && (
        <div className="mt-6 rounded-2xl border border-[var(--border)] bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            {result.category}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold">{result.name}</h2>
          <p className="mt-2 text-2xl font-bold text-[var(--leaf)]">
            {formatPrice(result.price)}
          </p>
          <p className="mt-1 font-mono text-sm">{result.barcode}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/barcode/${encodeURIComponent(result.barcode)}`}
            alt=""
            className="mt-3 max-w-full bg-white"
          />
          <div className="mt-4 flex items-center gap-3">
            <label className="text-sm font-medium">Stock</label>
            <input
              type="number"
              value={stock ?? 0}
              onChange={(e) => setStock(Number(e.target.value))}
              className="w-24 rounded-lg border border-[var(--border)] px-2 py-1.5"
            />
            <button
              type="button"
              onClick={saveStock}
              className="rounded-lg bg-[var(--leaf)] px-3 py-1.5 text-sm font-semibold text-white"
            >
              Update
            </button>
          </div>
          <Link
            href={`/product/${result.slug}`}
            className="mt-4 inline-block text-sm text-[var(--orange)] hover:underline"
          >
            View product page →
          </Link>
        </div>
      )}
    </div>
  );
}
