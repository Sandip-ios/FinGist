/** Expo push service: one HTTP API for both Apple (APNs) and Google (FCM). */
export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound?: 'default';
  channelId?: string;
  priority?: 'default' | 'high';
}

export interface PushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

export function isExpoToken(t: unknown): t is string {
  return typeof t === 'string' && /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,}\]$/.test(t);
}

/** Sends in chunks of 100 (Expo's limit). Returns tokens Expo says are no longer valid. */
export async function sendPush(messages: PushMessage[]): Promise<{ sent: number; invalid: string[]; errors: string[] }> {
  const invalid: string[] = [];
  const errors: string[] = [];
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(chunk),
      });
      if (!res.ok) { errors.push(`Expo HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`); continue; }
      const data = (await res.json()) as { data?: PushTicket[] };
      (data.data ?? []).forEach((t, j) => {
        if (t.status === 'ok') sent++;
        else if (t.details?.error === 'DeviceNotRegistered') invalid.push(chunk[j]!.to);
        else errors.push(t.message ?? t.details?.error ?? 'unknown error');
      });
    } catch (e) {
      errors.push(String((e as Error).message));
    }
  }
  return { sent, invalid, errors };
}

/** Date and hour in India (alerts follow Indian time for quiet hours and daily limits). */
export function istParts(now: number): { day: string; hour: number } {
  const ist = new Date(now + 5.5 * 3_600_000);
  return { day: ist.toISOString().slice(0, 10), hour: ist.getUTCHours() };
}

const hourFormats = new Map<string, Intl.DateTimeFormat>();

/** Hour of the day (0–23) in a phone's time zone; Indian time when the zone is missing or unknown. */
export function localHour(now: number, tz?: string | null): number {
  if (!tz || tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return istParts(now).hour;
  try {
    let f = hourFormats.get(tz);
    if (!f) { f = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }); hourFormats.set(tz, f); }
    const h = Number(f.formatToParts(new Date(now)).find((x) => x.type === 'hour')?.value);
    return Number.isFinite(h) ? h % 24 : istParts(now).hour;
  } catch {
    return istParts(now).hour;
  }
}

/** Night time (10 pm – 7 am) where the phone is. */
export function inQuietHours(now: number, tz?: string | null): boolean {
  const hour = localHour(now, tz);
  return hour >= 22 || hour < 7;
}

/** A time zone name the app may send ("Europe/London"), or null if it is not a real IANA zone. */
export function cleanTimeZone(x: unknown): string | null {
  if (typeof x !== 'string' || x.length > 64 || !/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(x)) return null;
  try { new Intl.DateTimeFormat('en-GB', { timeZone: x }); return x; } catch { return null; }
}

export const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';

/**
 * Sends one test notification and reports what happened, including Apple/Google errors that only
 * show up in Expo's delivery receipt (for example missing push credentials for a new build).
 */
export async function sendTestPush(token: string, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<{ ok: boolean; stage: string; error?: string; message?: string }> {
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify([{ to: token, title: '✅ FinGist alerts are working', body: 'You will get market news alerts on this phone.', sound: 'default', channelId: 'breaking', data: { type: 'test' } }]),
  });
  if (!res.ok) return { ok: false, stage: 'send', error: `HTTP ${res.status}`, message: (await res.text()).slice(0, 200) };
  const ticket = ((await res.json()) as { data?: PushTicket[] }).data?.[0];
  if (!ticket || ticket.status !== 'ok' || !ticket.id) {
    return { ok: false, stage: 'send', error: ticket?.details?.error ?? 'unknown', message: ticket?.message };
  }
  // Delivery problems (e.g. InvalidCredentials, DeviceNotRegistered) appear in the receipt a moment later.
  for (const ms of [2500, 4000]) {
    await wait(ms);
    const r = await fetch(EXPO_RECEIPTS_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: [ticket.id] }) });
    if (!r.ok) continue;
    const receipt = ((await r.json()) as { data?: Record<string, PushTicket> }).data?.[ticket.id];
    if (!receipt) continue;
    if (receipt.status === 'ok') return { ok: true, stage: 'delivered to Apple/Google' };
    return { ok: false, stage: 'delivery', error: receipt.details?.error ?? 'unknown', message: receipt.message };
  }
  return { ok: true, stage: 'sent (delivery receipt not ready yet)' };
}

/** Remembers whether alert delivery works, for the health check (src/monitor). */
export async function recordPushHealth(db: D1Database, result: { sent: number; errors: string[] }, now: number): Promise<void> {
  try {
    if (result.errors.length) {
      await db.prepare(`INSERT INTO source_state (source_id, last_fetch_at, last_ok_at, last_error, consecutive_failures) VALUES ('__push', ?1, 0, ?2, 1)
        ON CONFLICT(source_id) DO UPDATE SET last_fetch_at = ?1, last_error = ?2, consecutive_failures = consecutive_failures + 1`).bind(now, result.errors[0]!.slice(0, 200)).run();
    } else if (result.sent > 0) {
      await db.prepare(`INSERT INTO source_state (source_id, last_fetch_at, last_ok_at, consecutive_failures) VALUES ('__push', ?1, ?1, 0)
        ON CONFLICT(source_id) DO UPDATE SET last_ok_at = ?1, consecutive_failures = 0`).bind(now).run();
    }
  } catch {
    // Health bookkeeping must never break sending.
  }
}
