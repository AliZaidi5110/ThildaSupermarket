import { NextRequest, NextResponse } from "next/server";
import { renderBarcodePng } from "@/lib/barcode";

export async function GET(
  _req: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const code = decodeURIComponent(params.code || "").trim();
    if (!code) {
      return NextResponse.json({ error: "Missing barcode" }, { status: 400 });
    }
    const png = await renderBarcodePng(code);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch (e) {
    console.error("Barcode render error:", e);
    // 1x1 transparent PNG so <img> tags do not break the page
    const transparent = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO2X2ZkAAAAASUVORK5CYII=",
      "base64"
    );
    return new NextResponse(transparent, {
      status: 200,
      headers: { "Content-Type": "image/png" },
    });
  }
}
