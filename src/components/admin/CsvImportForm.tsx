"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function CsvImportForm() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file") as File | null;
    if (!file) return;
    const text = await file.text();
    const res = await fetch("/api/admin/products/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv: text }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setMsg(data.error || "Import failed");
      return;
    }
    setMsg(`Imported ${data.imported} products (${data.updated} updated)`);
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--sand)]/40 p-4"
    >
      <p className="font-semibold">Bulk CSV import</p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Columns: name, price, barcode (optional), category (optional), stock
        (optional), weight (optional)
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input name="file" type="file" accept=".csv,.txt" required />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-[var(--leaf)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Importing…" : "Import"}
        </button>
      </div>
      {msg && <p className="mt-2 text-sm">{msg}</p>}
    </form>
  );
}
