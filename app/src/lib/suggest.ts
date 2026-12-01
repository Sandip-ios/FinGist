import type { SuggestTerm } from './api';

/** Market topics people search for, suggested alongside company names. */
export const TOPIC_TERMS = [
  'Nifty', 'Nifty 50', 'Bank Nifty', 'Sensex', 'Midcap', 'Smallcap', 'RBI', 'Repo rate', 'Inflation', 'CPI', 'GDP', 'Budget',
  'SEBI', 'IPO', 'Results', 'Dividend', 'Bonus issue', 'Stock split', 'Buyback', 'FII', 'DII', 'Mutual funds', 'SIP',
  'Gold', 'Silver', 'Crude oil', 'Rupee', 'Dollar', 'Bond yields', 'Fed', 'Interest rates', 'Wall Street', 'Nasdaq',
  'Dow Jones', 'S&P 500', 'Bitcoin', 'Crypto', 'GST', 'Tariffs', 'Earnings', 'Merger', 'Acquisition', 'Forex reserves',
];

export interface Suggestion { label: string; symbol: string | null; kind: 'recent' | 'company' | 'topic'; match: number }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Where `q` matches `label`: 0 = start, 1 = start of a later word, -1 = no match. */
function matchAt(label: string, q: string): number {
  const l = norm(label);
  if (l.startsWith(q)) return 0;
  return l.split(/[\s\-&.()/]+/).some((w) => w.startsWith(q)) ? 1 : -1;
}

/**
 * Suggestions for what is typed so far: recent searches first, then names that start with it,
 * then names with a word that starts with it (e.g. "tata" → Tata Motors, Tata Steel; "bank" → HDFC Bank).
 */
export function suggest(text: string, companies: SuggestTerm[], recent: string[], max = 7): Suggestion[] {
  const q = norm(text);
  if (!q) return [];
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  const add = (label: string, symbol: string | null, kind: Suggestion['kind'], match: number) => {
    const k = norm(label);
    if (seen.has(k) || k === q) return;
    seen.add(k);
    out.push({ label, symbol, kind, match });
  };
  for (const r of recent) { const m = matchAt(r, q); if (m === 0) add(r, null, 'recent', m); }
  const pool: Suggestion[] = [];
  companies.forEach((c, i) => {
    const m = Math.max(matchAt(c.label, q), c.symbol && norm(c.symbol).startsWith(q) ? 0 : -1);
    if (m >= 0) pool.push({ label: c.label, symbol: c.symbol, kind: 'company', match: m * 10_000 + i });
  });
  TOPIC_TERMS.forEach((t, i) => {
    const m = matchAt(t, q);
    // Topics rank with the busiest companies for an exact start, after them otherwise.
    if (m >= 0) pool.push({ label: t, symbol: null, kind: 'topic', match: m * 10_000 + (m === 0 ? i : 5_000 + i) });
  });
  pool.sort((a, b) => a.match - b.match);
  for (const p of pool) add(p.label, p.symbol, p.kind, p.match);
  return out.slice(0, max);
}
