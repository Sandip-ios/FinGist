import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { followKey } from './companyKey';
import { parseList } from './safeJson';

const KEY = 'fingist.follows.v1';
export const MAX_FOLLOWS = 50;

export interface FollowedCompany { name: string; symbol: string | null }

interface Follows {
  list: FollowedCompany[];
  loaded: boolean;
  isFollowing: (name: string) => boolean;
  /** Follow or unfollow; returns true when now following. */
  toggle: (c: FollowedCompany) => boolean;
  remove: (name: string) => void;
}

const Ctx = createContext<Follows | null>(null);
const key = (name: string) => followKey(name) || name.trim().toLowerCase();

/** Companies the person follows, kept on the phone (and sent with the alert settings so the server can alert them). */
export function FollowsProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<FollowedCompany[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setList(parseList<FollowedCompany>(v).filter((c) => c && typeof c.name === 'string')))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(list)).catch(() => {});
  }, [list, loaded]);

  const isFollowing = useCallback((name: string) => list.some((c) => key(c.name) === key(name)), [list]);

  const toggle = useCallback((c: FollowedCompany) => {
    const following = list.some((x) => key(x.name) === key(c.name));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setList((prev) => (following ? prev.filter((x) => key(x.name) !== key(c.name)) : [c, ...prev].slice(0, MAX_FOLLOWS)));
    return !following;
  }, [list]);

  const remove = useCallback((name: string) => setList((prev) => prev.filter((x) => key(x.name) !== key(name))), []);

  const value = useMemo(() => ({ list, loaded, isFollowing, toggle, remove }), [list, loaded, isFollowing, toggle, remove]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFollows(): Follows {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFollows must be used inside FollowsProvider');
  return v;
}
