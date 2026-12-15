import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseObject } from './safeJson';

/**
 * The card the reader was on in each feed (Top stories, Markets, … per region), kept on the phone,
 * so after a break the app can offer "Continue where you left off".
 */
export interface ReadingPlace { id: string; feedAt: number; at: number }

const KEY = 'fingist.readingPlace.v1';
/** Older places are not offered: after this long the reader wants today's news, not yesterday's spot. */
export const PLACE_MAX_AGE_MS = 18 * 3_600_000;
let places: Record<string, ReadingPlace> | null = null;
let loading: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/**
 * Start of the current visit: app start, or coming back after a break (FeedScreen calls markBreak when it
 * reloads the news after time in the background). Only places saved before this are offered, so reading
 * during this visit never brings the pill back.
 */
let visitStart = Date.now();
/** Places saved before this time were dismissed with ✕ (kept on the phone, for every tab at once). */
const DISMISSED_KEY = 'fingist.readingPlaceDismissed.v1';
let dismissedAt = 0;
const listeners = new Set<() => void>();

export function markBreak(now = Date.now()): void {
  visitStart = now;
}

/** ✕ on the pill: hide it in every tab until the next break. */
export function dismissReadingPlaces(now = Date.now()): void {
  dismissedAt = now;
  AsyncStorage.setItem(DISMISSED_KEY, String(now)).catch(() => {});
  for (const l of listeners) l();
}

/** Called when the pill is dismissed in any tab. */
export function onReadingPlacesDismissed(l: () => void): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

/** Pure rule (tested separately): is this saved place worth offering now? */
export function offerPlace(p: ReadingPlace | undefined, now: number, visit: number, dismissed: number): boolean {
  return !!p && now - p.at < PLACE_MAX_AGE_MS && p.at < visit && p.at > dismissed;
}

function load(): Promise<void> {
  loading ??= Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(DISMISSED_KEY).catch(() => null)])
    .then(([v, d]) => {
      const n = Number(d);
      if (Number.isFinite(n) && n > dismissedAt) dismissedAt = n;
      const o = parseObject<Record<string, ReadingPlace>>(v);
      places = {};
      for (const [k, p] of Object.entries(o)) {
        if (p && typeof p.id === 'string' && typeof p.feedAt === 'number' && typeof p.at === 'number') places[k] = p;
      }
    })
    .catch(() => { places = {}; });
  return loading;
}

export async function getReadingPlace(feed: string, now = Date.now()): Promise<ReadingPlace | null> {
  await load();
  const p = places![feed];
  return offerPlace(p, now, visitStart, dismissedAt) ? p! : null;
}

export function saveReadingPlace(feed: string, place: ReadingPlace): void {
  void load().then(() => {
    places![feed] = place;
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      AsyncStorage.setItem(KEY, JSON.stringify(places)).catch(() => {});
    }, 2000);
  });
}
