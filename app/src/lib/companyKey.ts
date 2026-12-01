// Same rules as backend/src/data/companyKey.ts (keep the two in sync).
/**
 * Company names are written in many ways: "Paras Defence", "Paras Defence and Space Technologies Ltd",
 * "IDFC First Bank Limited". Following uses a short key made of the first two meaningful words, so
 * all of those match: "paras defence", "idfc first".
 */
const DROP = new Set(['the', 'of', 'and', 'ltd', 'limited', 'inc', 'corp', 'corporation', 'co', 'company', 'plc', 'pvt', 'private']);

export function companyWords(name: string): string[] {
  const words = name.toLowerCase().replace(/[’']s\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
  const kept = words.filter((w) => !DROP.has(w));
  // "India" is noise after two other words ("State Bank of India"), but part of short names ("Bank of India", "Coal India").
  return kept.length >= 3 ? kept.filter((w, i) => !(w === 'india' && i >= 2)) : kept;
}

export function followKey(name: string): string {
  return companyWords(name).slice(0, 2).join(' ');
}
