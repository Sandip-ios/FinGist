# FinGist monitoring and email alerts

Two layers, both free:

| Layer | Catches | Emails from |
|---|---|---|
| **UptimeRobot** (outside watcher) | Server completely down or not answering; any CRITICAL problem | UptimeRobot |
| **Server self-check** (every 10 min) | Everything below, with the reason and what to do | Resend (sent by the server) |

The self-check report is always visible at **https://fingist-api.fingist-sandip.workers.dev/health/status**
(HTTP 200 = fine or warnings, 503 = critical; add `?strict=1` to get 503 on warnings too).

## What is checked
| Check | Warning | Critical |
|---|---|---|
| database | – | Database not answering / D1 daily limit hit |
| scheduler | – | Background jobs (news, summaries, alerts) not run for 15 min |
| news | No new story for 90 min (daytime IST) / 4 h (night) | Twice that |
| summaries | Stories waiting > 30 min, or Gemini errors | Waiting > 2 h (Gemini key or free limit) |
| sources | Some news feeds failing | Half or more failing |
| photos | > 25 % of photo topics empty, or photo refresh failing | Photos not loading from the photo service |
| alerts | Some alert sends failed | Push keys rejected (no alerts delivered) |
| limit_requests / limit_d1_read / limit_d1_write | ≥ 70 % of today's free limit | ≥ 90 % (upgrade before it runs out) |
| traffic | Requests today ~3× the 7-day average (user surge) | – |
| errors | > 2 % of requests failing | – |
| users | ≥ 50 new alert sign-ups in an hour and 5× normal | – |

Emails: one when a problem starts or changes, a reminder every 6 hours while it lasts, one when it is fixed.

## Setup (about 15 minutes, once)

### 1. Email sending: Resend (free, 3,000 emails/month)
1. Sign up at https://resend.com with **the email address that should receive the alerts**.
2. **API Keys → Create API Key** (permission "Sending access") → copy it.
3. Save it and your email as secrets on the server (each command asks you to paste the value):
   ```
   cd ~/fingist/backend
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put ALERT_EMAIL
   ```
   Without your own domain, Resend sends from `onboarding@resend.dev` and only to your Resend account email, which is
   exactly what alerts need.

### 2. Cloudflare limits and traffic (optional but recommended)
1. Cloudflare dashboard → **My Profile → API Tokens → Create Token → Create Custom Token**:
   name `FinGist monitor`, permission **Account → Account Analytics → Read**, your account → Create → copy.
2. Your **Account ID** is in the dashboard URL (`dash.cloudflare.com/<account id>/...`) or on the Workers overview page.
3. Save both:
   ```
   npx wrangler secret put CF_API_TOKEN
   npx wrangler secret put CF_ACCOUNT_ID
   ```
After upgrading to Workers Paid, raise the limits the check uses (in `wrangler.toml` `[vars]`):
`LIMIT_REQUESTS_PER_DAY = "330000"`, `LIMIT_D1_ROWS_READ_PER_DAY = "800000000"`, `LIMIT_D1_ROWS_WRITTEN_PER_DAY = "1600000"`.

### 3. Outside watcher: UptimeRobot (free, checks every 5 minutes)
1. Sign up at https://uptimerobot.com.
2. **New monitor** → type **HTTP(s)** → URL `https://fingist-api.fingist-sandip.workers.dev/health/status`
   → interval 5 minutes → alert contact: your email → Create.
   It emails you when the server is down **or** reports a critical problem (HTTP 503), and again when it recovers.
3. Optional second monitor for the app's main data: `https://fingist-api.fingist-sandip.workers.dev/v1/feed?limit=1`.

### 4. Deploy and test
```
npm run deploy
```
Then check: open the status page above. To test the email once, run
`curl -s https://fingist-api.fingist-sandip.workers.dev/internal/monitor -H "x-internal-key: <your INTERNAL_KEY>"`
when something is not "ok" (or wait for the next real problem). You can also pause the UptimeRobot monitor's
"test notification" button to see an email from it.

### Cloudflare's own emails
Cloudflare already emails you at 75 %, 82 % and 90 % of the D1 limit (as you saw). Keep those on.
