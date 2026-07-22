"use client";

import { useRouter } from "next/navigation";

const STATUSES = [
  "PROCESSING",
  "DISPATCHED",
  "COLLECTED",
  "DELIVERED",
  "CANCELLED",
] as const;

export function OrderStatusForm({
  id,
  status,
}: {
  id: string;
  status: string;
}) {
  const router = useRouter();

  async function onChange(next: string) {
    await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    router.refresh();
  }

  return (
    <select
      value={status}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-lg border border-[var(--border)] px-2 py-1.5 text-sm font-semibold"
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}
