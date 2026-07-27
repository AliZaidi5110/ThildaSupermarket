import Image from "next/image";
import { blurDataUrl, productFullUrl } from "@/lib/images";
import { cn } from "@/lib/utils";

/** Server-friendly product hero — better LCP than a client wrapper. */
export function ProductHeroImage({
  category,
  imageUrl,
  alt,
  className,
}: {
  category?: string | null;
  imageUrl?: string | null;
  alt: string;
  className?: string;
}) {
  return (
    <Image
      src={productFullUrl(category, imageUrl)}
      alt={alt}
      fill
      priority
      quality={90}
      sizes="(max-width:1024px) 100vw, 50vw"
      placeholder="blur"
      blurDataURL={blurDataUrl(category)}
      className={cn(
        imageUrl?.includes("/images/products/")
          ? "object-contain bg-white"
          : "object-cover",
        className
      )}
    />
  );
}
