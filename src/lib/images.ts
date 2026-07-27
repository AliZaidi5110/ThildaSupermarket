/**
 * Image path helpers + static blur placeholders for Thilda catalog.
 * Generated assets live in /public/images (see scripts/optimize-images.ts).
 */

export const CATEGORY_IMAGE_KEYS = [
  "rice-grains",
  "swallow-flours",
  "oils",
  "spices-seasoning",
  "frozen-fish-meat",
  "fresh-produce",
  "drinks-beverages",
  "hair-beauty",
  "snacks",
  "baby-dairy",
  "tinned-packaged",
  "tea-hot-drinks",
  "grocery",
] as const;

export type CategoryImageKey = (typeof CATEGORY_IMAGE_KEYS)[number];

const CATEGORY_TO_KEY: Record<string, CategoryImageKey> = {
  "Rice & Grains": "rice-grains",
  "Swallow & Flours": "swallow-flours",
  Oils: "oils",
  "Spices & Seasoning": "spices-seasoning",
  "Frozen Fish & Meat": "frozen-fish-meat",
  "Fresh Produce": "fresh-produce",
  "Drinks & Beverages": "drinks-beverages",
  "Hair & Beauty": "hair-beauty",
  Snacks: "snacks",
  "Baby & Dairy": "baby-dairy",
  "Tinned & Packaged Goods": "tinned-packaged",
  "Tea & Hot Drinks": "tea-hot-drinks",
};

/** Tiny 8x8 WebP blurDataURLs (filled by optimize-images script output). */
export const BLUR_DATA_URLS: Record<CategoryImageKey, string> = {
  "rice-grains":
    "data:image/webp;base64,UklGRj4AAABXRUJQVlA4IDIAAADwAQCdASoIAAgAA4BaJaACdAD5jj4Z/QAA36B+G7RKd1QgEIevVVNaDQ7s1udz9gAAAA==",
  "swallow-flours":
    "data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoIAAgAA4BaJagCdAD0rs+vcAD+4JjI/7bgfDArSivX3LBeKGDK0V0twAA=",
  "oils":
    "data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAAAQAgCdASoIAAgAA4BaJagCdLoAArrttWkAAP3s0oi4If8zHSqRAMP+HKn1dlQAAAA=",
  "spices-seasoning":
    "data:image/webp;base64,UklGRkAAAABXRUJQVlA4IDQAAAAQAgCdASoIAAgAA4BaJagCdAEWURQLvrAAAP6l3G0RuNMS9RSnXrS2mUc/1d+dv1PJwAAA",
  "frozen-fish-meat":
    "data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoIAAgAA4BaJZgCdAEPDAbF4AD+6+cagQLLxb4RqSitFdNadhiMQlLQAAA=",
  "fresh-produce":
    "data:image/webp;base64,UklGRjoAAABXRUJQVlA4IC4AAADQAQCdASoIAAgAA4BaJZgCdAD0rsbJAAD+402Z9Woir31/YaZk3t9jCaSOwAAA",
  "drinks-beverages":
    "data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAAAQAgCdASoIAAgAA4BaJagCdLoAAwku4OsAAP7o1L0YRWXQ4MeRSLHsHXlb95YcAAA=",
  "hair-beauty":
    "data:image/webp;base64,UklGRjgAAABXRUJQVlA4ICwAAADQAQCdASoIAAgAA4BaJYgCdAD0rDqtAAD+6ZmpaEA1MdIBUcPPA2UCeaAAAA==",
  "snacks":
    "data:image/webp;base64,UklGRj4AAABXRUJQVlA4IDIAAADwAQCdASoIAAgAA4BaJagCdAD0slhevAAA36B+FTRFMTrbrk/+06e6/2QXYZ2rY+HAAA==",
  "baby-dairy":
    "data:image/webp;base64,UklGRjgAAABXRUJQVlA4ICwAAADQAQCdASoIAAgAA4BaJQBOgB6WIkHluAD+8jMwKK9+0C3Yiz8YTSSrREoAAA==",
  "tinned-packaged":
    "data:image/webp;base64,UklGRjYAAABXRUJQVlA4ICoAAADQAQCdASoIAAgAA4BaJYgCdAD0rDqtAAD+zxYxo1c+zDF5X6kulzPsAAA=",
  "tea-hot-drinks":
    "data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoIAAgAA4BaJZgCdAEPDXj80AD+7x0IG8QMlNqEziCowpcTB0/G82JAAAA=",
  "grocery":
    "data:image/webp;base64,UklGRj4AAABXRUJQVlA4IDIAAAAQAgCdASoIAAgAA4BaJagCdLoAAnex9zDAAP6DHCeLZ1P5+6DLOGm35GmLmesUXAAAAA==",
};

export function categoryImageKey(
  category: string | null | undefined
): CategoryImageKey {
  if (!category) return "grocery";
  return CATEGORY_TO_KEY[category] || "grocery";
}

export function categoryImageUrl(category: string | null | undefined) {
  const key = categoryImageKey(category);
  return `/images/categories/${key}.webp`;
}

export function productThumbUrl(
  category: string | null | undefined,
  imageUrl?: string | null
) {
  if (imageUrl?.includes("/images/products/full/")) {
    return imageUrl
      .replace("/images/products/full/", "/images/products/thumbs/")
      .replace("-800.webp", "-400.webp");
  }
  if (imageUrl?.includes("/images/full/")) {
    return imageUrl.replace("/images/full/", "/images/thumbs/");
  }
  if (imageUrl?.startsWith("/images/products/") && imageUrl.endsWith("-800.webp")) {
    return imageUrl.replace("-800.webp", "-400.webp");
  }
  if (imageUrl) return imageUrl;
  return `/images/thumbs/${categoryImageKey(category)}.webp`;
}

export function productFullUrl(
  category: string | null | undefined,
  imageUrl?: string | null
) {
  if (imageUrl) return imageUrl;
  return `/images/full/${categoryImageKey(category)}.webp`;
}

export function blurDataUrl(category: string | null | undefined) {
  return BLUR_DATA_URLS[categoryImageKey(category)];
}

export const HERO_IMAGE = "/images/hero.webp";
export const HERO_BLUR =
  "data:image/webp;base64,UklGRnYAAABXRUJQVlA4WAoAAAAQAAAABwAABwAAQUxQSB0AAAABLyAWTPyJ+5pGRIR4EASCDLPAMPnrjBDR/0RzDwBWUDggMgAAAPABAJ0BKggACAADgFolqAJ0ugACS/qoAAD+duX+I1nVX4ybrKKoP+RqGrU901J1wAAA";
