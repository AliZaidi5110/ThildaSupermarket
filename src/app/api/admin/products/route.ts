import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { categorizeProduct, slugifyName } from "@/lib/store";

async function assertAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

const productSchema = z.object({
  name: z.string().min(1),
  price: z.number().nonnegative(),
  barcode: z.string().min(1),
  category: z.string().nullable().optional(),
  stock: z.number().int().nonnegative().optional(),
  weight: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  if (!(await assertAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = productSchema.parse(await req.json());
    let slug = slugifyName(body.name);
    const existing = await prisma.product.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString(36)}`;

    const product = await prisma.product.create({
      data: {
        name: body.name,
        slug,
        price: body.price,
        barcode: body.barcode,
        category: body.category || categorizeProduct(body.name),
        stock: body.stock ?? 50,
        weight: body.weight || null,
        description: body.description || null,
      },
    });
    return NextResponse.json(product);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
