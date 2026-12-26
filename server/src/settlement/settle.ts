import { Market, Sport, runsMarkets } from './markets.js';

export type Outcome = 'won' | 'lost';

export type FixtureResult = Record<string, number | string | undefined>;

export type Field =
  | { key: string; label: string; type: 'number'; min?: number; default?: number }
  | { key: string; label: string; type: 'choice'; options: { value: string; label: string }[] };

export interface FixtureInfo {
  kind: 'individual' | 'participant';
  sportId: number;
  home?: string | null;
  away?: string | null;
}

export interface SelectionInfo {
  marketId: number;
  selection: string;
  value: string | null;
}

export class MissingResultError extends Error {
  constructor(public field: string) {
    super(`missing result: ${field}`);
  }
}

export class InvalidResultError extends Error {}

// each-way terms, fixed for now (see README)
export const EACH_WAY_FRACTION = 1 / 4;
export const DEFAULT_PLACES_PAID = 3;

const runsKey = (innings: number, over: number) => `runs_${innings}_${over}`;
const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : `${n}th`);

export function fieldsFor(fixture: FixtureInfo, marketIds: number[]): Field[] {
  const fields = new Map<string, Field>();
  const add = (f: Field) => fields.set(f.key, f);
  const home = fixture.home ?? 'Home';
  const away = fixture.away ?? 'Away';
  const score = () => {
    add({ key: 'homeScore', label: `${home} goals`, type: 'number', min: 0 });
    add({ key: 'awayScore', label: `${away} goals`, type: 'number', min: 0 });
  };

  for (const id of [...new Set(marketIds)].sort((a, b) => a - b)) {
    switch (id) {
      case Market.Win:
        add({ key: 'position', label: 'Finishing position', type: 'number', min: 1 });
        break;
      case Market.Place:
      case Market.EachWay:
        add({ key: 'position', label: 'Finishing position', type: 'number', min: 1 });
        add({ key: 'placesPaid', label: 'Places paid', type: 'number', min: 1, default: DEFAULT_PLACES_PAID });
        break;
      case Market.MatchOdds:
        if (fixture.sportId === Sport.Football) {
          score();
        } else {
          add({
            key: 'winner',
            label: 'Result',
            type: 'choice',
            options: [
              { value: 'Home', label: home },
              { value: 'Draw', label: 'Draw' },
              { value: 'Away', label: away },
            ],
          });
        }
        break;
      case Market.CorrectScore:
      case Market.TotalGoals:
        score();
        break;
      case Market.TotalCards:
        add({ key: 'cards', label: 'Total cards', type: 'number', min: 0 });
        break;
      case Market.TotalCorners:
        add({ key: 'corners', label: 'Total corners', type: 'number', min: 0 });
        break;
      case Market.FirstTeamToScore:
        score();
        add({
          key: 'firstToScore',
          label: 'First to score',
          type: 'choice',
          options: [
            { value: 'Home', label: home },
            { value: 'Away', label: away },
            { value: 'None', label: 'No goals' },
          ],
        });
        break;
      default: {
        const runs = runsMarkets[id];
        if (!runs) throw new Error(`don't know how to settle market ${id}`);
        add({
          key: runsKey(runs.innings, runs.over),
          label: `${ordinal(runs.innings)} innings runs after ${runs.over} overs`,
          type: 'number',
          min: 0,
        });
      }
    }
  }
  return [...fields.values()];
}

function num(result: FixtureResult, key: string): number {
  const v = result[key];
  if (v === undefined || v === '') throw new MissingResultError(key);
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new InvalidResultError(`${key} must be a positive number`);
  return n;
}

function str(result: FixtureResult, key: string): string {
  const v = result[key];
  if (v === undefined || v === '') throw new MissingResultError(key);
  return String(v);
}

// TODO whole number lines should push on exact hit, needs a void outcome first
function line(sel: SelectionInfo, actual: number): boolean {
  const target = Number(sel.value);
  if (sel.selection === 'Over') return actual > target;
  if (sel.selection === 'Under') return actual < target;
  throw new Error(`unexpected line selection ${sel.selection}`);
}

function footballWinner(result: FixtureResult) {
  const home = num(result, 'homeScore');
  const away = num(result, 'awayScore');
  return home > away ? 'Home' : home < away ? 'Away' : 'Draw';
}

function placed(result: FixtureResult) {
  const position = num(result, 'position');
  if (position < 1) throw new InvalidResultError('position starts at 1');
  const places = result.placesPaid == null || result.placesPaid === '' ? DEFAULT_PLACES_PAID : num(result, 'placesPaid');
  return position <= places;
}

export function settle(fixture: FixtureInfo, sel: SelectionInfo, result: FixtureResult): Outcome {
  return won(fixture, sel, result) ? 'won' : 'lost';
}

function won(fixture: FixtureInfo, sel: SelectionInfo, result: FixtureResult): boolean {
  switch (sel.marketId) {
    case Market.Win:
      return num(result, 'position') === 1;
    case Market.Place:
    case Market.EachWay:
      return placed(result);
    case Market.MatchOdds:
      if (fixture.sportId === Sport.Football) return footballWinner(result) === sel.selection;
      return str(result, 'winner') === sel.selection;
    case Market.CorrectScore:
      return `${num(result, 'homeScore')}-${num(result, 'awayScore')}` === sel.value;
    case Market.TotalGoals:
      return line(sel, num(result, 'homeScore') + num(result, 'awayScore'));
    case Market.TotalCards:
      return line(sel, num(result, 'cards'));
    case Market.TotalCorners:
      return line(sel, num(result, 'corners'));
    case Market.FirstTeamToScore: {
      const goals = num(result, 'homeScore') + num(result, 'awayScore');
      // a 0-0 doesn't need the extra input
      const first = goals === 0 ? 'None' : str(result, 'firstToScore');
      if (goals > 0 && first === 'None') throw new InvalidResultError('goals were scored, pick who scored first');
      return first === 'None' ? sel.selection === 'Draw' : first === sel.selection;
    }
    default: {
      const runs = runsMarkets[sel.marketId];
      if (!runs) throw new Error(`don't know how to settle market ${sel.marketId}`);
      return line(sel, num(result, runsKey(runs.innings, runs.over)));
    }
  }
}

export function profit(
  bet: { stake: number; price: number },
  sel: SelectionInfo,
  result: FixtureResult,
  outcome: Outcome,
): number {
  if (sel.marketId === Market.EachWay) {
    const half = bet.stake / 2;
    const winPart = num(result, 'position') === 1 ? half * (bet.price - 1) : -half;
    const placePart = outcome === 'won' ? half * (bet.price - 1) * EACH_WAY_FRACTION : -half;
    return round(winPart + placePart);
  }
  return round(outcome === 'won' ? bet.stake * (bet.price - 1) : -bet.stake);
}

const round = (n: number) => Math.round(n * 100) / 100;
