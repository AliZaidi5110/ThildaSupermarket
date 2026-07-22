"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

const CATEGORIES = [
  "Rice & Grains",
  "Swallow & Flours",
  "Oils",
  "Spices & Seasoning",
  "Frozen Fish & Meat",
  "Fresh Produce",
  "Drinks & Beverages",
  "Hair & Beauty",
  "Snacks",
  "Baby & Dairy",
  "Tinned & Packaged Goods",
  "Tea & Hot Drinks",
];

export function ShopFilters({
  categories,
}: {
  categories: { name: string; count: number }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([k, v]) => {
        if (!v) params.delete(k);
        else params.set(k, v);
      });
      params.delete("page");
      startTransition(() => {
        router.push(`/shop?${params.toString()}`);
      });
    },
    [router, searchParams]
  );

  const currentCategory = searchParams.get("category") || "";
  const q = searchParams.get("q") || "";
  const min = searchParams.get("min") || "";
  const max = searchParams.get("max") || "";

  return (
    <aside className={`space-y-6 ${pending ? "opacity-70" : ""}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          update({ q: String(fd.get("q") || "") || null });
        }}
      >
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
          Search
        </label>
        <div className="mt-2 flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Product name…"
            className="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--orange)]"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--leaf)] px-3 py-2 text-sm font-semibold text-white"
          >
            Go
          </button>
        </div>
      </form>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
          Category
        </p>
        <ul className="mt-2 space-y-1">
          <li>
            <button
              type="button"
              onClick={() => update({ category: null })}
              className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${
                !currentCategory
                  ? "bg-[var(--leaf)] text-white"
                  : "hover:bg-[var(--sand)]"
              }`}
            >
              All products
            </button>
          </li>
          {(categories.length
            ? categories
            : CATEGORIES.map((name) => ({ name, count: 0 }))
          ).map((c) => (
            <li key={c.name}>
              <button
                type="button"
                onClick={() => update({ category: c.name })}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm ${
                  currentCategory === c.name
                    ? "bg-[var(--leaf)] text-white"
                    : "hover:bg-[var(--sand)]"
                }`}
              >
                <span>{c.name}</span>
                <span className="text-xs opacity-70">{c.count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          update({
            min: String(fd.get("min") || "") || null,
            max: String(fd.get("max") || "") || null,
          });
        }}
        className="space-y-2"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
          Price (£)
        </p>
        <div className="flex gap-2">
          <input
            name="min"
            type="number"
            step="0.01"
            min="0"
            defaultValue={min}
            placeholder="Min"
            className="w-full rounded-lg border border-[var(--border)] px-2 py-1.5 text-sm"
          />
          <input
            name="max"
            type="number"
            step="0.01"
            min="0"
            defaultValue={max}
            placeholder="Max"
            className="w-full rounded-lg border border-[var(--border)] px-2 py-1.5 text-sm"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-lg border border-[var(--border)] py-1.5 text-sm font-medium hover:bg-[var(--sand)]"
        >
          Apply
        </button>
      </form>
    </aside>
  );
}
