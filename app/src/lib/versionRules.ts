/** Version rules with no app imports, so they can be tested with plain Node. */

/** -1, 0 or 1, comparing "1.2.0"-style versions number by number ("1.10" is newer than "1.9"). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

export type UpdateState =
  | { kind: 'none' }
  | { kind: 'available'; latest: string } // newer version in the store; the card can be dismissed
  | { kind: 'required'; minimum: string }; // this version is no longer supported (emergencies only)

/** Pure rule, tested separately: what to show for this version, given the store's latest / minimum. */
export function updateState(current: string, latest: string | null, minimum: string | null, dismissed: string | null): UpdateState {
  if (minimum && compareVersions(current, minimum) < 0) return { kind: 'required', minimum };
  if (latest && compareVersions(current, latest) < 0 && dismissed !== latest) return { kind: 'available', latest };
  return { kind: 'none' };
}

/** Pure rule: the WHATS_NEW entry to show when the app starts, or null. */
export function whatsNewIndex(current: string, last: string | null, tourDone: boolean, versions: string[]): string | null {
  // Fresh install: nothing to compare with (people who updated from 1.1 or older have done the tour but have no saved version).
  if (!last && !tourDone) return null;
  if (last && compareVersions(last, current) >= 0) return null;
  return versions.includes(current) ? current : null;
}
