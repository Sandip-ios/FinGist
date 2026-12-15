import { config } from './config';
import type { FeedPage, RegionFilter, Story, TrendingCompany, TrendingTopic } from './types';

const API_URL = config.apiUrl;

/** Gives up after `ms` (default 15 s) so a bad connection shows "couldn't load" instead of loading forever. */
function timed(signal?: AbortSignal, ms = 15_000): { signal: AbortSignal; done: () => void } {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const onAbort = () => ctrl.abort();
  if (signal) { if (signal.aborted) ctrl.abort(); else signal.addEventListener('abort', onAbort); }
  return { signal: ctrl.signal, done: () => { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); } };
}

/** fetch with the time limit above. */
async function get(url: string, init: RequestInit & { signal?: AbortSignal } = {}, ms?: number): Promise<Response> {
  const t = timed(init.signal ?? undefined, ms);
  try {
    return await fetch(url, { ...init, signal: t.signal });
  } finally {
    t.done();
  }
}

/** Paging position from the server ("time_id"); older servers sent a number. */
export type Cursor = string | number;

export async function fetchFeed(opts: {
  region: RegionFilter;
  category: string | null;
  before?: Cursor | null;
  limit?: number;
  signal?: AbortSignal;
}): Promise<FeedPage> {
  const params = new URLSearchParams({ limit: String(opts.limit ?? 30) });
  if (opts.region !== 'all') params.set('region', opts.region);
  if (opts.category) params.set('category', opts.category);
  if (opts.before) params.set('before', String(opts.before));
  const res = await get(`${API_URL}/v1/feed?${params}`, { signal: opts.signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  return (await res.json()) as FeedPage;
}

export async function searchStories(opts: { q: string; before?: Cursor | null; signal?: AbortSignal }): Promise<FeedPage> {
  const params = new URLSearchParams({ q: opts.q, limit: '30' });
  if (opts.before) params.set('before', String(opts.before));
  const res = await get(`${API_URL}/v1/search?${params}`, { signal: opts.signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  return (await res.json()) as FeedPage;
}

export async function fetchTrending(signal?: AbortSignal): Promise<{ companies: TrendingCompany[]; topics: TrendingTopic[] }> {
  const res = await get(`${API_URL}/v1/trending`, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  const body = (await res.json()) as { companies?: TrendingCompany[]; topics?: TrendingTopic[] };
  return { companies: Array.isArray(body.companies) ? body.companies : [], topics: Array.isArray(body.topics) ? body.topics : [] };
}

export async function fetchStory(id: string): Promise<Story | null> {
  const res = await get(`${API_URL}/v1/story/${encodeURIComponent(id)}`, { headers: { accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  return (await res.json()) as Story;
}

export async function saveDevice(d: { token: string; platform: string; tz?: string; region: RegionFilter; quietHours: boolean; morning: boolean; marketOpen: boolean; breaking: boolean; evening: boolean; followAlerts: boolean; follows?: string[] }): Promise<void> {
  const res = await get(`${API_URL}/v1/devices`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
  if (!res.ok) throw new Error(`Server error (${res.status})`);
}

export async function removeDevice(token: string): Promise<void> {
  await get(`${API_URL}/v1/devices`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
}

export interface TestAlertResult { ok: boolean; stage: string; error?: string; message?: string }

export async function sendTestAlert(token: string): Promise<TestAlertResult> {
  const res = await get(`${API_URL}/v1/devices/test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
  if (res.status === 404) return { ok: false, stage: 'server', error: 'OldServer', message: 'The server needs the latest update (npm run deploy).' };
  if (!res.ok) return { ok: false, stage: 'server', error: `HTTP ${res.status}` };
  return (await res.json()) as TestAlertResult;
}

export interface SuggestTerm { label: string; symbol: string | null }

/** Company names for search suggestions (whole list; matched on the phone while typing). */
export async function fetchSuggestions(signal?: AbortSignal): Promise<SuggestTerm[]> {
  const res = await get(`${API_URL}/v1/suggest`, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  const { terms } = (await res.json()) as { terms: [string, string?][] };
  return terms.map(([label, symbol]) => ({ label, symbol: symbol ?? null }));
}

/** News about the companies the person follows (the "Following" tab). */
export async function fetchFollowing(opts: { names: string[]; before?: Cursor | null; limit?: number; signal?: AbortSignal }): Promise<FeedPage> {
  const params = new URLSearchParams({ names: opts.names.join('|'), limit: String(opts.limit ?? 30) });
  if (opts.before) params.set('before', String(opts.before));
  const res = await get(`${API_URL}/v1/following?${params}`, { signal: opts.signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  return (await res.json()) as FeedPage;
}

export interface StoreVersion { latest: string | null; minimum: string | null }

/** Latest and minimum app versions per store (for the "update available" card). */
export async function fetchAppVersion(): Promise<{ ios: StoreVersion; android: StoreVersion }> {
  const res = await get(`${API_URL}/v1/app-version`);
  if (!res.ok) throw new Error(`Server error (${res.status})`);
  return res.json();
}
