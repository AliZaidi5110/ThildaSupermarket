import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Providers } from "@/components/Providers";
import { STORE } from "@/lib/store";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ),
  title: {
    default: `${STORE.name} | African & Caribbean Groceries in Aberdeen`,
    template: `%s | ${STORE.name}`,
  },
  description: STORE.description,
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName: STORE.name,
    title: STORE.name,
    description: STORE.description,
  },
};

function jsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["GroceryStore", "LocalBusiness"],
    name: STORE.name,
    description: STORE.description,
    telephone: STORE.phone,
    email: STORE.email,
    url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    address: {
      "@type": "PostalAddress",
      streetAddress: STORE.address.street,
      addressLocality: STORE.address.city,
      addressRegion: "Scotland",
      postalCode: STORE.address.postcode,
      addressCountry: "GB",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: STORE.geo.lat,
      longitude: STORE.geo.lng,
    },
    openingHoursSpecification: STORE.openingHours
      .filter((d) => !d.closed && d.open && d.close)
      .map((d) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: d.day,
        opens: d.open,
        closes: d.close,
      })),
    priceRange: "£",
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB">
      <body className="flex min-h-screen flex-col antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()) }}
        />
        <Providers>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
