import type { Metadata } from "next";
import { STORE } from "@/lib/store";
import { pageOpenGraph } from "@/lib/seo";

export const metadata: Metadata = pageOpenGraph({
  title: "Delivery & Returns",
  description: `Delivery and returns for ${STORE.name}, Aberdeen — free delivery over £${STORE.freeDeliveryThreshold}, or collect from Torry.`,
  path: "/delivery",
});

export default function DeliveryPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="font-display text-4xl font-bold">Delivery & Returns</h1>
      <div className="mt-8 space-y-6 text-[var(--ink)] leading-relaxed">
        <section>
          <h2 className="font-display text-xl font-semibold">Collection</h2>
          <p className="mt-2 text-[var(--muted)]">
            Collect your order free of charge from {STORE.address.full} during
            opening hours. Bring your order confirmation.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-semibold">Delivery</h2>
          <p className="mt-2 text-[var(--muted)]">
            We offer UK delivery where available. A delivery fee of{" "}
            {STORE.currencySymbol}
            {STORE.deliveryFee.toFixed(2)} applies to orders under{" "}
            {STORE.currencySymbol}
            {STORE.freeDeliveryThreshold}. Delivery times are estimates and may
            vary for refrigerated or frozen items.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-semibold">Returns</h2>
          <p className="mt-2 text-[var(--muted)]">
            Fresh, frozen and perishable goods cannot normally be returned once
            collected or delivered, unless faulty or incorrect. Non-perishable
            unopened products may be returned within 14 days with proof of
            purchase, subject to our discretion and food safety rules. Contact
            us on {STORE.phone} if there is an issue with your order.
          </p>
        </section>
        <section>
          <h2 className="font-display text-xl font-semibold">Cancellations</h2>
          <p className="mt-2 text-[var(--muted)]">
            Please cancel as soon as possible before your order is prepared. If
            payment has been taken and we agree a cancellation, we will refund
            to the original payment method.
          </p>
        </section>
      </div>
    </div>
  );
}
