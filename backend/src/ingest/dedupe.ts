/**
 * Near-duplicate headline detection. Different outlets report the same event
 * with different wording; Jaccard similarity over meaningful word sets catches
 * most of those while keeping genuinely different stories apart.
 */
const STOP = new Set(
  ('a an the and or of in on at to for from by with as is are was were be been its it this that these those after before over under ' +
    'amid vs via into up down out about than will may can could would should has have had says said say new news today live updates ' +
    'update check here what why how know all top latest key big report reports per cent percent').split(' '),
);

export function titleTokens(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .replace(/[^a-z0-9.%₹$ ]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
  return new Set(words);
}

function stem(w: string): string {
  // Light plural folding only ("shares" -> "share", "gains" -> "gain").
  if (/^\d/.test(w) || w.length <= 3 || w.endsWith('ss')) return w;
  return w.endsWith('s') ? w.slice(0, -1) : w;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

export const DUPLICATE_THRESHOLD = 0.6;

export function isNearDuplicate(tokens: Set<string>, existing: Iterable<Set<string>>, threshold = DUPLICATE_THRESHOLD): boolean {
  if (tokens.size < 3) return false; // too short to judge safely
  for (const e of existing) if (jaccard(tokens, e) >= threshold) return true;
  return false;
}

/** Removes near-duplicates within a list, keeping the first (caller sorts by preference). */
export function dedupeList<T>(items: T[], titleOf: (t: T) => string, existing: Set<string>[] = []): { kept: T[]; dropped: T[] } {
  const seen = [...existing];
  const kept: T[] = [];
  const dropped: T[] = [];
  for (const it of items) {
    const tok = titleTokens(titleOf(it));
    if (isNearDuplicate(tok, seen)) dropped.push(it);
    else {
      kept.push(it);
      seen.push(tok);
    }
  }
  return { kept, dropped };
}

/**
 * Numbers in a headline, including single digits ("December 9", "Q3", "1.27%"), as a comparable key.
 * Daily notices and live blogs repeat the same words with a new date or figure ("Money Market Operations as on
 * December 13"): those are new information, not copies.
 */
export function numberKey(title: string): string {
  return [...new Set(title.match(/\d+(?:[.,]\d+)*/g)?.map((n) => n.replace(/,/g, '')) ?? [])].sort().join('|');
}

/** The first existing title this one nearly copies (same words AND same numbers), or undefined. */
export function nearDuplicateOf<R>(tokens: Set<string>, existing: { tokens: Set<string>; ref: R; nums?: string }[], threshold = DUPLICATE_THRESHOLD, nums?: string): R | undefined {
  if (tokens.size < 3) return undefined;
  for (const e of existing) {
    if (nums !== undefined && e.nums !== undefined && nums !== e.nums) continue;
    if (jaccard(tokens, e.tokens) >= threshold) return e.ref;
  }
  return undefined;
}

/**
 * Splits new items into stories to summarize and near-copies of a story we already have (or of an earlier
 * item in this list). Near-copies are kept, not dropped, so they can be listed under that story's card.
 */
export function splitNearCopies<T, R>(
  items: T[],
  titleOf: (t: T) => string,
  existing: { tokens: Set<string>; ref: R; nums?: string }[],
  refOf: (t: T) => R,
): { kept: T[]; copies: { item: T; of: R }[] } {
  const seen = [...existing];
  const kept: T[] = [];
  const copies: { item: T; of: R }[] = [];
  for (const it of items) {
    const title = titleOf(it);
    const tokens = titleTokens(title);
    const nums = numberKey(title);
    const of = nearDuplicateOf(tokens, seen, DUPLICATE_THRESHOLD, nums);
    if (of !== undefined) copies.push({ item: it, of });
    else {
      kept.push(it);
      seen.push({ tokens, ref: refOf(it), nums });
    }
  }
  return { kept, copies };
}
