/**
 * Checks candidate news feeds before adding them to FinGist:
 *   - robots.txt allows automated readers for the feed (checked for "*" and FinGistBot)
 *   - the feed answers for FinGistBot (no 403 / block page)
 *   - it has fresh items that pass FinGist's filters
 *
 *   cd ~/fingist/backend && npx tsx scripts/check-feeds.ts
 *
 * Send the printed table to Claude; working feeds get added to src/config/sources.ts.
 */
import { collectSource } from '../src/pipeline';
import { USER_AGENT } from '../src/config/sources';
import type { Source } from '../src/types';

const C = (id: string, name: string, url: string, region: 'india' | 'global', kind: Source['kind'] = 'news'): Source =>
  ({ id, name, url, region, kind, pollMinutes: 5, enabled: true });

export const CANDIDATES: Source[] = [
  // India
  C('ht-business', 'Hindustan Times', 'https://www.hindustantimes.com/feeds/rss/business/rssfeed.xml', 'india'),
  C('thehindu-markets', 'The Hindu', 'https://www.thehindu.com/business/markets/feeder/default.rss', 'india'),
  C('thehindu-economy', 'The Hindu', 'https://www.thehindu.com/business/Economy/feeder/default.rss', 'india'),
  C('ie-business', 'Indian Express', 'https://indianexpress.com/section/business/feed/', 'india'),
  C('zeebiz', 'Zee Business', 'https://www.zeebiz.com/latest.xml/feed', 'india'),
  C('news18-business', 'News18', 'https://www.news18.com/commonfeeds/v1/eng/rss/business.xml', 'india'),
  C('indiatoday-business', 'India Today', 'https://www.indiatoday.in/rss/1206513', 'india'),
  C('toi-business', 'Times of India', 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms', 'india'),
  C('ndtvprofit', 'NDTV Profit', 'https://www.ndtvprofit.com/feed', 'india'),
  C('pib', 'PIB (Govt of India)', 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', 'india', 'regulator'),
  // Global
  C('wsj-markets', 'WSJ', 'https://feeds.a.dj.com/rss/RSSMarketsMain.xml', 'global'),
  C('wsj-business', 'WSJ', 'https://feeds.a.dj.com/rss/WSJcomUSBusiness.xml', 'global'),
  C('bbc-business', 'BBC', 'https://feeds.bbci.co.uk/news/business/rss.xml', 'global'),
  C('guardian-business', 'The Guardian', 'https://www.theguardian.com/business/rss', 'global'),
  C('nasdaq-markets', 'Nasdaq', 'https://www.nasdaq.com/feed/rssoutbound?category=Markets', 'global'),
  C('ecb-press', 'European Central Bank', 'https://www.ecb.europa.eu/rss/press.html', 'global', 'regulator'),
  C('boe-news', 'Bank of England', 'https://www.bankofengland.co.uk/rss/news', 'global', 'regulator'),
];

/** Is `path` disallowed for user-agent "*" or "FinGistBot" by this robots.txt? (simple longest-match rules) */
export function robotsBlocks(robots: string, path: string): boolean {
  let applies = false;
  const rules: { allow: boolean; prefix: string }[] = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^(user-agent|allow|disallow)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const val = m[2]!.trim();
    if (key === 'user-agent') applies = val === '*' || /fingistbot/i.test(val);
    else if (applies && val) rules.push({ allow: key === 'allow', prefix: val.replace(/\*.*$/, '') });
  }
  const hit = rules.filter((r) => path.startsWith(r.prefix)).sort((a, b) => b.prefix.length - a.prefix.length)[0];
  return !!hit && !hit.allow;
}

async function robotsFor(url: string): Promise<string> {
  const u = new URL(url);
  try {
    const res = await fetch(`${u.origin}/robots.txt`, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return res.status === 404 ? 'none' : `HTTP ${res.status}`;
    return robotsBlocks(await res.text(), u.pathname + u.search) ? 'BLOCKS' : 'allows';
  } catch (e) {
    return `error ${(e as Error).message.slice(0, 30)}`;
  }
}

async function main() {
  const now = Date.now();
  const rows = await Promise.all(
    CANDIDATES.map(async (s) => {
      const [robots, r] = await Promise.all([robotsFor(s.url), collectSource(s, now, 48)]);
      const newest = r.stories.reduce((m, x) => Math.max(m, x.publishedAt), 0);
      const ok = r.fetch.status === 'ok' && r.stories.length > 0 && robots !== 'BLOCKS';
      return {
        verdict: ok ? 'USE' : 'skip',
        id: s.id,
        robots,
        http: r.fetch.httpStatus ?? r.fetch.error?.slice(0, 40) ?? r.fetch.status,
        items: r.parsed,
        fresh: r.stories.length,
        newest: newest ? `${Math.round((now - newest) / 60_000)} min ago` : '-',
      };
    }),
  );
  console.table(rows);
  console.log('USE =', rows.filter((r) => r.verdict === 'USE').map((r) => r.id).join(', ') || 'none');
}

if (process.argv[1]?.includes('check-feeds')) main();
