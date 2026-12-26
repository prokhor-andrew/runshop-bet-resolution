export const Sport = {
  Football: 10001,
  Cricket: 10004,
} as const;

export const Market = {
  Win: 1,
  Place: 2,
  EachWay: 5,
  MatchOdds: 11,
  CorrectScore: 12,
  TotalGoals: 13,
  TotalCards: 14,
  TotalCorners: 15,
  FirstTeamToScore: 16,
} as const;

// "Total runs Nth over X innings" markets -> which innings / over they refer to
export const runsMarkets: Record<number, { innings: 1 | 2; over: number }> = {
  22: { innings: 1, over: 6 },
  23: { innings: 1, over: 10 },
  24: { innings: 1, over: 15 },
  25: { innings: 1, over: 20 },
  26: { innings: 2, over: 6 },
  27: { innings: 2, over: 10 },
  28: { innings: 2, over: 15 },
  29: { innings: 2, over: 20 },
};

export function sportName(sportId: number) {
  if (sportId === Sport.Football) return 'Football';
  if (sportId === Sport.Cricket) return 'Cricket';
  return 'Horse racing';
}
