# PixelPixel

A unified Shopify embedded app for multi-platform conversion tracking. One install replaces five tracking apps — **GA4, Meta, TikTok, Pinterest, Bing** — with shared consent management, server-side conversion forwarding, and a single configuration surface.

> Built with React Router 7, TypeScript, Shopify App Bridge, Prisma, and Neon PostgreSQL. Deployed on Vercel.

---

## Why this exists

Shopify merchants running paid ads typically install one tracking app per platform — GA4 + Meta Pixel + TikTok + Pinterest + Bing — each with its own consent banner, its own script tag, its own dashboard. The result: five competing consent flows, five `<script>` tags hurting Core Web Vitals, and no way to coordinate client-side and server-side tracking for accurate deduplication.

PixelPixel collapses that into a single app:

- One install, one consent banner (Google Consent Mode v2 + Shopify Customer Privacy API).
- One Web Pixel Extension fires client-side to all five platforms in parallel.
- One webhook handler fires server-side (CAPI / MP) to all five platforms with shared `event_id` deduplication.
- One dashboard to configure platform IDs, toggle platforms, define custom events.

---

## Tech stack

| Layer | Choice |
|---|---|
| App framework | React Router 7 (migrated from Remix) |
| Language | TypeScript |
| Shopify SDK | `@shopify/shopify-app-react-router`, App Bridge 4 |
| Extensions | Web Pixel Extension (sandbox), Theme App Embed (Liquid + JS) |
| Database | Neon PostgreSQL + Prisma 6 |
| Session storage | `@shopify/shopify-app-session-storage-prisma` |
| Config storage | Shopify Metaobjects (`$app:` scoped) |
| Hosting | Vercel (serverless functions + cron) |
| Build | Vite 6 |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SHOPIFY (free, automatic)                    │
│                                                                 │
│  Web Pixel Extension        Theme App Embed Block               │
│  (strict sandbox)           (merchant-enabled)                  │
│  • Customer events          • Consent banner                    │
│  • Fan-out to 5 platforms   • Consent Mode v2 init              │
│  • Privacy API gated        • Custom event listeners            │
│                                                                 │
│  Metaobjects                Webhooks                            │
│  • $app:pixelpixel_config   • orders/paid                       │
│  • $app:pixelpixel_consent  • customers/data_request            │
│  • $app:pixelpixel_*_event  • customers/redact, shop/redact     │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    VERCEL (React Router 7)                      │
│                                                                 │
│  Routes                     Services                            │
│  • Dashboard (Polaris)      • metaobjects.server.ts             │
│  • Platforms config         • webpixel.server.ts                │
│  • Custom events            • db.server.ts                      │
│  • Settings                                                     │
│                             Webhook handlers                    │
│  App Proxy                  • GA4 Measurement Protocol v2       │
│  • /apps/pixelpixel/config  • Meta Conversions API              │
│  • Public config delivery   • TikTok Events API                 │
│                             • Pinterest Conversions API         │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    NEON POSTGRESQL                              │
│                                                                 │
│  Tables                                                         │
│  • Shop (merchant registry)                                     │
│  • TrackedEvent (event log, partitioned by month)               │
│  • ValidationSnapshot (6-hourly health checks)                  │
│  • AttributionDaily (channel performance rollups)               │
│  • MigrationLog, AlertLog                                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Features

### Client-side tracking (Web Pixel Extension)

Runs in Shopify's strict worker sandbox. Subscribes to standard customer events and fans out to all enabled platforms in parallel using `fetch` with `keepalive: true` for reliability on page unload.

Tracked events:
- `page_viewed`, `product_viewed`, `collection_viewed`, `search_submitted`
- `product_added_to_cart`, `cart_viewed`
- `checkout_started`, `payment_info_submitted`, `checkout_completed`

Each event is normalized to a GA4-style payload, mapped to each platform's event taxonomy (e.g., `purchase` → `Purchase` for Meta, `CompletePayment` for TikTok), and dispatched in parallel via `Promise.all`.

### Server-side tracking (webhook handler)

`orders/paid` webhook fires server-side conversions to:
- **GA4 Measurement Protocol v2** — `POST /mp/collect` with `measurement_id` + `api_secret`
- **Meta Conversions API** — `POST /v18.0/{pixel_id}/events` with SHA-256 hashed user data
- **TikTok Events API** — `POST /open_api/v1.3/pixel/track/` with hashed identifiers
- **Pinterest Conversions API** — `POST /v5/ad_accounts/{id}/events` with Enhanced Match

All PII (email, phone, address) is SHA-256 hashed (lowercase + trimmed) before transmission. A shared `event_id` strategy lets each platform deduplicate the client-side and server-side legs.

### Privacy & consent

- **Google Consent Mode v2** initialized before any tracking fires (`gtag('consent', 'default', ...)`).
- **Shopify Customer Privacy API** integration (`setTrackingConsent`).
- **Configurable consent banner** with position, style, copy, and geo-targeting (EU / California / Global / off).
- **localStorage-persisted** consent state; the Web Pixel and platforms gate firing on the stored choice.

### GDPR compliance

Webhook handlers registered for `customers/data_request`, `customers/redact`, `shop/redact`. All event storage uses hashed identifiers; PII is never persisted in plaintext.

### Configuration storage

Platform credentials, consent settings, and custom event definitions live in **app-owned Shopify Metaobjects** (declared in `shopify.app.toml`), so secrets stay inside the merchant's store rather than on our servers. Uninstalling the app removes them automatically.

---

## Database schema

Six application tables on Neon PostgreSQL. Highlights:

- **`tracked_events`** — every event we fire or receive, keyed by `event_id` for dedup. Indexed on `(shop_id, fired_at DESC)`, `(event_id)`, `(shop_id, order_id)`. Designed to partition by month for fast cleanup and indexed scans.
- **`validation_snapshots`** — 6-hourly health checks comparing Shopify orders to tracked conversions, with per-platform match rates stored as JSONB.
- **`attribution_daily`** — pre-aggregated channel performance per day, per attribution model (last-click, first-click, linear), with a unique constraint on `(shop, date, channel, utm_*, model)` for idempotent upserts.
- **`alert_log`** — health alerts surfaced to the merchant (match rate drops, platform errors).

Money fields use `Decimal(12,2)` (not Float). Timestamps are `TIMESTAMPTZ`. Platform delivery statuses are stored as `JSONB` (`{ "ga4": 204, "meta": 200 }`) for forward compatibility.

---

## Repository layout

```
pixel-pixel/
├── app/
│   ├── routes/
│   │   ├── app._index.tsx           # Dashboard home
│   │   ├── app.platforms.tsx        # Platform configuration
│   │   ├── app.custom-events.tsx    # Custom event builder
│   │   ├── app.settings.tsx         # Global settings
│   │   ├── webhooks.orders.paid.tsx # Server-side forwarding
│   │   ├── webhooks.customers.*.tsx # GDPR compliance
│   │   ├── webhooks.shop.redact.tsx
│   │   ├── webhooks.app.*.tsx
│   │   └── api.proxy.tsx            # App Proxy for theme embed
│   ├── services/
│   │   ├── metaobjects.server.ts    # Metaobject CRUD
│   │   ├── webpixel.server.ts       # webPixelCreate/Update
│   │   └── db.server.ts             # Prisma client + helpers
│   ├── shopify.server.ts            # Shopify SDK setup
│   └── constants.ts                 # Event taxonomies
├── extensions/
│   ├── pixelpixel-pixel/            # Web Pixel Extension
│   │   └── src/index.ts             # Client-side platform fan-out
│   └── pixelpixel-theme/            # Theme App Embed Block
│       └── blocks/app-embed.liquid  # Consent banner + Consent Mode v2
├── prisma/
│   ├── schema.prisma                # Neon Postgres schema
│   └── migrations/
├── shopify.app.toml                 # App config + webhook subscriptions
└── package.json
```

---

## Local development

### Prerequisites

- Node 20.19+ or 22.12+
- Shopify CLI (`npm install -g @shopify/cli@latest`)
- A Shopify Partners account + development store

### Setup

```bash
git clone <repo>
cd pixel-pixel
npm install

# Set up environment
cp .env.example .env.local
# Edit .env.local with your DATABASE_URL (Neon connection string)

# Initialize database
npx prisma migrate dev

# Link to your Shopify app
npm run config:link

# Start dev server (creates tunnel + installs on dev store)
npm run dev
```

Press `P` to open the install URL. After install, the dashboard launches inside Shopify admin.

### Commands

```bash
npm run dev          # Start Shopify CLI dev server
npm run build        # Build for production
npm run typecheck    # TypeScript type checking
npm run lint         # ESLint
npm run deploy       # Deploy app + extensions to Shopify
npm run setup        # Prisma generate + db push
```

---

## Deployment

The app is configured for Vercel. Push to your connected branch and Vercel builds and deploys automatically.

Environment variables required in production:

```
SHOPIFY_API_KEY
SHOPIFY_API_SECRET
SCOPES
SHOPIFY_APP_URL
DATABASE_URL                    # Neon pooled connection string
DIRECT_URL                      # Neon direct connection (for migrations)
NODE_ENV=production
```

Shopify extensions deploy separately via `npm run deploy`, which versions and publishes the Web Pixel and Theme App Extension.

---

## Status

This project is under active development. Current state:

**Working**

- OAuth + embedded app shell
- Dashboard for configuring all five platforms
- Web Pixel Extension firing client-side to GA4, Meta, TikTok, Pinterest, Bing
- Theme App Embed with Consent Mode v2 + configurable banner
- Metaobject-based config storage with full CRUD
- Server-side conversion forwarders (GA4 MP, Meta CAPI, TikTok, Pinterest)
- GDPR webhook handlers registered

**In progress**

- Switch from local SQLite session storage to Neon Postgres in production
- Shopify "Protected Customer Data" approval to enable `orders/paid` subscription
- Real GDPR redaction logic (currently logs + 200)
- Validation cron (6-hourly Shopify orders vs tracked events reconciliation)
- Attribution rollup cron (daily channel performance)
- Health alerts via Resend
- Theme App Embed enablement detection on dashboard
- Bing server-side conversion path
- Custom event runtime in the Theme Embed (CSS/scroll/URL triggers)
- Test coverage (Vitest for handlers, Playwright for dashboard flows)
- Observability (Sentry, structured logs)

See `STATUS.md` and `PLAN.md` for the detailed roadmap.

---

## Design decisions

A few choices worth calling out:

- **Two extensions, not one.** The Web Pixel sandbox can't touch the DOM, so the consent banner and CSS-selector custom events live in a Theme App Embed instead. The Pixel handles Shopify's intrinsic customer event stream; the Embed handles UI and DOM-coupled features.
- **Config in Metaobjects, not our database.** Platform credentials live inside the merchant's Shopify store. Smaller blast radius if our infrastructure is compromised, and uninstall cleanup is automatic.
- **Shared `event_id` for client + server dedup.** A purchase event fires from both the Web Pixel (client) and the `orders/paid` webhook (server). Both legs must agree on `event_id` so Meta, TikTok, and Pinterest count the conversion once. The ID is derived from the Shopify order ID.
- **SHA-256 hashing at the boundary.** Email, phone, and address are hashed before they ever cross our server boundary. We store hashes; we never see plaintext PII.
- **React Router 7 over Remix.** Shopify ships a maintained React Router template; the Remix template is in maintenance mode. Migrating now is cheaper than migrating later.

---

## License

MIT. See `LICENSE`.

---

## Acknowledgments

Built on the `shopify-app-template-react-router` template. Uses `@shopify/shopify-app-react-router`, App Bridge, Polaris design tokens, and the Web Pixels Extension SDK.
