import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { transaction, type DB } from './db.js';

type Row = Record<string, string>;

function readCsv(dir: string, file: string): Row[] {
  return parse(readFileSync(path.join(dir, file)), { columns: true, skip_empty_lines: true });
}

const toIso = (s: string) => new Date(s.replace(' ', 'T')).toISOString();

export function seed(db: DB, dataDir: string) {
  const { n } = db.prepare('SELECT count(*) AS n FROM bets').get() as { n: number };
  if (n > 0) return;

  transaction(db, () => {
    const trader = db.prepare('INSERT INTO traders (id, name) VALUES (?, ?)');
    for (const r of readCsv(dataDir, 'traders.csv')) trader.run(r.trader_id, r.trader_name);

    const market = db.prepare('INSERT INTO markets (id, name) VALUES (?, ?)');
    for (const r of readCsv(dataDir, 'markets.csv')) market.run(Number(r.market_id), r.market_name);

    const fixture = db.prepare(`
      INSERT INTO fixtures (id, kind, sport_id, starts_at, event_name, event_number, runner, home, away)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const r of readCsv(dataDir, 'individual_fixtures.csv')) {
      fixture.run(Number(r.fixture_id), 'individual', Number(r.sport_id), toIso(r.event_start_time),
        r.event_name, Number(r.event_number), r.runner, null, null);
    }
    for (const r of readCsv(dataDir, 'participant_fixtures.csv')) {
      fixture.run(Number(r.fixture_id), 'participant', Number(r.sport_id), toIso(r.event_start_time),
        null, null, null, r.participant_1, r.participant_2);
    }

    const selection = db.prepare(`
      INSERT INTO selections (id, fixture_id, market_id, selection, value, bottom_price)
      VALUES (?, ?, ?, ?, ?, ?)`);
    for (const r of readCsv(dataDir, 'model_selections.csv')) {
      selection.run(r.selection_id, Number(r.fixture_id), Number(r.market_id), r.selection,
        r.value || null, Number(r.bottom_price));
    }

    // fixture/market/selection/value in bets_placed just duplicate the selection, so only keep the fk
    const bet = db.prepare(`
      INSERT INTO bets (id, selection_id, trader_id, placed_at, stake, price)
      VALUES (?, ?, ?, ?, ?, ?)`);
    for (const r of readCsv(dataDir, 'bets_placed.csv')) {
      bet.run(Number(r['']), r.selection_id, r.trader_id, toIso(r.bet_time), Number(r.stake_size), Number(r.price));
    }
  });
}
