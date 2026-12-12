# BUSINESSOS — Vastra Atelier

Production-grade minimalist fashion e-commerce storefront, customer portal, and business operations platform built with React, TypeScript, Tailwind CSS, Express, Firebase Firestore & Auth, Recharts, Zod, and server-side Gemini AI Product Studio.

## Key Capabilities

- **Animated Editorial Storefront**: Cinematic opening introduction (`prefers-reduced-motion` compliant), 3-zone editorial header, Announcement Bar with English / Hindi (`en` / `hi`) internationalization, Editorial Hero, Featured Collections, New Arrivals & Best Sellers, Seasonal Campaign, Brand Story, Customer Reviews, Newsletter, About, Contact, and Order Tracking.
- **Product & Variant System**: Multi-image galleries, INR pricing & discounts, fabric & care specifications, per-variant SKU & live stock validation before cart add and during transactional checkout.
- **Dual Commerce Channels**:
  - **Online Checkout**: Address collection, delivery options, coupon validation (`ATELIER10`, `MONSOON500`), 12% GST & shipping calculation, server-side Razorpay order & HMAC-SHA256 signature verification, atomic Firestore inventory reservation, and transactional email notifications.
  - **WhatsApp Commerce**: Product-specific and bag-wide prefilled WhatsApp click-to-chat enquiries logged in the operations queue.
- **Protected Admin & Staff Governance**:
  - Single privileged Administrator identity (`neuroavi67@gmail.com`) enforced in both Firebase Security Rules (`firestore.rules`) and server-side Firebase ID token verification.
  - Staff access applications start as `pending`; only Admin can approve, reject, suspend, revoke, or assign explicit permissions.
  - **Admin-Only Publishing & Rollback**: Staff may draft products or theme updates, while only Admin can publish live snapshots (`publishedVersions`) and execute version comparisons or rollbacks.
- **AI Product Studio**: Server-side `@google/genai` multimodal endpoint (`gemini-4-hydrogen`) analyzing uploaded garment photos to generate editable draft titles, descriptions, SEO metadata, tags, and alt text.

## Environment Variables

Copy `.env.example` and configure secrets via your hosting Secrets manager (never commit `.env`):

- `GEMINI_API_KEY` — Required for AI Product Studio.
- `APP_URL` — Public application URL.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` — Optional live Razorpay payment gateway credentials (runs in HMAC-signed test simulation mode when unset).
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — Optional Resend email credentials.
- `ADMIN_EMAIL` — Optional privileged Admin email override.

## Commands

```bash
npm install
npm run test          # Run commerce unit tests and Firestore rules assertions
npm run lint          # TypeScript check
npm run build         # Production Vite bundle
npm run dev           # Start full-stack Express + Vite server on port 3000
npm start             # Serve production build via Node on port 3000
```
