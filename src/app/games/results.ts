// A value shown under a game, e.g. the pairs found or the misses.
export interface Stat {
  key: string;
  label: string;
  // A count, or text such as "3/8" or "—".
  value: number | string;
}

// Results of a turn-based game, e.g. per difficulty for a bonus game.
export interface Tally {
  wins: number;
  draws: number;
  losses: number;
}

export type TallyResult = keyof Tally;
