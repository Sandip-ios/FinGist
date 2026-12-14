import { titleTokens } from '../ingest/dedupe';
import type { Story } from '../types';

/** A story already shown as a card that a new story might belong to. */
export interface GroupHead { id: string; group: string; title: string }
export interface Candidate { ref: string; group: string; title: string }

/** Words too common in market headlines to link two stories on their own. */
const GENERIC = new Set(
  ('stock share market sensex nifty index india indian global world us usa company firm business economy price rate crore lakh rs ₹ ' +
    'billion million bn mn trade trading investor investors sector year week month day quarter q1 q2 q3 q4 fy25 fy26 fy27 ' +
    'rise fall gain jump drop surge slip high low record top amid ahead government govt plan deal').split(' '),
);

/** Words written with a capital inside the headline (names: "IndiGo", "Microsoft", "RBI"), lower-cased and stemmed like titleTokens. */
function nameWords(title: string): Set<string> {
  const out = new Set<string>();
  const words = title.split(/\s+/);
  for (let i = 1; i < words.length; i++) {
    const w = words[i]!.replace(/[^A-Za-z0-9]/g, '');
    if (w.length > 1 && /^[A-Z]/.test(w)) for (const t of titleTokens(w)) out.add(t);
  }
  // First word counts when it is clearly a name (mixed case or all capitals, e.g. "IndiGo", "HDFC").
  const first = (words[0] ?? '').replace(/[^A-Za-z0-9]/g, '');
  if (/^[A-Z][a-z]*[A-Z]/.test(first) || /^[A-Z]{2,}$/.test(first)) for (const t of titleTokens(first)) out.add(t);
  return out;
}

/**
 * For each new story, the few recent cards that share its key words (best first). Only these are shown to
 * the AI, which decides whether the story really is the same story. Cheap: no extra AI call.
 */
export function pickCandidates(stories: Story[], heads: GroupHead[], perStory = 4, maxTotal = 30): Map<string, Candidate[]> {
  const toks = heads.map((h) => [...titleTokens(h.title)].filter((t) => !GENERIC.has(t)));
  const df = new Map<string, number>();
  for (const ts of toks) for (const t of ts) df.set(t, (df.get(t) ?? 0) + 1);
  const refs = new Map<string, string>(); // head id -> ref
  const out = new Map<string, Candidate[]>();
  for (const s of stories) {
    const mine = new Set([...titleTokens(s.title)].filter((t) => !GENERIC.has(t)));
    const names = nameWords(s.title);
    const scored: { i: number; score: number }[] = [];
    toks.forEach((ts, i) => {
      if (heads[i]!.id === s.id) return;
      let score = 0;
      for (const t of ts) if (mine.has(t)) score += names.has(t) ? 2 : (df.get(t) ?? 0) <= 5 ? 1 : 0.5;
      if (score >= 2) scored.push({ i, score });
    });
    scored.sort((a, b) => b.score - a.score);
    const list: Candidate[] = [];
    for (const { i } of scored.slice(0, perStory)) {
      const h = heads[i]!;
      let ref = refs.get(h.id);
      if (!ref) {
        if (refs.size >= maxTotal) continue;
        ref = `r${refs.size + 1}`;
        refs.set(h.id, ref);
      }
      list.push({ ref, group: h.group, title: h.title });
    }
    if (list.length) out.set(s.id, list);
  }
  return out;
}
