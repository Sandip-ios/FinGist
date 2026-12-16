import { categoryLabel } from '../data/labels';
import { generateJson, type GeminiConfig } from '../enrich/gemini';
import { DIGEST_AUDIENCES, DIGEST_SCHEMA, DIGEST_SYSTEM, DIGEST_TITLES, digestDay, digestPrompt, dueDigests, fallbackHeadline, istClock, nyClock, openingStories, validateDigest, type Audience, type DigestKind, type DigestStory } from './digest';
import { jaccard, titleTokens } from '../ingest/dedupe';
import { recentlyFollowAlerted } from './follow';
import { checkSameEvent, looksLikeSameEvent, SAME_EVENT_WINDOW_MS } from './sameEvent';
import { inRegion, regionSql, type RegionTagged } from '../data/region';
import { recentAlerts } from '../store/db';
import { composeNumbers, numbersMessage, NUMBERS_KINDS, type NumbersKind } from './marketNumbers';
import { inQuietHours, istParts, recordPushHealth, sendPush, type PushMessage } from './push';

export interface NotifyConfig {
  maxAgeMinutes: number; // only alert on fresh stories
  /** Used to spot differently worded stories about an event that was already alerted. */
  gemini?: GeminiConfig;
}

const STATE_ID = '__notify';
/** Today's number of alerts (all kinds) is kept under this audience key in alert_counts. */
const TOTAL = 'total';

interface Candidate { id: string; title: string; summary: string; category: string | null; region: string; region_impact: string | null; companies?: string | null; alert_level?: string | null; published_at?: number }
interface Device { token: string; region: string; quiet_hours: number; tz?: string | null; morning?: number; market_open?: number; breaking?: number }

/**
 * Phones that want this story: its region matches the phone's India / Global / All choice (the same rule as
 * the home feed filter), and the phone is not in quiet hours (night where the phone is). There is no fixed daily limit.
 */
export function eligible(devices: Device[], story: RegionTagged, now: number): Device[] {
  return devices.filter((d) => inRegion(d.region, story) && !(d.quiet_hours && inQuietHours(now, d.tz)));
}

/** For notes written for everyone (market open, evening wrap): every region matches. */
const ANY_REGION: RegionTagged = { region: 'both', region_impact: 'both' };

/**
 * Pacing, so people get every important story without being flooded:
 * - major news (rate decisions, market crashes, huge company events) goes out at once, any number per day,
 *   only 10 minutes apart at the closest;
 * - notable news is spaced further apart as the day fills up, and stops after 12 alerts in a day
 *   (major news still comes through after that).
 */
export const MAJOR_GAP_MIN = 10;
export function notableGapMinutes(sentToday: number): number | null {
  if (sentToday < 4) return 30;
  if (sentToday < 8) return 60;
  if (sentToday < 12) return 120;
  return null;
}

interface SentAlert { title: string; summary: string | null; companies: string | null; notified_at: number }


/**
 * Quick repeat check (no AI): a near-copy of an alert sent in the last 48 hours. Everything else is
 * decided by isSameEvent (AI), which only blocks stories that add nothing new, so updates about the
 * same company or incident always go out.
 */
export function isRepeat(c: Candidate, sent: SentAlert[]): boolean {
  return looksLikeSameEvent(c, sent);
}

export function buildMessage(token: string, c: Candidate): PushMessage {
  const body = c.summary.split(/(?<=[.!?])\s+/)[0] ?? c.summary;
  const title = c.alert_level === 'major' ? `🔴 ${c.title}` : c.title;
  return {
    to: token,
    title: title.length > 110 ? `${title.slice(0, 107)}…` : title,
    body: `${categoryLabel(c.category)} · ${body.length > 140 ? `${body.slice(0, 137)}…` : body}`,
    data: { storyId: c.id },
    sound: 'default',
    channelId: 'breaking',
    priority: 'high',
  };
}

/** Sends at most one news alert per run: the most urgent fresh story allowed by the pacing rules. */
export async function notifyOnce(db: D1Database, cfg: NotifyConfig, now = Date.now()) {
  const state = await db.prepare('SELECT last_fetch_at FROM source_state WHERE source_id = ?1').bind(STATE_ID).first<{ last_fetch_at: number }>();
  const sinceLast = (now - (state?.last_fetch_at ?? 0)) / 60_000;
  if (sinceLast < MAJOR_GAP_MIN) return { skipped: 'too soon' };

  const counts = await loadCounts(db, now);
  const sentToday = counts.get(TOTAL) ?? 0;
  const gap = notableGapMinutes(sentToday);
  const notableAllowed = gap !== null && sinceLast >= gap;

  // Stories enriched before alert levels existed count as notable when marked high relevance.
  const { results: candidates } = await db
    .prepare(
      `SELECT id, title, summary, category, region, region_impact, companies, published_at, COALESCE(alert_level, CASE WHEN relevance = 'high' THEN 'notable' END) AS alert_level
       FROM stories
       WHERE status = 'ready' AND summary IS NOT NULL AND notified_at IS NULL AND published_at > ?1
         AND (alert_level = 'major' OR (published_at > ?2 AND (alert_level = 'notable' OR (alert_level IS NULL AND relevance = 'high'))))
       ORDER BY CASE WHEN alert_level = 'major' THEN 0 ELSE 1 END, published_at DESC LIMIT 10`,
    )
    .bind(now - cfg.maxAgeMinutes * 60_000, now - 60 * 60_000)
    .all<Candidate>();
  if (!candidates.length) return { skipped: 'no new important story' };

  const sent: SentAlert[] = await recentAlerts(db, now - SAME_EVENT_WINDOW_MS, 40);

  let pick: Candidate | undefined;
  const repeats: string[] = [];
  for (const c of candidates) {
    if (isRepeat(c, sent)) { repeats.push(c.id); continue; }
    if (c.alert_level !== 'major' && !notableAllowed) continue; // may still go out later while fresh
    // Same event as an earlier alert, worded differently (e.g. several publishers' headlines about one death)?
    const answer = await checkSameEvent(c, sent, cfg.gemini);
    if (answer === 'same') { repeats.push(c.id); continue; }
    // The AI check could not answer (e.g. its limit): wait up to 10 minutes and try again, then send anyway.
    if (answer === 'unknown' && now - (c.published_at ?? now) < 10 * 60_000) continue;
    pick = c;
    break;
  }
  for (const id of repeats) await db.prepare('UPDATE stories SET notified_at = ?2 WHERE id = ?1').bind(id, now).run();
  if (!pick) return { skipped: notableAllowed ? 'only repeats' : `pacing (${sentToday} sent today)`, repeats: repeats.length };

  // Claim the story and the time slot in one step, so two jobs running at the same moment never both send.
  const minGap = pick.alert_level === 'major' ? MAJOR_GAP_MIN : (gap ?? MAJOR_GAP_MIN);
  const slot = await db
    .prepare(`INSERT INTO source_state (source_id, last_fetch_at) VALUES (?1, ?2)
              ON CONFLICT(source_id) DO UPDATE SET last_fetch_at = ?2 WHERE source_state.last_fetch_at <= ?3`)
    .bind(STATE_ID, now, now - minGap * 60_000)
    .run();
  if (!slot.meta.changes) return { skipped: 'another job is sending' };
  const claimed = await db.prepare('UPDATE stories SET notified_at = ?2 WHERE id = ?1 AND notified_at IS NULL').bind(pick.id, now).run();
  if (!claimed.meta.changes) return { skipped: 'already sent by another job' };

  const all = (await db.prepare('SELECT token, region, quiet_hours, tz FROM devices WHERE breaking = 1').all<Device>()).results;
  const followed = await recentlyFollowAlerted(db, pick.companies, now);
  const targets = eligible(all, pick, now).filter((d) => !followed.has(d.token));
  if (!targets.length) return { story: pick.id, level: pick.alert_level, sent: 0, devices: all.length };

  const result = await sendPush(targets.map((d) => buildMessage(d.token, pick)));

  await recordPushHealth(db, result, now);
  if (result.sent > 0) await db.prepare('UPDATE stories SET alert_sent = 1 WHERE id = ?1').bind(pick.id).run();
  await recordSends(db, targets, result.invalid, now);
  return { story: pick.id, level: pick.alert_level, targets: targets.length, sent: result.sent, sentToday: sentToday + 1, removed: result.invalid.length, errors: result.errors.slice(0, 3) };
}

/** Today's alert count per audience (all / india / global). Every phone in an audience gets the same alerts. */
async function loadCounts(db: D1Database, now: number): Promise<Map<string, number>> {
  const { results } = await db.prepare('SELECT audience, count FROM alert_counts WHERE day = ?1').bind(istParts(now).day).all<{ audience: string; count: number }>();
  return new Map(results.map((r) => [r.audience, r.count]));
}

/** Updates the daily counters (one row per audience, not per phone), removes dead tokens and remembers the last alert time. */
async function recordSends(db: D1Database, targets: Device[], invalid: string[], now: number) {
  const { day } = istParts(now);
  const audiences = [TOTAL, ...new Set(targets.filter((d) => !invalid.includes(d.token)).map((d) => d.region))];
  for (const audience of audiences) {
    await db
      .prepare('INSERT INTO alert_counts (day, audience, count) VALUES (?1, ?2, 1) ON CONFLICT(day, audience) DO UPDATE SET count = count + 1')
      .bind(day, audience)
      .run();
  }
  await db.prepare('DELETE FROM alert_counts WHERE day < ?1').bind(istParts(now - 3 * 86_400_000).day).run();
  for (let i = 0; i < invalid.length; i += 90) {
    const chunk = invalid.slice(i, i + 90);
    await db.prepare(`DELETE FROM devices WHERE token IN (${chunk.map((_, j) => `?${j + 1}`).join(',')})`).bind(...chunk).run();
    await db.prepare(`DELETE FROM follows WHERE token IN (${chunk.map((_, j) => `?${j + 1}`).join(',')})`).bind(...chunk).run();
  }
  await db
    .prepare(`INSERT INTO source_state (source_id, last_fetch_at, last_ok_at) VALUES (?1, ?2, ?2) ON CONFLICT(source_id) DO UPDATE SET last_fetch_at = ?2, last_ok_at = ?2`)
    .bind(STATE_ID, now)
    .run();
}

/**
 * Scheduled notes: "Morning market mood" (~8:45 IST, written separately for India / Global / All
 * phones), "Indian market open" (~9:30 IST, India and All phones) and "Wall Street open"
 * (~20 minutes after the NYSE open, Global and All phones). Each is sent at most once a day and
 * skipped if there is no fresh news for it.
 */
export async function digestOnce(db: D1Database, gemini: GeminiConfig, now = Date.now()) {
  const due = dueDigests(now);
  if (!due.length) return { skipped: 'not scheduled now' };
  const results: Record<string, unknown> = {};
  for (const kind of due) results[kind] = await sendDigest(db, gemini, kind, now);
  return results;
}

async function sendDigest(db: D1Database, gemini: GeminiConfig, kind: DigestKind, now: number) {
  const day = digestDay(kind, now);
  const stateId = `__digest_${kind}`;
  const state = await db.prepare('SELECT last_error FROM source_state WHERE source_id = ?1').bind(stateId).first<{ last_error: string | null }>();
  if (state?.last_error === day) return { skipped: 'already sent today' };

  const column = kind === 'morning' ? 'morning' : kind === 'evening' ? 'evening' : 'market_open';
  const audiences = DIGEST_AUDIENCES[kind];
  const devices = (await db.prepare(`SELECT token, region, quiet_hours, tz FROM devices WHERE ${column} = 1`).all<Device>()).results
    .filter((d) => audiences.includes((d.region as Audience) ?? 'all'));

  // One note per audience for the morning mood; one shared note for the market opens.
  const groups = new Map<Audience, Device[]>();
  for (const d of devices) {
    const key: Audience = kind === 'morning' ? ((d.region as Audience) ?? 'all') : 'all';
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  if (!groups.size) groups.set('all', []);

  const out: Record<string, unknown> = {};
  let anyStories = false;
  for (const [audience, group] of groups) {
    let stories = await digestStories(db, kind, now, audience);
    if (kind === 'morning' && stories.length < 2 && audience !== 'all') stories = await digestStories(db, kind, now, 'all');
    if (stories.length < 2) { out[audience] = { skipped: 'not enough stories yet' }; continue; }
    anyStories = true;
    const note = await composeNote(gemini, kind, stories, audience);
    // Market open / close: compact numbers style when the news reports the index moves.
    const isNumbers = (NUMBERS_KINDS as string[]).includes(kind);
    const numbers = isNumbers ? await composeNumbers(gemini, kind as NumbersKind, stories) : null;
    const { title, body } = numbers ? numbersMessage(kind as NumbersKind, numbers, note) : { title: DIGEST_TITLES[kind], body: note };
    const targets = eligible(group, ANY_REGION, now);
    if (!targets.length) { out[audience] = { title, body, sent: 0 }; continue; }
    const msgs: PushMessage[] = targets.map((d) => ({ to: d.token, title, body, data: { type: kind }, sound: 'default', channelId: 'breaking', priority: 'high' }));
    const result = await sendPush(msgs);
    await recordPushHealth(db, result, now);
    await recordSends(db, targets, result.invalid, now);
    out[audience] = { title, body, targets: targets.length, sent: result.sent, errors: result.errors.slice(0, 3) };
  }
  // Mark as done for today once a note could be written (otherwise keep trying within the window).
  if (anyStories) {
    await db
      .prepare(`INSERT INTO source_state (source_id, last_fetch_at, last_error) VALUES (?1, ?2, ?3) ON CONFLICT(source_id) DO UPDATE SET last_fetch_at = ?2, last_error = ?3`)
      .bind(stateId, now, day)
      .run();
  }
  return out;
}

async function composeNote(gemini: GeminiConfig, kind: DigestKind, stories: DigestStory[], audience: Audience): Promise<string> {
  // A note that fails the checks is asked for again before falling back to one headline.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const out = (await generateJson(gemini, DIGEST_SYSTEM, digestPrompt(kind, stories, audience), DIGEST_SCHEMA)) as { body?: unknown };
      const body = validateDigest(out?.body, stories);
      if (body) return body;
    } catch {
      // try again
    }
  }
  return fallbackHeadline(kind, stories, audience);
}

// Same India / Global rule as the home feed.
const REGION_FILTER: Record<Audience, string> = {
  india: `AND ${regionSql("'india'")}`,
  global: `AND ${regionSql("'global'")}`,
  all: '',
};

async function digestStories(db: D1Database, kind: DigestKind, now: number, audience: Audience): Promise<DigestStory[]> {
  const cols = `title, summary, source_name AS source, COALESCE(region_impact, region) AS region`;
  if (kind === 'evening') {
    // Today's Indian market session (since 9:00 IST): closing reports and the biggest stories.
    const { minutes } = istClock(now);
    const { results } = await db
      .prepare(
        `SELECT ${cols} FROM stories
         WHERE status = 'ready' AND summary IS NOT NULL AND relevance IN ('high', 'medium') AND published_at > ?1 AND published_at <= ?2
           AND category IN ('markets', 'stocks', 'economy', 'policy', 'earnings', 'banking', 'commodities', 'currency')
           ${REGION_FILTER.india}
         ORDER BY CASE WHEN published_at > ?3 AND category = 'markets' THEN 0 WHEN relevance = 'high' THEN 1 ELSE 2 END, published_at DESC LIMIT 10`,
      )
      .bind(now - (minutes - 9 * 60) * 60_000, now, now - 45 * 60_000)
      .all<DigestStory>();
    return results;
  }
  if (kind === 'morning') {
    // Overnight and early-morning news (last 14 hours), most relevant first.
    const { results } = await db
      .prepare(
        `SELECT ${cols} FROM stories
         WHERE status = 'ready' AND summary IS NOT NULL AND relevance IN ('high', 'medium') AND published_at > ?1 AND published_at <= ?2
           AND category IN ('markets', 'stocks', 'economy', 'policy', 'global', 'commodities', 'currency', 'earnings')
           ${REGION_FILTER[audience]}
         ORDER BY CASE relevance WHEN 'high' THEN 0 ELSE 1 END, published_at DESC LIMIT 12`,
      )
      .bind(now - 14 * 3_600_000, now)
      .all<DigestStory>();
    return results;
  }
  if (kind === 'market_open') {
    // Indian market stories published since 9:15 IST today.
    const { minutes } = istClock(now);
    const openAt = now - (minutes - (9 * 60 + 15)) * 60_000;
    const { results } = await db
      .prepare(
        `SELECT ${cols} FROM stories
         WHERE status = 'ready' AND summary IS NOT NULL AND published_at >= ?1 AND published_at <= ?2 AND category IN ('markets', 'stocks')
           ${REGION_FILTER.india}
         ORDER BY published_at DESC LIMIT 8`,
      )
      .bind(openAt, now)
      .all<DigestStory>();
    // A story published after 9:15 can still be yesterday's closing report.
    return openingStories(results);
  }
  // Wall Street stories published since the NYSE open (9:30 New York time) today.
  const { minutes } = nyClock(now);
  const openAt = now - (minutes - (9 * 60 + 30)) * 60_000;
  const { results } = await db
    .prepare(
      `SELECT ${cols} FROM stories
       WHERE status = 'ready' AND summary IS NOT NULL AND published_at >= ?1 AND published_at <= ?2 AND category IN ('markets', 'stocks', 'global')
         ${REGION_FILTER.global}
       ORDER BY published_at DESC LIMIT 8`,
    )
    .bind(openAt, now)
    .all<DigestStory>();
  return results;
}


export interface DevicePrefs { token: string; platform: string; tz?: string | null; region: string; quietHours: boolean; morning: boolean; marketOpen: boolean; breaking: boolean; evening: boolean; followAlerts: boolean }

export async function upsertDevice(db: D1Database, d: DevicePrefs, now: number) {
  await db
    .prepare(
      `INSERT INTO devices (token, platform, region, quiet_hours, morning, market_open, breaking, evening, follow_alerts, tz, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?9, ?10, ?11, ?8, ?8)
       ON CONFLICT(token) DO UPDATE SET platform = ?2, region = ?3, quiet_hours = ?4, morning = ?5, market_open = ?6, breaking = ?7, evening = ?9, follow_alerts = ?10,
         tz = COALESCE(?11, devices.tz), updated_at = ?8
       -- Phones re-register on every app start: only write when something changed (or once a week, to mark the phone as active).
       WHERE devices.platform IS NOT ?2 OR devices.region IS NOT ?3 OR devices.quiet_hours IS NOT ?4 OR devices.morning IS NOT ?5
          OR devices.market_open IS NOT ?6 OR devices.breaking IS NOT ?7 OR devices.evening IS NOT ?9 OR devices.follow_alerts IS NOT ?10
          OR (?11 IS NOT NULL AND devices.tz IS NOT ?11) OR devices.updated_at < ?8 - 604800000`,
    )
    .bind(d.token, d.platform, d.region, d.quietHours ? 1 : 0, d.morning ? 1 : 0, d.marketOpen ? 1 : 0, d.breaking ? 1 : 0, now, d.evening ? 1 : 0, d.followAlerts ? 1 : 0, d.tz ?? null)
    .run();
}

export async function deleteDevice(db: D1Database, token: string) {
  await db.prepare('DELETE FROM devices WHERE token = ?1').bind(token).run();
  await db.prepare('DELETE FROM follows WHERE token = ?1').bind(token).run();
}
