import { companyWords, followKey } from '../data/companyKey';
import { regionSql } from '../data/region';
import { CATEGORY_DEFAULT_TOPIC, IMAGE_TOPIC_IDS, IMAGE_TOPICS, isImageTopic, type ImageTopic } from '../data/imageTopics';
import { pickPhoto, type Photo } from '../enrich/photos';
import type { Category, Enrichment, Story } from '../types';

export interface SourceState {
  source_id: string;
  etag: string | null;
  last_modified: string | null;
  last_fetch_at: number;
  last_ok_at: number;
  last_error: string | null;
  consecutive_failures: number;
}

export async function getSourceStates(db: D1Database): Promise<Map<string, SourceState>> {
  const { results } = await db.prepare('SELECT * FROM source_state').all<SourceState>();
  return new Map(results.map((r) => [r.source_id, r]));
}

/** One source's saved state (a single-row read; used by each feed check). */
export async function getSourceState(db: D1Database, id: string): Promise<SourceState | null> {
  return db.prepare('SELECT * FROM source_state WHERE source_id = ?1').bind(id).first<SourceState>();
}

export async function saveSourceState(
  db: D1Database,
  id: string,
  now: number,
  r: { ok: boolean; etag?: string; lastModified?: string; error?: string; newItems?: number },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO source_state (source_id, etag, last_modified, last_fetch_at, last_ok_at, last_error, consecutive_failures, last_new_items)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
       ON CONFLICT(source_id) DO UPDATE SET
         etag = COALESCE(?2, etag),
         last_modified = COALESCE(?3, last_modified),
         last_fetch_at = ?4,
         last_ok_at = CASE WHEN ?7 = 0 THEN ?4 ELSE last_ok_at END,
         last_error = ?6,
         consecutive_failures = CASE WHEN ?7 = 0 THEN 0 ELSE consecutive_failures + 1 END,
         last_new_items = ?8`,
    )
    .bind(id, r.etag ?? null, r.lastModified ?? null, now, r.ok ? now : 0, r.error ?? null, r.ok ? 0 : 1, r.newItems ?? 0)
    .run();
}

/** Returns the subset of ids already stored. */
export async function existingIds(db: D1Database, ids: string[]): Promise<Set<string>> {
  const found = new Set<string>();
  for (let i = 0; i < ids.length; i += 90) {
    const chunk = ids.slice(i, i + 90);
    const { results } = await db
      .prepare(`SELECT id FROM stories WHERE id IN (${chunk.map(() => '?').join(',')})`)
      .bind(...chunk)
      .all<{ id: string }>();
    for (const r of results) found.add(r.id);
  }
  return found;
}

export async function recentTitles(db: D1Database, since: number): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT title FROM stories WHERE published_at > ?1 ORDER BY published_at DESC LIMIT 800')
    .bind(since)
    .all<{ title: string }>();
  return results.map((r) => r.title);
}

/** Recent headlines with their story id and group, for spotting near-copies of stories we already have. */
export async function recentTitleRefs(db: D1Database, since: number): Promise<{ id: string; title: string; grp: string }[]> {
  const { results } = await db
    .prepare('SELECT id, title, COALESCE(group_id, id) AS grp FROM stories WHERE published_at > ?1 ORDER BY published_at DESC LIMIT 800')
    .bind(since)
    .all<{ id: string; title: string; grp: string }>();
  return results;
}

/** Cards shown in the app recently (one per group): what a new story could be grouped with. */
export async function recentHeads(db: D1Database, since: number, limit = 400): Promise<{ id: string; group: string; title: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT id, COALESCE(group_id, id) AS grp, title FROM stories
       WHERE status = 'ready' AND published_at > ?1 AND head = 1 AND summary IS NOT NULL
       ORDER BY published_at DESC LIMIT ?2`,
    )
    .bind(since, limit)
    .all<{ id: string; grp: string; title: string }>();
  return results.map((r) => ({ id: r.id, group: r.grp, title: r.title }));
}

/** Near-copy headlines: stored only to be listed under their group's card (no AI summary). */
export async function insertRelated(db: D1Database, copies: { story: Story; group: string }[]): Promise<void> {
  if (!copies.length) return;
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO stories (id, source_id, source_name, url, title, snippet, region, kind, published_at, fetched_at, status, group_id, head)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'related', ?11, 0)`,
  );
  const groups = [...new Set(copies.map((c) => c.group))];
  await db.batch([
    ...copies.map(({ story: s, group }) => stmt.bind(s.id, s.sourceId, s.sourceName, s.url, s.title, s.snippet, s.region, s.kind, s.publishedAt, s.fetchedAt, group)),
    ...groups.map((g) => markGroupRoot(db, g)),
  ]);
}

/** The first story of a group carries its own id as group id, so one indexed lookup finds the whole group. */
function markGroupRoot(db: D1Database, group: string) {
  return db.prepare('UPDATE stories SET group_id = id WHERE id = ?1 AND group_id IS NULL').bind(group);
}

/**
 * Puts a freshly summarized story into the group the AI matched. With a real new development (and a card-worthy
 * summary) it becomes the group's card, marked "Updated"; otherwise it is listed under the current card.
 */
export async function joinGroup(db: D1Database, id: string, group: string, lead: boolean): Promise<void> {
  if (id === group) return;
  const stmts = [
    markGroupRoot(db, group),
    // Near-copies already listed under this story move with it.
    db.prepare('UPDATE stories SET group_id = ?1, head = 0 WHERE group_id = ?2 AND id != ?2').bind(group, id),
  ];
  if (lead) {
    stmts.push(db.prepare('UPDATE stories SET head = 0 WHERE group_id = ?1 AND head = 1 AND id != ?2').bind(group, id));
    stmts.push(db.prepare('UPDATE stories SET group_id = ?1, head = 1, is_update = 1 WHERE id = ?2').bind(group, id));
  } else {
    stmts.push(db.prepare('UPDATE stories SET group_id = ?1, head = 0 WHERE id = ?2').bind(group, id));
  }
  await db.batch(stmts);
}

export interface RelatedItem { id: string; title: string; source: string; url: string; publishedAt: number }
/** Most headlines listed under one card. */
export const RELATED_MAX = 10;

/** Adds the other headlines of each card's group (newest first) to the cards. One indexed query per page. */
export async function attachRelated<T extends { id: unknown; group?: unknown }>(db: D1Database, cards: T[]): Promise<(T & { related: RelatedItem[]; relatedCount: number })[]> {
  const groups = [...new Set(cards.map((c) => c.group).filter((g): g is string => typeof g === 'string' && !!g))];
  const byGroup = new Map<string, RelatedItem[]>();
  for (let i = 0; i < groups.length; i += 90) {
    const chunk = groups.slice(i, i + 90);
    const { results } = await db
      .prepare(
        // No ORDER BY here: sorting in SQL made the database walk the whole stories table by date (millions of
        // rows a day, over the free limit). INDEXED BY makes it read only the matching groups; sorted below.
        `SELECT id, group_id, title, source_name, url, published_at FROM stories INDEXED BY idx_stories_group
         WHERE group_id IS NOT NULL AND group_id IN (${chunk.map(() => '?').join(',')}) AND status IN ('ready', 'related')
         LIMIT 2000`,
      )
      .bind(...chunk)
      .all<{ id: string; group_id: string; title: string; source_name: string; url: string; published_at: number }>();
    for (const r of results) {
      const list = byGroup.get(r.group_id) ?? [];
      list.push({ id: r.id, title: r.title, source: r.source_name, url: r.url, publishedAt: r.published_at });
      byGroup.set(r.group_id, list);
    }
  }
  for (const list of byGroup.values()) list.sort((a, b) => b.publishedAt - a.publishedAt); // newest first
  return cards.map((c) => {
    const all = (byGroup.get(c.group as string) ?? []).filter((r) => r.id !== c.id);
    return { ...c, related: all.slice(0, RELATED_MAX), relatedCount: all.length };
  });
}

export async function insertStories(db: D1Database, stories: Story[]): Promise<void> {
  if (!stories.length) return;
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO stories (id, source_id, source_name, url, title, snippet, region, kind, published_at, fetched_at, status)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'pending')`,
  );
  await db.batch(
    stories.map((s) => stmt.bind(s.id, s.sourceId, s.sourceName, s.url, s.title, s.snippet, s.region, s.kind, s.publishedAt, s.fetchedAt)),
  );
}

interface StoryRow {
  id: string; source_id: string; source_name: string; url: string; title: string; snippet: string;
  region: Story['region']; kind: Story['kind']; published_at: number; fetched_at: number; attempts: number;
}

/** Atomically leases up to `limit` stories for AI enrichment (newest first). */
export async function leasePending(db: D1Database, now: number, limit: number, leaseMs = 120_000): Promise<{ story: Story; attempts: number }[]> {
  const { results } = await db
    .prepare(
      `UPDATE stories SET status = 'processing', lease_until = ?1, attempts = attempts + 1
       WHERE id IN (
         SELECT id FROM stories
         WHERE status = 'pending' OR (status = 'processing' AND lease_until < ?2)
         ORDER BY published_at DESC LIMIT ?3)
       RETURNING id, source_id, source_name, url, title, snippet, region, kind, published_at, fetched_at, attempts`,
    )
    .bind(now + leaseMs, now, limit)
    .all<StoryRow>();
  return results.map((r) => ({
    attempts: r.attempts,
    story: {
      id: r.id, sourceId: r.source_id, sourceName: r.source_name, url: r.url, title: r.title, snippet: r.snippet,
      region: r.region, kind: r.kind, publishedAt: r.published_at, fetchedAt: r.fetched_at,
    },
  }));
}

export async function saveEnrichment(db: D1Database, id: string, e: Enrichment, now: number): Promise<void> {
  await db
    .prepare(
      `UPDATE stories SET status = ?2, summary = ?3, category = ?4, sentiment = ?5, relevance = ?6, region_impact = ?7,
         companies = ?8, flags = ?9, enriched_at = ?10, image_topic = ?11, alert_level = ?12, error = NULL,
         feed_at = published_at WHERE id = ?1`,
    )
    .bind(
      id, e.marketRelevant ? 'ready' : 'rejected', e.summary, e.category, e.sentiment, e.relevance, e.regionImpact,
      JSON.stringify(e.companies), JSON.stringify(e.flags), now, e.imageTopic, e.alertLevel,
    )
    .run();
}

/** After too many failed attempts the story stays visible as headline-only. */
export async function markFailed(db: D1Database, id: string, error: string, attempts: number, maxAttempts = 3): Promise<void> {
  await db
    .prepare(`UPDATE stories SET status = ?2, error = ?3, lease_until = 0 WHERE id = ?1`)
    .bind(id, attempts >= maxAttempts ? 'failed' : 'pending', error.slice(0, 500))
    .run();
}

/** Puts leased stories back without counting the attempt (e.g. AI rate limit). */
export async function releaseLease(db: D1Database, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await db
    .prepare(`UPDATE stories SET status = 'pending', lease_until = 0, attempts = MAX(attempts - 1, 0) WHERE id IN (${ids.map(() => '?').join(',')})`)
    .bind(...ids)
    .run();
}

/**
 * Paging cursor "time_id": stories older than `time`, or with the same time and a smaller id. Several stories
 * often share a time (summaries are saved in batches), so paging by time alone skipped some of them.
 * A plain number (older app versions) still works as "older than".
 */
export interface Cursor { t: number; id?: string }
export function parseCursor(raw: string | null | undefined): Cursor | undefined {
  if (!raw) return undefined;
  const m = String(raw).match(/^(\d{1,15})(?:_([A-Za-z0-9]{1,64}))?$/);
  return m ? { t: Number(m[1]), id: m[2] } : undefined;
}
export const cursorOf = (t: number, id: string) => `${t}_${id}`;
/** SQL for "after this cursor" in newest-first order; pushes its values onto `binds`. */
function cursorSql(col: string, idCol: string, c: Cursor, binds: (string | number)[]): string {
  binds.push(c.t);
  const t = `?${binds.length}`;
  if (!c.id) return `${col} < ${t}`;
  binds.push(c.id);
  return `(${col} < ${t} OR (${col} = ${t} AND ${idCol} < ?${binds.length}))`;
}

export interface FeedQuery {
  region?: 'india' | 'global';
  category?: string;
  before?: Cursor;
  limit: number;
}

export async function queryFeed(db: D1Database, q: FeedQuery, photos?: Map<string, Photo[]>) {
  // Only complete cards: AI summary written and checked. New stories appear a few minutes after publication.
  const where = [`status = 'ready'`, `summary IS NOT NULL`, `COALESCE(relevance, 'medium') != 'low'`, `head = 1`];
  const binds: (string | number)[] = [];
  if (q.before) where.push(cursorSql('feed_at', 'id', q.before, binds));
  if (q.region) { binds.push(q.region); where.push(regionSql(`?${binds.length}`)); }
  if (q.category) { binds.push(q.category); where.push(`category = ?${binds.length}`); }
  binds.push(q.limit);
  const { results } = await db
    .prepare(
      `SELECT id, source_name, url, title, summary, category, sentiment, relevance, region, region_impact, kind, companies, published_at, feed_at, status, image_topic, group_id, is_update
       FROM stories WHERE ${where.join(' AND ')} ORDER BY feed_at DESC, id DESC LIMIT ?${binds.length}`,
    )
    .bind(...binds)
    .all<Record<string, unknown>>();
  return results.map((r) => toCard(r, photos));
}

const CARD_COLUMNS = 's.id, s.source_name, s.url, s.title, s.summary, s.category, s.sentiment, s.relevance, s.region, s.region_impact, s.kind, s.companies, s.published_at, s.status, s.image_topic, s.group_id, s.is_update';

function toCard(r: Record<string, unknown>, photos?: Map<string, Photo[]>) {
  return {
    id: r.id,
    title: r.title,
    summary: r.summary ?? null,
    summaryStatus: r.status === 'ready' ? (r.summary ? 'ready' : 'unavailable') : r.status === 'failed' ? 'unavailable' : 'pending',
    source: r.source_name,
    url: r.url,
    category: r.category ?? null,
    sentiment: r.sentiment ?? null,
    relevance: r.relevance ?? null,
    region: r.region_impact ?? r.region,
    kind: r.kind,
    companies: r.companies ? JSON.parse(r.companies as string) : [],
    publishedAt: r.published_at,
    /** Position in the main feed (when the story became available); used for paging. */
    feedAt: (r.feed_at as number | null | undefined) ?? r.published_at,
    image: photos ? imageFor(photos, r.id as string, r.image_topic as string | null, r.category as string | null) : null,
    /** Group of reports of the same story (null: none yet). Internal: used to look up the related headlines. */
    group: (r.group_id as string | null | undefined) ?? null,
    /** This card replaced an earlier one of its group because it reported a new development. */
    updated: r.is_update === 1,
  };
}

export async function getStory(db: D1Database, id: string, photos?: Map<string, Photo[]>) {
  const r = await db
    .prepare(`SELECT ${CARD_COLUMNS} FROM stories s WHERE s.id = ?1 AND s.status = 'ready' AND s.summary IS NOT NULL`)
    .bind(id)
    .first<Record<string, unknown>>();
  return r ? toCard(r, photos) : null;
}

/** Turns user text into a safe FTS5 query: every word must match, as a prefix ("infos" finds Infosys). */
/** Words left out of searches: company suffixes and joining words rarely appear in headlines ("… Ltd"). */
const SEARCH_NOISE = new Set(['ltd', 'limited', 'pvt', 'inc', 'plc', 'corp', 'the', 'and', 'of', '&']);

export function toFtsQuery(q: string): string | null {
  const words = q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}&.\- ]+/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[.\-&]+|[.\-&]+$/g, ''))
    .filter((w) => w.length > 0 && !SEARCH_NOISE.has(w))
    .slice(0, 8);
  if (!words.length) return null;
  return words.map((w) => `"${w.replace(/"/g, '')}"*`).join(' ');
}

export async function searchStories(db: D1Database, q: string, opts: { before?: Cursor; limit: number }, photos?: Map<string, Photo[]>) {
  const fts = toFtsQuery(q);
  if (!fts) return [];
  const binds: (string | number)[] = [fts];
  let where = `stories_fts MATCH ?1 AND s.status = 'ready' AND s.summary IS NOT NULL`;
  if (opts.before) where += ` AND ${cursorSql('s.published_at', 's.id', opts.before, binds)}`;
  binds.push(opts.limit);
  const { results } = await db
    .prepare(`SELECT ${CARD_COLUMNS} FROM stories_fts JOIN stories s ON s.rowid = stories_fts.rowid WHERE ${where} ORDER BY s.published_at DESC, s.id DESC LIMIT ?${binds.length}`)
    .bind(...binds)
    .all<Record<string, unknown>>();
  return results.map((r) => toCard(r, photos));
}

/** Companies mentioned most in recent published cards. */
export async function trendingCompanies(db: D1Database, since: number, limit = 12) {
  const { results } = await db
    .prepare(
      `SELECT MIN(json_extract(c.value, '$.name')) AS name, MAX(json_extract(c.value, '$.symbol')) AS symbol, COUNT(*) AS n
       FROM stories s, json_each(s.companies) c
       WHERE s.published_at > ?1 AND s.status = 'ready' AND s.summary IS NOT NULL
       GROUP BY lower(json_extract(c.value, '$.name')) ORDER BY n DESC, MAX(s.published_at) DESC LIMIT ?2`,
    )
    .bind(since, limit)
    .all<{ name: string; symbol: string | null; n: number }>();
  return results.filter((r) => r.name).map((r) => ({ name: r.name, symbol: r.symbol ?? null, count: r.n }));
}

const GENERIC_TOPICS: ImageTopic[] = ['stock_market', 'trading_screen', 'economy_growth', 'business_meeting'];

/**
 * Story's own topic first; while that topic has no photos yet, the category's default,
 * then a generic market photo, then any topic that has photos. So every card gets a photo.
 */
function imageFor(photos: Map<string, Photo[]>, id: string, topic: string | null, category: string | null) {
  const chain: string[] = [];
  if (isImageTopic(topic)) chain.push(topic);
  chain.push(CATEGORY_DEFAULT_TOPIC[(category ?? 'other') as Category] ?? 'business_meeting', ...GENERIC_TOPICS);
  let list: Photo[] | undefined;
  for (const t of chain) {
    const l = photos.get(t);
    if (l && l.length) { list = l; break; }
  }
  if (!list) list = [...photos.values()].find((l) => l.length);
  const p = pickPhoto(list ?? [], id);
  if (!p) return null;
  const provider = p.provider ?? 'pexels';
  return {
    url: p.url,
    photographer: p.photographer,
    photographerUrl: p.photographerUrl,
    pageUrl: p.pageUrl ?? p.pexelsUrl,
    provider,
    providerName: provider === 'unsplash' ? 'Unsplash' : 'Pexels',
    color: p.avgColor,
  };
}

// ---- Photo cache (Unsplash / Pexels) ----

/** Topics needed by recent stories (their AI topic, or their category's default). */
export async function recentTopics(db: D1Database, since: number): Promise<Set<string>> {
  const { results } = await db
    .prepare(`SELECT DISTINCT image_topic, category FROM stories WHERE published_at > ?1 AND status = 'ready'`)
    .bind(since)
    .all<{ image_topic: string | null; category: string | null }>();
  const out = new Set<string>();
  for (const r of results) {
    if (isImageTopic(r.image_topic)) out.add(r.image_topic);
    else if (r.category) out.add(CATEGORY_DEFAULT_TOPIC[r.category as Category] ?? 'business_meeting');
  }
  return out;
}

export async function getPhotoCache(db: D1Database): Promise<Map<string, Photo[]>> {
  const { results } = await db.prepare('SELECT topic, photos FROM image_cache').all<{ topic: string; photos: string }>();
  return new Map(results.map((r) => [r.topic, JSON.parse(r.photos) as Photo[]]));
}

/** Topics with no photos yet come first, then the oldest; failed topics wait 6 hours. */
export async function topicsToRefresh(db: D1Database, now: number, maxAgeMs: number, limit: number, priority: Set<string> = new Set()): Promise<ImageTopic[]> {
  const { results } = await db.prepare('SELECT topic, fetched_at, photos, last_error, query FROM image_cache').all<{ topic: string; fetched_at: number; photos: string; last_error: string | null; query: string | null }>();
  // Search words changed in code (or saved before they were recorded): treat as missing, so it refreshes now.
  const current = results.filter((r) => isImageTopic(r.topic) && r.query === IMAGE_TOPICS[r.topic as ImageTopic]);
  const known = new Map(current.map((r) => [r.topic, r]));
  // Topics used by today's stories first, so cards get photos quickly.
  const missing = IMAGE_TOPIC_IDS.filter((t) => !known.has(t)).sort((a, b) => Number(priority.has(b)) - Number(priority.has(a)));
  const stale = current
    .filter((r) => (r.last_error ? now - r.fetched_at > 6 * 3_600_000 : now - r.fetched_at > maxAgeMs))
    .sort((a, b) => a.fetched_at - b.fetched_at)
    .map((r) => r.topic as ImageTopic);
  return [...missing, ...stale].slice(0, limit);
}

export async function savePhotos(db: D1Database, topic: string, photos: Photo[] | null, now: number, error?: string): Promise<void> {
  const query = isImageTopic(topic) ? IMAGE_TOPICS[topic] : null;
  if (photos && photos.length) {
    await db.prepare(`INSERT INTO image_cache (topic, photos, fetched_at, last_error, query) VALUES (?1, ?2, ?3, NULL, ?4)
      ON CONFLICT(topic) DO UPDATE SET photos = ?2, fetched_at = ?3, last_error = NULL, query = ?4`).bind(topic, JSON.stringify(photos), now, query).run();
  } else {
    // Keep old photos if we had some; just record the error/time (and the words tried, so it is not retried at once).
    await db.prepare(`INSERT INTO image_cache (topic, photos, fetched_at, last_error, query) VALUES (?1, '[]', ?2, ?3, ?4)
      ON CONFLICT(topic) DO UPDATE SET fetched_at = ?2, last_error = ?3, query = ?4`).bind(topic, now, error ?? 'no photos', query).run();
  }
}

/** Deletes stories published before `cutoff` (search index rows go with them via triggers), plus leftover test-alert markers. */
export async function pruneOld(db: D1Database, cutoff: number): Promise<number> {
  const r = await db.prepare('DELETE FROM stories WHERE published_at < ?1').bind(cutoff).run();
  await db.prepare("DELETE FROM source_state WHERE source_id LIKE '\\_\\_test\\_%' ESCAPE '\\'").run();
  return r.meta.changes ?? 0;
}

export interface Suggestion { label: string; symbol: string | null; weight: number }

/**
 * Search suggestions: companies in the news over the last `since` period (most mentioned first),
 * plus the large-cap list so well-known names are suggested even on a quiet day.
 */
export async function buildSuggestions(db: D1Database, since: number, seed: Record<string, string>): Promise<Suggestion[]> {
  const { results } = await db
    .prepare(
      `SELECT MIN(json_extract(c.value, '$.name')) AS name, MAX(json_extract(c.value, '$.symbol')) AS symbol, COUNT(*) AS n
       FROM stories s, json_each(s.companies) c
       WHERE s.published_at > ?1 AND s.status = 'ready' AND s.summary IS NOT NULL
       GROUP BY lower(json_extract(c.value, '$.name')) ORDER BY n DESC LIMIT 400`,
    )
    .bind(since)
    .all<{ name: string | null; symbol: string | null; n: number }>();
  const out = new Map<string, Suggestion>();
  for (const r of results) {
    const label = (r.name ?? '').trim();
    const k = followKey(label);
    if (label.length < 2 || label.length > 60 || !k) continue;
    // Same company written two ways: keep the more common spelling, add up the mentions.
    const have = out.get(k);
    if (have) { have.weight += r.n; have.symbol ??= r.symbol ?? null; } else out.set(k, { label, symbol: r.symbol ?? null, weight: r.n });
  }
  for (const [symbol, name] of Object.entries(seed)) {
    if (/\(ADR\)/i.test(name)) continue;
    const k = followKey(name);
    const have = out.get(k);
    if (have) have.symbol ??= symbol;
    else out.set(k, { label: name, symbol, weight: 0 });
  }
  return [...out.values()].sort((a, b) => b.weight - a.weight);
}

export async function getKv(db: D1Database, key: string): Promise<{ value: string; updated_at: number } | null> {
  return db.prepare('SELECT value, updated_at FROM kv WHERE key = ?1').bind(key).first<{ value: string; updated_at: number }>();
}

export async function setKv(db: D1Database, key: string, value: string, now: number): Promise<void> {
  await db.prepare('INSERT INTO kv (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET value = ?2, updated_at = ?3').bind(key, value, now).run();
}

/** Full-text query matching stories tagged with any of these companies (by name or ticker). */
export function companiesFtsQuery(names: string[]): string | null {
  const parts = [...new Set(names.map((n) => companyWords(n).slice(0, 2)).filter((w) => w.length).map((w) => w.join(' ')))]
    .map((key) => {
      const w = key.split(' ');
      // Tagged as the story's company, or named in the headline.
      return w.length === 1 ? `{companies title} : "${w[0]}"` : `{companies title} : NEAR("${w[0]}" "${w[1]}", 3)`;
    });
  return parts.length ? parts.join(' OR ') : null;
}

/** Latest stories about any of the given companies (the "Following" tab). */
export async function companyStories(db: D1Database, names: string[], opts: { before?: Cursor; limit: number }, photos?: Map<string, Photo[]>) {
  const fts = companiesFtsQuery(names);
  if (!fts) return [];
  const binds: (string | number)[] = [fts];
  let where = `stories_fts MATCH ?1 AND s.status = 'ready' AND s.summary IS NOT NULL AND s.head = 1`;
  if (opts.before) where += ` AND ${cursorSql('s.published_at', 's.id', opts.before, binds)}`;
  binds.push(opts.limit);
  const { results } = await db
    .prepare(`SELECT ${CARD_COLUMNS} FROM stories_fts JOIN stories s ON s.rowid = stories_fts.rowid WHERE ${where} ORDER BY s.published_at DESC, s.id DESC LIMIT ?${binds.length}`)
    .bind(...binds)
    .all<Record<string, unknown>>();
  return results.map((r) => toCard(r, photos));
}

export interface RecentAlert { id: string; title: string; summary: string | null; companies: string | null; notified_at: number }

/**
 * Stories that triggered an alert (news alert or followed-company alert) since `since`, newest first.
 * Two index lookups (idx_stories_notified, idx_stories_follow_sent) so only recent rows are read.
 */
export async function recentAlerts(db: D1Database, since: number, limit: number): Promise<RecentAlert[]> {
  const cols = 'id, title, summary, companies';
  const [news, follow] = await Promise.all([
    db.prepare(`SELECT ${cols}, notified_at FROM stories WHERE notified_at > ?1 AND alert_sent = 1`).bind(since).all<RecentAlert>(),
    db.prepare(`SELECT ${cols}, follow_sent AS notified_at FROM stories WHERE follow_sent > ?1`).bind(since).all<RecentAlert>(),
  ]);
  const byId = new Map<string, RecentAlert>();
  for (const r of [...news.results, ...follow.results]) {
    const have = byId.get(r.id);
    if (!have || r.notified_at > have.notified_at) byId.set(r.id, r);
  }
  return [...byId.values()].sort((a, b) => b.notified_at - a.notified_at).slice(0, limit);
}

/** Words that are in many headlines but say nothing about the topic. */
const TOPIC_NOISE = new Set(
  ('a an the and or of in on at to for from by with as is are was were be been its it this that these those after before over under amid vs via into ' +
    'up down out about than will may can could would should has have had says said say new news today live updates update check here what why how ' +
    'know all top latest key big report reports per cent percent stock stocks share shares market markets sensex nifty index india indian global ' +
    'world us company companies firm business economy price prices rate rates crore lakh rs billion million bn mn trade trading investor investors ' +
    'sector year years week month day days quarter rise rises fall falls gain gains jump jumps drop drops surge surges slip slips high low record ' +
    'amid ahead government govt plan plans deal deals set sees see likely more most first last next now get gets your you you’re our their his her ' +
    'not no only just still also one two three four five six seven eight nine ten per amid via vs ltd limited share’s q1 q2 q3 q4 fy25 fy26 fy27 ' +
    'highlights expected major time back best buy sell target analysts analyst says watch where when who which while between against during').split(' '),
);

/**
 * Topics in the news right now: words found in the most separate stories (a group counts once) over the period,
 * e.g. "IndiGo", "Gold", "OYO". Spelled the way headlines most often write them.
 */
export async function trendingTopics(db: D1Database, since: number, limit = 10): Promise<{ label: string; count: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT title, COALESCE(group_id, id) AS grp FROM stories
       WHERE published_at > ?1 AND status IN ('ready', 'related') ORDER BY published_at DESC LIMIT 1500`,
    )
    .bind(since)
    .all<{ title: string; grp: string }>();
  const groups = new Map<string, Set<string>>();
  const spellings = new Map<string, Map<string, number>>();
  for (const r of results) {
    for (const raw of r.title.split(/[\s,:;|()"“”‘?!]+/)) {
      const w = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '').replace(/[’']s$/i, '');
      if (!/^[A-Za-z][A-Za-z&.-]*$/.test(w)) continue;
      const key = w.toLowerCase();
      if (TOPIC_NOISE.has(key) || (key.length < 3 && w !== w.toUpperCase())) continue;
      if (key.length < 2) continue;
      (groups.get(key) ?? groups.set(key, new Set()).get(key)!).add(r.grp);
      const sp = spellings.get(key) ?? spellings.set(key, new Map()).get(key)!;
      sp.set(w, (sp.get(w) ?? 0) + 1);
    }
  }
  const label = (key: string) => {
    const sp = [...(spellings.get(key) ?? new Map<string, number>()).entries()];
    // Prefer how names are written (IndiGo, OYO) over ALL CAPS headline styling.
    sp.sort((a, b) => b[1] - a[1]);
    const mixed = sp.find(([w]) => w !== w.toUpperCase() && w !== w.toLowerCase());
    const best = mixed ?? sp[0];
    const w = best?.[0] ?? key;
    return w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  };
  return [...groups.entries()]
    .map(([key, g]) => ({ key, count: g.size }))
    .filter((t) => t.count >= 3)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((t) => ({ label: label(t.key), count: t.count }));
}
