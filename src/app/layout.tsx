import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Providers } from "@/components/Providers";
import { STORE } from "@/lib/store";
import { absoluteUrl } from "@/lib/seo";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://thildaafricanfood.co.uk";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${STORE.name} | African & Caribbean Groceries in Aberdeen`,
    template: `%s | ${STORE.name}`,
  },
  description: STORE.description,
  keywords: [
    "African food shop Aberdeen",
    "Caribbean grocery Aberdeen",
    "Torry grocery store",
    "buy garri online UK",
    "palm oil delivery UK",
    "African supermarket Aberdeen",
    STORE.name,
  ],
  authors: [{ name: STORE.name }],
  other: {
    "geo.region": "GB-SCT",
    "geo.placename": "Aberdeen, Torry",
    "geo.position": `${STORE.geo.lat};${STORE.geo.lng}`,
    ICBM: `${STORE.geo.lat}, ${STORE.geo.lng}`,
  },
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: siteUrl,
    siteName: STORE.name,
    title: `${STORE.name} | African & Caribbean Groceries in Aberdeen`,
    description: STORE.description,
    images: [
      {
        url: absoluteUrl("/images/hero.webp"),
        alt: `${STORE.name} — African & Caribbean groceries in Aberdeen`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${STORE.name} | African & Caribbean Groceries in Aberdeen`,
    description: STORE.description,
    images: [absoluteUrl("/images/hero.webp")],
  },
  alternates: {
    canonical: siteUrl,
  },
};

function jsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["GroceryStore", "LocalBusiness"],
    "@id": `${siteUrl}/#store`,
    name: STORE.name,
    legalName: STORE.legalName,
    alternateName: [...STORE.alsoKnownAs],
    description: STORE.description,
    telephone: STORE.phone,
    email: STORE.email,
    url: siteUrl,
    image: absoluteUrl("/images/hero.webp"),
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
    areaServed: [
      { "@type": "City", name: "Aberdeen" },
      { "@type": "Country", name: "United Kingdom" },
    ],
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
