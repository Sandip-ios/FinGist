import { FREE_LIMITS, type Limits, type Snapshot, type Usage } from './health';

export interface MonitorEnv {
  DB: D1Database;
  /** Optional: Cloudflare API token with "Account Analytics: Read", to check daily limits and traffic. */
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  /** Optional overrides after upgrading the Cloudflare plan. */
  LIMIT_REQUESTS_PER_DAY?: string;
  LIMIT_D1_ROWS_READ_PER_DAY?: string;
  LIMIT_D1_ROWS_WRITTEN_PER_DAY?: string;
}

const HOUR = 3_600_000;
type Row = { source_id: string; last_fetch_at: number; last_ok_at: number; last_error: string | null; consecutive_failures: number };

export async function collect(env: MonitorEnv, now = Date.now()): Promise<Snapshot> {
  const limits: Limits = {
    requestsPerDay: Number(env.LIMIT_REQUESTS_PER_DAY) || FREE_LIMITS.requestsPerDay,
    rowsReadPerDay: Number(env.LIMIT_D1_ROWS_READ_PER_DAY) || FREE_LIMITS.rowsReadPerDay,
    rowsWrittenPerDay: Number(env.LIMIT_D1_ROWS_WRITTEN_PER_DAY) || FREE_LIMITS.rowsWrittenPerDay,
  };
  const empty: Snapshot = {
    now, dbOk: false, lastCron: 0, newestStory: 0, pending: 0, oldestPending: 0,
    gemini: { lastError: null, lastErrorAt: 0, lastOkAt: 0 }, sources: [],
    photos: { topics: 0, empty: 0, lastError: null, lastErrorAt: 0, lastOkAt: 0, photoUrlOk: null },
    push: { lastError: null, lastErrorAt: 0, lastOkAt: 0 }, devices: { newLastHour: 0, avgPerHour7d: 0 },
    usage: null, limits,
  };
  let rows: Row[];
  try {
    rows = (await env.DB.prepare('SELECT source_id, last_fetch_at, last_ok_at, last_error, consecutive_failures FROM source_state').all<Row>()).results;
  } catch {
    return { ...empty, usage: await usage(env, now).catch(() => null) };
  }
  const state = new Map(rows.map((r) => [r.source_id, r]));
  const marker = (id: string) => {
    const r = state.get(id);
    return { lastError: r?.last_error ?? null, lastErrorAt: r && r.consecutive_failures > 0 ? r.last_fetch_at : 0, lastOkAt: r?.last_ok_at ?? 0 };
  };

  const [newest, pending, photos, newDevices, weekDevices] = await Promise.all([
    env.DB.prepare(`SELECT MAX(feed_at) AS t FROM stories WHERE status = 'ready'`).first<{ t: number | null }>(),
    env.DB.prepare(`SELECT COUNT(*) AS n, MIN(published_at) AS oldest FROM stories WHERE status IN ('pending', 'processing')`).first<{ n: number; oldest: number | null }>(),
    env.DB.prepare('SELECT photos FROM image_cache').all<{ photos: string }>(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM devices WHERE created_at > ?1').bind(now - HOUR).first<{ n: number }>(),
    weeklySignups(env, now),
  ]);

  const photoList = photos.results.map((r) => { try { return JSON.parse(r.photos) as { url: string }[]; } catch { return []; } });
  const sample = photoList.flat()[Math.floor(now / 600_000) % Math.max(1, photoList.flat().length)];

  return {
    ...empty,
    dbOk: true,
    lastCron: state.get('__cron')?.last_fetch_at ?? 0,
    newestStory: newest?.t ?? 0,
    pending: pending?.n ?? 0,
    oldestPending: pending?.oldest ?? 0,
    gemini: marker('__gemini'),
    sources: rows.filter((r) => !r.source_id.startsWith('__')).map((r) => ({ id: r.source_id, failures: r.consecutive_failures, lastOkAt: r.last_ok_at, lastError: r.last_error })),
    photos: {
      topics: photoList.length,
      empty: photoList.filter((l) => l.length === 0).length,
      ...marker('__images'),
      photoUrlOk: sample ? await imageLoads(sample.url) : null,
    },
    push: marker('__push'),
    devices: { newLastHour: newDevices?.n ?? 0, avgPerHour7d: weekDevices / (7 * 24) },
    usage: await usage(env, now).catch(() => null),
  };
}

/** Sign-ups over the last 7 days, recomputed at most every 6 hours (kept in kv). */
async function weeklySignups(env: MonitorEnv, now: number): Promise<number> {
  const row = await env.DB.prepare(`SELECT value, updated_at FROM kv WHERE key = 'monitor_week_signups'`).first<{ value: string; updated_at: number }>();
  if (row && now - row.updated_at < 6 * HOUR) return Number(row.value) || 0;
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM devices WHERE created_at > ?1').bind(now - 7 * 24 * HOUR).first<{ n: number }>())?.n ?? 0;
  await env.DB.prepare(`INSERT INTO kv (key, value, updated_at) VALUES ('monitor_week_signups', ?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?1, updated_at = ?2`).bind(String(n), now).run();
  return n;
}

/** Does a card photo actually load from the photo service? */
async function imageLoads(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'GET', headers: { range: 'bytes=0-1023' }, signal: AbortSignal.timeout(10_000) });
    return res.ok && (res.headers.get('content-type') ?? '').startsWith('image/');
  } catch {
    return false;
  }
}

/** Today's account-wide usage and the previous 7 days' average traffic, from the Cloudflare GraphQL API. */
export async function usage(env: MonitorEnv, now: number): Promise<Usage | null> {
  if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID) return null;
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const today = day(now);
  const query = `query($acc: String!, $from: Date!, $to: Date!) {
    viewer { accounts(filter: { accountTag: $acc }) {
      w: workersInvocationsAdaptive(limit: 100, filter: { date_geq: $from, date_leq: $to }) { dimensions { date } sum { requests errors } }
      d: d1AnalyticsAdaptiveGroups(limit: 100, filter: { date_geq: $from, date_leq: $to }) { dimensions { date } sum { rowsRead rowsWritten } }
    } } }`;
  const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.CF_API_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables: { acc: env.CF_ACCOUNT_ID, from: day(now - 7 * 24 * HOUR), to: today } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  type G<T> = { dimensions: { date: string }; sum: T };
  const data = (await res.json()) as { data?: { viewer?: { accounts?: { w: G<{ requests: number; errors: number }>[]; d: G<{ rowsRead: number; rowsWritten: number }>[] }[] } } };
  const acc = data.data?.viewer?.accounts?.[0];
  if (!acc) return null;
  const sumBy = <T,>(list: G<T>[], f: (x: T) => number, pred: (d: string) => boolean) => list.filter((x) => pred(x.dimensions.date)).reduce((n, x) => n + f(x.sum), 0);
  const past = (d: string) => d !== today;
  return {
    requests: sumBy(acc.w, (x) => x.requests, (d) => d === today),
    errors: sumBy(acc.w, (x) => x.errors, (d) => d === today),
    rowsRead: sumBy(acc.d, (x) => x.rowsRead, (d) => d === today),
    rowsWritten: sumBy(acc.d, (x) => x.rowsWritten, (d) => d === today),
    avgRequests7d: sumBy(acc.w, (x) => x.requests, past) / 7,
  };
}
