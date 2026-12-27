import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FixturePanel from './FixturePanel';
import { api, type FixtureDetail, type FixtureResult } from '../api';

vi.mock('../api', async (orig) => ({
  ...(await orig<typeof import('../api')>()),
  api: { preview: vi.fn(), resolve: vi.fn(), reopen: vi.fn() },
}));

const fixture: FixtureDetail = {
  id: 1,
  label: 'Fulham v Spurs',
  kind: 'participant',
  sport: 'Football',
  home: 'Fulham',
  away: 'Spurs',
  startsAt: '2023-06-28T15:00:00Z',
  fields: [
    { key: 'homeScore', label: 'Fulham goals', type: 'number', min: 0 },
    { key: 'awayScore', label: 'Spurs goals', type: 'number', min: 0 },
  ],
  result: null,
  resolvedAt: null,
  selections: [
    { id: 'a', market: 'Match Odds', selection: 'Home', value: null, bets: 3, staked: 300, outcome: null, pnl: null },
  ],
  missing: ['homeScore'],
  errors: [],
};

// fake server: home win if both scores are in
function fakePreview(_id: number, result: FixtureResult) {
  const done = result.homeScore !== undefined && result.awayScore !== undefined;
  const won = done && Number(result.homeScore) > Number(result.awayScore);
  return Promise.resolve({
    result,
    missing: done ? [] : ['homeScore'],
    errors: [],
    selections: [
      {
        ...fixture.selections[0],
        outcome: done ? (won ? ('won' as const) : ('lost' as const)) : null,
        pnl: done ? (won ? 450 : -300) : null,
      },
    ],
  });
}

function renderPanel(onResolved = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <FixturePanel fixture={fixture} onResolved={onResolved} />
    </QueryClientProvider>,
  );
  return onResolved;
}

beforeEach(() => {
  vi.mocked(api.preview).mockImplementation(fakePreview);
  vi.mocked(api.resolve).mockResolvedValue({ ...fixture, resolvedAt: '2023-06-28T18:00:00Z' });
});

describe('FixturePanel', () => {
  it('only lets you settle once the result is complete', async () => {
    renderPanel();
    const settle = screen.getByRole('button', { name: /settle 3 bets/i });
    expect(settle).toBeDisabled();

    await userEvent.type(screen.getByLabelText('Fulham goals'), '2');
    await userEvent.type(screen.getByLabelText('Spurs goals'), '1');

    await waitFor(() => expect(settle).toBeEnabled());
    expect(screen.getByText('Won')).toBeInTheDocument();
  });

  it('sends the result and reports back', async () => {
    const onResolved = renderPanel();
    await userEvent.type(screen.getByLabelText('Fulham goals'), '0');
    await userEvent.type(screen.getByLabelText('Spurs goals'), '0');
    await waitFor(() => expect(screen.getByRole('button', { name: /settle/i })).toBeEnabled());

    await userEvent.keyboard('{Control>}{Enter}{/Control}');

    await waitFor(() => expect(onResolved).toHaveBeenCalled());
    expect(api.resolve).toHaveBeenCalledWith(1, { homeScore: 0, awayScore: 0 });
  });
});
