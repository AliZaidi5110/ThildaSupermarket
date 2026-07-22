import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="font-display text-4xl font-bold">Page not found</h1>
      <p className="mt-3 text-[var(--muted)]">
        That page does not exist or the product was removed.
      </p>
      <Link
        href="/shop"
        className="mt-6 inline-block rounded-lg bg-[var(--orange)] px-5 py-2.5 text-sm font-bold text-white"
      >
        Back to shop
      </Link>
    </div>
  );
}
