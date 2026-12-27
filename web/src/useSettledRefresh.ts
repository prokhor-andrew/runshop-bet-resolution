import { useQueryClient } from '@tanstack/react-query';
import type { FixtureDetail } from './api';

export function useSettledRefresh() {
  const queryClient = useQueryClient();
  return (fixture: FixtureDetail) => {
    queryClient.setQueryData(['fixture', fixture.id], fixture);
    for (const key of ['fixtures', 'bets', 'pnl']) queryClient.invalidateQueries({ queryKey: [key] });
  };
}
