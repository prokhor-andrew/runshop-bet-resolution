import { transaction, type DB } from './db.js';
import type { FixtureRow, Repo } from './repo.js';
import { sportName } from './settlement/markets.js';
import {
  InvalidResultError,
  MissingResultError,
  fieldsFor,
  profit,
  settle,
  type FixtureInfo,
  type FixtureResult,
  type Outcome,
} from './settlement/settle.js';

export class NotFoundError extends Error {}
export class ResultError extends Error {
  constructor(message: string, public details: { missing: string[]; errors: string[] }) {
    super(message);
  }
}

export function fixtureLabel(f: FixtureRow) {
  return f.kind === 'participant' ? `${f.home} v ${f.away}` : `${f.event_name} R${f.event_number} - ${f.runner}`;
}

const info = (f: FixtureRow): FixtureInfo => ({ kind: f.kind, sportId: f.sport_id, home: f.home, away: f.away });

export function createResolution(db: DB, repo: Repo) {
  function load(fixtureId: number) {
    const fixture = repo.fixture(fixtureId);
    if (!fixture) throw new NotFoundError(`fixture ${fixtureId} not found`);
    const selections = repo.selections(fixtureId);
    const fields = fieldsFor(info(fixture), selections.map((s) => s.market_id));
    return { fixture, selections, fields };
  }

  function detail(fixtureId: number) {
    const { fixture, selections, fields } = load(fixtureId);
    const saved = repo.result(fixtureId);
    const { selections: rows, missing, errors } = preview(fixtureId, saved?.result ?? {});
    return {
      id: fixture.id,
      label: fixtureLabel(fixture),
      kind: fixture.kind,
      sport: sportName(fixture.sport_id),
      home: fixture.home,
      away: fixture.away,
      startsAt: fixture.starts_at,
      fields,
      result: saved?.result ?? null,
      resolvedAt: saved?.entered_at ?? null,
      selections: rows,
      missing,
      errors,
    };
  }

  function preview(fixtureId: number, input: FixtureResult) {
    const { fixture, selections, fields } = load(fixtureId);
    const result = pick(input, fields.map((f) => f.key));
    const bets = repo.betsForFixture(fixtureId);
    const missing = new Set<string>();
    const errors = new Set<string>();
    const settled: { id: number; status: Outcome; pnl: number }[] = [];

    const rows = selections.map((s) => {
      const sel = { marketId: s.market_id, selection: s.selection, value: s.value };
      const selBets = bets.filter((b) => b.selection_id === s.id);
      let outcome: Outcome | null = null;
      try {
        outcome = settle(info(fixture), sel, result);
      } catch (err) {
        if (err instanceof MissingResultError) missing.add(err.field);
        else if (err instanceof InvalidResultError) errors.add(err.message);
        else throw err;
      }

      let pnl: number | null = null;
      if (outcome) {
        pnl = 0;
        for (const b of selBets) {
          const p = profit(b, sel, result, outcome);
          settled.push({ id: b.id, status: outcome, pnl: p });
          pnl += p;
        }
      }
      return {
        id: s.id,
        market: s.market_name,
        selection: s.selection,
        value: s.value,
        bets: selBets.length,
        staked: selBets.reduce((sum, b) => sum + b.stake, 0),
        outcome,
        pnl: pnl === null ? null : Math.round(pnl * 100) / 100,
      };
    });

    return { result, selections: rows, missing: [...missing], errors: [...errors], settled };
  }

  function resolve(fixtureId: number, input: FixtureResult) {
    const { result, missing, errors, settled } = preview(fixtureId, input);
    if (missing.length || errors.length) {
      throw new ResultError("result isn't complete", { missing, errors });
    }
    transaction(db, () => repo.saveResult(fixtureId, result, settled));
    return detail(fixtureId);
  }

  function reopen(fixtureId: number) {
    load(fixtureId);
    transaction(db, () => repo.clearResult(fixtureId));
    return detail(fixtureId);
  }

  return { detail, preview, resolve, reopen };
}

function pick(input: FixtureResult, keys: string[]): FixtureResult {
  const out: FixtureResult = {};
  for (const k of keys) {
    if (input[k] !== undefined && input[k] !== null && input[k] !== '') out[k] = input[k];
  }
  return out;
}
