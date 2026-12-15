import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildMessage, eligible, isRepeat, notableGapMinutes } from '../src/notify/notify';
import { checkSameEvent, isSameEvent, looksLikeSameEvent } from '../src/notify/sameEvent';
import { cleanTimeZone, inQuietHours, isExpoToken, istParts, localHour, sendPush } from '../src/notify/push';

afterEach(() => vi.unstubAllGlobals());

// 2026-11-26 10:00 IST = 04:30 UTC; 23:00 IST = 17:30 UTC
const DAY_IST = Date.parse('2026-11-26T04:30:00Z');
const NIGHT_IST = Date.parse('2026-11-26T17:30:00Z');
const dev = (over: Partial<{ token: string; region: string; quiet_hours: number; tz: string | null; sent_day: string | null; sent_count: number }> = {}) => ({
  token: 'ExponentPushToken[abcdefghijklmn]', region: 'all', quiet_hours: 1, sent_day: null, sent_count: 0, ...over,
});

describe('time helpers', () => {
  it('uses Indian time', () => {
    expect(istParts(DAY_IST)).toEqual({ day: '2026-11-26', hour: 10 });
    expect(inQuietHours(DAY_IST)).toBe(false);
    expect(inQuietHours(NIGHT_IST)).toBe(true);
  });
  it('uses the phone time zone when known', () => {
    // 10:00 IST = 04:30 UTC = 23:30 New York (previous day) = 08:30 Dubai = 04:30 London (winter)
    expect(localHour(DAY_IST, 'America/New_York')).toBe(23);
    expect(localHour(DAY_IST, 'Asia/Dubai')).toBe(8);
    expect(localHour(DAY_IST, 'Europe/London')).toBe(4);
    expect(inQuietHours(DAY_IST, 'America/New_York')).toBe(true);
    expect(inQuietHours(DAY_IST, 'Asia/Dubai')).toBe(false);
    // 23:00 IST = 17:30 UTC = 12:30 New York
    expect(inQuietHours(NIGHT_IST, 'America/New_York')).toBe(false);
    // Unknown or missing zone: Indian time
    expect(localHour(DAY_IST, 'Mars/Base')).toBe(10);
    expect(localHour(DAY_IST, null)).toBe(10);
  });
  it('accepts only real time zone names', () => {
    expect(cleanTimeZone('Europe/London')).toBe('Europe/London');
    expect(cleanTimeZone('America/Argentina/Buenos_Aires')).toBe('America/Argentina/Buenos_Aires');
    expect(cleanTimeZone('Mars/Base')).toBeNull();
    expect(cleanTimeZone('x'.repeat(80))).toBeNull();
    expect(cleanTimeZone("Asia/Dubai'; DROP")).toBeNull();
    expect(cleanTimeZone(42)).toBeNull();
  });
});

describe('eligible', () => {
  it('matches region', () => {
    const ds = [dev({ token: 'a', region: 'all' }), dev({ token: 'b', region: 'india' }), dev({ token: 'c', region: 'global' })];
    const story = (region: string, region_impact: string | null) => ({ region, region_impact });
    expect(eligible(ds, story('india', 'india'), DAY_IST).map((d) => d.token)).toEqual(['a', 'b']);
    expect(eligible(ds, story('global', 'global'), DAY_IST).map((d) => d.token)).toEqual(['a', 'c']);
    expect(eligible(ds, story('india', 'both'), DAY_IST).map((d) => d.token)).toEqual(['a', 'b', 'c']);
    // Same as the home feed: Indian source with global impact shows under India AND Global.
    expect(eligible(ds, story('india', 'global'), DAY_IST).map((d) => d.token)).toEqual(['a', 'b', 'c']);
    expect(eligible(ds, story('global', 'india'), DAY_IST).map((d) => d.token)).toEqual(['a', 'b', 'c']);
    expect(eligible(ds, story('global', null), DAY_IST).map((d) => d.token)).toEqual(['a', 'c']);
  });
  it('respects quiet hours', () => {
    const ds = [dev({ token: 'quiet' }), dev({ token: 'night-owl', quiet_hours: 0 })];
    expect(eligible(ds, { region: 'india', region_impact: 'india' }, NIGHT_IST).map((d) => d.token)).toEqual(['night-owl']);
  });
  it('uses each phone\'s own night', () => {
    const ds = [dev({ token: 'india' }), dev({ token: 'ny', tz: 'America/New_York' }), dev({ token: 'dubai', tz: 'Asia/Dubai' })];
    const story = { region: 'india', region_impact: 'india' };
    expect(eligible(ds, story, DAY_IST).map((d) => d.token)).toEqual(['india', 'dubai']);
    // 23:00 IST = 21:30 Dubai (still evening) = 12:30 New York
    expect(eligible(ds, story, NIGHT_IST).map((d) => d.token)).toEqual(['ny', 'dubai']);
  });
});

describe('messages', () => {
  it('uses the headline as title and the first summary sentence as body', () => {
    const m = buildMessage('T', { id: 's1', title: 'RBI keeps repo rate at 5.5%', summary: 'The RBI kept rates unchanged. It also cut CRR.', category: 'policy', region: 'india', region_impact: 'india' });
    expect(m).toMatchObject({ to: 'T', title: 'RBI keeps repo rate at 5.5%', body: 'Policy & RBI · The RBI kept rates unchanged.', data: { storyId: 's1' }, channelId: 'breaking' });
  });
  it('marks major news', () => {
    const m = buildMessage('T', { id: 's2', title: 'RBI cuts repo rate', summary: 'Cut.', category: 'policy', region: 'india', region_impact: 'india', alert_level: 'major' });
    expect(m.title).toBe('🔴 RBI cuts repo rate');
  });
  it('validates Expo tokens', () => {
    expect(isExpoToken('ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]')).toBe(true);
    expect(isExpoToken('hello')).toBe(false);
    expect(isExpoToken("ExponentPushToken['; DROP TABLE]")).toBe(false);
  });
});

describe('sendPush', () => {
  it('counts successes and reports tokens to remove', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      const msgs = JSON.parse(init.body as string) as { to: string }[];
      return new Response(JSON.stringify({ data: msgs.map((m) => (m.to === 'gone' ? { status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: 'x' })) }));
    }));
    const r = await sendPush(['a', 'gone', 'b'].map((to) => ({ to, title: 't', body: 'b', data: {} })));
    expect(r).toEqual({ sent: 2, invalid: ['gone'], errors: [] });
  });
});

describe('sendTestPush', () => {
  it('reports Apple credential problems from the receipt', async () => {
    const { sendTestPush } = await import('../src/notify/push');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/send')) return new Response(JSON.stringify({ data: [{ status: 'ok', id: 'r1' }] }));
      return new Response(JSON.stringify({ data: { r1: { status: 'error', message: 'Could not find APNs credentials', details: { error: 'InvalidCredentials' } } } }));
    }));
    const r = await sendTestPush('ExponentPushToken[abcdefghijklmn]', async () => {});
    expect(r).toEqual({ ok: false, stage: 'delivery', error: 'InvalidCredentials', message: 'Could not find APNs credentials' });
  });
  it('reports success when the receipt is ok', async () => {
    const { sendTestPush } = await import('../src/notify/push');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith('/send') ? { data: [{ status: 'ok', id: 'r1' }] } : { data: { r1: { status: 'ok' } } }))));
    expect((await sendTestPush('ExponentPushToken[abcdefghijklmn]', async () => {})).ok).toBe(true);
  });
});

describe('alert pacing', () => {
  it('spaces notable news out as the day fills up, and leaves room only for major news late', () => {
    expect(notableGapMinutes(0)).toBe(30);
    expect(notableGapMinutes(5)).toBe(60);
    expect(notableGapMinutes(10)).toBe(120);
    expect(notableGapMinutes(12)).toBeNull();
  });

  const c = (title: string, level: string, companies: string[] = []) => ({
    id: 'x', title, summary: 's', category: null, region: 'india', region_impact: 'india', alert_level: level,
    companies: JSON.stringify(companies.map((name) => ({ name }))),
  });
  const sent = (title: string, minsAgo: number, companies: string[] = [], summary: string | null = null) => ({ title, summary, notified_at: DAY_IST - minsAgo * 60_000, companies: JSON.stringify(companies.map((name) => ({ name }))) });

  it('blocks only near-copies without AI; updates about the same company are not blocked by words', () => {
    const before = [sent('Tata Steel scraps Rs 28,000 crore APL Apollo asset sale', 30, ['Tata Steel'], 'Tata Steel board has terminated the 28,000 crore sale to APL Apollo.')];
    expect(isRepeat(c('Tata Steel scraps Rs 28,000-crore APL Apollo asset sale', 'notable', ['Tata Steel']), before)).toBe(true);
    expect(isRepeat(c('Tata Steel shares fall 4% after scrapping APL Apollo deal', 'notable', ['Tata Steel']), before)).toBe(false);
    expect(isRepeat(c('Tata Steel launches new product line', 'notable', ['Tata Steel']), before)).toBe(false);
    expect(isRepeat(c('RBI cuts repo rate by 25 basis points', 'major'), before)).toBe(false);
  });
});

describe('same event, different words', () => {
  const buffett = { title: 'Warren Buffett dies: legendary investor was 96', summary: 'Warren Buffett, legendary investor and head of Berkshire Hathaway, has passed away.' };
  const later = [
    { title: '11:11 | Warren Buffett has died at 96', summary: 'Legendary investor and Berkshire Hathaway head Warren Buffett has died at 96.' },
    { title: '"Even oracles are mortal": tributes pour in', summary: 'Warren Buffett, the influential investor known as the Oracle of Omaha, has passed away at age 96.' },
  ];
  it('catches near-copies without AI and leaves the rest to the AI check', () => {
    expect(looksLikeSameEvent(later[0]!, [buffett])).toBe(true);
    expect(looksLikeSameEvent(later[1]!, [buffett])).toBe(false);
  });
  it('asks the AI for differently worded coverage, and trusts its answer', async () => {
    const story = { title: "Who'll get Warren Buffett's $158 billion fortune?", summary: 'Warren Buffett passed away on Tuesday at the age of 96, leaving behind his fortune.' };
    const yes = vi.fn(async (..._args: unknown[]) => ({ same_event: true, matches: 1 }));
    const no = vi.fn(async () => ({ same_event: false, matches: null }));
    const g = { apiKey: 'k', model: 'm' };
    expect(await isSameEvent(story, [buffett], g, yes)).toBe(true);
    expect(await isSameEvent(story, [buffett], g, no)).toBe(false);
    expect(String((yes.mock.calls[0] as unknown[])[2])).toContain('Warren Buffett dies');
  });
  it('does not call the AI when nothing was sent, and falls back safely on errors', async () => {
    const ask = vi.fn(async () => { throw new Error('down'); });
    expect(await isSameEvent(buffett, [], { apiKey: 'k', model: 'm' }, ask)).toBe(false);
    expect(ask).not.toHaveBeenCalled();
    expect(await isSameEvent({ title: 'RBI keeps repo rate unchanged', summary: 'The RBI kept the repo rate at 5.5%.' }, [buffett], { apiKey: 'k', model: 'm' }, ask)).toBe(false);
  });
  it('reports "unknown" when the AI cannot answer, so the alert waits and is checked again', async () => {
    const down = vi.fn(async () => { throw new Error('429 quota'); });
    const g = { apiKey: 'k', model: 'm' };
    expect(await checkSameEvent({ title: 'Tesla market value wiped out', summary: 'Tesla shares fell.' }, [buffett], g, down)).toBe('unknown');
    expect(await checkSameEvent(buffett, [], g, down)).toBe('new');
  });
  it('lets genuinely different news through the word check', () => {
    expect(looksLikeSameEvent({ title: 'Tata Steel scraps APL Apollo sale', summary: 'Tata Steel terminated the sale.' }, [buffett])).toBe(false);
  });
});
