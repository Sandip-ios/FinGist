import { companyWords, followKey } from '../data/companyKey';
import type { GeminiConfig } from '../enrich/gemini';
import { inQuietHours, sendPush, type PushMessage } from './push';
import { isSameEvent, SAME_EVENT_WINDOW_MS } from './sameEvent';

/** Usually at most one alert per followed company per phone in this many hours… */
export const FOLLOW_GAP_HOURS = 4;
/** …but a big event about it (major alert level or high relevance) only needs this gap, so it is never held back. */
export const FOLLOW_URGENT_GAP_MIN = 15;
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

interface FollowStory { id: string; title: string; summary: string; category: string | null; companies: string | null; alert_sent: number; relevance?: string | null; alert_level?: string | null }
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

export const isUrgent = (s: Pick<FollowStory, 'relevance' | 'alert_level'>) => s.alert_level === 'major' || s.relevance === 'high';

/**
 * Company keys a story is about: its tagged companies (the main subject) plus company names that
 * appear in the headline (e.g. "Axis Bank, HDFC Bank lead the rally" names both, even if only one is tagged).
 */
export function storyKeys(s: Pick<FollowStory, 'title' | 'companies'>): { main: Map<string, string>; mentioned: Set<string> } {
  const main = new Map(companyNames(s.companies).map((c) => [c.key, c.label]));
  const words = companyWords(s.title);
  const mentioned = new Set<string>();
  for (let i = 0; i < words.length; i++) {
    mentioned.add(words[i]!);
    if (i + 1 < words.length) mentioned.add(`${words[i]} ${words[i + 1]}`);
  }
  for (const k of main.keys()) mentioned.delete(k);
  return { main, mentioned };
}

/** Which followers of a story should get it now: one alert per phone, spaced per company unless the news is big. */
export function pickFollowers(followers: Follower[], story: Pick<FollowStory, 'alert_sent' | 'relevance' | 'alert_level'>, now: number): Follower[] {
  const quiet = inQuietHours(now);
  const seen = new Set<string>();
  const gap = isUrgent(story) ? FOLLOW_URGENT_GAP_MIN * 60_000 : FOLLOW_GAP_HOURS * 3_600_000;
  return followers.filter((f) => {
    if (seen.has(f.token)) return false;
    if (now - f.last_alert_at < gap) return false;
    if (quiet && f.quiet_hours) return false;
    // Already sent to everyone as a news alert: don't send it twice.
    if (story.alert_sent && f.breaking) return false;
    seen.add(f.token);
    return true;
  });
}

/**
 * Alerts for followed companies. Every new story about a followed company is checked, whatever its
 * general relevance (a small company's news matters to the people who follow it):
 * - the company is the story's main subject: alert;
 * - the company is only named in the headline: alert unless the story is low relevance.
 * Usually one alert per company per phone every 4 hours, but big news about it always goes out.
 */
export async function followOnce(db: D1Database, gemini?: GeminiConfig, now = Date.now()) {
  const { results: stories } = await db
    .prepare(
      `SELECT id, title, summary, category, companies, alert_sent, relevance, alert_level FROM stories
       WHERE status = 'ready' AND summary IS NOT NULL AND follow_done = 0 AND published_at > ?1
       ORDER BY published_at LIMIT 40`,
    )
    .bind(now - 3 * 3_600_000)
    .all<FollowStory>();
  if (!stories.length) return { skipped: 'no new stories' };
  await db.prepare(`UPDATE stories SET follow_done = 1 WHERE id IN (${stories.map((_, i) => `?${i + 1}`).join(',')})`).bind(...stories.map((s) => s.id)).run();

  // Alerts already sent (news or followed-company) in the last 48 hours, to avoid repeating an event.
  const { results: recent } = await db
    .prepare(
      `SELECT title, summary, companies FROM stories WHERE (alert_sent = 1 AND notified_at > ?1) OR follow_sent > ?1
       ORDER BY MAX(COALESCE(notified_at, 0), follow_sent) DESC LIMIT 60`,
    )
    .bind(now - SAME_EVENT_WINDOW_MS)
    .all<{ title: string; summary: string | null; companies: string | null }>();

  let sent = 0;
  const invalid: string[] = [];
  for (const story of stories) {
    const { main, mentioned } = storyKeys(story);
    const keys = [...main.keys(), ...(story.relevance === 'low' ? [] : [...mentioned])].slice(0, 90);
    if (!keys.length) continue;
    const { results: followers } = await db
      .prepare(
        `SELECT f.token, f.name, f.last_alert_at, d.quiet_hours, d.breaking FROM follows f JOIN devices d ON d.token = f.token
         WHERE d.follow_alerts = 1 AND f.name IN (${keys.map((_, i) => `?${i + 1}`).join(',')})`,
      )
      .bind(...keys)
      .all<Follower>();
    // Prefer the main-subject match when a phone follows several companies in the story.
    followers.sort((a, b) => Number(main.has(b.name)) - Number(main.has(a.name)));
    const targets = pickFollowers(followers, story, now);
    if (!targets.length) continue;
    // Skip if an earlier alert about one of these companies already covered the same event.
    const keySet = new Set(keys);
    const related = recent.filter((r) => { const k = storyKeys(r); return [...k.main.keys(), ...k.mentioned].some((x) => keySet.has(x)); });
    if (await isSameEvent(story, related, gemini)) continue;
    const label = (key: string) => main.get(key) ?? key.replace(/\b\p{L}/gu, (ch) => ch.toUpperCase());
    const result = await sendPush(targets.map((f) => buildFollowMessage(f.token, story, label(f.name))));
    sent += result.sent;
    invalid.push(...result.invalid);
    if (result.sent > 0) {
      await db.prepare('UPDATE stories SET follow_sent = ?2 WHERE id = ?1').bind(story.id, now).run();
      recent.unshift({ title: story.title, summary: story.summary, companies: story.companies });
    }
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
