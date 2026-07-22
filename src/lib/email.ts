import nodemailer from "nodemailer";
import { STORE } from "./store";

export async function sendOrderEmail(opts: {
  to: string;
  orderNumber: string;
  total: string;
  items: { name: string; quantity: number; price: string }[];
  fulfillment: string;
}) {
  const from = process.env.EMAIL_FROM || STORE.email;

  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: opts.to,
        subject: `Order confirmed — ${opts.orderNumber} | ${STORE.name}`,
        html: buildHtml(opts),
      }),
    });
    if (!res.ok) {
      console.error("Resend error", await res.text());
    }
    return;
  }

  if (process.env.SMTP_HOST) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from,
      to: opts.to,
      subject: `Order confirmed — ${opts.orderNumber} | ${STORE.name}`,
      html: buildHtml(opts),
    });
    return;
  }

  console.log("[email skipped — configure RESEND_API_KEY or SMTP]", opts);
}

function buildHtml(opts: {
  orderNumber: string;
  total: string;
  items: { name: string; quantity: number; price: string }[];
  fulfillment: string;
}) {
  const rows = opts.items
    .map(
      (i) =>
        `<tr><td>${i.name}</td><td>${i.quantity}</td><td>${i.price}</td></tr>`
    )
    .join("");
  return `
    <div style="font-family:Georgia,serif;color:#1a1a1a">
      <h1 style="color:#c45c26">${STORE.name}</h1>
      <p>Thank you for your order <strong>${opts.orderNumber}</strong>.</p>
      <p>Fulfillment: ${opts.fulfillment}</p>
      <table cellpadding="8" style="border-collapse:collapse;width:100%">
        <thead><tr style="background:#f3eee6"><th align="left">Item</th><th>Qty</th><th>Price</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="font-size:18px"><strong>Total: ${opts.total}</strong></p>
      <p>${STORE.address.full}<br/>${STORE.phone}</p>
    </div>
  `;
}
