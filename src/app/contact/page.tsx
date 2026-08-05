import type { Metadata } from "next";
import { STORE } from "@/lib/store";
import { pageOpenGraph } from "@/lib/seo";
import { ContactForm } from "@/components/ContactForm";
import { OpenBadge } from "@/components/OpenBadge";

export const metadata: Metadata = pageOpenGraph({
  title: "Contact",
  description: `Contact ${STORE.name} at ${STORE.address.full}. Phone ${STORE.phone}. Opening hours Monday–Saturday.`,
  path: "/contact",
});

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14">
      <h1 className="font-display text-4xl font-bold">Contact</h1>
      <p className="mt-2 text-[var(--muted)]">
        We would love to hear from you.
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <div className="space-y-4">
          <OpenBadge />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Address
            </p>
            <p className="mt-1">{STORE.address.full}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Phone
            </p>
            <a
              href={STORE.phoneHref}
              className="mt-1 inline-block font-semibold text-[var(--orange)]"
            >
              {STORE.phone}
            </a>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              Opening hours
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {STORE.openingHours.map((d) => (
                <li key={d.day} className="flex justify-between gap-4">
                  <span>{d.day}</span>
                  <span className="text-[var(--muted)]">
                    {d.closed
                      ? "Closed"
                      : `${d.open?.replace(":00", "")}–${d.close?.replace(":00", "")}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <iframe
              title="Thilda Supermarket map"
              src={STORE.mapEmbedUrl}
              className="h-64 w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
        <ContactForm />
      </div>
    </div>
  );
}
