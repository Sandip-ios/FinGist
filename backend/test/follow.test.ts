import { describe, expect, it } from 'vitest';
import { buildFollowMessage, normalizeFollows, pickFollowers, storyKeys } from '../src/notify/follow';
import { dueDigests } from '../src/notify/digest';
import { companiesFtsQuery } from '../src/store/db';

const DAY_IST = Date.parse('2026-11-26T04:30:00Z'); // 10:00 IST Thursday
const NIGHT_IST = Date.parse('2026-11-26T17:30:00Z'); // 23:00 IST
const f = (token: string, over: Partial<{ last_alert_at: number; quiet_hours: number; breaking: number; name: string }> = {}) => ({ token, name: 'tata motors', last_alert_at: 0, quiet_hours: 1, breaking: 1, ...over });

describe('follow companies', () => {
  it('cleans the followed list', () => {
    expect(normalizeFollows(['  Tata  Motors ', 'tata motors', 'X', 5, 'Infosys'])).toEqual(['tata motors', 'infosys']);
    expect(normalizeFollows(['Paras Defence and Space Technologies Ltd', 'IDFC First Bank', 'State Bank of India', 'India Cements', 'Bank of Baroda', 'Bank of India', 'Coal India']))
      .toEqual(['paras defence', 'idfc first', 'state bank', 'india cements', 'bank baroda', 'bank india', 'coal india']);
    expect(normalizeFollows('nope')).toBeNull();
  });
  it('sends one alert per phone, spaced 4 hours per company, quiet at night', () => {
    expect(pickFollowers([f('a'), f('a', { name: 'tata steel' }), f('b', { last_alert_at: DAY_IST - 3_600_000 }), f('c', { last_alert_at: DAY_IST - 5 * 3_600_000 })], { alert_sent: 0 }, DAY_IST).map((x) => x.token)).toEqual(['a', 'c']);
    expect(pickFollowers([f('a'), f('b', { quiet_hours: 0 })], { alert_sent: 0 }, NIGHT_IST).map((x) => x.token)).toEqual(['b']);
  });
  it('never holds back big news about a followed company', () => {
    const recent = [f('a', { last_alert_at: DAY_IST - 30 * 60_000 })];
    expect(pickFollowers(recent, { alert_sent: 0, relevance: 'medium', alert_level: 'none' }, DAY_IST)).toEqual([]);
    expect(pickFollowers(recent, { alert_sent: 0, relevance: 'high', alert_level: 'notable' }, DAY_IST).map((x) => x.token)).toEqual(['a']);
    expect(pickFollowers([f('a', { last_alert_at: DAY_IST - 5 * 60_000 })], { alert_sent: 0, alert_level: 'major' }, DAY_IST)).toEqual([]);
  });
  it('finds companies named in the headline as well as tagged ones', () => {
    const k = storyKeys({ title: 'Axis Bank, State Bank of India lead banking rally', companies: JSON.stringify([{ name: 'Axis Bank Ltd' }]) });
    expect([...k.main.keys()]).toEqual(['axis bank']);
    expect(k.mentioned.has('state bank')).toBe(true);
    expect(k.mentioned.has('axis bank')).toBe(false);
  });
  it('skips phones that already got the story as a news alert', () => {
    expect(pickFollowers([f('a'), f('b', { breaking: 0 })], { alert_sent: 1 }, DAY_IST).map((x) => x.token)).toEqual(['b']);
  });
  it('writes a clear message', () => {
    const m = buildFollowMessage('T', { id: 's', title: 'Tata Motors Q3 profit up 20%', summary: 'Profit rose 20%. Sales grew.', category: 'earnings', companies: null, alert_sent: 0 }, 'Tata Motors');
    expect(m).toMatchObject({ title: 'Tata Motors Q3 profit up 20%', body: '⭐ Tata Motors · Profit rose 20%.', data: { storyId: 's', type: 'follow' } });
  });
  it('builds a safe search for the Following tab', () => {
    expect(companiesFtsQuery(['Tata Motors', 'Dr. Reddy\'s "Labs"', 'Infosys'])).toBe('{companies title} : NEAR("tata" "motors", 3) OR {companies title} : NEAR("dr" "reddy", 3) OR {companies title} : "infosys"');
  });
});

describe('evening wrap', () => {
  it('is due after the Indian close on weekdays only', () => {
    expect(dueDigests(Date.parse('2026-11-26T10:20:00Z'))).toContain('evening'); // 15:50 IST Thu
    expect(dueDigests(Date.parse('2026-11-26T10:00:00Z'))).not.toContain('evening'); // 15:30 IST
    expect(dueDigests(Date.parse('2026-11-28T10:20:00Z'))).not.toContain('evening'); // Saturday
  });
});
