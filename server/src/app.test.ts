import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { openDb } from './db.js';
import { seed } from './seed.js';

const FULHAM_SPURS = 5972107;

let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  const db = openDb();
  seed(db, path.resolve(import.meta.dirname, '../../data'));
  app = buildApp(db);
});

const fullResult = { homeScore: 2, awayScore: 4, cards: 3, corners: 0, firstToScore: 'Away' };

describe('resolving a fixture', () => {
  it('rejects an incomplete result and says what is missing', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/fixtures/${FULHAM_SPURS}/result`,
      payload: { result: { homeScore: 2, awayScore: 4 } },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().missing).toEqual(expect.arrayContaining(['cards', 'corners', 'firstToScore']));
  });

  it('settles every bet on the fixture', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/fixtures/${FULHAM_SPURS}/result`,
      payload: { result: fullResult },
    });
    expect(res.statusCode).toBe(200);

    const bets = (await app.inject(`/api/bets?fixtureId=${FULHAM_SPURS}`)).json();
    expect(bets).toHaveLength(65);
    expect(bets.every((b: { status: string }) => b.status !== 'open')).toBe(true);

    const correctScore = bets.filter((b: { market: string }) => b.market === 'Correct score');
    expect(correctScore.every((b: { status: string }) => b.status === 'won')).toBe(true);
  });

  it('can be reopened', async () => {
    await app.inject({ method: 'PUT', url: `/api/fixtures/${FULHAM_SPURS}/result`, payload: { result: fullResult } });
    await app.inject({ method: 'DELETE', url: `/api/fixtures/${FULHAM_SPURS}/result` });

    const open = (await app.inject(`/api/bets?fixtureId=${FULHAM_SPURS}&status=open`)).json();
    expect(open).toHaveLength(65);
  });

  it('feeds the trader p&l', async () => {
    await app.inject({ method: 'PUT', url: `/api/fixtures/${FULHAM_SPURS}/result`, payload: { result: fullResult } });
    const pnl = (await app.inject('/api/pnl')).json();
    const bets = (await app.inject(`/api/bets?fixtureId=${FULHAM_SPURS}`)).json();

    const total = pnl.reduce((sum: number, t: { pnl: number }) => sum + t.pnl, 0);
    const expected = bets.reduce((sum: number, b: { pnl: number }) => sum + b.pnl, 0);
    expect(total).toBeCloseTo(expected, 2);
  });
});
