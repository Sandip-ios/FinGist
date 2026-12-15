import { describe, expect, it } from 'vitest';
import { upsertDevice, type DevicePrefs } from '../src/notify/notify';
import { testD1 } from './helpers/d1';

const prefs = (over: Partial<DevicePrefs> = {}): DevicePrefs => ({
  token: 'ExponentPushToken[abcdefghijklmn]', platform: 'ios', region: 'all', quietHours: true,
  morning: true, marketOpen: true, breaking: true, evening: true, followAlerts: true, ...over,
});

describe('device time zone', () => {
  it('is saved, updated, and kept when an older app sends none', async () => {
    const db = testD1();
    const tz = async () => (await db.prepare('SELECT tz FROM devices').first<{ tz: string | null }>())?.tz ?? null;
    await upsertDevice(db, prefs(), 1_000);
    expect(await tz()).toBeNull();
    await upsertDevice(db, prefs({ tz: 'Asia/Dubai' }), 2_000);
    expect(await tz()).toBe('Asia/Dubai');
    await upsertDevice(db, prefs({ tz: 'Europe/London' }), 3_000);
    expect(await tz()).toBe('Europe/London');
    await upsertDevice(db, prefs({ tz: null, region: 'india' }), 4_000);
    expect(await tz()).toBe('Europe/London');
  });
});
