import bwipjs from "bwip-js";

/**
 * Store barcodes in the menu are often internal SKUs, not valid EAN check digits.
 * Prefer Code128 which accepts any alphanumeric payload.
 */
export async function renderBarcodePng(
  barcode: string,
  options?: { scale?: number; height?: number }
): Promise<Buffer> {
  const text = (barcode || "").trim();
  if (!text) throw new Error("Empty barcode");

  const digits = text.replace(/\D/g, "");
  const candidates: { bcid: string; payload: string }[] = [
    { bcid: "code128", payload: text },
  ];

  // Only try EAN/UPC when length matches AND we are willing to fall back
  if (digits.length === 13) candidates.unshift({ bcid: "ean13", payload: digits });
  if (digits.length === 8) candidates.unshift({ bcid: "ean8", payload: digits });
  if (digits.length === 12) candidates.unshift({ bcid: "upca", payload: digits });

  // Always end with code128 as safe fallback
  if (candidates[candidates.length - 1].bcid !== "code128") {
    candidates.push({ bcid: "code128", payload: text });
  }

  let lastError: unknown;
  for (const { bcid, payload } of candidates) {
    try {
      return await bwipjs.toBuffer({
        bcid,
        text: payload,
        scale: options?.scale ?? 3,
        height: options?.height ?? 14,
        includetext: true,
        textxalign: "center",
      });
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Barcode render failed");
}
