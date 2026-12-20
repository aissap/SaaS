# 360view

Professional short-stay property management platform for agencies — built with Next.js 16.5.3, React 19, Tailwind CSS v4, and node:sqlite.

## Overview

360view is a complete SaaS platform where an agency manages everything "from the very beginning to the very end":

- **Immersive 360° virtual tours** with multi-scene panoramas, hotspots, scene strips, and fullscreen
- **Listings / properties** management
- **Bookings** (guest requests → confirm → complete/cancel) plus staff-created bookings
- **Calendar & availability** (booked / blocked / available nights, block date ranges)
- **Dynamic pricing** (seasonal + weekend rules, min-nights, cleaning fee) with live quotes
- **Agency account & branding** (name, description, currency, brand color, logo) with live preview
- **Roles/accounts** (owner / agent), multi-tenant per agency

Guests get a polished public site; the agency gets a powerful back-office dashboard.

## Tech stack

- Next.js 16.5.3 (App Router, Turbopack)
- React 19.3.1
- Tailwind CSS v4.3.3
- Node.js built-in `node:sqlite` (`DatabaseSync`) — zero-dependency persistence
- Custom auth: scrypt password hashing + HMAC-SHA256 signed session cookie
- Pannellum 2.5.6 (CDN) for the equirectangular 360° viewer
- lucide-react icons, framer-motion, clsx, tailwind-merge

Node **22.5+** required (built-in sqlite).

## Folder layout

```
360view/
├── README.md
├── package.json
├── next.config.ts        # cacheComponents + partialPrefetching enabled
├── tsconfig.json
├── eslint.config.mjs
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # root layout, metadata, ToastProvider, Brand
│   │   ├── globals.css                # design system tokens + dark mode
│   │   ├── page.tsx                   # public landing page
│   │   ├── listings/page.tsx          # public listings grid
│   │   ├── listings/[id]/page.tsx     # listing detail + 360 tour + booking quote
│   │   ├── login/page.tsx             # sign in
│   │   ├── register/page.tsx          # sign up
│   │   ├── dashboard/page.tsx         # KPI overview + recent activity
│   │   ├── dashboard/properties/      # property list + workspace
│   │   ├── dashboard/bookings/        # bookings table + status actions
│   │   ├── dashboard/calendar/        # month availability grid
│   │   ├── dashboard/pricing/         # pricing rules editor
│   │   └── dashboard/settings/page.tsx # agency branding + live preview
│   │   ├── api/
│   │   │   ├── login / logout / me / register
│   │   │   ├── properties / properties/[id]
│   │   │   ├── properties/[id]/scenes
│   │   │   ├── properties/[id]/images
│   │   │   ├── scenes/[id]/hotspots
│   │   │   ├── bookings / bookings/[id]
│   │   │   ├── pricing / pricing/[id]
│   │   │   ├── blackouts / blackouts/[id]
│   │   │   ├── quote
│   │   │   └── agency
│   ├── components/
│   │   ├── ui.ts                      # cn() helper
│   │   ├── brand.ts                   # injects brand color CSS variable
│   │   ├── Button.tsx, Input.tsx, Card.tsx, Badge.tsx
│   │   ├── Skeleton.tsx, LoadingSpinner.tsx, EmptyState.tsx
│   │   ├── StatCard.tsx, Toast.tsx, Image.tsx
│   │   ├── SiteHeader.tsx, SiteFooter.tsx
│   │   ├── DashboardSidebar.tsx       # sidebar nav + header
│   │   ├── PanoViewer.tsx             # Pannellum 360° viewer component
│   │   └── tabs.tsx
│   └── lib/
│       ├── db.ts                      # sqlite connection + schema init
│       ├── data.ts                    # all data access functions
│       ├── auth.ts                    # session helpers
│       ├── crypto.ts                  # scrypt + HMAC session signing
│       ├── pricing.ts                 # quote computation + availability
│       ├── format.ts                  # currency / date helpers
│       └── seed.ts                    # demo data seeding
├── types/
│   ├── node-sqlite.d.ts
│   └── pannellum.d.ts
├── src/lib/schema.sql                 # database schema
├── src/lib/seed.sql                   # seed data
└── data/                              # sqlite database file (created at runtime)
```

## Getting started

### 1. Install

```bash
cd 360view
npm install
```

### 2. Initialize the database

```bash
npm run db:seed
```

This creates `data/app.db` and seeds demo data including two staff accounts.

### 3. Run

```bash
npm run dev
```

Open http://localhost:3000.

### Demo credentials

| Role | Email | Password |
|------|-------|----------|
| Owner | demo@lumenstays.com | demo1234 |
| Agent | agent@lumenstays.com | agent1234 |

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint |
| `npm run db:seed` | Seed demo database |

## Architecture notes

- **Server/client boundary**: API routes and public pages are Server Components (`export const instant = false` where DB/cookies are read at request time). Dashboard pages and interactive widgets are Client Components (`"use client"`).
- **Cookie auth**: `360view_session` HMAC-signed cookie carrying `{ userId, email, role, agencyId }`. Protected API routes call `requireUser()`.
- **node:sqlite**: `DatabaseSync` accessed via a module singleton; rows are normalized (null prototype → plain object) before crossing to clients.
- **Tailwind v4**: `@utility` shared pieces; dark mode via `.dark` class and CSS variables.

## Deliverables checklist

- [x] `npm install && npm run dev` works
- [x] `npm run lint` passes (0 errors)
- [x] `npm run build` passes
- [x] Demo login: demo@lumenstays.com / demo1234
- [x] Guest flow: browse listings → 360 tour → booking request
- [x] Agency flow: login → confirm booking → shows on calendar
- [x] Pricing quotes computed live with seasonal/weekend rules
