import { describe, expect, it, vi } from 'vitest';
import { composeNumbers, formatMove, numbersMessage, validateNumbers } from '../src/notify/marketNumbers';

const stories = [
  { title: 'Sensex, Nifty end higher; BEL top gainer', summary: 'The Nifty 50 rose 0.49% to 25,893.25 and the Sensex gained 0.42% on Wednesday. Bharat Electronics jumped 1.76%, while UltraTech Cement fell 0.61%.', source: 'ET', region: 'india' },
  { title: 'Bank stocks lift market', summary: 'Bank Nifty advanced 0.35% as private lenders gained.', source: 'Mint', region: 'india' },
];
const mv = (name: string, direction: 'up' | 'down' | 'flat', value: number, unit: 'percent' | 'points' = 'percent') => ({ name, direction, value, unit });

describe('market numbers alert', () => {
  it('keeps only figures and names from the stories, with the stated direction', () => {
    const n = validateNumbers({
      indices: [mv('Nifty 50', 'up', 0.49), mv('Sensex', 'up', 0.42), mv('Bank Nifty', 'up', 0.35)],
      movers: [mv('Bharat Electronics Ltd', 'up', 1.76), mv('UltraTech Cement', 'down', 0.61)],
    }, stories, 'evening');
    expect(n?.indices.map(formatMove)).toEqual(['Nifty 50 ▲0.49%', 'Sensex ▲0.42%']);
    expect(n?.movers.map(formatMove)).toEqual(['Bharat Electronics ▲1.76%', 'UltraTech Cement ▼0.61%']);
    expect(numbersMessage('evening', n!, 'note')).toEqual({ title: '🌆 Market close · Nifty 50 ▲0.49% | Sensex ▲0.42%', body: 'Bharat Electronics ▲1.76%\nUltraTech Cement ▼0.61%' });
  });
  it('drops invented figures, wrong arrows and unknown indices', () => {
    const n = validateNumbers({
      indices: [mv('Nifty 50', 'down', 0.49), mv('Sensex', 'up', 0.55), mv('Dow', 'up', 0.42)],
      movers: [mv('UltraTech Cement', 'up', 0.61), mv('Infosys', 'up', 1.76)],
    }, stories, 'evening');
    expect(n).toBeNull(); // no valid index left: wrong arrow, invented 0.55, Dow is not an Indian index
  });
  it('falls back to the short note when no movers are reported', () => {
    const n = validateNumbers({ indices: [mv('Sensex', 'up', 0.42)], movers: [] }, stories, 'market_open');
    expect(numbersMessage('market_open', n!, 'Markets opened higher on bank gains.')).toEqual({ title: '📈 Market open · Sensex ▲0.42%', body: 'Markets opened higher on bank gains.' });
  });
  it('returns null when the AI fails', async () => {
    const ask = vi.fn(async () => { throw new Error('down'); });
    expect(await composeNumbers({ apiKey: 'k', model: 'm' }, 'evening', stories, ask)).toBeNull();
  });
});

describe('market open numbers', () => {
  it("ignores yesterday's closing figures", () => {
    const st = [
      { title: 'Markets open flat', summary: 'The Sensex fell 0.17% to settle at 84,459.91 on Tuesday. On Wednesday the Sensex opened 0.2% higher in early trade.', source: 'ET', region: 'india' },
      { title: 'Nifty in trade', summary: 'Nifty also ended in the red.', source: 'ET', region: 'india' },
    ];
    expect(validateNumbers({ indices: [mv('Sensex', 'down', 0.17)], movers: [] }, st, 'market_open')).toBeNull();
    expect(validateNumbers({ indices: [mv('Sensex', 'up', 0.2)], movers: [] }, st, 'market_open')?.indices.map(formatMove)).toEqual(['Sensex ▲0.2%']);
  });
});
