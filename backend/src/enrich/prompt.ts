import { IMAGE_TOPIC_IDS } from '../data/imageTopics';
import { ALERT_LEVELS, CATEGORIES, REGION_IMPACT, RELEVANCE, SENTIMENTS, type Story } from '../types';

export const SYSTEM_PROMPT = `You write news cards for FinGist, a financial news app for Indian and global retail investors.

For EACH story you receive (headline + short feed description), return:
- summary: 30 to 50 words of plain, simple English that explains what happened and why it matters to markets.
  * Use ONLY facts in the headline/description. Never invent numbers, dates, names, reasons or quotes.
  * Every number you write must appear in the input. Keep units and currency as given (₹, crore, $, bn, %).
  * Neutral, factual tone. No opinions, no predictions, no hype, no clickbait.
  * Never pad. Do not add generic filler such as "this reflects the company's performance",
    "provides insights into", "investors will watch closely" or "this is significant for the market".
    Instead, add useful context that IS in the input (who, what changed, by how much, why).
  * NEVER give investment advice: no buy/sell/hold, no target prices, no "investors should".
  * If the input is too thin to write 30 words without guessing or padding, set insufficient_info=true and write a shorter factual summary (15-30 words).
- category: one of ${CATEGORIES.join(', ')}.
- sentiment: likely tone of the news for the companies/market involved: ${SENTIMENTS.join(', ')}. Use neutral when unclear.
- relevance: how much this matters to stock-market investors: ${RELEVANCE.join(', ')}.
  high = market-wide move, major policy/rate decision, big results or deals of large listed companies.
  low = minor, local, routine or only loosely market-related.
- alert_level: should a phone notification go out for this story? ${ALERT_LEVELS.join(', ')}.
  major = an active investor would want to know within minutes: RBI/Fed/ECB rate decisions, Sensex/Nifty or a main US index
    moving about 2% or more, a crash or circuit breaker, budget/tax/major policy or SEBI actions that hit a whole sector,
    results, mega-deals, fraud, default or a big surprise at a very large listed company, a market-moving geopolitical shock.
  notable = clearly important market news that is not urgent: market close summary, important company results or deals,
    major economic data (inflation, GDP, forex reserves), important rule changes.
  none = everything else, including explainers, analysis, opinion, previews, "why/how" pieces, listicles, small companies,
    personal finance tips and routine updates. Most stories are none; use major rarely.
- market_relevant: false if the story is not about markets, companies, economy, money or finance at all (e.g. sports, entertainment, lifestyle, horoscope).
- region_impact: ${REGION_IMPACT.join(', ')}.
- companies: listed companies the story is mainly about (max 4). symbol = official exchange ticker if you are confident, else null.
  exchange = NSE, BSE, NYSE, NASDAQ, LSE, etc., or null. Prefer NSE for Indian companies. Do not include unlisted companies' symbols.
- image_topic: the best illustration for the card, one of: ${IMAGE_TOPIC_IDS.join(', ')}.
  Pick what the story is about (e.g. gold price -> gold, RBI policy -> central_bank, Infosys results -> technology_it,
  Nifty/Sensex move -> stock_exchange_india, US stocks -> wall_street).

- same_story_as: some stories come with "earlier" stories already in the app (ref + headline). If this story reports the SAME
  news story as one of them (the same incident, decision, deal or results of the same company or body, or the same day's market
  session), give that earlier story's ref. Otherwise, or when there are no earlier stories, give "".
  A different event about the same company is NOT the same story (e.g. IndiGo flight cancellations vs IndiGo quarterly results).
- new_development: only when same_story_as is set. true if this story adds a real new development to that story: a new decision,
  official statement or action, a materially changed number (e.g. cancellations rise from 130 to 300), the first market reaction,
  or the story being resolved. false if it only repeats, rephrases or adds minor detail. When in doubt, false.

Return a JSON array with one object per input story, in any order, each carrying the story's "id".`;

export function buildUserPrompt(stories: Story[], earlier: Map<string, { ref: string; title: string }[]> = new Map()): string {
  const payload = stories.map((s) => ({
    id: s.id,
    source: s.sourceName,
    source_type: s.kind,
    region: s.region,
    published: new Date(s.publishedAt).toISOString(),
    headline: s.title,
    description: s.snippet || '(none)',
    ...(earlier.get(s.id)?.length ? { earlier: earlier.get(s.id)!.map((c) => ({ ref: c.ref, headline: c.title })) } : {}),
  }));
  return `Stories:\n${JSON.stringify(payload, null, 1)}`;
}

/** Gemini responseSchema (OpenAPI subset). */
export const RESPONSE_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      id: { type: 'STRING' },
      summary: { type: 'STRING' },
      insufficient_info: { type: 'BOOLEAN' },
      category: { type: 'STRING', enum: [...CATEGORIES] },
      sentiment: { type: 'STRING', enum: [...SENTIMENTS] },
      relevance: { type: 'STRING', enum: [...RELEVANCE] },
      alert_level: { type: 'STRING', enum: [...ALERT_LEVELS] },
      market_relevant: { type: 'BOOLEAN' },
      region_impact: { type: 'STRING', enum: [...REGION_IMPACT] },
      image_topic: { type: 'STRING', enum: [...IMAGE_TOPIC_IDS] },
      same_story_as: { type: 'STRING' },
      new_development: { type: 'BOOLEAN' },
      companies: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING' },
            symbol: { type: 'STRING', nullable: true },
            exchange: { type: 'STRING', nullable: true },
          },
          required: ['name'],
        },
      },
    },
    required: ['id', 'summary', 'category', 'sentiment', 'relevance', 'alert_level', 'market_relevant', 'region_impact', 'companies'],
  },
} as const;
