import type { Metadata } from "next";
import { STORE, formatPrice } from "@/lib/store";
import { productFullUrl } from "@/lib/images";

const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL || "https://thildaafricanfood.co.uk";

/** Absolute URL for Open Graph images */
export function absoluteUrl(path: string) {
  if (path.startsWith("http")) return path;
  const base = siteUrl().replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Category-aware one-liner for product copy / meta (avoids thin duplicate templates) */
export function enrichProductDescription(input: {
  name: string;
  category?: string | null;
  weight?: string | null;
  price?: number;
}): string {
  const { name, category, weight, price } = input;
  const size = weight ? ` (${weight})` : "";
  const priceBit =
    typeof price === "number" && !Number.isNaN(price)
      ? ` — ${formatPrice(price)}`
      : "";

  const byCategory: Record<string, string> = {
    "Swallow & Flours":
      "Ideal for eba, fufu, amala and other swallow dishes popular across West African kitchens.",
    "Rice & Grains":
      "A store cupboard staple for jollof, fried rice, stews and everyday family meals.",
    Oils:
      "Essential for authentic stews, soups and frying — stocked fresh for Aberdeen and UK delivery.",
    "Spices & Seasoning":
      "Bring depth to soups, stews and marinades with seasonings trusted in African & Caribbean cooking.",
    "Frozen Fish & Meat":
      "Frozen for freshness — perfect for pepper soup, stews and weekend family cooking.",
    "Fresh Produce":
      "Fresh produce for soups, stews and everyday cooking — pick up in Torry or order for delivery.",
    "Drinks & Beverages":
      "Popular malt drinks, juices and dairy favourites from African and international brands.",
    "Tea & Hot Drinks":
      "Teas and hot drinks for everyday refreshment — available in-store and for UK delivery.",
    "Baby & Dairy":
      "Milk powders and dairy essentials for home cooking and family use.",
    "Tinned & Packaged Goods":
      "Long-life pantry staples ready for your next stew, soup or quick weekday meal.",
    Snacks:
      "Snacks and treats to enjoy at home or share with family and friends.",
    "Hair & Beauty":
      "Hair and beauty products commonly sought by the African & Caribbean community in Aberdeen.",
  };

  const use =
    (category && byCategory[category]) ||
    "Available at Thilda Supermarket in Torry, Aberdeen — collect in-store or choose UK delivery at checkout.";

  return `${name}${size}${priceBit}. ${use}`;
}

export function productOpenGraph(input: {
  name: string;
  description: string;
  slug: string;
  price: number;
  category?: string | null;
  imageUrl?: string | null;
}): Metadata {
  const title = `${input.name} — ${formatPrice(input.price)}`;
  const description = input.description;
  const image = absoluteUrl(
    productFullUrl(input.category, input.imageUrl)
  );
  const url = absoluteUrl(`/product/${input.slug}`);

  return {
    title: input.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_GB",
      siteName: STORE.name,
      url,
      title,
      description,
      images: [{ url: image, alt: input.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export function pageOpenGraph(input: {
  title: string;
  description: string;
  path: string;
  imagePath?: string;
}): Metadata {
  const url = absoluteUrl(input.path);
  const image = absoluteUrl(input.imagePath || "/images/hero.webp");
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_GB",
      siteName: STORE.name,
      url,
      title: `${input.title} | ${STORE.name}`,
      description: input.description,
      images: [{ url: image, alt: `${input.title} — ${STORE.name}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${input.title} | ${STORE.name}`,
      description: input.description,
      images: [image],
    },
  };
}

export function breadcrumbJsonLd(
  items: { name: string; path: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function productJsonLd(input: {
  name: string;
  description: string | null;
  barcode: string;
  slug: string;
  price: number;
  stock: number;
  category?: string | null;
  imageUrl?: string | null;
  weight?: string | null;
}) {
  const image = absoluteUrl(
    productFullUrl(input.category, input.imageUrl)
  );
  const gtin =
    /^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(input.barcode)
      ? input.barcode
      : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description:
      input.description ||
      enrichProductDescription({
        name: input.name,
        category: input.category,
        weight: input.weight,
        price: input.price,
      }),
    sku: input.barcode,
    gtin,
    image: [image],
    category: input.category || undefined,
    brand: { "@type": "Brand", name: STORE.name },
    offers: {
      "@type": "Offer",
      url: absoluteUrl(`/product/${input.slug}`),
      priceCurrency: "GBP",
      price: input.price.toFixed(2),
      availability:
        input.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: {
        "@type": "Organization",
        name: STORE.name,
        url: siteUrl(),
      },
    },
  };
}
