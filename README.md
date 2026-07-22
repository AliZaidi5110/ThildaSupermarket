# Thilda Supermarket

Full-stack Next.js e-commerce site for **Thilda Supermarket** — a family-run African & Caribbean grocery store in Torry, Aberdeen.

## Stack

- Next.js 14 (App Router) + TypeScript + Tailwind CSS
- Prisma ORM + SQLite (local) / PostgreSQL (production)
- NextAuth.js (email + password)
- Stripe Checkout (GBP)
- bwip-js barcode rendering from product EAN/UPC codes
- Nodemailer / Resend for order emails

## Quick start

```bash
npm install
npx tsx scripts/parse-menu.ts   # parse Menu HTML → menu-data/products.json
npx prisma db push
npx prisma db seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Default accounts (after seed)

| Role     | Email                         | Password         |
|----------|-------------------------------|------------------|
| Admin    | admin@thildasupermarket.co.uk | ThildaAdmin123!  |
| Customer | customer@example.com          | customer123      |

## Environment variables

Copy `.env.example` to `.env` and fill in values:

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | SQLite `file:./dev.db` or Postgres connection string |
| `NEXTAUTH_URL` | Site URL (e.g. `http://localhost:3000`) |
| `NEXTAUTH_SECRET` | Random secret for session encryption |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL for SEO / Stripe redirects |
| `STRIPE_SECRET_KEY` | Stripe secret key (test mode OK) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key |
| `RESEND_API_KEY` / `EMAIL_FROM` | Order confirmation emails via Resend |
| `SMTP_*` | Alternative SMTP email |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seeded admin user |

Without Stripe keys, checkout still creates orders in **demo mode** (marks paid locally).

## Product data

Menu files live in `menu-data/` (from `Menu Thilda.xlsx.zip`):

- `Grocery .html` — name, price, **barcode**
- `Fresh Fruit and Vegetables.html` — name, price, weight
- `Raw Meat & Fish.html` — name, price, weight

`scripts/parse-menu.ts` builds `menu-data/products.json`. The seed script auto-categorises products and generates EAN-13 barcodes where missing.

```bash
npx prisma db seed
```

## Features

- Shop with search, category & price filters, pagination
- Product pages with barcode images (`/api/barcode/[code]`)
- Cart + guest/logged-in checkout (collection or UK delivery)
- Customer account (orders + saved addresses)
- Admin: products, CSV import, barcode scanner lookup, orders, sales stats, low-stock alerts
- LocalBusiness / GroceryStore + Product JSON-LD
- `sitemap.xml` & `robots.txt`

## Product images

Optimized WebP (+ AVIF) assets live in `public/images/`:

| Path | Size | Use |
|------|------|-----|
| `categories/*.webp` | 1200×800, &lt;120KB | Category tiles |
| `full/*.webp` | 800×800, &lt;60KB | Product detail |
| `thumbs/*.webp` | 400×400, &lt;25KB | Shop/grid cards |
| `hero.webp` | 1600×900 | Optional hero art |

Regenerate after changing artwork:

```bash
npm run images:optimize
```

`next/image` serves AVIF/WebP via `/_next/image` (Vercel Image CDN in production). Shop pages load **24 products per page** with blur placeholders and near-bottom prefetch of the next page.



1. Push to GitHub and import the project in Vercel.
2. Set env vars (use a hosted Postgres URL for `DATABASE_URL`).
3. Build command: `prisma generate && next build`
4. Run migrations / `prisma db push` against production DB, then seed if needed.
5. Point Stripe webhook to `https://your-domain/api/checkout/webhook`.

## Store details

- **Address:** 229 Victoria Rd, Torry, Aberdeen AB11 9NQ, United Kingdom
- **Phone:** +44 7843 354719
- **Hours:** Mon–Sat 11am–8pm (Wed until 9pm); Sunday closed
