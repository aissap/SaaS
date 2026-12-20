# JobNudge

![Node](https://img.shields.io/badge/node-%3E%3D22.5-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![Native deps](https://img.shields.io/badge/native%20deps-0-success)
![Runs offline](https://img.shields.io/badge/dry--run%20default-on-informational)

Automated payment chasing + review collection for small field-service businesses.

**What you get:** automatic payment reminders that recover overdue invoices, review requests that
fire the instant a job is paid, an ROI dashboard (dollars recovered, outstanding balance), and a
trial → paid gate that pauses automations until the customer subscribes.

Small service businesses (HVAC, plumbing, cleaning, landscaping, pest control, salons) finish a
job, then forget to chase the invoice and forget to ask for a review. JobNudge does both
automatically: it sends polite, escalating payment reminders until a job is paid, then asks the
customer for a review.

**Value proposition:** one recovered invoice pays for a year of the product.

## Stack

- Node.js (>=22.5, for the built-in `node:sqlite`) — **zero native dependencies**
- Express + EJS server-rendered UI
- SQLite (file-based, `data/jobnudge.db`)
- Pluggable delivery: SMTP (email) + Twilio (SMS) — runs in **dry-run** mode with no credentials
- Stripe subscriptions (falls back to a built-in mock checkout with no keys)

## Quick start

```bash
cp .env.example .env
npm install
npm run seed      # creates demo@jobnudge.local / demo1234 with sample data
npm start         # http://localhost:3000
```

Log in with `demo@jobnudge.local` / `demo1234`, or create a fresh account (sample data is
auto-loaded so the dashboard is immediately meaningful).

## How it works

- **Jobs** — log a customer, an amount and a due date.
- **Reminders** — the scheduler runs every 60s and sends reminders at the offsets configured in
  Settings (default `3,7,14` days after the due date), up to the number of offsets.
- **Reviews** — the moment a job is marked paid, a review request is sent.
- **Gate** — a user's automations keep running while subscribed or inside the 14-day trial; once a
  trial ends or a subscription is canceled, sends pause. This is the conversion lever.

You can also hit **Run follow-up pass now** on the dashboard, or `POST /app/run-now`.

## Going live (real revenue)

1. **Email** — set `SMTP_HOST/PORT/USER/PASS` in `.env`. Messages switch from dry-run to real SMTP.
2. **SMS** — set `TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER`.
3. **Billing** — set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, create two recurring prices
   (`STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PRO`), and point a Stripe webhook at `/billing/webhook`.
   Without keys, choosing a plan activates it instantly (mock mode) so the flow is fully testable.
4. **Base URL** — set `BASE_URL` to your public URL so Stripe redirects resolve.

## Deploy

Config is included for three common hosts — pick one, set the secrets from `.env`, and you're live:

| Host | Command |
|------|---------|
| **Fly.io** | `fly launch --no-deploy` → `fly secrets set ...` → `fly deploy` (config: [fly.toml](fly.toml)) |
| **Render** | Connect the repo; [render.yaml](render.yaml) provisions the web service + a 1 GB disk |
| **Any VPS** | `docker compose up -d` (config: [docker-compose.yml](docker-compose.yml)) |

Manual equivalent:

```bash
docker build -t jobnudge .
docker run -p 3000:3000 --env-file .env -v $PWD/data:/app/data jobnudge
```

Persist `data/` (already wired in every config) so the SQLite file survives restarts.


## Monitoring

- `GET /health` → status, DB check, uptime, billing/provider modes (use as a container liveness probe).
- `GET /metrics` → users by plan, active subs, **MRR**, messages sent, recovered revenue. Protect it
  by setting `METRICS_TOKEN` and calling `/metrics?token=...`.
- Logs are structured JSON on stdout/stderr — ship them to your host's log viewer.

## Pricing

| Plan | Price | Includes |
|------|-------|----------|
| Trial | free, 14 days | full features |
| Starter | $29/mo | email reminders + review requests, 100 emails/mo |
| Pro | $79/mo | + SMS, unlimited volume, custom schedule |

## Go-to-market: getting the first 10 customers

The product is built; distribution is the bottleneck. Order of operations:

1. **Seed proof** — run it free for 2–3 friendly local service businesses for 30 days. Capture
   their recovered-dollar figure. That number is your entire pitch.
2. **Direct outreach** — search Google Maps for "plumber / HVAC / cleaner / landscaper + [your city]",
   find the owner's email, and send a short note offering to recover one overdue invoice for free.
3. **Communities** — tell the *recovered-dollar story* (not a feature list) in r/HVAC, r/Plumbing,
   r/smallbusiness, r/lawncare and local trade Facebook groups.
4. **Paid search last** — only after you have 5 testimonials with real numbers.

Target: 50 accounts ≈ **$1,450/mo (all Starter)** to **$3,950/mo (all Pro)**.

## Tests / smoke check

```bash
npm run seed && npm start &
curl -s localhost:3000/health
curl -s localhost:3000/metrics
```

## License

[MIT](../LICENSE)
