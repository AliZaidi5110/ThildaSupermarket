"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { STORE } from "@/lib/store";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const items = useCart((s) => s.items);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setCount(items.reduce((n, i) => n + i.quantity, 0));
  }, [items]);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--cream)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="group flex items-baseline gap-2">
          <span className="font-display text-2xl font-bold tracking-tight text-[var(--leaf)] transition group-hover:text-[var(--orange)] sm:text-3xl">
            Thilda
          </span>
          <span className="hidden font-sans text-xs font-semibold uppercase tracking-[0.2em] text-[var(--muted)] sm:inline">
            Supermarket
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium transition",
                pathname === item.href
                  ? "bg-[var(--leaf)] text-white"
                  : "text-[var(--ink)] hover:bg-[var(--sand)]"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {session?.user ? (
            <div className="hidden items-center gap-2 sm:flex">
              {session.user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="rounded-md px-2 py-1.5 text-sm font-medium text-[var(--orange)] hover:underline"
                >
                  Admin
                </Link>
              )}
              <Link
                href="/account"
                className="rounded-md px-2 py-1.5 text-sm font-medium hover:bg-[var(--sand)]"
              >
                Account
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="rounded-md px-2 py-1.5 text-sm text-[var(--muted)] hover:text-[var(--ink)]"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-md px-2 py-1.5 text-sm font-medium hover:bg-[var(--sand)] sm:inline"
            >
              Sign in
            </Link>
          )}

          <Link
            href="/cart"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--orange)] text-white shadow-sm transition hover:bg-[var(--orange-dark)]"
            aria-label={`Cart, ${count} items`}
          >
            <CartIcon />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--leaf)] px-1 text-[10px] font-bold">
                {count}
              </span>
            )}
          </Link>

          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border)] md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            <span className="sr-only">Menu</span>
            <div className="flex flex-col gap-1.5">
              <span className="block h-0.5 w-5 bg-[var(--ink)]" />
              <span className="block h-0.5 w-5 bg-[var(--ink)]" />
              <span className="block h-0.5 w-5 bg-[var(--ink)]" />
            </div>
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[var(--border)] bg-[var(--cream)] px-4 py-3 md:hidden">
          <p className="mb-2 text-xs text-[var(--muted)]">{STORE.tagline}</p>
          <div className="flex flex-col gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium hover:bg-[var(--sand)]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href={session ? "/account" : "/login"}
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium hover:bg-[var(--sand)]"
            >
              {session ? "Account" : "Sign in"}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

function CartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M6 6h15l-1.5 9h-12L6 6zm0 0L5 3H2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="20" r="1.5" fill="currentColor" />
      <circle cx="18" cy="20" r="1.5" fill="currentColor" />
    </svg>
  );
}
