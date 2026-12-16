import { generateJson, type GeminiConfig } from '../enrich/gemini';
import { numbersIn } from '../enrich/validate';
import { closingOnly, type DigestKind, type DigestStory } from './digest';

/**
 * Compact "numbers" alerts for the market open / close notes, in the style
 *   📈 Market open · Nifty 50 ▲0.49% | Sensex ▲0.42%
 *   Bharat Electronics ▲1.76%
 *   UltraTech Cement ▼0.61%
 * Every figure must appear in the news stories FinGist already shows (no live market data is used).
 */
export type NumbersKind = Extract<DigestKind, 'market_open' | 'evening' | 'us_open'>;
export const NUMBERS_KINDS: NumbersKind[] = ['market_open', 'evening', 'us_open'];

export const NUMBERS_TITLES: Record<NumbersKind, string> = {
  market_open: '📈 Market open',
  evening: '🌆 Market close',
  us_open: '🇺🇸 Wall Street',
};

/** Index names allowed per note, with the label shown. */
const INDICES: Record<NumbersKind, Record<string, string>> = {
  market_open: { sensex: 'Sensex', 'nifty 50': 'Nifty 50', nifty: 'Nifty 50', 'bank nifty': 'Bank Nifty', 'nifty bank': 'Bank Nifty' },
  evening: { sensex: 'Sensex', 'nifty 50': 'Nifty 50', nifty: 'Nifty 50', 'bank nifty': 'Bank Nifty', 'nifty bank': 'Bank Nifty' },
  us_open: { dow: 'Dow', 'dow jones': 'Dow', 's&p 500': 'S&P 500', 's&p': 'S&P 500', nasdaq: 'Nasdaq' },
};

export interface Move { name: string; direction: 'up' | 'down' | 'flat'; value: number; unit: 'percent' | 'points' }
export interface MarketNumbers { indices: Move[]; movers: Move[] }

export const NUMBERS_SYSTEM = `You extract market figures from news stories for a short push notification.
Use ONLY figures written in the stories. Never calculate, round differently, estimate or guess.
- indices: how the main indices moved (name, direction up/down/flat, value, unit "percent" or "points"). Prefer percent when both are given.
- movers: up to 2 individual stocks with a reported percent move, ideally the top gainer and the top loser (company name without "Ltd").
Leave a list empty if the stories do not state the figures. Return JSON {"indices": [...], "movers": [...]}.`;

const MOVE = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    direction: { type: 'STRING', enum: ['up', 'down', 'flat'] },
    value: { type: 'NUMBER' },
    unit: { type: 'STRING', enum: ['percent', 'points'] },
  },
  required: ['name', 'direction', 'value', 'unit'],
} as const;
export const NUMBERS_SCHEMA = {
  type: 'OBJECT',
  properties: { indices: { type: 'ARRAY', items: MOVE }, movers: { type: 'ARRAY', items: MOVE } },
  required: ['indices', 'movers'],
} as const;

export function numbersPrompt(kind: NumbersKind, stories: DigestStory[]): string {
  const what = {
    market_open: 'How the Indian market (Sensex, Nifty 50, Bank Nifty) opened today, and the biggest stock movers. Ignore figures about how markets closed in an earlier session.',
    evening: 'How the Indian market (Sensex, Nifty 50, Bank Nifty) closed today, and the biggest stock movers.',
    us_open: 'How US stocks (Dow Jones, S&P 500, Nasdaq) opened today, and the biggest stock movers.',
  }[kind];
  return `${what}\n\nStories:\n${JSON.stringify(stories.map((s) => ({ headline: s.title, summary: s.summary })), null, 1)}`;
}

const UP = /\b(rose|rise|rises|rising|gain|gains|gained|jump|jumps|jumped|climb|climbs|climbed|advance|advances|advanced|higher|up|surge|surged|rall(y|ied|ies)|added|soar(ed|s)?)\b/i;
const DOWN = /\b(fell|fall|falls|falling|decline|declines|declined|drop|drops|dropped|slip|slips|slipped|lower|down|lost|loses|shed|sheds|tumble|tumbled|plunge|plunged|slide|slid|sank|crash(ed)?)\b/i;

/** Direction stated next to this figure in the stories: 'up', 'down', or null if unclear. */
function statedDirection(text: string, value: number): 'up' | 'down' | null {
  const v = String(value).replace('.', '\\.');
  const hits = text.split(/(?<=[.!?;])\s+|,\s+(?=\D)/).filter((s) => new RegExp(`(^|[^\\d.])${v}(?![\\d])`).test(s.replace(/,(?=\d{3})/g, '')));
  const up = hits.some((s) => UP.test(s) && !DOWN.test(s));
  const down = hits.some((s) => DOWN.test(s) && !UP.test(s));
  return up && !down ? 'up' : down && !up ? 'down' : null;
}

const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/\b(ltd|limited|inc|corp|corporation|plc)\.?$/i, '').trim();

/** True when every sentence with this figure talks only about a close (used to keep yesterday's close out of the open alert). */
function onlyInClosingSentences(stories: DigestStory[], value: number): boolean {
  const text = stories.map((s) => `${s.title}. ${s.summary}`).join(' ');
  const v = String(value).replace('.', '\\.');
  const hits = text.split(/(?<=[.!?;])\s+/).filter((s) => new RegExp(`(^|[^\\d.])${v}(?![\\d])`).test(s.replace(/,(?=\d{3})/g, '')));
  return hits.length > 0 && hits.every(closingOnly);
}

/** Keeps only figures that appear in the stories, for names the stories mention. Needs at least one index. */
export function validateNumbers(raw: unknown, stories: DigestStory[], kind: NumbersKind): MarketNumbers | null {
  const out = raw as { indices?: unknown; movers?: unknown } | null;
  if (!out) return null;
  const text = stories.map((s) => `${s.title} ${s.summary}`).join(' ');
  const lower = text.toLowerCase();
  const figures = numbersIn(text);
  const ok = (m: unknown): m is Move => {
    const x = m as Move;
    return !!x && typeof x.name === 'string' && ['up', 'down', 'flat'].includes(x.direction) && Number.isFinite(x.value) && x.value >= 0
      && (x.unit === 'percent' || x.unit === 'points') && figures.has(String(x.value)) && (x.unit !== 'percent' || x.value < 25)
      && (() => { const d = statedDirection(text, x.value); return !d || x.direction === d; })()
      && (kind !== 'market_open' || !onlyInClosingSentences(stories, x.value));
  };
  const seen = new Set<string>();
  const indices = (Array.isArray(out.indices) ? out.indices : []).filter(ok).flatMap((m) => {
    const label = INDICES[kind][clean(m.name).toLowerCase()];
    if (!label || seen.has(label) || !lower.includes(clean(m.name).toLowerCase().split(' ')[0]!)) return [];
    seen.add(label);
    return [{ ...m, name: label }];
  }).slice(0, 2);
  const movers = (Array.isArray(out.movers) ? out.movers : []).filter(ok).flatMap((m) => {
    const name = clean(m.name);
    if (m.unit !== 'percent' || name.length < 2 || name.length > 40) return [];
    if (!lower.includes(name.toLowerCase().split(' ')[0]!)) return [];
    if (Object.values(INDICES[kind]).some((l) => l.toLowerCase() === name.toLowerCase())) return [];
    return [{ ...m, name }];
  }).slice(0, 2);
  return indices.length ? { indices, movers } : null;
}

const arrow = (d: Move['direction']) => (d === 'up' ? '▲' : d === 'down' ? '▼' : '•');
export const formatMove = (m: Move) => `${m.name} ${arrow(m.direction)}${m.value}${m.unit === 'percent' ? '%' : ' pts'}`;

/** Title and body of the numbers alert. Without movers the body is the short note written as before. */
export function numbersMessage(kind: NumbersKind, n: MarketNumbers, fallbackBody: string): { title: string; body: string } {
  return {
    title: `${NUMBERS_TITLES[kind]} · ${n.indices.map(formatMove).join(' | ')}`,
    body: n.movers.length ? n.movers.map(formatMove).join('\n') : fallbackBody,
  };
}

export async function composeNumbers(gemini: GeminiConfig, kind: NumbersKind, stories: DigestStory[], ask: typeof generateJson = generateJson): Promise<MarketNumbers | null> {
  try {
    return validateNumbers(await ask(gemini, NUMBERS_SYSTEM, numbersPrompt(kind, stories), NUMBERS_SCHEMA), stories, kind);
  } catch {
    return null;
  }
}
