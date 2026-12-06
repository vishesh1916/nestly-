# Launch checklist

Short, ordered, and only the things that break a launch if skipped.

## 1. Run the whole stack outside WSL

Docker provides Postgres+PostGIS and Redis on Windows/macOS/Linux. No distro
needed, and nothing here reads from WSL.

```bash
# 1. infrastructure (PostGIS 16 + Redis 7, with health checks)
docker compose up -d --wait      # or: pnpm infra:up

# 2. dependencies + local config
pnpm install
cp .env.example .env             # then fill it in (section 2)

# 3. database
pnpm db:generate
pnpm db:migrate

# 4. API :4000 + web :3000
pnpm dev                         # or: pnpm dev:full (infra + app in one go)
```

- `pnpm infra:down` stops the containers (data survives in named volumes).
- `pnpm infra:reset` deletes the volumes — only when you want an empty database.
- `docker compose ps` should show both containers `healthy`; the API logs a
  warning and runs in single-process memory mode if Redis is missing.
- Health check: `curl http://127.0.0.1:4000/healthz` → `{"status":"ok",...}`.

## 2. Environment variables

Copy `.env.example` → `.env`. Only `DATABASE_URL`, `DIRECT_URL`,
`DEV_SESSION_SECRET` and `WEB_ORIGIN` must be set locally; the rest have safe
development defaults. Production refuses to boot without the starred ones.

| Variable | Local | Production | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | required | required | Local docker: `postgresql://nestly:nestly@127.0.0.1:5432/nestly?schema=public`. Prod: Supabase **pooler** URL |
| `DIRECT_URL` | required | required | Non-pooled URL; migrations use it |
| `REDIS_URL` | optional | required | `redis://127.0.0.1:6379`; needed for multi-instance chat + queues |
| `DEV_SESSION_SECRET` | required | **required** | 32+ random chars, unique per environment |
| `WEB_ORIGIN` | `http://127.0.0.1:3000` | **required** | Exact public origin: CORS, cookie audience, Origin check |
| `MESSAGE_ENCRYPTION_KEY` | optional | **required** | `openssl rand -base64 32`; chat bodies are AES-256-GCM at rest |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | optional | **required** | Email OTP + avatar storage; there is no production fallback |
| `SUPABASE_AVATAR_BUCKET` | `avatars` | `avatars` | Must be public-read |
| `GOOGLE_CLIENT_ID` | optional | optional | Enables `POST /api/auth/google` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | optional | optional | Same client id for the browser button |
| `API_HOST` / `API_PORT` | `127.0.0.1` / `4000` | `0.0.0.0` / host-provided | |
| `API_PUBLIC_URL` / `API_INTERNAL_URL` | loopback | real hosts | Web rewrite + dev avatar URLs |
| `NEXT_PUBLIC_API_ORIGIN` | `http://127.0.0.1:4000` | API host | Chat WebSocket target (Next does not proxy upgrades) |
| `RATE_LIMIT_PUBLIC_PER_MINUTE` / `RATE_LIMIT_AUTH_PER_MINUTE` | `100` / `20` | tune at launch | Per IP |

Rotate `DEV_SESSION_SECRET` and `MESSAGE_ENCRYPTION_KEY` per environment. Never
commit `.env` (it is git-ignored) and never paste production values into chat.

## 3. Migrations

```bash
pnpm db:generate           # Prisma client after any schema change
pnpm db:migrate            # apply pending migrations (deploy)
pnpm db:migrate:dev --name <change>   # author a migration locally
pnpm db:studio             # inspect data
```

- Migrations live in `prisma/migrations` and must be committed with the code
  that needs them. The first one enables PostGIS.
- Run `pnpm db:migrate` as the release/pre-deploy step, before the new API
  starts — never from the web service.
- Existing deployments: `20260301000000_report_details` adds `Report.details`
  and an index on `Report.reporterId`; it is additive and safe to run hot.
- Verify: `pnpm --filter @nestly/api test` and `psql "$DATABASE_URL" -c "\dt"`
  should list `Report`, `Block`, `Swipe`, `Match`, `Message`.

## 4. Google sign-in (optional, needed for the Google button)

Google Cloud Console → **APIs & Services → Credentials → Create credentials →
OAuth client ID → Web application**.

**Authorised JavaScript origins** (scheme + host, no path, no trailing slash):

```
http://localhost:3000
http://127.0.0.1:3000
https://your-production-domain
```

**Authorised redirect URIs** (Google Identity Services posts the token back, so
these are the app roots; keep them for the popup/redirect fallback):

```
http://localhost:3000
http://127.0.0.1:3000
https://your-production-domain
```

Then set both variables to the same client id and restart:

```
GOOGLE_CLIENT_ID=<id>.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<id>.apps.googleusercontent.com
```

The API verifies the ID token locally against Google's JWKS (issuer + audience
checked); no client *secret* is stored or needed. A Google sign-in marks the
account `EMAIL_VERIFIED`, exactly like the email code flow.

## 5. Before you announce

- [ ] `pnpm typecheck` and `pnpm test` clean; `pnpm build` succeeds with `pnpm dev` stopped.
- [ ] Sign in once with Google and once with the email code on the deployed origin.
- [ ] Create two accounts, like each other, send a message, reload — history and unread counts survive.
- [ ] Report a member from a chat: the report is stored and a third open report pauses the account (it disappears from the deck).
- [ ] `GET /healthz` returns 200 behind the load balancer.
- [ ] HTTPS enforced at the edge; cookies are `Secure` because `NODE_ENV=production`.
