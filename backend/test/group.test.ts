import { describe, expect, it } from 'vitest';
import { readMatch } from '../src/enrich/enrich';
import { buildUserPrompt } from '../src/enrich/prompt';
import { pickCandidates } from '../src/group/candidates';
import { numberKey, splitNearCopies, titleTokens } from '../src/ingest/dedupe';
import { attachRelated, getStory, insertRelated, insertStories, joinGroup, queryFeed, recentHeads, saveEnrichment, trendingTopics } from '../src/store/db';
import type { Enrichment, Story } from '../src/types';
import { testD1 } from './helpers/d1';

const NOW = Date.parse('2026-12-14T08:00:00Z');
let n = 0;
const story = (title: string, over: Partial<Story> = {}): Story => {
  n++;
  return {
    id: (n.toString(16).padStart(4, '0') + 'a'.repeat(28)), sourceId: 'hbl-economy', sourceName: 'BusinessLine', url: `https://x.test/${n}`,
    title, snippet: '', region: 'india', kind: 'news', publishedAt: NOW - (100 - n) * 60_000, fetchedAt: NOW, ...over,
  };
};
const enr = (over: Partial<Enrichment> = {}): Enrichment => ({
  summary: 'IndiGo cancelled flights after a Microsoft outage hit its systems, and passengers can ask for refunds or rebooking at no cost from the airline.',
  category: 'stocks' as Enrichment['category'], sentiment: 'negative', relevance: 'medium', alertLevel: 'none', regionImpact: 'india',
  marketRelevant: true, companies: [{ name: 'InterGlobe Aviation', symbol: 'INDIGO', exchange: 'NSE' }], imageTopic: null, flags: [], ...over,
});

describe('near-copies are kept for the list, not dropped', () => {
  it('links a near-copy to the existing story group and to earlier items in the same batch', () => {
    const existing = [{ tokens: titleTokens('IndiGo shares fall 1.27% as flight cancellations rise to 130'), ref: 'g1' }];
    const a = story('IndiGo shares fall 1.27% as flight cancellations rise to 130'); // exact copy (other feed)
    const b = story('Gold prices tumble; check city-wise 24K, 22K rates today');
    const c = story('Gold prices tumble: check city-wise 24K and 22K rates');
    const { kept, copies } = splitNearCopies([a, b, c], (s) => s.title, existing, (s) => s.id);
    expect(kept.map((s) => s.id)).toEqual([b.id]);
    expect(copies.map((x) => [x.item.id, x.of])).toEqual([[a.id, 'g1'], [c.id, b.id]]);
  });
});

describe('daily notices are not copies', () => {
  it('a new date or figure in the same words is new information', () => {
    const t1 = 'Money Market Operations as on December 12, 2026';
    const t2 = 'Money Market Operations as on December 13, 2026';
    const t3 = 'Gold rates today: 24K gold at ₹7,850 in Delhi';
    const existing = [{ tokens: titleTokens(t1), ref: 'g1', nums: numberKey(t1) }, { tokens: titleTokens(t3), ref: 'g3', nums: numberKey(t3) }];
    const a = story(t2);
    const b = story('Gold rates today: 24K gold at ₹7,910 in Delhi');
    const c = story('Money Market Operations as on December 12, 2026');
    const { kept, copies } = splitNearCopies([a, b, c], (s) => s.title, existing, (s) => s.id);
    expect(kept.map((s) => s.id)).toEqual([a.id, b.id]);
    expect(copies.map((x) => x.of)).toEqual(['g1']);
    expect(numberKey('Sensex falls 300 pts; Nifty near 25,850')).toBe('25850|300');
  });
});

describe('candidates offered to the AI', () => {
  const heads = [
    { id: 'h1', group: 'h1', title: 'IndiGo cancels flights amid Microsoft services outage' },
    { id: 'h2', group: 'g2', title: 'Gold, silver rates today: MCX gold falls 1%' },
    { id: 'h3', group: 'h3', title: 'Sensex falls 300 points; Nifty near 25,850' },
    { id: 'h4', group: 'h4', title: 'Microsoft Azure outage: services restored, says company' },
  ];
  it('offers cards that share a name, not ones sharing only market words', () => {
    const s = story('Civil Aviation Ministry monitoring IndiGo disruption, says 12% flights cancelled');
    const m = pickCandidates([s], heads);
    expect(m.get(s.id)?.map((c) => c.group)).toEqual(['h1']);
    const t = story('Stocks to watch: Sensex, Nifty set for a flat open');
    expect(pickCandidates([t], heads).get(t.id)).toBeUndefined();
  });
  it('puts the offered cards in the prompt and accepts only an offered ref', () => {
    const s = story('Microsoft outage: IndiGo cancels 38 flights from Chennai');
    const m = pickCandidates([s], heads);
    const refs = m.get(s.id)!;
    expect(refs.length).toBeGreaterThan(0);
    expect(buildUserPrompt([s], m)).toContain(refs[0]!.title);
    expect(readMatch({ same_story_as: refs[0]!.ref, new_development: true }, refs)).toEqual({ group: refs[0]!.group, newDevelopment: true });
    expect(readMatch({ same_story_as: 'r99' }, refs)).toBeUndefined();
    expect(readMatch({ same_story_as: '' }, refs)).toBeUndefined();
  });
});

describe('groups in the database', () => {
  it('shows one card per group with the other headlines under it, newest first', async () => {
    const db = testD1();
    const first = story('IndiGo cancels flights amid Microsoft services outage');
    const repeat = story('IndiGo hit by Microsoft outage: several flights cancelled, what flyers should know', { sourceName: 'NDTV Business' });
    const update = story('IndiGo cancels 300 flights; full refund or free rebooking for passengers', { sourceName: 'Mint' });
    const copy = story('IndiGo cancels flights amid Microsoft services outage', { sourceName: 'BusinessLine', url: 'https://x.test/copy' });
    const other = story('Gold rates today: MCX gold falls 1%');
    await insertStories(db, [first, repeat, update, other]);
    for (const s of [first, repeat, update, other]) await saveEnrichment(db, s.id, enr(), NOW);
    await insertRelated(db, [{ story: copy, group: first.id }]);
    await joinGroup(db, repeat.id, first.id, false);

    let feed = await attachRelated(db, await queryFeed(db, { limit: 10 }));
    // The repeat is listed under its card, not shown as a card of its own.
    expect(feed.map((c) => c.id).sort()).toEqual([other.id, update.id, first.id].sort());
    expect(feed.find((c) => c.id === first.id)!.related.map((r) => r.id)).toEqual([copy.id, repeat.id]);
    expect(feed.find((c) => c.id === first.id)!.updated).toBe(false);

    // A real new development takes over the card; the earlier card moves into the list.
    await joinGroup(db, update.id, first.id, true);
    feed = await attachRelated(db, await queryFeed(db, { limit: 10 }));
    expect(feed.map((c) => c.id).sort()).toEqual([other.id, update.id].sort());
    const card = feed.find((c) => c.id === update.id)!;
    expect(card.updated).toBe(true);
    expect(card.relatedCount).toBe(3);
    expect(card.related.map((r) => r.id)).toEqual([copy.id, repeat.id, first.id]);
    expect(feed.find((c) => c.id === other.id)!.related).toEqual([]);

    // Notification links to an older story still open, with its group listed.
    const old = (await attachRelated(db, [(await getStory(db, first.id))!]))[0]!;
    expect(old.related.map((r) => r.id)).toContain(update.id);

    // Only current cards are offered to the AI for grouping.
    expect((await recentHeads(db, 0)).map((h) => h.id).sort()).toEqual([other.id, update.id].sort());
  });

  it('near-copies of a story move with it when it joins another group', async () => {
    const db = testD1();
    const a = story('IndiGo cancels flights amid Microsoft services outage');
    const b = story('Microsoft outage: IndiGo cancels 38 flights from Chennai');
    const bCopy = story('Microsoft outage: IndiGo cancels 38 flights from Chennai', { url: 'https://x.test/bc' });
    await insertStories(db, [a, b]);
    await insertRelated(db, [{ story: bCopy, group: b.id }]);
    for (const s of [a, b]) await saveEnrichment(db, s.id, enr(), NOW);
    await joinGroup(db, b.id, a.id, false);
    const feed = await attachRelated(db, await queryFeed(db, { limit: 10 }));
    expect(feed.map((c) => c.id)).toEqual([a.id]);
    expect(feed[0]!.related.map((r) => r.id).sort()).toEqual([b.id, bCopy.id].sort());
  });

  it('trending topics count each group once and skip market filler words', async () => {
    const db = testD1();
    const titles = ['IndiGo cancels flights', 'IndiGo shares fall', 'IndiGo seeks DGCA help', 'Gold Rates Today: Gold Falls', 'Gold prices tumble', 'Gold slips in Delhi', 'Sensex live updates today'];
    const list = titles.map((t) => story(t));
    await insertStories(db, list);
    for (const s of list) await saveEnrichment(db, s.id, enr(), NOW);
    const copy = story('IndiGo cancels flights', { url: 'https://x.test/c2' });
    await insertRelated(db, [{ story: copy, group: list[0]!.id }]);
    const topics = await trendingTopics(db, 0);
    expect(topics).toEqual([{ label: 'IndiGo', count: 3 }, { label: 'Gold', count: 3 }]);
  });
});

describe('feed order', () => {
  it('follows the publisher time shown on the card, even when a summary is ready later', async () => {
    const db = testD1();
    const older = story('Zee Entertainment to buy 51% stake in White Fox Labs', { publishedAt: NOW - 17 * 60_000 });
    const newer = story('Wholesale prices fall in November due to cheaper oil', { publishedAt: NOW - 13 * 60_000 });
    await insertStories(db, [older, newer]);
    // The newer story is summarized first, the older one a few minutes later.
    await saveEnrichment(db, newer.id, enr({ companies: [] }), NOW - 10 * 60_000);
    await saveEnrichment(db, older.id, enr({ companies: [] }), NOW - 2 * 60_000);
    const feed = await queryFeed(db, { limit: 10 });
    expect(feed.map((s) => s.id)).toEqual([newer.id, older.id]);
    expect(feed.map((s) => s.feedAt)).toEqual([newer.publishedAt, older.publishedAt]);
  });
});
