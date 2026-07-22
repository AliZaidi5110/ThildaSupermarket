import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { STORE } from "@/lib/store";
import { generateOrderNumber } from "@/lib/utils";
import { getStripe } from "@/lib/stripe";
import { sendOrderEmail } from "@/lib/email";
import { formatPrice } from "@/lib/store";

const schema = z.object({
  email: z.string().email(),
  phone: z.string().optional().nullable(),
  fulfillment: z.enum(["COLLECTION", "DELIVERY"]),
  shippingName: z.string().optional().nullable(),
  shippingLine1: z.string().optional().nullable(),
  shippingLine2: z.string().optional().nullable(),
  shippingCity: z.string().optional().nullable(),
  shippingCounty: z.string().optional().nullable(),
  shippingPostcode: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const session = await getServerSession(authOptions);

    const products = await prisma.product.findMany({
      where: { id: { in: body.items.map((i) => i.productId) } },
    });
    const map = Object.fromEntries(products.map((p) => [p.id, p]));

    const lineItems = body.items.map((i) => {
      const p = map[i.productId];
      if (!p) throw new Error("Product not found");
      if (p.stock < i.quantity) throw new Error(`Insufficient stock for ${p.name}`);
      return { product: p, quantity: i.quantity };
    });

    const subtotal = lineItems.reduce(
      (s, l) => s + Number(l.product.price) * l.quantity,
      0
    );
    const deliveryFee =
      body.fulfillment === "DELIVERY"
        ? subtotal >= STORE.freeDeliveryThreshold
          ? 0
          : STORE.deliveryFee
        : 0;
    const total = subtotal + deliveryFee;
    const orderNumber = generateOrderNumber();

    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: session?.user?.id,
        email: body.email.toLowerCase(),
        phone: body.phone || null,
        status: "PROCESSING",
        fulfillmentType: body.fulfillment,
        shippingName: body.shippingName || null,
        shippingLine1: body.shippingLine1 || null,
        shippingLine2: body.shippingLine2 || null,
        shippingCity: body.shippingCity || null,
        shippingCounty: body.shippingCounty || null,
        shippingPostcode: body.shippingPostcode || null,
        shippingCountry: body.fulfillment === "DELIVERY" ? "United Kingdom" : null,
        subtotal,
        deliveryFee,
        total,
        notes: body.notes || null,
        items: {
          create: lineItems.map((l) => ({
            productId: l.product.id,
            name: l.product.name,
            barcode: l.product.barcode,
            price: l.product.price,
            quantity: l.quantity,
          })),
        },
      },
      include: { items: true },
    });

    // Stripe Checkout when configured; otherwise mark paid for local demo
    if (process.env.STRIPE_SECRET_KEY) {
      const stripe = getStripe();
      const origin =
        req.headers.get("origin") ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        "http://localhost:3000";

      const sessionStripe = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: body.email,
        line_items: [
          ...lineItems.map((l) => ({
            quantity: l.quantity,
            price_data: {
              currency: "gbp",
              unit_amount: Math.round(Number(l.product.price) * 100),
              product_data: {
                name: l.product.name,
                metadata: { barcode: l.product.barcode },
              },
            },
          })),
          ...(deliveryFee > 0
            ? [
                {
                  quantity: 1,
                  price_data: {
                    currency: "gbp",
                    unit_amount: Math.round(deliveryFee * 100),
                    product_data: { name: "Delivery" },
                  },
                },
              ]
            : []),
        ],
        metadata: { orderId: order.id, orderNumber },
        success_url: `${origin}/checkout/success?order=${orderNumber}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/checkout?cancelled=1`,
      });

      await prisma.order.update({
        where: { id: order.id },
        data: { stripeSessionId: sessionStripe.id },
      });

      return NextResponse.json({ url: sessionStripe.url });
    }

    // Demo mode without Stripe keys
    await prisma.$transaction([
      ...lineItems.map((l) =>
        prisma.product.update({
          where: { id: l.product.id },
          data: { stock: { decrement: l.quantity } },
        })
      ),
      prisma.order.update({
        where: { id: order.id },
        data: { paidAt: new Date() },
      }),
    ]);

    await sendOrderEmail({
      to: order.email,
      orderNumber,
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

    return NextResponse.json({ orderNumber });
  } catch (e) {
    console.error(e);
    const message = e instanceof Error ? e.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
