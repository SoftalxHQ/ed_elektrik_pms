# ED Elektrik PMS

Next.js frontend for the ED Elektrik project operations workspace. It talks to `ed-elektriks-api`.

## Local setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

The app expects the API on port 3001 unless you change `NEXT_PUBLIC_API_URL`.

## Environment variables

Set these in `.env.local` (local) or the Vercel project (hosted). `NEXT_PUBLIC_*` values are baked in at **build** time.

### Required

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | API origin **including** `/api`. Local: `http://localhost:3001/api`. Production: `https://api-v1.edelektrik.com/api`. For a Kamal destination such as `dtgl`, use that destination’s API host, still with `/api`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile **site** key on the sign-in form. The matching **secret** is `TURNSTILE_SECRET_KEY` on the API, not here. |

### Optional

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_PORT` | Only when you open the PMS on a LAN IP (for example a phone on the same Wi-Fi). The browser then calls `http://<that-host>:<port>/api` instead of `NEXT_PUBLIC_API_URL`. Defaults to `3001`. |

`TURNSTILE_HOSTNAMES` in `.env.example` is not read by this app. Set it on the API (`deploy.yml` / `TURNSTILE_HOSTNAMES`) so Turnstile accepts the PMS hostname.

`NODE_ENV` is set by Next.js. Do not put API secrets (`JWT_SECRET`, `SMTP_PASS`, `TURNSTILE_SECRET_KEY`, database URLs) in the PMS project.
