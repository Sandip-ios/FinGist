import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { storyReadForRating } from './ratePrompt';
import { parseObject } from './safeJson';

/**
 * Stories the reader has read (stayed on the card a few seconds, or opened the article), kept on the phone
 * for 7 days so cards, search results and saved stories can show "✓ Read".
 */
const KEY = 'fingist.readStories.v1';
const KEEP_MS = 7 * 86_400_000;
const MAX = 2000;
/** Time on a card that counts as reading its summary. */
export const READ_AFTER_MS = 3000;

let read: Record<string, number> = {};
let loaded = false;
let version = 0;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

const emit = () => { version++; for (const l of listeners) l(); };

AsyncStorage.getItem(KEY)
  .then((v) => {
    const now = Date.now();
    const o = parseObject<Record<string, number>>(v);
    // Anything marked before loading finished is kept too.
    for (const [id, t] of Object.entries(o)) if (typeof t === 'number' && now - t < KEEP_MS && !(id in read)) read[id] = t;
  })
  .catch(() => {})
  .finally(() => { loaded = true; emit(); });

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const now = Date.now();
    read = Object.fromEntries(Object.entries(read).filter(([, t]) => now - t < KEEP_MS).sort((a, b) => b[1] - a[1]).slice(0, MAX));
    AsyncStorage.setItem(KEY, JSON.stringify(read)).catch(() => {});
  }, 2000);
}

export function markRead(id: string, now = Date.now()): void {
  if (read[id]) return;
  read[id] = now;
  emit();
  save();
  void storyReadForRating(now);
}

export function readAt(id: string): number | undefined {
  return read[id];
}

/** Re-renders when the read list changes (loaded from the phone, or a story marked read). */
export function useReadVersion(): number {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version, () => version);
}

/** When this story was read, or undefined. Updates live. */
export function useReadAt(id: string): number | undefined {
  useReadVersion();
  return read[id];
}

/** Marks the story read once it has stayed on screen for READ_AFTER_MS. */
export function useMarkReadAfter(id: string | undefined, active = true): void {
  useEffect(() => {
    if (!id || !active) return;
    const t = setTimeout(() => markRead(id), READ_AFTER_MS);
    return () => clearTimeout(t);
  }, [id, active]);
}

export const readListLoaded = () => loaded;

/** Read status as it was when a card first appeared, so the card being read now does not suddenly change. */
export function useReadBefore(id: string): boolean {
  const [shownAt] = useState(() => Date.now());
  const at = useReadAt(id);
  return at !== undefined && at < shownAt;
}
