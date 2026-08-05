import type { Metadata } from "next";
import { STORE } from "@/lib/store";
import { pageOpenGraph } from "@/lib/seo";
import { OpenBadge } from "@/components/OpenBadge";

export const metadata: Metadata = pageOpenGraph({
  title: "About us",
  description: `Learn about ${STORE.name} (trading as ${STORE.legalName}) — a family-run African and Caribbean grocery store at ${STORE.address.full}.`,
  path: "/about",
});

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <OpenBadge className="mb-4" />
      <h1 className="font-display text-4xl font-bold sm:text-5xl">About us</h1>
      <div className="prose prose-stone mt-8 max-w-none space-y-4 text-[var(--ink)] leading-relaxed">
        <p>
          <strong>Thilda Supermarket</strong> is a family-run African and
          Caribbean grocery store in Torry, Aberdeen. We stock the everyday
          staples that make home cooking feel like home — rice and garri, palm
          oil and seasonings, frozen fish and meat, drinks, hair and braid
          products, tea, tinned goods and more.
        </p>
        <p>
          Whether you are shopping for a weeknight stew, Sunday jollof, or
          ingredients you cannot find elsewhere in Aberdeen, our shelves are
          stocked for the community we serve.
        </p>
        <p>
          Visit us at <strong>{STORE.address.full}</strong>, call{" "}
          <a href={STORE.phoneHref} className="text-[var(--orange)]">
            {STORE.phone}
          </a>
          , or order online for collection or UK delivery.
        </p>
      </div>
    </div>
  );
}
