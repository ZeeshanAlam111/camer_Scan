# Local Backend (Express)

Replaces the Cloud Functions backend for local testing — no Blaze plan,
no billing, ever. Talks directly to your real Firestore + Auth (both free
on the Spark plan) via a downloaded service account key.

## What changed vs. Cloud Functions

| | Cloud Functions | This Express server |
|---|---|---|
| Where it runs | Google's infrastructure | Your machine (or later, a school PC) |
| Requires Blaze | Yes | No |
| Fee-status sync | Firestore trigger | `onSnapshot` listener (`watchers/feeStatusSync.ts`) — needs this process running to fire |
| Scheduled jobs | Cloud Scheduler | `node-cron` (`jobs/`) — same caveat, needs this process running |
| Tailgate frame storage | Cloud Storage | Local disk (`frames/` folder), served via `express.static` |
| Admin auth | Automatic (`request.auth` on `onCall`) | Manual: verifies a `Bearer <Firebase ID token>` header (`middleware/requireAdminAuth.ts`) |
| Endpoint shape | `onCall`/`onRequest` | Plain REST: `POST /api/registerStudent`, etc. |

## Setup

```bash
npm install
cp .env.example .env
```

Edit `.env`:
- `GOOGLE_APPLICATION_CREDENTIALS` — path to a service account key. Get one:
  Firebase Console → Project Settings → Service Accounts → **Generate new
  private key**. Save it somewhere sensible and point the env var at it.
- `QR_SIGNING_SECRET`, `GATE_DEVICE_KEYS` — generate real values with
  `openssl rand -hex 32` each.
- Leave `WHATSAPP_TOKEN`/`WHATSAPP_PHONE_NUMBER_ID` blank until your
  templates are approved — everything else still works without them.

```bash
npm run build
npm test          # 10 tests, run before every session
npm run dev        # starts on http://localhost:4000, auto-restarts on changes
```

## Prerequisites in the Firebase Console (one-time, no billing)

- Enable **Firestore Database** (Native mode)
- Enable **Authentication** → Email/Password provider
- Do **not** try to enable Cloud Storage — it now requires Blaze; this
  setup deliberately avoids it

## Keeping it running

This process needs to stay alive for the fee-sync watcher and the two
scheduled jobs to work — unlike Cloud Functions, nothing runs if this
isn't running. For actual school use later (not local testing), run it as
a background service, e.g. with `pm2`:
```bash
npm install -g pm2
pm2 start lib/index.js --name school-qr-backend
pm2 save
```

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/registerStudent` | Admin Bearer token | Register a student, issue QR, send parent WhatsApp |
| POST | `/api/reissueQrToken` | Admin Bearer token | Revoke + reissue a lost card |
| POST | `/api/gateVerify` | `x-device-key` header | Gate device: allow/deny + attendance |
| POST | `/api/tailgateAlert` | `x-device-key` header | Gate device: log a suspected tailgate |
| POST | `/api/uploadTailgateFrame` | `x-device-key` header | Gate device: save the captured frame locally |
| GET | `/health` | none | Liveness check |
