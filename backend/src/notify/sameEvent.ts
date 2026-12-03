import { generateJson, type GeminiConfig } from '../enrich/gemini';
import { jaccard, titleTokens } from '../ingest/dedupe';

/** An alert that went out, or one about to go out. */
export interface AlertText { title: string; summary: string | null }

/** Look back this far for alerts about the same event. */
export const SAME_EVENT_WINDOW_MS = 48 * 3_600_000;

const firstSentence = (s: string | null) => (s ?? '').split(/(?<=[.!?])\s+/)[0] ?? '';
const eventTokens = (a: AlertText) => titleTokens(`${a.title} ${firstSentence(a.summary)}`);

/**
 * Cheap check for near-copies only: almost the same headline, or almost the same headline + first sentence.
 * Anything less similar goes to the AI check, so a follow-up with new facts is never blocked by word overlap.
 */
export function looksLikeSameEvent(c: AlertText, sent: AlertText[]): boolean {
  const t = titleTokens(c.title);
  const e = eventTokens(c);
  return sent.some((a) => jaccard(t, titleTokens(a.title)) >= 0.6 || jaccard(e, eventTokens(a)) >= 0.55);
}

export const SAME_EVENT_SYSTEM = `You stop a market news app from sending the same alert twice, without ever hiding real news.
You get a NEW story and a numbered list of alerts SENT in the last two days.

same_event = true ONLY if the new story adds no new information to an event a sent alert already reported:
the same news from another publisher or in other words, tributes, profiles, explainers, opinion or background pieces,
and "what it means" / "what happens next" pieces that do not report any new fact.

same_event = false if the new story reports anything new, even about the same company, person or incident:
a new decision, announcement, statement or appointment; new numbers (a share price move, results, amounts, dates);
a market reaction with figures; a next step (approval, filing, closing, launch, cancellation); or a different event.
When in doubt, answer false: a missed alert is worse than an extra one.

Examples, where SENT is "X Ltd announces merger with Y":
- "X and Y merger: what it means for shareholders" (no new fact) -> true
- "X shares jump 8% after merger announcement" (new figure) -> false
- "Regulator approves X-Y merger" (next step) -> false

Return JSON {"same_event": true|false, "matches": <number of the matching sent alert, or null>}.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: { same_event: { type: 'BOOLEAN' }, matches: { type: 'INTEGER', nullable: true } },
  required: ['same_event'],
} as const;

export function sameEventPrompt(c: AlertText, sent: AlertText[]): string {
  const list = sent.slice(0, 25).map((a, i) => `${i + 1}. ${a.title} — ${firstSentence(a.summary)}`).join('\n');
  return `NEW story:\n${c.title} — ${firstSentence(c.summary)}\n\nSENT alerts:\n${list}`;
}

/**
 * Same event as an alert already sent? The cheap word check first, then Gemini for differently worded
 * coverage of the same event. If Gemini is unavailable, only the word check decides.
 */
export async function isSameEvent(
  c: AlertText,
  sent: AlertText[],
  gemini?: GeminiConfig,
  ask: typeof generateJson = generateJson,
): Promise<boolean> {
  if (!sent.length) return false;
  if (looksLikeSameEvent(c, sent)) return true;
  if (!gemini?.apiKey) return false;
  try {
    const out = (await ask({ ...gemini, timeoutMs: 20_000 }, SAME_EVENT_SYSTEM, sameEventPrompt(c, sent), SCHEMA)) as { same_event?: unknown };
    return out?.same_event === true;
  } catch {
    return false;
  }
}
