import { generateJson, type GeminiConfig } from '../enrich/gemini';
import { jaccard, titleTokens } from '../ingest/dedupe';

/** An alert that went out, or one about to go out. */
export interface AlertText { title: string; summary: string | null }

/** Look back this far for alerts about the same event. */
export const SAME_EVENT_WINDOW_MS = 48 * 3_600_000;

const firstSentence = (s: string | null) => (s ?? '').split(/(?<=[.!?])\s+/)[0] ?? '';
const twoSentences = (s: string | null) => (s ?? '').split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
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
Compare what the NEW story reports with what the SENT alerts already reported.

same_event = true if the new story adds no new development:
- the same news from another publisher or in other words;
- tributes, profiles, explainers, opinion, background, "what it means" / "what happens next" pieces;
- the same development described with different figures (e.g. a share fall given as a percentage in one alert and as
  market value lost in another, or a deal size quoted differently).

same_event = false if the new story reports a development the sent alerts do not have, even about the same company,
person or incident: a new decision, announcement, statement, appointment, approval, filing, lawsuit or cancellation;
new results; or the FIRST report of the market reaction to an event (e.g. "shares fall 8%" after an alert about the
event itself). Later reports of that same reaction are repeats.
When in doubt, answer false: a missed alert is worse than an extra one.

Examples, where SENT is "X Ltd announces merger with Y":
- "X and Y merger: what it means for shareholders" -> true (no new development)
- "X shares jump 8% after merger announcement" -> false (first market reaction)
- then, with that also SENT: "X adds $20 billion in market value on merger news" -> true (same reaction, other figure)
- "Regulator approves X-Y merger" -> false (next step)

Return JSON {"same_event": true|false, "matches": <number of the matching sent alert, or null>}.`;

const SCHEMA = {
  type: 'OBJECT',
  properties: { same_event: { type: 'BOOLEAN' }, matches: { type: 'INTEGER', nullable: true } },
  required: ['same_event'],
} as const;

export function sameEventPrompt(c: AlertText, sent: AlertText[]): string {
  const list = sent.slice(0, 25).map((a, i) => `${i + 1}. ${a.title} — ${twoSentences(a.summary)}`).join('\n');
  return `NEW story:\n${c.title} — ${twoSentences(c.summary)}\n\nSENT alerts:\n${list}`;
}

export type SameEventAnswer = 'same' | 'new' | 'unknown';

/**
 * Same event as an alert already sent? The cheap word check first, then Gemini for differently worded
 * coverage. 'unknown' when Gemini could not answer (error, limit, timeout): callers wait and retry.
 */
export async function checkSameEvent(
  c: AlertText,
  sent: AlertText[],
  gemini?: GeminiConfig,
  ask: typeof generateJson = generateJson,
): Promise<SameEventAnswer> {
  if (!sent.length) return 'new';
  if (looksLikeSameEvent(c, sent)) return 'same';
  if (!gemini?.apiKey) return 'unknown';
  try {
    const out = (await ask({ ...gemini, timeoutMs: 20_000 }, SAME_EVENT_SYSTEM, sameEventPrompt(c, sent), SCHEMA)) as { same_event?: unknown };
    return out?.same_event === true ? 'same' : out?.same_event === false ? 'new' : 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Yes/no version: an unknown answer counts as "not the same", so nothing is ever held back for good. */
export async function isSameEvent(c: AlertText, sent: AlertText[], gemini?: GeminiConfig, ask: typeof generateJson = generateJson): Promise<boolean> {
  return (await checkSameEvent(c, sent, gemini, ask)) === 'same';
}
