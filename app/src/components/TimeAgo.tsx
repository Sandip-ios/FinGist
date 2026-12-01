import { timeAgo } from '../lib/time';
import { useNow } from '../lib/useNow';

/** "5m ago" text that keeps itself up to date (render inside a <Text>). */
export function TimeAgo({ ms }: { ms: number }) {
  const now = useNow();
  return <>{timeAgo(ms, now)}</>;
}
