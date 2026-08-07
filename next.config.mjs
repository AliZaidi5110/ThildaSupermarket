/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Product assets are already optimized WebP (400/800). Serving via
    // /_next/image hits Vercel's Image Optimization quota (402 once exhausted)
    // and breaks the shop grid even though /images/products/* files exist.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async redirects() {
    // Legacy paths from previous "Thilda African Foods" site / WordPress-style URLs
    return [
      { source: "/blog", destination: "/about", permanent: true },
      { source: "/blog/:path*", destination: "/about", permanent: true },
      { source: "/my-orders", destination: "/account", permanent: true },
      { source: "/my-orders/:path*", destination: "/account", permanent: true },
      { source: "/contact-2", destination: "/contact", permanent: true },
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/about-us", destination: "/about", permanent: true },
      { source: "/home", destination: "/", permanent: true },
      { source: "/shop-2", destination: "/shop", permanent: true },
      { source: "/store", destination: "/shop", permanent: true },
      { source: "/products", destination: "/shop", permanent: true },
      { source: "/product-category/:path*", destination: "/shop", permanent: true },
      { source: "/cart-2", destination: "/cart", permanent: true },
      { source: "/checkout-2", destination: "/checkout", permanent: true },
      { source: "/my-account", destination: "/account", permanent: true },
      { source: "/wp-admin", destination: "/", permanent: true },
      { source: "/wp-login.php", destination: "/login", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/placeholders/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/videos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
