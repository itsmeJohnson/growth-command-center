# Client Growth Portal

A multi-tenant, client-facing growth-management portal for a digital agency (SEO / AEO / GEO / Local SEO / SERM / SMO / Content / CRO / YouTube / ASO).

Built to answer, for every client: _where they started_, _what we're doing_, _what changed_, and _what the real data says_ — in plain business language, never with fabricated numbers.

## Stack

- **Next.js 15** (App Router) + **TypeScript**
- **Tailwind CSS** + hand-rolled shadcn-style UI primitives
- **PostgreSQL** + **Prisma ORM**
- **Auth.js (NextAuth v5)** — credentials, bcrypt, JWT sessions
- **Zod** validation · **Recharts** (wired in later phases)

## Getting started

```bash
npm install
# .env already points at a local Postgres database (client_growth_portal)
npx prisma db push      # create tables
npm run db:seed         # organization, packages, super admin, DEMO MindCreed tenant
npm run dev             # http://localhost:3000
```

### Dev login credentials (change before any real use)

| Role | Email | Password |
|------|-------|----------|
| Super Admin | `johnsondev02@gmail.com` | `ChangeMe123!` |
| Client Admin (MindCreed, DEMO) | `admin@mindcreed.demo` | `ClientDemo123!` |

## Architecture

```
Organization → Client → Users (memberships) → Services → Projects → Tasks
                     ↘ Packages  ↘ Baseline (immutable)  ↘ Metrics  ↘ Reports
```

- **Tenant isolation** is enforced server-side in `src/lib/authz.ts`. Every client-scoped
  page/action passes its `clientId` through `requireClientAccess()` / `checkClientAccess()`,
  which verify org + membership before any data is read. UI hiding is never the security boundary.
- **Roles**: `SUPER_ADMIN`, `ACCOUNT_MANAGER`, `SPECIALIST` (internal) and `CLIENT_ADMIN`,
  `CLIENT_VIEWER` (external). Capabilities in `src/lib/rbac.ts`.
- **No fake data (§45)**: metrics render `Awaiting integration` / `Baseline pending` /
  `Not connected` when a real value doesn't exist. Plain-language explanations live in
  `src/lib/metrics.ts`.
- **Immutable baseline (§9)**: `Baseline` + `BaselineMetric`; once locked it cannot change.
- **Package gating (§16)**: navigation and modules only appear for enabled services
  (`src/lib/navigation.ts`).
- **Presentation mode (§42)**: hides `[data-internal-only]` chrome and goes full-screen.
- **Demo mode (§31)**: demo clients show a persistent banner on every page.

## Phase status (7 phases total)

**Phase 1 — complete & verified:** inspection · architecture · full DB schema (32 tables) ·
auth · multi-tenancy · client management · package/service configuration · executive
dashboard shell · immutable baseline · DEMO MindCreed tenant.

**Phase 2 — complete & verified:**
- **Metrics** — internal monthly snapshot entry (`/admin/clients/[id]/metrics`); one store
  that Google integrations will later populate automatically. Blank = "not recorded", never 0.
- **SEO dashboard** (`/c/[id]/seo`) — real KPIs, Recharts trend lines, and vs-previous /
  vs-baseline comparisons. Search-Console-only sections (top pages/queries, device, country)
  are honest "awaiting integration" placeholders.
- **Keywords** (`/c/[id]/keywords`) — full tracking: categories, current/previous/baseline/best
  positions, movement arrows, and buckets (top 3/10/20/50, quick wins 11–20, moved up/down,
  new, dropped). Internal add/edit/delete; clients read-only.
- **Reports** (`/c/[id]/reports`) — draft (live preview) → **finalize (immutable snapshot)**.
  Verified: after finalizing, changing live data does **not** alter the report. Auto-generated
  plain-language executive summary from real data only; web view + print/PDF export.

**Phase 3 — complete & verified:**
- **Tasks** (`/c/[id]/tasks`) — Kanban + List views, filters (All / My tasks / Overdue), full
  CRUD, per-card status change, client-visibility toggle. Task detail with **proof of work**
  (before/after/evidence/result) and **comments** (internal-only or client-visible).
- **Roadmap** (`/c/[id]/roadmap`) — inline milestone editing (objective, deliverables, status,
  completion %, expected/actual outcome) for staff; read-only for clients.
- **Content calendar** (`/c/[id]/content`) — status board, full CRUD, and a **monthly package
  allowance meter** that blocks committing billable assets past the limit unless an admin
  overrides (spec §18). Client **approval workflow**: Approve / Request changes / Reject with an
  audit trail.
- **Documents** (`/c/[id]/documents`) — real file upload (type + 15 MB size validation) to
  storage outside `/public`, served only via an **authenticated, tenant-scoped download route**
  (`/api/documents/[id]`).
- **Client communication** (§26) — internal "Post an update" composer on the dashboard;
  internal-only vs client-visible updates.

**Phase 4 — complete & verified (config-gated):**
- **Google OAuth flow** — `/api/integrations/[provider]/connect` → Google consent →
  `/api/integrations/google/callback`. CSRF-protected via HMAC-signed `state`
  ([state.ts](src/lib/integrations/state.ts)); read-only scopes only.
- **Encrypted token storage** — AES-256-GCM at rest ([crypto.ts](src/lib/crypto.ts)); tokens
  never reach the browser.
- **Official-API clients** ([google.ts](src/lib/integrations/google.ts)) — Search Console
  (`searchconsole.googleapis.com`) and GA4 Data API (`analyticsdata.googleapis.com`). No scraping.
- **Sync** ([sync.ts](src/lib/integrations/sync.ts)) — pulls totals, maps them, and writes into the
  **same `MetricSnapshot` store the dashboard/SEO/reports already read** — so connecting an
  integration lights up the existing UI automatically. Auto-refreshes expired access tokens.
- **Management UI** (Settings) — Connect / Disconnect / property picker / **Sync now** / last-synced /
  sync status / error surfacing. Google Business Profile is architected for API-or-CSV (spec §23).
- **Honest gating** — with no `GOOGLE_CLIENT_ID`/`SECRET` the UI shows **"Not configured"** and never
  fabricates data. Set real Google Cloud OAuth credentials to go live.

Verified: `npm test` (12 assertions — token crypto round-trip/tamper, signed-state CSRF, OAuth URL
construction, API→metric mappers) all pass; the Connect route was confirmed to redirect to the real
`accounts.google.com` OAuth endpoint with correct params.

> **To go live:** create an OAuth 2.0 **Web** client in Google Cloud, enable the Search Console API
> and Google Analytics Data API, add redirect `http://localhost:3000/api/integrations/google/callback`,
> and set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in `.env`.

**Phase 5 — complete & verified:**
- **Leads** (`/c/[id]/leads`) — full lead CRM: name/phone/email/course/source/campaign/landing-page/
  quality/counsellor/notes, 8 statuses, 10 sources, status-change history (`LeadEvent`), filters, CRUD.
  Analytics dashboard: total, qualified, **qualification rate**, converted, **conversion rate**,
  organic-attributed leads, and a source breakdown ([leads.ts](src/lib/leads.ts)).
- **Conversions** (§20) — per-client conversion definitions with **primary/enabled** toggles;
  "not every interaction is a lead" is enforced by making conversions explicit.
- **CRO** (`/c/[id]/cro`) — an Enquiry → Qualified → Counselling → Converted funnel built from the
  **real lead pipeline** (never fabricated), plus the conversion-definition manager.

Verified: `npm test` includes 4 lead-analytics assertions (rate math excludes invalid leads, organic
attribution, source breakdown); all pass. Demo lead data renders the full funnel and rates in-browser.

**Phase 6 — complete & verified:**
- **AEO / GEO** (`/c/[id]/aeo`) — track questions and whether you're **cited** in answer engines
  (Google AI Overviews, featured snippets, People Also Ask, ChatGPT, Perplexity, Gemini, Copilot).
  Status buckets: cited / in progress / not present / lost. Manual tracking — no fabricated "AI score".
- **Reputation / SERM** (`/c/[id]/serm`) — track brand-search results with **sentiment**
  (positive/neutral/negative), type, and SERP position; sentiment-distribution bar.
- **Social / SMO** (`/c/[id]/social`) — owned social profiles with point-in-time follower counts
  ("as of" dated, never faked), total-followers roll-up, and recently published social content
  pulled from the Content module.

New models: `AeoTarget`, `ReputationItem`, `SocialProfile` (+ enums). Gated by the AEO/SERM/SMO
services. Verified: `npm test` includes 4 Phase-6 assertions (bucket counts, sentiment split,
follower roll-up returns null rather than a fake zero); all pass. All three render real demo data
in-browser.

**Phase 7 — complete & verified (final phase):**
- **Strategy & Insights** (`/c/[id]/strategy`) — a data-grounded insights engine
  ([insights.ts](src/lib/insights.ts)). Every insight (quick-win keywords, near-top-3, dropped
  rankings, metric movers, lead drop-off, content-limit, answer-engine gaps) **cites the exact real
  figures it's derived from** — nothing is estimated (spec §25). Cross-module: e.g. it flags
  "qualified leads aren't converting" from real lead stats.
- **Optional AI narrative** — a Claude-powered plain-language summary, grounded *only* on the cited
  evidence bundle (the model is instructed never to introduce a number not in the data). Gated behind
  `ANTHROPIC_API_KEY`; shows "not configured" when unset — never a fabricated narrative.
- **Presentation mode** (§42) — full-screen client-meeting view that hides every `[data-internal-only]`
  element (internal nav, staff identity, internal updates/tasks/comments). Verified toggling on hides
  all internal chrome.
- **Security hardening** (§34) — sign-in **rate limiting** (per-email + per-IP sliding window,
  [rate-limit.ts](src/lib/rate-limit.ts)); **security headers** on every response (X-Frame-Options,
  X-Content-Type-Options, Referrer-Policy, Permissions-Policy, CSP `frame-ancestors/base-uri/
  form-action/object-src`, HSTS in prod); encrypted OAuth tokens; httpOnly session cookies.

Verified: `npm test` now runs **24 assertions incl. a DB-backed tenant-isolation test** (super-admin
org scoping, client-admin single-client scoping, cross-org leakage prevention) — all pass. Security
headers confirmed live; insights render cited real data; presentation mode confirmed hiding internal
chrome.

---

## Security posture (spec §34)

| Control | Status |
|---|---|
| Authentication (bcrypt + JWT sessions) | ✅ |
| Authorization + server-side tenant isolation (`requireClientAccess`) | ✅ (DB-tested) |
| Input validation (Zod on every action) | ✅ |
| Secure httpOnly session cookies | ✅ (NextAuth) |
| CSRF on OAuth (HMAC-signed state) | ✅ |
| Rate limiting (sign-in) | ✅ (in-memory; use Redis when scaled) |
| Security headers / anti-clickjacking | ✅ |
| Encrypted OAuth token storage (AES-256-GCM) | ✅ |
| No secrets in the browser / env-only config | ✅ |
| File-upload validation + authenticated, scoped downloads | ✅ |
| Audit log (no secrets logged) | ✅ |

**Production follow-ups:** move rate-limiting + OAuth state to shared storage (Redis) for multi-instance;
tighten CSP `script-src`/`style-src` with per-request nonces; rotate `AUTH_SECRET`/`TOKEN_ENCRYPTION_KEY`.

## All 7 phases complete

Foundation · SEO/Keywords/Metrics/Reports · Tasks/Roadmap/Content/Docs/Approvals ·
GSC/GA4 integrations · Leads/Conversions/CRO · AEO/GEO/SERM/SMO · Insights/Presentation/Security.

### Key business rule proven

A **finalized report is immutable**: its numbers are frozen into `Report.snapshot` at finalize
time and never recomputed, even when the live dashboard changes later (spec §37).

## Key paths

| Area | Path |
|------|------|
| Auth config | `src/auth.ts` |
| Tenant guard | `src/lib/authz.ts` |
| Metric registry (plain language) | `src/lib/metrics.ts` |
| Prisma schema | `prisma/schema.prisma` |
| Seed (packages + DEMO tenant) | `prisma/seed.ts` |
| Internal admin | `src/app/admin/**` |
| Client portal | `src/app/c/[clientId]/**` |
