import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { whatsNewIndex } from './versionRules';
import { config } from './config';

export interface WhatsNewItem { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }

/**
 * Shown once after updating to the version named here (not on a fresh install; the tour covers that).
 * Add an entry for each release with something worth telling; versions without one show nothing.
 */
export const WHATS_NEW: Record<string, WhatsNewItem[]> = {
  '1.3.0': [
    { icon: 'tablet-landscape-outline', title: 'Made for tablets', text: 'A clean reading layout on tablets, in portrait and landscape.' },
    { icon: 'text-outline', title: 'Easier to read with large text', text: 'Stories now fit properly when your phone uses a larger text size.' },
    { icon: 'sparkles-outline', title: 'Smoother reading', text: 'Smoother pull to refresh, and "Continue where you left off" gets out of the way when you read new stories.' },
  ],
  '1.2.0': [
    { icon: 'arrow-up-circle-outline', title: 'Back to the latest in one tap', text: 'Tap the tab you are on, or the FinGist logo, to jump to the newest story and check for new news.' },
    { icon: 'notifications-outline', title: 'Update reminders', text: 'A small card tells you when a new version of FinGist is ready in the store.' },
  ],
};

const LAST_KEY = 'fingist.lastVersion.v1';
const TOUR_DONE_KEY = 'fingist.tourDone.v1';

/** The "What's new" items to show once after an update, and a function to mark them seen. */
export function useWhatsNew(): { items: WhatsNewItem[]; done: () => void } {
  const [items, setItems] = useState<WhatsNewItem[]>([]);
  useEffect(() => {
    let live = true;
    Promise.all([AsyncStorage.getItem(LAST_KEY), AsyncStorage.getItem(TOUR_DONE_KEY)])
      .then(([last, tour]) => {
        const key = whatsNewIndex(config.version, last, tour === '1', Object.keys(WHATS_NEW));
        const show = key ? WHATS_NEW[key] ?? [] : [];
        if (!live) return;
        if (show.length) setItems(show);
        else if (last !== config.version) AsyncStorage.setItem(LAST_KEY, config.version).catch(() => {});
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  const done = useCallback(() => {
    setItems([]);
    AsyncStorage.setItem(LAST_KEY, config.version).catch(() => {});
  }, []);
  return { items, done };
}
