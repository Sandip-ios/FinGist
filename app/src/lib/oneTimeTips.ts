import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

/** Small "New:" tips shown once per phone (e.g. the first grouped card after updating to 1.1). */
const KEY = 'fingist.tipsSeen.v1';
let seen: Set<string> | null = null;
const listeners = new Set<() => void>();
let version = 0;
const emit = () => { version++; for (const l of listeners) l(); };

AsyncStorage.getItem(KEY)
  .then((v) => {
    let list: unknown = [];
    try { list = v ? JSON.parse(v) : []; } catch { list = []; }
    seen = new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []);
  })
  .catch(() => { seen = new Set(); })
  .finally(emit);

export function markTipSeen(id: string): void {
  if (!seen || seen.has(id)) return;
  seen.add(id);
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify([...seen])).catch(() => {});
}

/** True while this tip should show: storage loaded and the tip not seen yet. */
export function useTipUnseen(id: string): boolean {
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version, () => version);
  return seen !== null && !seen.has(id);
}

/** Marks the tip seen once it has been on screen and then goes away (card swiped, list opened, …). */
export function useSeenWhenHidden(id: string, shown: boolean): void {
  useEffect(() => {
    if (!shown) return;
    return () => markTipSeen(id);
  }, [id, shown]);
}
