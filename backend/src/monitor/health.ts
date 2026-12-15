import { SOURCES } from '../config/sources';

/**
 * Health checks for FinGist, run every 10 minutes and on /health/status.
 * Pure evaluation (evaluate) is separate from data collection (collect) so it can be tested.
 */
export type Level = 'ok' | 'warn' | 'critical';
export interface Check { id: string; level: Level; message: string }
export interface Report { status: Level; at: number; checks: Check[] }

export interface Usage {
  /** Today (UTC) so far, account-wide. */
  requests: number;
  errors: number;
  rowsRead: number;
  rowsWritten: number;
  /** Average requests per day over the previous 7 days (0 if unknown). */
  avgRequests7d: number;
}

export interface Limits { requestsPerDay: number; rowsReadPerDay: number; rowsWrittenPerDay: number }
export const FREE_LIMITS: Limits = { requestsPerDay: 100_000, rowsReadPerDay: 5_000_000, rowsWrittenPerDay: 100_000 };

export interface Snapshot {
  now: number;
  dbOk: boolean;
  lastCron: number;                 // last scheduled run (ms), 0 = never
  newestStory: number;              // feed_at (publisher's time) of the newest ready story
  pending: number;                  // stories waiting for a summary
  oldestPending: number;            // published_at of the oldest one (0 = none)
  gemini: { lastError: string | null; lastErrorAt: number; lastOkAt: number };
  sources: { id: string; failures: number; lastOkAt: number; lastError: string | null }[];
  photos: { topics: number; empty: number; lastError: string | null; lastErrorAt: number; lastOkAt: number; photoUrlOk: boolean | null };
  push: { lastError: string | null; lastErrorAt: number; lastOkAt: number };
  devices: { newLastHour: number; avgPerHour7d: number };
  usage: Usage | null;              // null when the Cloudflare API token is not set
  limits: Limits;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const ago = (ms: number) => (ms < HOUR ? `${Math.round(ms / MIN)} min` : `${(ms / HOUR).toFixed(1)} h`);
/** India daytime (06:00–23:00 IST), when news arrives every few minutes. */
const indiaDay = (now: number) => { const h = new Date(now + 5.5 * HOUR).getUTCHours(); return h >= 6 && h < 23; };
const worst = (a: Level, b: Level): Level => (a === 'critical' || b === 'critical' ? 'critical' : a === 'warn' || b === 'warn' ? 'warn' : 'ok');

export function evaluate(s: Snapshot): Report {
  const checks: Check[] = [];
  const add = (id: string, level: Level, message: string) => checks.push({ id, level, message });

  if (!s.dbOk) {
    add('database', 'critical', 'The database is not answering (or the daily D1 limit was reached). The app cannot load news.');
    return { status: 'critical', at: s.now, checks };
  }
  add('database', 'ok', 'Database answers.');

  // Scheduled jobs (collecting news, summaries, alerts) run every 2 minutes.
  const cronAge = s.now - s.lastCron;
  if (!s.lastCron || cronAge > 15 * MIN) add('scheduler', 'critical', `Background jobs have not run for ${s.lastCron ? ago(cronAge) : 'a long time'}. No new news or alerts. Check the Worker in the Cloudflare dashboard (Workers & Pages → fingist-api → Logs).`);
  else add('scheduler', 'ok', `Background jobs ran ${ago(cronAge)} ago.`);

  // Fresh news in the feed.
  const newsAge = s.now - s.newestStory;
  const newsLimit = indiaDay(s.now) ? 90 * MIN : 4 * HOUR;
  if (!s.newestStory || newsAge > newsLimit * 2) add('news', 'critical', `No new story in the app for ${s.newestStory ? ago(newsAge) : 'ever'}.`);
  else if (newsAge > newsLimit) add('news', 'warn', `No new story in the app for ${ago(newsAge)}.`);
  else add('news', 'ok', `Newest story ${ago(newsAge)} ago.`);

  // Summaries (Gemini).
  const waitAge = s.oldestPending ? s.now - s.oldestPending : 0;
  const geminiRecentError = s.gemini.lastError && s.gemini.lastErrorAt > s.gemini.lastOkAt && s.now - s.gemini.lastErrorAt < HOUR;
  if (s.pending > 0 && waitAge > 2 * HOUR) add('summaries', 'critical', `${s.pending} stories waiting for a summary, oldest ${ago(waitAge)}.${geminiRecentError ? ` Gemini: ${s.gemini.lastError}.` : ''} If this is the Gemini free limit, it resets daily; otherwise check the GEMINI_API_KEY secret.`);
  else if ((s.pending > 0 && waitAge > 30 * MIN) || geminiRecentError) add('summaries', 'warn', `Summaries delayed: ${s.pending} waiting${waitAge ? `, oldest ${ago(waitAge)}` : ''}.${s.gemini.lastError ? ` Last Gemini error: ${s.gemini.lastError}.` : ''}`);
  else add('summaries', 'ok', `${s.pending} stories waiting for a summary.`);

  // News sources.
  const enabled = SOURCES.filter((x) => x.enabled).map((x) => x.id);
  const failing = s.sources.filter((x) => enabled.includes(x.id) && x.failures >= 5);
  if (failing.length >= Math.ceil(enabled.length / 2)) add('sources', 'critical', `${failing.length} of ${enabled.length} news sources are failing: ${failing.map((f) => f.id).join(', ')}.`);
  else if (failing.length) add('sources', 'warn', `News source(s) failing: ${failing.map((f) => `${f.id} (${f.lastError ?? 'error'})`).join('; ')}. The rest still work.`);
  else add('sources', 'ok', `All ${enabled.length} news sources working.`);

  // Photos.
  const p = s.photos;
  const photoErr = p.lastError && p.lastErrorAt > p.lastOkAt && s.now - p.lastErrorAt < 12 * HOUR;
  if (p.photoUrlOk === false) add('photos', 'critical', 'Card photos are not loading from the photo service (test image failed). Cards show coloured banners instead.');
  else if (p.topics && p.empty / p.topics > 0.25) add('photos', 'warn', `${p.empty} of ${p.topics} photo topics have no photos (cards fall back to similar topics).`);
  else if (photoErr) add('photos', 'warn', `Photo refresh failing: ${p.lastError}. Existing photos still show.`);
  else add('photos', 'ok', `Photos available for ${p.topics - p.empty} topics.`);

  // Alerts delivery.
  const pushErr = s.push.lastError && s.push.lastErrorAt > s.push.lastOkAt && s.now - s.push.lastErrorAt < 24 * HOUR;
  if (pushErr && /credential|InvalidCredentials|MismatchSenderId|key/i.test(s.push.lastError!)) add('alerts', 'critical', `Alerts are not being delivered: ${s.push.lastError}. Check the push keys with "eas credentials".`);
  else if (pushErr) add('alerts', 'warn', `Some alerts failed: ${s.push.lastError}.`);
  else add('alerts', 'ok', 'Alerts delivering.');

  // Cloudflare limits and traffic.
  if (s.usage) {
    const u = s.usage;
    const pct = (v: number, l: number) => Math.round((v / l) * 100);
    const limitCheck = (id: string, v: number, l: number, what: string) => {
      const x = pct(v, l);
      if (x >= 90) add(id, 'critical', `${what}: ${x}% of today's free limit used (${v.toLocaleString('en-US')} of ${l.toLocaleString('en-US')}). Upgrade to Workers Paid ($5/month) now to avoid an outage. Resets 05:30 IST.`);
      else if (x >= 70) add(id, 'warn', `${what}: ${x}% of today's free limit used (${v.toLocaleString('en-US')} of ${l.toLocaleString('en-US')}). Resets 05:30 IST.`);
      else add(id, 'ok', `${what}: ${x}% of today's limit.`);
    };
    limitCheck('limit_requests', u.requests, s.limits.requestsPerDay, 'Server requests');
    limitCheck('limit_d1_read', u.rowsRead, s.limits.rowsReadPerDay, 'Database rows read');
    limitCheck('limit_d1_write', u.rowsWritten, s.limits.rowsWrittenPerDay, 'Database rows written');
    const dayShare = Math.max(0.1, ((s.now % (24 * HOUR)) / (24 * HOUR)));
    const projected = u.requests / dayShare;
    if (u.avgRequests7d > 2000 && projected > u.avgRequests7d * 3) add('traffic', 'warn', `Traffic surge: about ${Math.round(projected).toLocaleString('en-US')} requests expected today vs ${Math.round(u.avgRequests7d).toLocaleString('en-US')}/day on average. Watch the limits.`);
    else add('traffic', 'ok', `${u.requests.toLocaleString('en-US')} requests today.`);
    if (u.requests > 500 && u.errors / u.requests > 0.02) add('errors', 'warn', `${Math.round((u.errors / u.requests) * 100)}% of server requests failed today (${u.errors}). Check Workers & Pages → fingist-api → Logs.`);
  } else {
    add('limits', 'ok', 'Cloudflare usage not checked (CF_API_TOKEN not set). Cloudflare still emails you at 75%/82%/90% of the D1 limit.');
  }

  // New users (alert sign-ups).
  const d = s.devices;
  if (d.newLastHour >= 50 && d.newLastHour > d.avgPerHour7d * 5) add('users', 'warn', `User surge: ${d.newLastHour} new phones turned on alerts in the last hour (normally about ${d.avgPerHour7d.toFixed(1)}/hour). Watch the server limits.`);
  else add('users', 'ok', `${d.newLastHour} new alert sign-ups in the last hour.`);

  return { status: checks.reduce<Level>((l, c) => worst(l, c.level), 'ok'), at: s.now, checks };
}
