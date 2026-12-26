import { describe, expect, it } from 'vitest';
import { MissingResultError, fieldsFor, profit, settle, type FixtureInfo } from './settle.js';

const football: FixtureInfo = { kind: 'participant', sportId: 10001, home: 'Fulham', away: 'Spurs' };
const cricket: FixtureInfo = { kind: 'participant', sportId: 10004, home: 'Yorkshire', away: 'Surrey' };
const race: FixtureInfo = { kind: 'individual', sportId: 12 };

const sel = (marketId: number, selection: string, value: string | null = null) => ({ marketId, selection, value });

describe('settle', () => {
  it.each([
    [sel(11, 'Home'), { homeScore: 2, awayScore: 1 }, 'won'],
    [sel(11, 'Draw'), { homeScore: 2, awayScore: 1 }, 'lost'],
    [sel(11, 'Draw'), { homeScore: 1, awayScore: 1 }, 'won'],
    [sel(12, 'Correct score', '2-4'), { homeScore: 2, awayScore: 4 }, 'won'],
    [sel(12, 'Correct score', '2-4'), { homeScore: 4, awayScore: 2 }, 'lost'],
    [sel(13, 'Under', '3.5'), { homeScore: 2, awayScore: 1 }, 'won'],
    [sel(13, 'Over', '4.5'), { homeScore: 3, awayScore: 2 }, 'won'],
    [sel(14, 'Under', '0.5'), { cards: 0 }, 'won'],
    [sel(15, 'Over', '2.5'), { corners: 2 }, 'lost'],
    [sel(16, 'Away'), { homeScore: 1, awayScore: 1, firstToScore: 'Away' }, 'won'],
    [sel(16, 'Draw'), { homeScore: 0, awayScore: 0 }, 'won'],
  ] as const)('football %o with %o -> %s', (s, result, expected) => {
    expect(settle(football, s, result)).toBe(expected);
  });

  it('cricket match odds use the picked winner', () => {
    expect(settle(cricket, sel(11, 'Away'), { winner: 'Away' })).toBe('won');
    expect(settle(cricket, sel(11, 'Away'), { winner: 'Draw' })).toBe('lost');
  });

  it('cricket runs lines read the right innings/over', () => {
    const result = { runs_1_20: 120, runs_2_20: 150 };
    expect(settle(cricket, sel(25, 'Under', '124.5'), result)).toBe('won');
    expect(settle(cricket, sel(29, 'Over', '146.5'), result)).toBe('won');
  });

  it('racing win / place', () => {
    expect(settle(race, sel(1, 'Win'), { position: 1 })).toBe('won');
    expect(settle(race, sel(1, 'Win'), { position: 2 })).toBe('lost');
    expect(settle(race, sel(2, 'Place'), { position: 3 })).toBe('won');
    expect(settle(race, sel(2, 'Place'), { position: 3, placesPaid: 2 })).toBe('lost');
  });

  it('throws when a needed input is missing', () => {
    expect(() => settle(football, sel(13, 'Over', '2.5'), { homeScore: 1 })).toThrow(MissingResultError);
    expect(() => settle(football, sel(16, 'Home'), { homeScore: 1, awayScore: 0 })).toThrow(MissingResultError);
  });
});

describe('profit', () => {
  it('plain bets', () => {
    expect(profit({ stake: 100, price: 2.5 }, sel(11, 'Home'), {}, 'won')).toBe(150);
    expect(profit({ stake: 100, price: 2.5 }, sel(11, 'Home'), {}, 'lost')).toBe(-100);
  });

  it('each way splits the stake', () => {
    const ew = sel(5, 'Each Way');
    // placed 2nd at 9.0: lose 50 on the win part, win 50 * 8 / 4 = 100 on the place part
    expect(profit({ stake: 100, price: 9 }, ew, { position: 2 }, 'won')).toBe(50);
    // won outright: 50 * 8 + 100
    expect(profit({ stake: 100, price: 9 }, ew, { position: 1 }, 'won')).toBe(500);
    expect(profit({ stake: 100, price: 9 }, ew, { position: 5 }, 'lost')).toBe(-100);
  });
});

describe('fieldsFor', () => {
  it('only asks for what the markets need', () => {
    const keys = fieldsFor(football, [11, 13]).map((f) => f.key);
    expect(keys).toEqual(['homeScore', 'awayScore']);
  });

  it('cricket asks for the winner and runs', () => {
    const keys = fieldsFor(cricket, [11, 25, 29]).map((f) => f.key);
    expect(keys).toEqual(['winner', 'runs_1_20', 'runs_2_20']);
  });
});
