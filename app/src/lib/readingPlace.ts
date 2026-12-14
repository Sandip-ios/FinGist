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

function load(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((v) => {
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
  return p && now - p.at < PLACE_MAX_AGE_MS ? p : null;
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
