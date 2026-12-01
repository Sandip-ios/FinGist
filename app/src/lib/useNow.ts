import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

// One shared clock for all "5m ago" labels: ticks every 30 seconds and when the app comes back to the screen.
const listeners = new Set<(now: number) => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let appSub: { remove: () => void } | null = null;

function tick() {
  const now = Date.now();
  for (const l of listeners) l(now);
}

/** Current time, refreshed every 30 seconds, so relative times ("4m ago") stay correct. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    listeners.add(setNow);
    if (!timer) {
      timer = setInterval(tick, 30_000);
      appSub = AppState.addEventListener('change', (s) => { if (s === 'active') tick(); });
    }
    setNow(Date.now());
    return () => {
      listeners.delete(setNow);
      if (!listeners.size && timer) {
        clearInterval(timer);
        timer = null;
        appSub?.remove();
        appSub = null;
      }
    };
  }, []);
  return now;
}
