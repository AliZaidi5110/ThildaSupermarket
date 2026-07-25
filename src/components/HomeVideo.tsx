"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type HomeVideoProps = {
  src: string;
  poster?: string;
  className?: string;
  /** Soften playback for background use */
  dim?: boolean;
  /** Eager-load hero; others stay unloaded until near viewport */
  priority?: boolean;
};

/** Autoplaying muted loop — loads only when near viewport (except priority). */
export function HomeVideo({
  src,
  poster,
  className,
  dim,
  priority = false,
}: HomeVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeSrc, setActiveSrc] = useState<string | undefined>(
    priority ? src : undefined
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Start downloading ~600px before the video enters the viewport
    const loadIo = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setActiveSrc(src);
          loadIo.disconnect();
        }
      },
      { rootMargin: "600px 0px", threshold: 0.01 }
    );

    if (!priority) loadIo.observe(el);

    const playIo = new IntersectionObserver(
      ([entry]) => {
        if (!el.src && !activeSrc) return;
        if (reducedMotion) {
          el.pause();
          return;
        }
        if (entry.isIntersecting) {
          void el.play().catch(() => {});
        } else {
          el.pause();
        }
      },
      { threshold: 0.25 }
    );
    playIo.observe(el);

    return () => {
      loadIo.disconnect();
      playIo.disconnect();
    };
  }, [src, priority, reducedMotion, activeSrc]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !activeSrc || reducedMotion) return;
    // Ensure play after src attaches
    const tryPlay = () => {
      void el.play().catch(() => {});
    };
    el.addEventListener("loadeddata", tryPlay, { once: true });
    tryPlay();
    return () => el.removeEventListener("loadeddata", tryPlay);
  }, [activeSrc, reducedMotion]);

  return (
    <video
      ref={ref}
      src={activeSrc}
      poster={poster}
      className={cn(
        "absolute inset-0 h-full w-full object-cover",
        dim && "scale-105",
        className
      )}
      muted
      loop
      playsInline
      autoPlay={priority && !reducedMotion}
      preload={priority ? "auto" : "none"}
      disableRemotePlayback
      aria-hidden
    />
  );
}

/** Full-bleed cinematic band with optional copy + CTA */
export function VideoBand({
  src,
  poster,
  eyebrow,
  title,
  text,
  ctaHref = "/shop",
  ctaLabel = "Shop now",
  align = "left",
  minHeight = "md",
}: {
  src: string;
  poster?: string;
  eyebrow: string;
  title: string;
  text: string;
  ctaHref?: string;
  ctaLabel?: string;
  align?: "left" | "right" | "center";
  minHeight?: "md" | "lg";
}) {
  return (
    <section
      className={cn(
        "relative isolate overflow-hidden bg-[var(--ink)]",
        minHeight === "lg"
          ? "min-h-[520px] sm:min-h-[600px]"
          : "min-h-[420px] sm:min-h-[480px]"
      )}
    >
      <HomeVideo src={src} poster={poster} dim />
      <div
        className={cn(
          "absolute inset-0",
          align === "center"
            ? "bg-gradient-to-t from-black/80 via-black/45 to-black/25"
            : align === "right"
              ? "bg-gradient-to-l from-black/80 via-black/50 to-black/20"
              : "bg-gradient-to-r from-black/80 via-black/50 to-black/20"
        )}
      />
      <div
        className={cn(
          "relative mx-auto flex max-w-6xl items-center px-4 py-16",
          minHeight === "lg"
            ? "min-h-[520px] sm:min-h-[600px]"
            : "min-h-[420px] sm:min-h-[480px]",
          align === "center" && "justify-center text-center",
          align === "right" && "justify-end text-right"
        )}
      >
        <div
          className={cn("max-w-lg text-white", align === "center" && "max-w-2xl")}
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
