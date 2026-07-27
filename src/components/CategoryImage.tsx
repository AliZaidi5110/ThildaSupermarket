"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import {
  blurDataUrl,
  categoryImageUrl,
  productFullUrl,
  productThumbUrl,
} from "@/lib/images";

type Variant = "thumb" | "full" | "category";

export function CategoryImage({
  category,
  imageUrl,
  alt,
  className,
  fill,
  sizes = "(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw",
  priority = false,
  variant = "thumb",
}: {
  category?: string | null;
  imageUrl?: string | null;
  alt: string;
  className?: string;
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  variant?: Variant;
}) {
  const src =
    variant === "category"
      ? categoryImageUrl(category)
      : variant === "full"
        ? productFullUrl(category, imageUrl)
        : productThumbUrl(category, imageUrl);

  const blur = blurDataUrl(category);

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        quality={85}
        placeholder="blur"
        blurDataURL={blur}
        className={cn(
          variant === "category" ? "object-cover" : "object-contain bg-white",
          className
        )}
      />
    );
  }

  const dims =
    variant === "category"
      ? { width: 1200, height: 800 }
      : variant === "full"
        ? { width: 800, height: 800 }
        : { width: 400, height: 400 };

  return (
    <Image
      src={src}
      alt={alt}
      width={dims.width}
      height={dims.height}
      sizes={sizes}
      priority={priority}
      quality={85}
      placeholder="blur"
      blurDataURL={blur}
      className={cn(
        variant === "category" ? "object-cover" : "object-contain bg-white",
        "h-auto w-full",
        className
      )}
    />
  );
}

/** Re-export for pages that previously imported from this file */
export { categoryImageUrl } from "@/lib/images";
