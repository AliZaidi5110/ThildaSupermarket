import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { sendOrderEmail } from "@/lib/email";
import { formatPrice, STORE } from "@/lib/store";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 400 });
  }

  const stripe = getStripe();
  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, secret);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.orderId;
    if (orderId) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (order && !order.paidAt) {
        await prisma.$transaction([
          prisma.order.update({
            where: { id: orderId },
            data: {
              paidAt: new Date(),
              stripePaymentId:
                typeof session.payment_intent === "string"
                  ? session.payment_intent
                  : session.payment_intent?.id,
            },
          }),
          ...order.items
            .filter((i) => i.productId)
            .map((i) =>
              prisma.product.update({
                where: { id: i.productId! },
                data: { stock: { decrement: i.quantity } },
              })
            ),
        ]);

        await sendOrderEmail({
          to: order.email,
          orderNumber: order.orderNumber,
          total: formatPrice(Number(order.total)),
          fulfillment:
            order.fulfillmentType === "COLLECTION"
              ? `Collect from ${STORE.address.full}`
              : "UK delivery",
          items: order.items.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            price: formatPrice(Number(i.price)),
          })),
        });
      }
    }
  }

  return NextResponse.json({ received: true });
}
