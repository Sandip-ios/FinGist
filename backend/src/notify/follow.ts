import { followKey } from '../data/companyKey';
import { inQuietHours, sendPush, type PushMessage } from './push';

/** At most one alert per followed company per phone in this many hours. */
export const FOLLOW_GAP_HOURS = 4;
export const MAX_FOLLOWS = 50;

/** Cleans the list a phone sends into follow keys (see companyKey.ts): no duplicates, at most 50. */
export function normalizeFollows(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const out = new Set<string>();
  for (const v of raw) {
    if (typeof v !== 'string') continue;
    if (v.length > 80) continue;
    const n = followKey(v);
    if (n.length >= 2) out.add(n);
    if (out.size >= MAX_FOLLOWS) break;
  }
  return [...out];
}

/** Saves which companies a phone follows, writing only what changed. */
export async function setFollows(db: D1Database, token: string, names: string[]): Promise<void> {
  const { results } = await db.prepare('SELECT name FROM follows WHERE token = ?1').bind(token).all<{ name: string }>();
  const have = new Set(results.map((r) => r.name));
  const want = new Set(names);
  for (const n of have) if (!want.has(n)) await db.prepare('DELETE FROM follows WHERE token = ?1 AND name = ?2').bind(token, n).run();
  for (const n of want) if (!have.has(n)) await db.prepare('INSERT OR IGNORE INTO follows (token, name) VALUES (?1, ?2)').bind(token, n).run();
}

export const companyNames = (json: string | null | undefined): { key: string; label: string }[] => {
  try {
    return (JSON.parse(json ?? '[]') as { name?: string }[])
      .map((c) => (c.name ?? '').trim())
      .filter(Boolean)
      .map((label) => ({ key: followKey(label), label }))
      .filter((c) => c.key.length >= 2);
  } catch {
    return [];
  }
};

interface FollowStory { id: string; title: string; summary: string; category: string | null; companies: string | null; alert_sent: number }
interface Follower { token: string; name: string; last_alert_at: number; quiet_hours: number; breaking: number }

export function buildFollowMessage(token: string, s: FollowStory, company: string): PushMessage {
  const first = s.summary.split(/(?<=[.!?])\s+/)[0] ?? s.summary;
  const body = `⭐ ${company} · ${first}`;
  return {
    to: token,
    title: s.title.length > 110 ? `${s.title.slice(0, 107)}…` : s.title,
    body: body.length > 170 ? `${body.slice(0, 167)}…` : body,
    data: { storyId: s.id, type: 'follow' },
    sound: 'default',
    channelId: 'breaking',
    priority: 'high',
  };
}

/** Which followers of a story should get it now: one alert per phone, not too soon after the last one about that company. */
export function pickFollowers(followers: Follower[], story: Pick<FollowStory, 'alert_sent'>, now: number): Follower[] {
  const quiet = inQuietHours(now);
  const seen = new Set<string>();
  return followers.filter((f) => {
    if (seen.has(f.token)) return false;
    if (now - f.last_alert_at < FOLLOW_GAP_HOURS * 3_600_000) return false;
    if (quiet && f.quiet_hours) return false;
    // Already sent to everyone as a news alert: don't send it twice.
    if (story.alert_sent && f.breaking) return false;
    seen.add(f.token);
    return true;
  });
}

/**
 * Alerts for followed companies: every new, summarized story about a company someone follows
 * (low-relevance stories skipped), at most one per company per phone every 4 hours.
 */
export async function followOnce(db: D1Database, now = Date.now()) {
  const { results: stories } = await db
    .prepare(
      `SELECT id, title, summary, category, companies, alert_sent FROM stories
       WHERE status = 'ready' AND summary IS NOT NULL AND follow_done = 0 AND published_at > ?1
         AND companies IS NOT NULL AND companies != '[]' AND COALESCE(relevance, 'medium') != 'low'
       ORDER BY published_at LIMIT 20`,
    )
    .bind(now - 3 * 3_600_000)
    .all<FollowStory>();
  if (!stories.length) return { skipped: 'no new company stories' };
  await db.prepare(`UPDATE stories SET follow_done = 1 WHERE id IN (${stories.map((_, i) => `?${i + 1}`).join(',')})`).bind(...stories.map((s) => s.id)).run();

  let sent = 0;
  const invalid: string[] = [];
  for (const story of stories) {
    const names = companyNames(story.companies);
    if (!names.length) continue;
    const { results: followers } = await db
      .prepare(
        `SELECT f.token, f.name, f.last_alert_at, d.quiet_hours, d.breaking FROM follows f JOIN devices d ON d.token = f.token
         WHERE d.follow_alerts = 1 AND f.name IN (${names.map((_, i) => `?${i + 1}`).join(',')})`,
      )
      .bind(...names.map((n) => n.key))
      .all<Follower>();
    const targets = pickFollowers(followers, story, now);
    if (!targets.length) continue;
    const label = (key: string) => names.find((n) => n.key === key)?.label ?? key;
    const result = await sendPush(targets.map((f) => buildFollowMessage(f.token, story, label(f.name))));
    sent += result.sent;
    invalid.push(...result.invalid);
    for (const f of targets) {
      await db.prepare('UPDATE follows SET last_alert_at = ?3 WHERE token = ?1 AND name = ?2').bind(f.token, f.name, now).run();
    }
  }
  for (const t of new Set(invalid)) {
    await db.prepare('DELETE FROM devices WHERE token = ?1').bind(t).run();
    await db.prepare('DELETE FROM follows WHERE token = ?1').bind(t).run();
  }
  return { stories: stories.length, sent, removed: invalid.length };
}

/** Phones that just got a followed-company alert about one of these companies (skip them for the general alert). */
export async function recentlyFollowAlerted(db: D1Database, companiesJson: string | null | undefined, now: number): Promise<Set<string>> {
  const names = companyNames(companiesJson);
  if (!names.length) return new Set();
  const { results } = await db
    .prepare(`SELECT token FROM follows WHERE last_alert_at > ?1 AND name IN (${names.map((_, i) => `?${i + 2}`).join(',')})`)
    .bind(now - 3 * 3_600_000, ...names.map((n) => n.key))
    .all<{ token: string }>();
  return new Set(results.map((r) => r.token));
}
