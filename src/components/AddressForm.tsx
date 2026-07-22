"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function AddressForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: fd.get("label"),
        line1: fd.get("line1"),
        line2: fd.get("line2"),
        city: fd.get("city"),
        county: fd.get("county"),
        postcode: fd.get("postcode"),
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json();
      setMsg(data.error || "Could not save");
      return;
    }
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <h3 className="font-semibold sm:col-span-2">Add address</h3>
      <input
        name="label"
        placeholder="Label (Home, Work…)"
        className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm sm:col-span-2"
      />
      <input
        name="line1"
        required
        placeholder="Address line 1"
        className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm sm:col-span-2"
      />
      <input
        name="line2"
        placeholder="Address line 2"
        className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm sm:col-span-2"
      />
      <input
        name="city"
        required
        placeholder="Town / city"
        className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm"
      />
      <input
        name="county"
        placeholder="County"
        className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm"
      />
      <input
        name="postcode"
        required
        placeholder="Postcode"
        className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm sm:col-span-2"
      />
      {msg && <p className="text-sm text-red-700 sm:col-span-2">{msg}</p>}
      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-[var(--leaf)] px-4 py-2 text-sm font-semibold text-white sm:col-span-2"
      >
        {loading ? "Saving…" : "Save address"}
      </button>
    </form>
  );
}
