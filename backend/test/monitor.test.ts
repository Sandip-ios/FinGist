import { describe, expect, it } from 'vitest';
import { evaluate, FREE_LIMITS, type Snapshot } from '../src/monitor/health';
import { emailText, problemKey, shouldEmail } from '../src/monitor/alert';
import { parseCursor } from '../src/store/db';

const NOW = Date.parse('2026-12-04T06:30:00Z'); // 12:00 IST
const MIN = 60_000;
const healthy = (over: Partial<Snapshot> = {}): Snapshot => ({
  now: NOW, dbOk: true, lastCron: NOW - 2 * MIN, newestStory: NOW - 5 * MIN, pending: 3, oldestPending: NOW - 4 * MIN,
  gemini: { lastError: null, lastErrorAt: 0, lastOkAt: NOW - MIN },
  sources: [{ id: 'et-markets', failures: 0, lastOkAt: NOW, lastError: null }],
  photos: { topics: 60, empty: 2, lastError: null, lastErrorAt: 0, lastOkAt: NOW, photoUrlOk: true },
  push: { lastError: null, lastErrorAt: 0, lastOkAt: NOW }, devices: { newLastHour: 1, avgPerHour7d: 0.5 },
  usage: { requests: 20_000, errors: 10, rowsRead: 1_000_000, rowsWritten: 10_000, avgRequests7d: 30_000 }, limits: FREE_LIMITS, ...over,
});
const levels = (s: Snapshot) => Object.fromEntries(evaluate(s).checks.map((c) => [c.id, c.level]));

describe('health checks', () => {
  it('is ok when everything works', () => {
    expect(evaluate(healthy()).status).toBe('ok');
  });
  it('flags a stopped server, stale news and stuck summaries', () => {
    expect(evaluate(healthy({ dbOk: false })).status).toBe('critical');
    expect(levels(healthy({ lastCron: NOW - 30 * MIN })).scheduler).toBe('critical');
    expect(levels(healthy({ newestStory: NOW - 100 * MIN })).news).toBe('warn');
    expect(levels(healthy({ newestStory: NOW - 200 * MIN })).news).toBe('critical');
    expect(levels(healthy({ pending: 80, oldestPending: NOW - 45 * MIN })).summaries).toBe('warn');
    expect(levels(healthy({ pending: 80, oldestPending: NOW - 3 * 60 * MIN })).summaries).toBe('critical');
  });
  it('flags limits, traffic surges and user surges', () => {
    expect(levels(healthy({ usage: { requests: 75_000, errors: 0, rowsRead: 0, rowsWritten: 0, avgRequests7d: 30_000 } })).limit_requests).toBe('warn');
    expect(levels(healthy({ usage: { requests: 10_000, errors: 0, rowsRead: 4_600_000, rowsWritten: 0, avgRequests7d: 9_000 } })).limit_d1_read).toBe('critical');
    expect(levels(healthy({ usage: { requests: 60_000, errors: 0, rowsRead: 0, rowsWritten: 0, avgRequests7d: 5_000 } })).traffic).toBe('warn');
    expect(levels(healthy({ devices: { newLastHour: 300, avgPerHour7d: 2 } })).users).toBe('warn');
  });
  it('flags photos and alerts that stopped working', () => {
    expect(levels(healthy({ photos: { topics: 60, empty: 2, lastError: null, lastErrorAt: 0, lastOkAt: NOW, photoUrlOk: false } })).photos).toBe('critical');
    expect(levels(healthy({ push: { lastError: 'InvalidCredentials', lastErrorAt: NOW - MIN, lastOkAt: NOW - 60 * MIN } })).alerts).toBe('critical');
  });
});

describe('alert emails', () => {
  const bad = evaluate(healthy({ newestStory: NOW - 200 * MIN }));
  it('emails once per new problem, reminds every 6 hours, and says when it is fixed', () => {
    expect(shouldEmail(bad, null, NOW)).toBe('problem');
    const sent = { status: bad.status, key: problemKey(bad), at: NOW };
    expect(shouldEmail(bad, sent, NOW + 30 * MIN)).toBeNull();
    expect(shouldEmail(bad, sent, NOW + 6 * 60 * MIN)).toBe('reminder');
    expect(shouldEmail(evaluate(healthy({ newestStory: NOW - 200 * MIN, lastCron: 0 })), sent, NOW + MIN)).toBe('problem');
    expect(shouldEmail(evaluate(healthy()), sent, NOW + MIN)).toBe('resolved');
    expect(shouldEmail(evaluate(healthy()), null, NOW)).toBeNull();
  });
  it('writes a clear email', () => {
    const e = emailText(bad, 'problem', 'https://x/health/status');
    expect(e.subject).toContain('CRITICAL');
    expect(e.subject).toContain('news');
    expect(e.text).toContain('No new story in the app');
    expect(e.text).toContain('https://x/health/status');
  });
});

describe('paging cursor', () => {
  it('reads "time_id" and plain numbers from older app versions', () => {
    expect(parseCursor('1796300000000_0f4a2fddd2d1baea34dc73154004452b')).toEqual({ t: 1796300000000, id: '0f4a2fddd2d1baea34dc73154004452b' });
    expect(parseCursor('1796300000000')).toEqual({ t: 1796300000000, id: undefined });
    expect(parseCursor("1' OR 1=1")).toBeUndefined();
    expect(parseCursor(null)).toBeUndefined();
  });
});
