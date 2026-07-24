import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { LIFESTYLE, type LifestyleKey } from "@/lib/lifestyle";

function LifestyleImage({
  name,
  className,
  sizes,
}: {
  name: LifestyleKey;
  className?: string;
  sizes: string;
}) {
  const meta = LIFESTYLE[name];
  return (
    <Image
      src={meta.src}
      alt={meta.alt}
      fill
      sizes={sizes}
      quality={90}
      placeholder="blur"
      blurDataURL={meta.blur}
      className={cn("object-cover", className)}
    />
  );
}

/** Full-width story band between product sections */
export function LifestyleBanner({
  image,
  eyebrow,
  title,
  text,
  ctaHref = "/shop",
  ctaLabel = "Shop now",
  align = "left",
}: {
  image: LifestyleKey;
  eyebrow: string;
  title: string;
  text: string;
  ctaHref?: string;
  ctaLabel?: string;
  align?: "left" | "right";
}) {
  return (
    <section className="relative isolate min-h-[420px] overflow-hidden sm:min-h-[480px]">
      <LifestyleImage name={image} sizes="100vw" className="scale-105" />
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-black/25",
          align === "right" &&
            "bg-gradient-to-l from-black/75 via-black/50 to-black/25"
        )}
      />
      <div className="relative mx-auto flex min-h-[420px] max-w-6xl items-center px-4 py-16 sm:min-h-[480px]">
        <div
          className={cn(
            "max-w-lg text-white",
            align === "right" && "ml-auto text-right sm:ml-auto"
          )}
        >
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--orange-light)]">
            {eyebrow}
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl md:text-5xl">
            {title}
          </h2>
          <p className="mt-4 text-base text-white/85 sm:text-lg">{text}</p>
          <Link
            href={ctaHref}
            className="mt-6 inline-block rounded-lg bg-[var(--orange)] px-5 py-2.5 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-[var(--orange-dark)]"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Two photos between product grids */
export function LifestyleSplit({
  left,
  right,
  leftLabel,
  rightLabel,
}: {
  left: LifestyleKey;
  right: LifestyleKey;
  leftLabel: string;
  rightLabel: string;
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        {[
          { name: left, label: leftLabel },
          { name: right, label: rightLabel },
        ].map((item) => (
          <div
            key={item.name}
            className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-[var(--sand)]"
          >
            <LifestyleImage
              name={item.name}
              sizes="(max-width:640px) 100vw, 50vw"
              className="transition duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            <p className="absolute bottom-0 p-4 font-display text-lg font-semibold text-white sm:text-xl">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Three-up community strip */
export function LifestyleGallery({
  images,
}: {
  images: { name: LifestyleKey; label: string }[];
}) {
  return (
    <section className="bg-[var(--sand)]/60 py-14">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-8 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--orange)]">
            Life around the aisles
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-[var(--ink)] sm:text-4xl">
            Fresh food. Real moments.
          </h2>
          <p className="mt-2 text-[var(--muted)]">
            From Torry shelves to your kitchen — African, Caribbean and
            everyday essentials for Aberdeen families.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {images.map((item) => (
            <div
              key={item.name}
              className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-[var(--sand)]"
            >
              <LifestyleImage
                name={item.name}
                sizes="(max-width:640px) 100vw, 33vw"
                className="transition duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
              <p className="absolute bottom-0 p-4 font-display text-base font-semibold text-white">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
