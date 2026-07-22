"use client";

import { useEffect, useState } from "react";
import { getOpenStatus, type OpenStatus } from "@/lib/hours";
import { STORE } from "@/lib/store";
import { cn } from "@/lib/utils";

export function OpenBadge({ className }: { className?: string }) {
  const [status, setStatus] = useState<OpenStatus | null>(null);

  useEffect(() => {
    const tick = () => setStatus(getOpenStatus());
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  if (!status) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-black/10 px-3 py-1 text-xs font-semibold",
          className
        )}
      >
        …
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
        status.isOpen
          ? "bg-emerald-600 text-white"
          : "bg-stone-700 text-white",
        className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status.isOpen ? "bg-emerald-200 animate-pulse" : "bg-stone-400"
        )}
      />
      {status.label}
      <span className="font-normal opacity-80">· {status.todayLabel}</span>
    </span>
  );
}

export function StoreInfoBar() {
  return (
    <div className="border-y border-[var(--border)] bg-[var(--sand)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[var(--ink)]">
          <span className="font-semibold">Visit:</span> {STORE.address.full}
        </p>
        <a
          href={STORE.phoneHref}
          className="font-semibold text-[var(--orange)] hover:underline"
        >
          {STORE.phone}
        </a>
        <OpenBadge />
      </div>
    </div>
  );
}
