import type { Check, Report } from './health';

export interface AlertEnv {
  DB: D1Database;
  /** Free Resend API key (resend.com). Without it no emails are sent; /health/status still works. */
  RESEND_API_KEY?: string;
  /** Where alert emails go (set as a secret, so it is not in the code). */
  ALERT_EMAIL?: string;
  /** Sender; "onboarding@resend.dev" works without your own domain (it can only email the Resend account owner). */
  ALERT_FROM?: string;
}

interface Sent { status: Report['status']; key: string; at: number }

const KEY = 'monitor_alert';
const REMIND_MS = 6 * 3_600_000;

/** Which problems are open, e.g. "news:critical,photos:warn". */
export const problemKey = (r: Report) => r.checks.filter((c) => c.level !== 'ok').map((c) => `${c.id}:${c.level}`).sort().join(',');

/**
 * Decide whether to email: a new or worse problem, a reminder every 6 hours while something is wrong,
 * and one "resolved" email when everything is fine again.
 */
export function shouldEmail(r: Report, last: Sent | null, now: number): 'problem' | 'reminder' | 'resolved' | null {
  if (r.status === 'ok') return last && last.status !== 'ok' ? 'resolved' : null;
  if (!last || last.status === 'ok') return 'problem';
  if (problemKey(r) !== last.key) return 'problem';
  return now - last.at >= REMIND_MS ? 'reminder' : null;
}

export function emailText(r: Report, kind: 'problem' | 'reminder' | 'resolved', statusUrl: string): { subject: string; text: string } {
  const bad = r.checks.filter((c) => c.level !== 'ok');
  const label = (c: Check) => (c.level === 'critical' ? '🔴 CRITICAL' : '🟠 Warning');
  const when = new Date(r.at + 5.5 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ') + ' IST';
  if (kind === 'resolved') {
    return { subject: '[FinGist] ✅ All systems normal again', text: `Everything is working again (${when}).\n\nDetails: ${statusUrl}\n` };
  }
  const subject = `[FinGist] ${r.status === 'critical' ? '🔴 CRITICAL' : '🟠 Warning'}${kind === 'reminder' ? ' (still open)' : ''}: ${bad.map((c) => c.id).join(', ')}`;
  const text = [
    `FinGist health check at ${when}: ${r.status.toUpperCase()}`,
    '',
    ...bad.map((c) => `${label(c)} — ${c.id}\n${c.message}\n`),
    'Everything else:',
    ...r.checks.filter((c) => c.level === 'ok').map((c) => `✓ ${c.id}: ${c.message}`),
    '',
    `Live status: ${statusUrl}`,
    'You get one email when a problem starts or changes, a reminder every 6 hours while it lasts, and one when it is fixed.',
  ].join('\n');
  return { subject, text };
}

export async function maybeEmail(env: AlertEnv, r: Report, statusUrl: string, now = Date.now()): Promise<string> {
  const row = await env.DB.prepare('SELECT value FROM kv WHERE key = ?1').bind(KEY).first<{ value: string }>();
  const last = row ? (JSON.parse(row.value) as Sent) : null;
  const kind = shouldEmail(r, last, now);
  if (!kind) return 'no email needed';
  if (!env.RESEND_API_KEY || !env.ALERT_EMAIL) return `would email (${kind}) but RESEND_API_KEY / ALERT_EMAIL are not set`;
  const { subject, text } = emailText(r, kind, statusUrl);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.ALERT_FROM || 'FinGist Monitor <onboarding@resend.dev>', to: [env.ALERT_EMAIL], subject, text }),
  });
  if (!res.ok) return `email failed: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`;
  const sent: Sent = { status: r.status, key: problemKey(r), at: now };
  await env.DB.prepare('INSERT INTO kv (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET value = ?2, updated_at = ?3')
    .bind(KEY, JSON.stringify(sent), now).run();
  return `emailed (${kind})`;
}
