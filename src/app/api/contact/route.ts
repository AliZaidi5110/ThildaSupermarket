import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { STORE } from "@/lib/store";

const schema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  message: z.string().min(5),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    console.log("[contact form]", body);

    if (process.env.RESEND_API_KEY) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || STORE.email,
          to: process.env.CONTACT_TO || STORE.email,
          subject: `Contact form — ${body.name}`,
          text: `From: ${body.name} <${body.email}>\n\n${body.message}`,
        }),
      });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
