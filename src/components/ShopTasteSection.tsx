import Image from "next/image";
import { SHOP_COLLAGE, type ShopCollageKey } from "@/lib/shop-collage";
import { cn } from "@/lib/utils";

function CollageImage({
  name,
  className,
  sizes,
  priority,
  objectPosition,
}: {
  name: ShopCollageKey;
  className?: string;
  sizes: string;
  priority?: boolean;
  objectPosition?: string;
}) {
  const img = SHOP_COLLAGE[name];
  return (
    <div className={cn("relative overflow-hidden bg-[var(--sand)]", className)}>
      <Image
        src={img.src}
        alt={img.alt}
        fill
        sizes={sizes}
        quality={90}
        priority={priority}
        placeholder="blur"
        blurDataURL={img.blur}
        className="object-cover"
        style={objectPosition ? { objectPosition } : undefined}
      />
    </div>
  );
}

/** Yellow brush underline accents from the design screenshot */
function BrushMarks({
  className,
  variant = "short",
}: {
  className?: string;
  variant?: "short" | "long";
}) {
  if (variant === "long") {
    return (
      <svg
        className={cn("pointer-events-none absolute", className)}
        viewBox="0 0 180 14"
        fill="none"
        aria-hidden
      >
        <path
          d="M2 9c28-6 56-8 88-5 32 3 58 2 86-3"
          stroke="#F5C518"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.95"
        />
        <path
          d="M8 11c40-3 78-2 120 1 18 1 32-1 44-3"
          stroke="#F5C518"
          strokeWidth="3.5"
          strokeLinecap="round"
          opacity="0.75"
        />
      </svg>
    );
  }

  return (
    <svg
      className={cn("pointer-events-none absolute", className)}
      viewBox="0 0 220 16"
      fill="none"
      aria-hidden
    >
      {[0, 44, 88, 132, 176].map((x) => (
        <path
          key={x}
          d={`M${x + 2} 10c6-4 14-5 22-2`}
          stroke="#F5C518"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/**
 * Shop hero collage — “Bringing the Taste of Africa to Your Doorstep.”
 * Matches the provided screenshot layout.
 */
export function ShopTasteSection() {
  return (
    <section className="mb-12 animate-fade-up" aria-labelledby="shop-taste-heading">
      <div className="mb-6 text-center sm:mb-8">
        <h2
          id="shop-taste-heading"
          className="font-display text-[1.65rem] font-bold leading-[1.2] tracking-tight text-[var(--ink)] sm:text-4xl md:text-[2.75rem]"
        >
          <span className="relative inline-block">
            Bringing{" "}
            <span className="relative inline-block">
              the Taste of Africa
              <BrushMarks className="-bottom-1 left-0 h-3 w-full sm:h-4" />
            </span>
          </span>
          <br />
          <span className="relative inline-block">
            to Your{" "}
            <span className="relative inline-block">
              Doorstep.
              <BrushMarks
                variant="long"
                className="-bottom-0.5 left-0 h-3 w-[110%] sm:h-3.5"
              />
            </span>
          </span>
        </h2>
      </div>

      {/*
        Collage columns (desktop):
        [ noodles ] [ breakfast ] [ africomfort ] [ rice-van ]
        [         ] [ fufu      ] [             ] [          ]
      */}
      <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:h-[min(68vh,560px)] md:grid-cols-[0.75fr_1.05fr_1.45fr_1.05fr] md:grid-rows-2 md:gap-2.5 lg:h-[min(72vh,620px)]">
        <CollageImage
          name="noodles-malt"
          priority
          sizes="(max-width: 768px) 50vw, 16vw"
          objectPosition="left center"
          className="aspect-[3/5] md:col-start-1 md:row-span-2 md:row-start-1 md:aspect-auto md:h-full"
        />

        <CollageImage
          name="breakfast"
          sizes="(max-width: 768px) 50vw, 22vw"
          className="aspect-[4/3] md:col-start-2 md:row-start-1 md:aspect-auto md:h-full"
        />

        <CollageImage
          name="africomfort"
          priority
          sizes="(max-width: 768px) 50vw, 32vw"
          className="aspect-[3/5] md:col-start-3 md:row-span-2 md:row-start-1 md:aspect-auto md:h-full"
        />

        <CollageImage
          name="rice-van"
          sizes="(max-width: 768px) 50vw, 22vw"
          objectPosition="center top"
          className="aspect-[3/5] md:col-start-4 md:row-span-2 md:row-start-1 md:aspect-auto md:h-full"
        />

        <CollageImage
          name="fufu"
          sizes="(max-width: 768px) 100vw, 22vw"
          className="col-span-2 aspect-[16/10] md:col-span-1 md:col-start-2 md:row-start-2 md:aspect-auto md:h-full"
        />
      </div>
    </section>
  );
}
