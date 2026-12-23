import { pick, shuffle, type Random } from '../../random.js';
import { EMPTY } from './pegs.js';

export type CodeDifficulty = 'easy' | 'normal' | 'hard';

export interface Rules {
  pegs: number;
  colours: number;
  repeats: boolean;
  // Empty holes are a colour of their own, in the code and in guesses.
  empty: boolean;
}

export const RULES: Record<CodeDifficulty, Rules> = {
  easy: { pegs: 4, colours: 6, repeats: false, empty: false },
  normal: { pegs: 4, colours: 6, repeats: true, empty: false },
  hard: { pegs: 5, colours: 8, repeats: true, empty: true },
};

// The pegs a rule set plays with, as PEGS indices: its colours, then Empty if allowed.
export const palette = ({ colours, empty }: Rules): number[] => [...Array.from({ length: colours }, (_, i) => i), ...(empty ? [EMPTY] : [])];

// The secret code: any of the pegs, or each at most once when repeats aren't allowed.
export function randomCode(rules: Rules, random: Random): number[] {
  const pegs = palette(rules);
  return rules.repeats ? Array.from({ length: rules.pegs }, () => pick(pegs, random)) : shuffle(pegs, random).slice(0, rules.pegs);
}

export interface Feedback {
  // Right colour, right place.
  exact: number;
  // Right colour, wrong place.
  misplaced: number;
}

export interface Guess extends Feedback {
  pegs: readonly number[];
}

// Counted as usual: the pegs in place, then each colour's matches (the fewer of its counts in
// the code and the guess) not already in place.
export function score(code: readonly number[], guess: readonly number[]): Feedback {
  const exact = code.filter((peg, i) => guess[i] === peg).length;
  const counts = (pegs: readonly number[]) => pegs.reduce((map, peg) => map.set(peg, (map.get(peg) ?? 0) + 1), new Map<number, number>());
  const inGuess = counts(guess);
  const common = [...counts(code)].reduce((total, [peg, count]) => total + Math.min(count, inGuess.get(peg) ?? 0), 0);
  return { exact, misplaced: common - exact };
}

// "4 pegs, 6 colours, no repeats", under the board.
export const describeRules = ({ pegs, colours, repeats, empty }: Rules) =>
  `${pegs} pegs, ${colours} colours${empty ? ' and empty holes' : ''}, ${repeats ? 'repeats allowed' : 'no repeats'}`;
