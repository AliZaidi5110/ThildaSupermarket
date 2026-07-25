import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { STORE, CATEGORIES } from "@/lib/store";
import { StoreInfoBar, OpenBadge } from "@/components/OpenBadge";
import { ProductCard } from "@/components/ProductCard";
import { LifestyleGallery, LifestyleSplit } from "@/components/LifestyleSection";
import { HomeVideo, VideoBand } from "@/components/HomeVideo";
import { blurDataUrl, categoryImageUrl } from "@/lib/images";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let featured: Awaited<ReturnType<typeof prisma.product.findMany>> = [];
  let countMap: Record<string, number> = {};

  try {
    featured = await prisma.product.findMany({
      take: 12,
      orderBy: { stock: "desc" },
    });
    const categoryCounts = await prisma.product.groupBy({
      by: ["category"],
      _count: { _all: true },
    });
    countMap = Object.fromEntries(
      categoryCounts.map((c) => [c.category || "Other", c._count._all])
    );
  } catch (e) {
    console.error("Homepage DB error:", e);
  }

  const tiles = CATEGORIES.filter((c) => (countMap[c] || 0) > 0).slice(0, 8);
  const firstRow = featured.slice(0, 4);
  const secondRow = featured.slice(4, 8);
  const thirdRow = featured.slice(8, 12);

  return (
    <>
      <section className="relative isolate min-h-[85vh] overflow-hidden bg-[var(--leaf-dark)] text-white">
        <HomeVideo
          src="/videos/cinematic-hero.mp4"
          poster="/videos/posters/cinematic-hero.webp"
          dim
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--leaf-dark)]/92 via-[var(--leaf-dark)]/55 to-black/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />

        <div className="relative mx-auto flex min-h-[85vh] max-w-6xl flex-col justify-center px-4 py-20">
          <OpenBadge className="mb-6 w-fit animate-fade-up" />
          <h1 className="font-display animate-fade-up text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl lg:text-8xl">
            Thilda
            <br />
            <span className="text-[var(--orange-light)]">Supermarket</span>
          </h1>
          <p className="mt-5 max-w-md animate-fade-up-delay text-lg text-white/90 sm:text-xl">
            {STORE.tagline}
          </p>
          <div className="mt-8 flex flex-wrap gap-3 animate-fade-up-delay-2">
            <Link
              href="/shop"
              className="rounded-lg bg-[var(--orange)] px-6 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-lg transition hover:bg-[var(--orange-dark)] hover:shadow-xl"
            >
              Shop Now
            </Link>
            <Link
              href="/about"
              className="rounded-lg border border-white/40 bg-white/10 px-6 py-3 text-sm font-semibold uppercase tracking-wider backdrop-blur transition hover:bg-white/20"
            >
              Our Story
            </Link>
          </div>
        </div>
      </section>

      <StoreInfoBar />

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-[var(--ink)]">
              Shop by category
            </h2>
            <p className="mt-1 text-[var(--muted)]">
              From swallow flours to spices and fresh produce
            </p>
          </div>
          <Link
            href="/categories"
            className="hidden text-sm font-semibold text-[var(--orange)] hover:underline sm:inline"
          >
            View all →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((cat) => (
            <Link
              key={cat}
              href={`/shop?category=${encodeURIComponent(cat)}`}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--sand)]"
            >
              <Image
                src={categoryImageUrl(cat)}
                alt={cat}
                fill
                sizes="(max-width:640px) 50vw, 25vw"
                quality={85}
                placeholder="blur"
                blurDataURL={blurDataUrl(cat)}
                className="object-cover transition duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-0 p-3">
                <p className="font-display text-sm font-bold text-white sm:text-base">
                  {cat}
                </p>
                <p className="text-xs text-white/70">
                  {countMap[cat] || 0} items
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <VideoBand
        src="/videos/shopping-experience.mp4"
        poster="/videos/posters/shopping-experience.webp"
        eyebrow="In-store experience"
        title="Fill your basket with flavours from home"
        text="Rice, garri, palm oil, spices, frozen fish and more — stocked for Aberdeen’s African & Caribbean community."
        ctaLabel="Browse the shop"
        minHeight="lg"
      />

      <section className="bg-[var(--sand)]/40 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold">Popular picks</h2>
              <p className="mt-1 text-[var(--muted)]">
                Favourites from our Aberdeen shelves
              </p>
            </div>
            <Link
              href="/shop"
              className="text-sm font-semibold text-[var(--orange)] hover:underline"
            >
              Browse shop →
            </Link>
          </div>
          {firstRow.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-[var(--muted)]">
              No products loaded yet. Run{" "}
              <code className="rounded bg-[var(--sand)] px-1">
                npm run db:setup
              </code>
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {firstRow.map((p) => (
                <ProductCard
                  key={p.id}
                  product={{ ...p, price: Number(p.price) }}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <LifestyleSplit
        left="produce"
        right="greens"
        leftLabel="Fresh produce, carefully picked"
        rightLabel="Greens for every stew & soup"
      />

      {secondRow.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-16">
          <div className="mb-8">
            <h2 className="font-display text-3xl font-bold">More from the shelves</h2>
            <p className="mt-1 text-[var(--muted)]">
              Staples you’ll come back for every week
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {secondRow.map((p) => (
              <ProductCard
                key={p.id}
                product={{ ...p, price: Number(p.price) }}
              />
            ))}
          </div>
        </section>
      )}

      <VideoBand
        src="/videos/store-walkthrough.mp4"
        poster="/videos/posters/store-walkthrough.webp"
        align="right"
        eyebrow="Inside Thilda"
        title="Walk the aisles from home"
        text="A wide look through our Torry store — shelves packed with African, Caribbean and international favourites ready for collection or delivery."
        ctaHref="/shop"
        ctaLabel="Shop the range"
        minHeight="lg"
      />

      {thirdRow.length > 0 && (
        <section className="bg-[var(--sand)]/40 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl font-bold">
                  Worth a look
                </h2>
                <p className="mt-1 text-[var(--muted)]">
                  Hand-picked items from across the store
                </p>
              </div>
              <Link
                href="/shop"
                className="text-sm font-semibold text-[var(--orange)] hover:underline"
              >
                See all →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {thirdRow.map((p) => (
                <ProductCard
                  key={p.id}
                  product={{ ...p, price: Number(p.price) }}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <LifestyleGallery
        images={[
          { name: "bag", label: "Fresh to your door or collection" },
          { name: "family", label: "Food that brings people together" },
          { name: "checkout", label: "Quick checkout, warm welcome" },
        ]}
      />

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="overflow-hidden rounded-2xl bg-[var(--leaf)] px-6 py-10 text-white sm:px-10">
          <h2 className="font-display text-3xl font-bold">
            Collect in-store or get delivery
          </h2>
          <p className="mt-2 max-w-xl text-white/85">
            Order online and collect from our Torry shop, or choose UK delivery
            at checkout. Open Monday–Saturday — see hours above.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-block rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-[var(--leaf)] transition hover:bg-[var(--sand)]"
          >
            Start shopping
          </Link>
        </div>
      </section>
    </>
  );
}
