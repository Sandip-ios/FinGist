/**
 * India / Global filter, shared by the home feed and the news alerts so they always agree.
 * A story belongs to a region if its source is from there, or the AI says it matters there ("both" = both).
 */
export type RegionChoice = 'all' | 'india' | 'global';

export interface RegionTagged { region: string; region_impact: string | null }

export function inRegion(choice: string, s: RegionTagged): boolean {
  if (choice !== 'india' && choice !== 'global') return true;
  return s.region === choice || s.region_impact === choice || s.region_impact === 'both';
}

/** The same rule as SQL, for a bound parameter like `?1` (or a quoted literal). */
export const regionSql = (param: string, prefix = '') =>
  `(${prefix}region = ${param} OR ${prefix}region_impact = ${param} OR ${prefix}region_impact = 'both')`;
