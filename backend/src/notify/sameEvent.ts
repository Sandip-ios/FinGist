import { generateJson, type GeminiConfig } from '../enrich/gemini';
import { jaccard, titleTokens } from '../ingest/dedupe';

/** An alert that went out, or one about to go out. */
export interface AlertText { title: string; summary: string | null }

/** Look back this far for alerts about the same event. */
export const SAME_EVENT_WINDOW_MS = 48 * 3_600_000;

const firstSentence = (s: string | null) => (s ?? '').split(/(?<=[.!?])\s+/)[0] ?? '';
const eventTokens = (a: AlertText) => titleTokens(`${a.title} ${firstSentence(a.summary)}`);

/** Cheap check: nearly the same headline, or the same words in headline + first summary sentence. */
export function looksLikeSameEvent(c: AlertText, sent: AlertText[]): boolean {
  const t = titleTokens(c.title);
  const e = eventTokens(c);
  return sent.some((a) => jaccard(t, titleTokens(a.title)) >= 0.35 || jaccard(e, eventTokens(a)) >= 0.3);
}

export const SAME_EVENT_SYSTEM = `You stop a market news app from sending the same alert twice.
You get a NEW story and a numbered list of alerts SENT in the last two days.
same_event = true when the new story is about an event already covered by a sent alert, even if the wording or publisher differs,
including follow-ups, reactions, tributes, explainers or "what happens next" pieces about that same event
(for example: several stories about one person's death, one deal, one rate decision or one results announcement).
same_event = false when the new story reports a genuinely new development: a different event, a new decision, new figures,
or a clearly later stage (for example a deal being approved after it was announced).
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
