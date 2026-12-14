import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { parseObject } from './safeJson';

/**
 * Asks for an App Store / Play Store rating with the system's own popup, only from people who clearly use the app:
 * on at least 5 different days and after reading 15+ stories, at a calm moment (just after finishing a story),
 * at most 3 times, at least 4 months apart. Apple and Google also limit how often the popup really appears.
 */
const KEY = 'fingist.ratePrompt.v1';
const MIN_DAYS = 5;
const MIN_READS = 15;
const GAP_MS = 120 * 86_400_000;
const MAX_ASKS = 3;

interface State { days: string[]; reads: number; asks: number; lastAsk: number }
let state: State | null = null;
let loading: Promise<void> | null = null;
let askedThisSession = false;

function load(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((v) => {
      const o = parseObject<State>(v);
      state = {
        days: Array.isArray(o.days) ? o.days.filter((d) => typeof d === 'string').slice(-10) : [],
        reads: typeof o.reads === 'number' ? o.reads : 0,
        asks: typeof o.asks === 'number' ? o.asks : 0,
        lastAsk: typeof o.lastAsk === 'number' ? o.lastAsk : 0,
      };
    })
    .catch(() => { state = { days: [], reads: 0, asks: 0, lastAsk: 0 }; });
  return loading;
}

const save = () => { if (state) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}); };
/** The phone's local date (an Indian user's day starts at midnight IST, not UTC). */
const today = (now: number) => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** Call when the app opens or comes back: counts the different days the app is used. */
export async function noteActiveDay(now = Date.now()): Promise<void> {
  await load();
  const d = today(now);
  if (!state!.days.includes(d)) { state!.days = [...state!.days, d].slice(-10); save(); }
}

/** Call when a story has been read: counts reads and, if the person qualifies, shows the rating popup. */
export async function storyReadForRating(now = Date.now()): Promise<void> {
  await load();
  const s = state!;
  s.reads++;
  const due = !askedThisSession && s.days.length >= MIN_DAYS && s.reads >= MIN_READS && s.asks < MAX_ASKS && now - s.lastAsk >= GAP_MS;
  if (!due) { if (s.reads % 5 === 0) save(); return; }
  askedThisSession = true;
  try {
    if (!(await StoreReview.hasAction()) || !(await StoreReview.isAvailableAsync())) { save(); return; }
    // Let the swipe finish before the popup appears.
    await new Promise((r) => setTimeout(r, 800));
    await StoreReview.requestReview();
    s.asks++;
    s.lastAsk = now;
  } catch {
    // Never let the rating popup cause a problem for the reader.
  }
  save();
}

/** For tests: whether a person with this history would be asked now. */
export function wouldAsk(s: State, now: number): boolean {
  return s.days.length >= MIN_DAYS && s.reads >= MIN_READS && s.asks < MAX_ASKS && now - s.lastAsk >= GAP_MS;
}
