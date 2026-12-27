export type Outcome = 'won' | 'lost';
export type FixtureResult = Record<string, number | string>;

export interface FixtureSummary {
  id: number;
  label: string;
  kind: 'individual' | 'participant';
  sport: string;
  startsAt: string;
  bets: number;
  openBets: number;
  staked: number;
  pnl: number | null;
  resolvedAt: string | null;
}

export type Field =
  | { key: string; label: string; type: 'number'; min?: number; default?: number }
  | { key: string; label: string; type: 'choice'; options: { value: string; label: string }[] };

export interface SelectionPreview {
  id: string;
  market: string;
  selection: string;
  value: string | null;
  bets: number;
  staked: number;
  outcome: Outcome | null;
  pnl: number | null;
}

export interface Preview {
  result: FixtureResult;
  selections: SelectionPreview[];
  missing: string[];
  errors: string[];
}

export interface FixtureDetail extends Omit<Preview, 'result'> {
  id: number;
  label: string;
  kind: 'individual' | 'participant';
  sport: string;
  home: string | null;
  away: string | null;
  startsAt: string;
  fields: Field[];
  result: FixtureResult | null;
  resolvedAt: string | null;
}

export interface Bet {
  id: number;
  placedAt: string;
  stake: number;
  price: number;
  status: 'open' | Outcome;
  pnl: number | null;
  resolvedAt: string | null;
  traderId: string;
  trader: string;
  fixtureId: number;
  market: string;
  selection: string;
  value: string | null;
}

export interface TraderPnl {
  id: string;
  name: string;
  bets: number;
  won: number;
  staked: number;
  pnl: number;
  series: { at: string; pnl: number }[];
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body?.message ?? res.statusText, res.status, body);
  return body as T;
}

export const api = {
  fixtures: () => request<FixtureSummary[]>('/api/fixtures'),
  fixture: (id: number) => request<FixtureDetail>(`/api/fixtures/${id}`),
  preview: (id: number, result: FixtureResult) =>
    request<Preview>(`/api/fixtures/${id}/preview`, { method: 'POST', body: JSON.stringify({ result }) }),
  resolve: (id: number, result: FixtureResult) =>
    request<FixtureDetail>(`/api/fixtures/${id}/result`, { method: 'PUT', body: JSON.stringify({ result }) }),
  reopen: (id: number) => request<FixtureDetail>(`/api/fixtures/${id}/result`, { method: 'DELETE' }),
  bets: () => request<Bet[]>('/api/bets'),
  pnl: () => request<TraderPnl[]>('/api/pnl'),
};
