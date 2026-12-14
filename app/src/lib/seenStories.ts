import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseObject } from './safeJson';

/**
 * When the reader last saw each story group, kept on the phone, so headlines added since then can be marked NEW.
 * Small (most recent 300 groups) and saved at most every few seconds.
 */
const KEY = 'fingist.seenStories.v1';
const MAX = 300;
let seen: Record<string, number> | null = null;
let loading: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function load(): Promise<void> {
  loading ??= AsyncStorage.getItem(KEY)
    .then((v) => {
      const o = parseObject<Record<string, number>>(v);
      seen = Object.fromEntries(Object.entries(o).filter(([, t]) => typeof t === 'number')) as Record<string, number>;
    })
    .catch(() => { seen = {}; });
  return loading;
}

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (!seen) return;
    const entries = Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, MAX);
    seen = Object.fromEntries(entries);
    AsyncStorage.setItem(KEY, JSON.stringify(seen)).catch(() => {});
  }, 3000);
}

/** Returns when this group was last seen (undefined: never), and records that it is seen now. */
export async function markSeen(group: string, now = Date.now()): Promise<number | undefined> {
  await load();
  const before = seen![group];
  seen![group] = now;
  save();
  return before;
}
