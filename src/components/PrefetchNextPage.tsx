"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Prefetch the next shop page only when the user nears the bottom. */
export function PrefetchNextPage({ href }: { href: string | null }) {
  const router = useRouter();

  useEffect(() => {
    if (!href) return;

    const onScroll = () => {
      const remaining =
        document.documentElement.scrollHeight -
        (window.scrollY + window.innerHeight);
      if (remaining < 900) {
        router.prefetch(href);
        window.removeEventListener("scroll", onScroll);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [href, router]);

  return null;
}
