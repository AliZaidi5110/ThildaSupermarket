import Link from "next/link";
import { STORE } from "@/lib/store";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--leaf-dark)] text-[var(--cream)]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
        <div>
          <p className="font-display text-2xl font-bold">Thilda Supermarket</p>
          <p className="mt-2 text-sm text-white/75">{STORE.tagline}</p>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-[var(--orange-light)]">
            Visit us
          </p>
          <p className="mt-2 text-sm leading-relaxed text-white/85">
            {STORE.address.full}
          </p>
          <a
            href={STORE.phoneHref}
            className="mt-2 inline-block text-sm font-medium text-[var(--orange-light)] hover:underline"
          >
            {STORE.phone}
          </a>
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-[var(--orange-light)]">
            Quick links
          </p>
          <ul className="mt-2 space-y-1 text-sm text-white/85">
            <li>
              <Link href="/shop" className="hover:text-white">
                Shop
              </Link>
            </li>
            <li>
              <Link href="/delivery" className="hover:text-white">
                Delivery & Returns
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white">
                Contact
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-white">
                About
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/60">
        © {new Date().getFullYear()} {STORE.name}. All rights reserved.
      </div>
    </footer>
  );
}
