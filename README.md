# Nestly — flatmate & room matching on living preferences only

Nestly matches people looking for flatmates and rooms. Members answer a short
**fit test** about how they actually live, set a budget, dates and
neighbourhood, then see a ranked deck of compatible people. A mutual like opens
a private, encrypted-at-rest chat.

The product's differentiator is **match quality and trust**, not the swipe UI.

- **Product name:** Nestly (`packages/shared/src/constants.ts` → `APP_NAME`)
- **Launch market:** India, live in nine cities (`LAUNCH_MARKET`, `LAUNCH_CITIES`)
- **Currency:** INR `₹` (`CURRENCY`)

Change those constants to rebrand, and `LAUNCH_NEIGHBOURHOODS` to add or move
cities and areas. The onboarding picker, the landing page's city strip and the
25 km filter all read that one list.

> **No sample data ships with the app.** There is no demo seed, no "demo user"
> buttons and no hardcoded personas anywhere in the UI. Every account in the
> database is a real sign-up. Start the stack, sign in with your own email and
> you have a working product.

---

## Legal guardrails (non-negotiable)

This project exists in the shadow of the *Roommate.com* Fair Housing Act ruling.
Protected characteristics may never be collected, stored, or used for matching.

- The only accepted onboarding payload is `compatibilityProfileSchema` in
  `packages/shared/src/schemas/profile.ts`. It is a **`.strict()` whitelist** of
  living habits, budget, location and dates — posting `religion`, `race`,
  `gender`, `age`, `disability`, `nationality`, etc. is rejected by validation.
- The fit test (`packages/shared/src/questionnaire.ts`) asks living-habit
  questions only. Each answer maps to one of the eight lifestyle dimensions.
- Matching weights live in `MATCH_WEIGHTS` and contain lifestyle dimensions only.
- Bio text is sanitised plain text and is **never** parsed into filters.
- Every profile card and listing renders the disclaimer from `DISCLAIMER`.
- The Prisma schema contains no protected-characteristic columns.
- Unit tests assert that no dimension name collides with a protected trait.

---

## Stack

| Layer | Choice |
| --- | --- |
| Web | Next.js 14 App Router, React 18, Tailwind |
| API | Fastify 4, Zod, modular monolith (`routes` → `service` → `repository`) |
| Database | PostgreSQL 16+ with PostGIS (`geography(Point,4326)`) |
| Cache / pub-sub | Redis (optional locally; required for more than one API instance) |
| Auth | Google sign-in + email one-time code (Supabase Auth in production) |
| Storage | Supabase Storage in production; local disk in development |
| Chat | WebSocket + Redis Pub/Sub, AES-256-GCM at rest |

```
/apps/web                  Next.js app
/apps/api                  Fastify API
/packages/shared           Zod schemas, fit test, matching engine, constants
/prisma/schema.prisma
/prisma/migrations
/README.md
```

---

## Local setup

### 0. Run everything without WSL (Docker) — recommended

`docker-compose.yml` runs Postgres 16 + PostGIS and Redis 7 with health checks.
This is the shortest path on any machine, and it does not touch WSL:

```bash
pnpm infra:up                # docker compose up -d --wait
cp .env.example .env
pnpm install && pnpm db:generate && pnpm db:migrate
pnpm dev                     # API :4000 + web :3000
```

`pnpm dev:full` does the infrastructure and the app in one command;
`pnpm infra:down` stops the containers and `pnpm infra:reset` deletes their
volumes. See **[LAUNCH.md](./LAUNCH.md)** for the env-var, migration and Google
OAuth checklist.

### 1. PostgreSQL + PostGIS (WSL Ubuntu, alternative)

The project can equally run against **PostgreSQL + PostGIS in WSL Ubuntu** on
`127.0.0.1:5432`, which is how it was originally developed.

```bash
# one-time install inside WSL
wsl -d Ubuntu -- sudo apt-get update
wsl -d Ubuntu -- sudo apt-get install -y postgresql postgresql-contrib postgis
```

Create the role, database and extension (systemd starts the cluster
automatically in WSL):

```bash
wsl -d Ubuntu -- sudo -u postgres psql -c "CREATE ROLE nestly LOGIN PASSWORD 'nestly';"
wsl -d Ubuntu -- sudo -u postgres psql -c "CREATE DATABASE nestly OWNER nestly;"
wsl -d Ubuntu -- sudo -u postgres psql -d nestly -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```

Verify it is accepting connections and PostGIS is live:

```bash
wsl -d Ubuntu -- pg_lsclusters
psql "postgresql://nestly:nestly@127.0.0.1:5432/nestly" -c "SELECT postgis_version();"
```

If the cluster is not running, start it with
`wsl -d Ubuntu -- sudo pg_ctlcluster 16 main start` (use your cluster's version
from `pg_lsclusters`).

**Windows → WSL networking.** WSL 2 forwards `127.0.0.1` from Windows to the
distro, so the connection string above works from Windows as-is. If your setup
uses a bridged network instead, read the distro IP with `wsl hostname -I` and
put it in `DATABASE_URL`.

### 2. Redis (optional, recommended)

Swipe sets and cross-instance chat fan-out use Redis. Without it the API logs a
warning at boot and keeps single-process state in memory — correct for one
instance, not for two.

```bash
wsl -d Ubuntu -- sudo apt-get install -y redis-server
wsl -d Ubuntu -- sudo systemctl enable --now redis-server
wsl -d Ubuntu -- redis-cli ping    # PONG
```

Ubuntu's package ships a systemd unit (`redis-server.service`); enabling it
starts Redis with the distro, so there is no daemon to launch by hand. It binds
`127.0.0.1:6379` inside WSL and WSL 2 forwards that to Windows, which is exactly
what `REDIS_URL=redis://127.0.0.1:6379` expects. Check the unit with
`wsl -d Ubuntu -- systemctl status redis-server`.

If you are not using Docker, install Redis inside WSL as above; both paths
point at the same `REDIS_URL=redis://127.0.0.1:6379`.

### 3. Configure, migrate, run

```bash
pnpm install                 # 1. workspace dependencies
cp .env.example .env         # 2. configuration (never commit .env)
pnpm db:generate             # 3. Prisma client
pnpm db:migrate              # 4. apply migrations (enables PostGIS)
pnpm dev                     # 5. API :4000 and web :3000
```

Open <http://127.0.0.1:3000>.

Without Supabase keys the API uses the **development OTP provider**: the 6-digit
code is written to the API log and echoed on the sign-in screen so you can test
the real email flow locally. Production never has that provider — see
[Deployment](#deployment).

---

## Profiles and the fit test

`/onboarding` is four steps:

1. **Neighbourhood** — pick a city, then one tap for the area: 38 areas across
   Bengaluru, Mumbai, Delhi NCR, Pune, Hyderabad, Chennai, Kolkata, Ahmedabad
   and Jaipur. "Use my current location" and an optional map pin sit below for
   anyone outside those areas. No tiles are needed to finish onboarding.
2. **Budget & dates** — monthly range, move-in date, lease length.
3. **Fit test** — 14 questions across the eight lifestyle dimensions
   (cleanliness, sleep schedule, guests, noise, days at home, temperature,
   cooking, shared meals) plus two dealbreakers (smoking, pets). Each dimension
   is scored by averaging its answers into the stored 1–5 value
   (`answersToLifestyle`), so the matching engine and schema stay unchanged.
   Answers are reconstructed on edit with `preselectAnswers`, so nobody re-takes
   the whole test to change one thing.
4. **You** — display name and optional bio. A photo is optional; a profile
   without one still appears in decks (shown with initials).

`GET /api/profile/me` returns `{ user, compatibility, profileComplete, disclaimer }`
and `profileComplete` is true as soon as the compatibility profile exists.

Deck cards show the other person's **fit answers** dimension by dimension, which
is what the 0–100 score is computed from.

---

## Matching

**Stage 1 — hard filters, in Postgres** (`apps/api/src/modules/discovery/repository.ts`):
budget overlap, move-in date within ±30 days, lease overlap ≥ 6 months, 25 km
`ST_DWithin` radius, smoking dealbreaker (a non-smoker only sees non-smokers),
pets must match, and the exclusion list: self, blocked in either direction,
already swiped, paused, or unverified.

**Stage 2 — weighted lifestyle similarity** (`packages/shared/src/matching.ts`):

| Dimension | Weight |
| --- | --- |
| cleanliness | 0.20 |
| sleepSchedule | 0.18 |
| guestFrequency | 0.15 |
| noiseTolerance | 0.12 |
| wfhDays | 0.10 |
| temperaturePref | 0.08 |
| cookingFrequency | 0.07 |
| sharedMeals | 0.10 |

Missing dimensions are skipped and the remaining weights renormalised. The
result is a 0-100 `matchPercentage`.

> **Deviation from the spec, documented deliberately:** per-dimension *cosine*
> similarity is degenerate — for a single scalar pair it returns 1 whenever both
> values are non-zero, so every candidate would score ~100. The engine normalises
> each axis and compares `1 - |a - b| / span`.

**Swipe → match** (`apps/api/src/modules/swipe/service.ts`): swipes are
idempotent by `idempotencyKey` *and* by `(swiperId, swipedId)`; mutual likes are
detected with `SISMEMBER likes:received:{userId}` (Redis) with a Postgres check
as the backstop. Matches use canonical ordering (`user1Id < user2Id`) and the
unique constraint is the final guard. Without a reachable `REDIS_URL` the API
uses an in-memory cache and logs it.

---

## Chat

**Transport.** The browser opens `ws(s)://<API_ORIGIN>/api/chat?matchId=<uuid>`.
Next.js rewrites do not proxy WebSocket upgrades, so the socket talks to the API
origin directly; cookies ignore ports, so the SameSite=Lax session cookie travels
with the handshake. The socket is authorised with the same session resolver as
HTTP and closes with policy code `1008` for an unauthenticated caller or a
non-participant. A per-socket throttle allows 10 messages per 5 s.

**Persistence.** Every message is written before it is broadcast, so a refresh
replays history from Postgres. Fan-out goes through Redis Pub/Sub
(`chat:match:<matchId>`); without Redis a process-local emitter is used (single
instance only). A subscription failure closes the socket with `1011` instead of
going quiet. If the socket is unavailable the client falls back to
`POST /api/matches/:id/messages`.

**Encryption — v1, not E2EE.** `apps/api/src/lib/crypto.ts` encrypts each body
with AES-256-GCM (`v1.<iv>.<tag>.<ciphertext>`, random IV, auth tag verified on
decrypt) before it reaches Postgres; the server decrypts for participants. The UI
therefore says **"encrypted in transit and at rest"** and never claims end-to-end
encryption. `MESSAGE_ENCRYPTION_KEY` is required in production; validation fails
at boot and `normalizeMessageKey` refuses to derive one there. Only development
derives a key from `DEV_SESSION_SECRET`.

**Read state.** `Match.user1ReadAt` / `Match.user2ReadAt` hold per-side markers.
Unread counts are one `COUNT(...) FILTER (...)` per match, surfaced as
`unreadCount` on every match summary, as a pill in the match list, and as the
header bell (`GET /api/notifications/summary`, polled every 30 s and on focus).
Opening a thread marks it read, and so does receiving a message while the thread
is on screen.

**Authorisation.** `GET/POST /api/matches/:id/messages`, `POST
/api/matches/:id/read` and the socket all resolve the caller from the session and
return **403** to anyone who is not one of the two participants (`404` for an
unknown match id). No endpoint accepts a user id from the client.

---

## Commands

```bash
pnpm dev              # web + api in watch mode
pnpm dev:full         # docker infra (Postgres+PostGIS, Redis) then pnpm dev
pnpm infra:up         # start the containers and wait for health
pnpm infra:down       # stop the containers
pnpm infra:reset      # stop and delete the data volumes
pnpm build            # production build: API bundle (esbuild) + next build
pnpm start            # run the built API (node apps/api/dist/server.js)
pnpm test             # Vitest unit tests (shared + api)
pnpm typecheck        # tsc --noEmit in every package
pnpm db:migrate       # apply pending migrations
pnpm db:migrate:dev   # create a migration after schema edits
pnpm db:studio        # Prisma Studio
```

`pnpm build` writes `apps/api/dist/server.js` (Node ESM bundle; Prisma and
Fastify stay external) and `apps/web/.next`. It is a real production build, not a
type-check: stop `pnpm dev` first, or the dev server and `next build` will fight
over `.next`.

### End-to-end tests (Playwright)

The specs in `apps/web/e2e` create their own members through the real email-OTP
flow, so they need no seed data:

- `onboarding.spec.ts` — a new member finishes the fit test and gets a profile
  with no photo upload.
- `discovery.spec.ts` — a blocked member never appears in the deck; a mutual like
  opens the match modal.
- `chat.spec.ts` — two members chat over a live socket, replies arrive without a
  refresh, and history survives a reload.

```bash
pnpm exec playwright install chromium-headless-shell   # once
pnpm db:migrate
pnpm dev                                               # API + web in another terminal
pnpm --filter @nestly/web e2e
```

---

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/auth/otp/send` | `{ email }` → Supabase OTP (dev: code echoed) |
| POST | `/api/auth/otp/verify` | `{ email, token }` → session cookies |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Clears session |
| GET | `/api/profile/me` | User + compatibility profile + disclaimer |
| PUT | `/api/profile/me` | Upsert compatibility profile (+ location) |
| PATCH | `/api/profile/me` | Display name, bio, location |
| POST | `/api/profile/avatar` | `multipart/form-data` `file` → avatar URL |
| GET | `/api/discovery/deck?limit=10` | Scored candidate deck (Stage 1 filters in SQL) |
| POST | `/api/swipe` | `{ targetUserId, direction, idempotencyKey }` → `{ matched, matchId?, compatibilityScore? }` |
| GET | `/api/matches` | Matches with counterpart + last-message slot |
| GET | `/api/matches/:id` | Match detail (participants only) |
| GET | `/api/matches/:id/messages?limit=50` | Decrypted chat history (participants only) |
| POST | `/api/matches/:id/messages` | `{ body }` → REST fallback when the socket is down |
| POST | `/api/matches/:id/read` | Marks the conversation read for the caller |
| GET | `/api/notifications/summary` | Unread totals for the in-app bell |
| WS | `/api/chat?matchId=<uuid>` | Live messages + read receipts (session cookie) |
| POST | `/api/auth/google` | `{ credential }` (Google ID token) → session cookies |
| POST | `/api/blocks` | `{ blockedId }` → removes them from your deck (both directions) |
| DELETE | `/api/blocks/:blockedId` | Unblock |
| GET | `/api/blocks` | Your blocked list |
| POST | `/api/reports` | `{ reportedId, reason, details? }` → stored for safety review; the 3rd open report auto-pauses the account |
| GET | `/api/reports` | Reports you have made and their status |
| GET | `/healthz` | Liveness |

Every route is Zod-validated, scoped to the authenticated user and returns
`{ error: { code, message } }` on failure.

---

## Security notes

- Sessions: Supabase JWT (or a signed local JWT in development) in an
  **httpOnly, SameSite=Lax** cookie. No passwords anywhere.
- CSRF: double-submit token (`nestly_csrf` cookie + `x-csrf-token` header) on all
  mutating `/api` routes plus an Origin check.
- Rate limits: 100 req/min per IP globally, 20/min on auth routes.
- Uploads: JPEG/PNG/WebP only, max 2 MB. Supabase Storage in production; the
  local-disk writer only exists in development.
- The development OTP provider is never constructed in production, and the API
  refuses to boot without Supabase keys there — so a one-time code can never be
  echoed to a production caller.
- Every query is scoped to the authenticated user id; ids from the client are
  never trusted (Zod `.strict()` rejects them).
- HSTS/TLS termination is handled at the host — enforce HTTPS at the edge.

---

## Environment variables

See `.env.example` — it is the complete list. Required:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection (WSL locally, Supabase pooler in production) |
| `DIRECT_URL` | Direct connection for migrations |
| `DEV_SESSION_SECRET` | Signs local session JWTs (32+ random chars) |
| `WEB_ORIGIN` | CORS + Origin check for cookie-auth mutations |
| `MESSAGE_ENCRYPTION_KEY` | Chat bodies at rest, 32 bytes base64 (`openssl rand -base64 32`). Required in production |
| `NEXT_PUBLIC_API_ORIGIN` | Browser-reachable API origin for the chat WebSocket |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Email OTP + avatar storage. Required in production |
| `SUPABASE_AVATAR_BUCKET` | Public-read storage bucket (default `avatars`) |
| `GOOGLE_CLIENT_ID` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Enables Google sign-in (see [LAUNCH.md](./LAUNCH.md) for the authorised origins) |

`REDIS_URL` is optional in development and required for multi-instance chat.
The `DIDIT_*` keys belong to the verification phase.

---

## Deployment

**Web → Vercel**

1. Root directory `apps/web`, install command `pnpm install`, build `pnpm build`.
2. Set `API_INTERNAL_URL=https://<api-host>` and
   `NEXT_PUBLIC_API_ORIGIN=https://<api-host>` (the browser opens the chat socket
   there).
3. Add the custom domain and confirm HTTPS/HSTS at the edge.

**API → Render (or Koyeb)**

1. New web service from this repo, runtime Node 22, build `pnpm install && pnpm build`,
   start `node apps/api/dist/server.js`.
2. Set `NODE_ENV=production`, `DATABASE_URL`/`DIRECT_URL` (Supabase pooler),
   `SUPABASE_*`, `DEV_SESSION_SECRET`, `MESSAGE_ENCRYPTION_KEY`, `REDIS_URL`,
   `WEB_ORIGIN=https://<web-host>`, `API_HOST=0.0.0.0`.
   The API validates these at boot and refuses to start if one is missing: there
   are no production fallbacks.
3. Run `pnpm db:migrate` as a pre-deploy/release command.
4. Point the Supabase bucket at `SUPABASE_AVATAR_BUCKET` and make it public-read.

---

## Data model notes

- PostGIS columns (`User.location`, `Listing.location`) use
  `Unsupported("geography(Point,4326)")` and raw SQL with
  `ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography`. The migration enables
  `postgis` and adds GIST indexes.
- Relation fields (`swiper`, `user1`, `sender`, …) are present on the child models
  because Prisma requires both sides of a relation.
- An eighth lifestyle dimension, `sharedMeals`, carries the 0.10 weight the spec
  reserves for "any additional lifestyle dimension you add".

---

## Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Foundation: monorepo, PostGIS schema, OTP auth, profile CRUD, onboarding | ✅ done |
| 2 | Discovery deck, PostGIS hard filters, weighted scoring, swipe + match, blocks | ✅ done |
| 3 | WebSocket chat (AES-256-GCM at rest), unread counts, notifications | ✅ done |
| 4 | Trust & safety: reports + 3-report auto-pause ✅, ID verification + admin review | partial |
| 5 | Listings surface with photos and map browse | planned |
| 6 | React Native (Expo) app on the same API | planned |
