import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { fetchAppVersion } from './api';
import { config } from './config';
import { updateState, type UpdateState } from './versionRules';

export type { UpdateState };

const DISMISSED_KEY = 'fingist.updateDismissed.v1';

/** Asks the server (at most every 6 hours) whether a newer app version is in the store. */
export function useAppUpdate(): { state: UpdateState; dismiss: () => void } {
  // (The web build is only used for testing; it reads the iOS values.)
  const store = Platform.OS === 'android' ? 'android' : 'ios';
  const q = useQuery({ queryKey: ['appVersion', 1], queryFn: fetchAppVersion, staleTime: 6 * 3_600_000, retry: 1 });
  const [dismissed, setDismissed] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    AsyncStorage.getItem(DISMISSED_KEY).then((v) => setDismissed(v), () => setDismissed(null));
  }, []);
  const v = q.data?.[store];
  const state = v && dismissed !== undefined ? updateState(config.version, v.latest ?? null, v.minimum ?? null, dismissed) : { kind: 'none' as const };
  const dismiss = () => {
    if (state.kind !== 'available') return;
    setDismissed(state.latest);
    AsyncStorage.setItem(DISMISSED_KEY, state.latest).catch(() => {});
  };
  return { state, dismiss };
}
