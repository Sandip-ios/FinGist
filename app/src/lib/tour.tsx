import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { HostInstance } from 'react-native';
import { markTipSeen } from './oneTimeTips';

type View = HostInstance;

const KEY = 'fingist.tourDone.v1';

export type TourTargetId = 'tabs' | 'following' | 'region' | 'card' | 'readMore' | 'actions' | 'cardActions' | 'search' | 'saved' | 'searchSaved' | 'menu';

export interface TourStep {
  target: TourTargetId;
  title: string;
  text: string;
  /** Extra space around the highlighted area. */
  pad?: number;
  radius?: number;
}

export const TOUR_STEPS: TourStep[] = [
  { target: 'tabs', title: 'Pick a topic', text: 'Tap a category, or swipe the news left and right to move between Top stories, Markets, Stocks, Earnings and more.', pad: 4, radius: 12 },
  { target: 'region', title: 'India, Global or both', text: 'Choose which markets you want to follow. You can change it any time.', pad: 6, radius: 20 },
  { target: 'card', title: 'One story, one card', text: 'Read the headline and a 60-word summary. When several publishers report the same news, their headlines are listed under More on this story. Swipe up for the next story; on the first card, pull down to refresh.', pad: 0, radius: 26 },
  { target: 'cardActions', title: 'Read, save or share', text: 'Open the full article from the publisher, bookmark it for later, or share it with friends.', pad: 6, radius: 30 },
  { target: 'following', title: '⭐ Follow your companies', text: 'Search for a company like Tata Motors or IDFC First Bank and tap ☆ Follow. Its news gets its own ⭐ Following tab, and you get an alert when something happens to it.', pad: 4, radius: 12 },
  { target: 'searchSaved', title: 'Search & saved', text: "Find news on any company or topic, see what's trending, and open your saved stories.", pad: 8, radius: 22 },
  { target: 'menu', title: 'Notifications and more', text: 'Pick your alerts (morning mood, market open, evening wrap, breaking news) and manage the companies you follow.', pad: 8, radius: 22 },
];

interface Tour {
  active: boolean;
  step: number;
  /** Components call this with their ref so the tour can find them on screen. */
  register: (id: TourTargetId, ref: View | null) => void;
  target: (id: TourTargetId) => View | null;
  startIfFirstTime: () => void;
  /** The first-launch tour waits until this is called (after the notification question). */
  allowFirstRun: () => void;
  start: () => void;
  next: () => void;
  finish: () => void;
}

const Ctx = createContext<Tour | null>(null);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const refs = useRef(new Map<TourTargetId, View | null>());
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const checked = useRef(false);
  const gate = useRef<{ promise: Promise<void>; open: () => void } | null>(null);
  if (!gate.current) {
    let open: () => void = () => {};
    const promise = new Promise<void>((r) => { open = r; });
    gate.current = { promise, open };
  }
  const allowFirstRun = useCallback(() => gate.current?.open(), []);

  const register = useCallback((id: TourTargetId, ref: View | null) => { if (ref) refs.current.set(id, ref); }, []);
  const target = useCallback((id: TourTargetId) => refs.current.get(id) ?? null, []);
  const start = useCallback(() => { setStep(0); setActive(true); }, []);
  // The tour already covers "More on this story", so the one-time grouping tip is not needed after it.
  const finish = useCallback(() => { setActive(false); markTipSeen('grouping'); AsyncStorage.setItem(KEY, '1').catch(() => {}); }, []);
  const next = useCallback(() => setStep((s) => { if (s + 1 >= TOUR_STEPS.length) { finish(); return s; } return s + 1; }), [finish]);
  const startIfFirstTime = useCallback(() => {
    if (checked.current) return;
    checked.current = true;
    // Wait until the intro has finished and the notification question was answered.
    Promise.all([AsyncStorage.getItem(KEY), gate.current!.promise])
      .then(([v]) => { if (!v) setTimeout(start, 500); })
      .catch(() => {});
  }, [start]);

  const value = useMemo<Tour>(() => ({ active, step, register, target, startIfFirstTime, allowFirstRun, start, next, finish }), [active, step, register, target, startIfFirstTime, allowFirstRun, start, next, finish]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTour(): Tour {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTour must be used inside TourProvider');
  return v;
}

/** Ref callback that registers a view as a tour target. */
export function useTourRef(id: TourTargetId) {
  const { register } = useTour();
  return useCallback((r: View | null) => register(id, r), [id, register]);
}
