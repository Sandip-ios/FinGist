import type { Candidate } from '../group/candidates';
import type { Enrichment, Story } from '../types';
import { generateJson, type GeminiConfig } from './gemini';
import { buildUserPrompt, RESPONSE_SCHEMA, SYSTEM_PROMPT } from './prompt';
import { validateEnrichment } from './validate';

export interface EnrichOutcome {
  story: Story;
  enrichment?: Enrichment;
  /** The earlier card's group this story belongs to, if the AI matched one of its candidates. */
  match?: { group: string; newDevelopment: boolean };
  error?: string;
}

/** Reads the AI's grouping answer; only a ref that was offered for this story counts. */
export function readMatch(raw: Record<string, unknown>, offered: Candidate[] | undefined): EnrichOutcome['match'] {
  const ref = typeof raw.same_story_as === 'string' ? raw.same_story_as.trim() : '';
  const c = ref && offered?.find((o) => o.ref === ref);
  return c ? { group: c.group, newDevelopment: raw.new_development === true } : undefined;
}

/** Enriches a batch of stories in ONE model call (saves free-tier daily quota). */
export async function enrichBatch(cfg: GeminiConfig, stories: Story[], earlier: Map<string, Candidate[]> = new Map()): Promise<EnrichOutcome[]> {
  if (stories.length === 0) return [];
  const result = await generateJson(cfg, SYSTEM_PROMPT, buildUserPrompt(stories, earlier), RESPONSE_SCHEMA);
  const rows = Array.isArray(result) ? (result as Record<string, unknown>[]) : [];
  const byId = new Map(rows.filter((r) => r && typeof r.id === 'string').map((r) => [r.id as string, r]));
  return stories.map((story) => {
    const raw = byId.get(story.id);
    if (!raw) return { story, error: 'missing from model output' };
    return { story, enrichment: validateEnrichment(story, raw), match: readMatch(raw, earlier.get(story.id)) };
  });
}
