"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect } from "react";
import { useCart } from "@/lib/cart";

function CartHydration() {
  useEffect(() => {
    useCart.persist.rehydrate();
  }, []);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <CartHydration />
      {children}
    </SessionProvider>
  );
}
