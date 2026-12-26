import type { DB } from './db.js';
import type { FixtureResult, Outcome } from './settlement/settle.js';

export interface FixtureRow {
  id: number;
  kind: 'individual' | 'participant';
  sport_id: number;
  starts_at: string;
  event_name: string | null;
  event_number: number | null;
  runner: string | null;
  home: string | null;
  away: string | null;
}

export interface FixtureSummaryRow extends FixtureRow {
  bets: number;
  open_bets: number;
  staked: number;
  pnl: number | null;
  resolved_at: string | null;
}

export interface SelectionRow {
  id: string;
  market_id: number;
  market_name: string;
  selection: string;
  value: string | null;
  bottom_price: number;
}

export interface BetRow {
  id: number;
  selection_id: string;
  trader_id: string;
  placed_at: string;
  stake: number;
  price: number;
  status: 'open' | Outcome;
  pnl: number | null;
}

export interface BetFilters {
  status?: string;
  traderId?: string;
  fixtureId?: number;
}

export function createRepo(db: DB) {
  return {
    fixtures(): FixtureSummaryRow[] {
      return db
        .prepare(
          `SELECT f.*, count(b.id) AS bets, sum(b.status = 'open') AS open_bets,
                  sum(b.stake) AS staked, sum(b.pnl) AS pnl, r.entered_at AS resolved_at
             FROM fixtures f
             JOIN selections s ON s.fixture_id = f.id
             JOIN bets b ON b.selection_id = s.id
             LEFT JOIN fixture_results r ON r.fixture_id = f.id
            GROUP BY f.id
            ORDER BY f.starts_at, f.id`,
        )
        .all() as unknown as FixtureSummaryRow[];
    },

    fixture(id: number): FixtureRow | undefined {
      return db.prepare('SELECT * FROM fixtures WHERE id = ?').get(id) as FixtureRow | undefined;
    },

    selections(fixtureId: number): SelectionRow[] {
      return db
        .prepare(
          `SELECT s.id, s.market_id, m.name AS market_name, s.selection, s.value, s.bottom_price
             FROM selections s JOIN markets m ON m.id = s.market_id
            WHERE s.fixture_id = ?
            ORDER BY s.market_id, s.selection`,
        )
        .all(fixtureId) as unknown as SelectionRow[];
    },

    betsForFixture(fixtureId: number): BetRow[] {
      return db
        .prepare(
          `SELECT b.* FROM bets b JOIN selections s ON s.id = b.selection_id
            WHERE s.fixture_id = ?`,
        )
        .all(fixtureId) as unknown as BetRow[];
    },

    result(fixtureId: number): { result: FixtureResult; entered_at: string } | undefined {
      const row = db.prepare('SELECT result, entered_at FROM fixture_results WHERE fixture_id = ?').get(fixtureId) as
        | { result: string; entered_at: string }
        | undefined;
      return row && { result: JSON.parse(row.result), entered_at: row.entered_at };
    },

    saveResult(fixtureId: number, result: FixtureResult, settled: { id: number; status: Outcome; pnl: number }[]) {
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO fixture_results (fixture_id, result, entered_at) VALUES (?, ?, ?)
         ON CONFLICT (fixture_id) DO UPDATE SET result = excluded.result, entered_at = excluded.entered_at`,
      ).run(fixtureId, JSON.stringify(result), now);
      const update = db.prepare('UPDATE bets SET status = ?, pnl = ?, resolved_at = ? WHERE id = ?');
      for (const bet of settled) update.run(bet.status, bet.pnl, now, bet.id);
    },

    clearResult(fixtureId: number) {
      db.prepare('DELETE FROM fixture_results WHERE fixture_id = ?').run(fixtureId);
      db.prepare(
        `UPDATE bets SET status = 'open', pnl = NULL, resolved_at = NULL
          WHERE selection_id IN (SELECT id FROM selections WHERE fixture_id = ?)`,
      ).run(fixtureId);
    },

    bets(filters: BetFilters = {}) {
      const where: string[] = [];
      const params: (string | number)[] = [];
      if (filters.status) {
        where.push('b.status = ?');
        params.push(filters.status);
      }
      if (filters.traderId) {
        where.push('b.trader_id = ?');
        params.push(filters.traderId);
      }
      if (filters.fixtureId) {
        where.push('s.fixture_id = ?');
        params.push(filters.fixtureId);
      }
      return db
        .prepare(
          `SELECT b.id, b.placed_at AS placedAt, b.stake, b.price, b.status, b.pnl,
                  b.resolved_at AS resolvedAt, t.id AS traderId, t.name AS trader,
                  s.fixture_id AS fixtureId, m.name AS market, s.selection, s.value
             FROM bets b
             JOIN traders t ON t.id = b.trader_id
             JOIN selections s ON s.id = b.selection_id
             JOIN markets m ON m.id = s.market_id
            ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
            ORDER BY b.placed_at`,
        )
        .all(...params);
    },

    traders() {
      return db.prepare('SELECT id, name FROM traders ORDER BY name').all() as { id: string; name: string }[];
    },

    // TODO this pulls every settled bet each time, fine for 800 but should keep a running total per trader
    settledBetsByTrader() {
      // ordered by when the bet was placed so the client can build a running total
      return db
        .prepare(
          `SELECT b.trader_id, b.placed_at, b.stake, b.pnl, b.status
             FROM bets b
            WHERE b.status != 'open'
            ORDER BY b.placed_at, b.id`,
        )
        .all() as { trader_id: string; placed_at: string; stake: number; pnl: number; status: string }[];
    },
  };
}

export type Repo = ReturnType<typeof createRepo>;
