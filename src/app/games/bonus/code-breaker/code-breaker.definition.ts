import { CodeBreakerBoardComponent, type CodeBreakerBoardConfig } from '../../../components/code-breaker-board/code-breaker-board.component.js';
import { choiceOf, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { RULES, describeRules, type Difficulty } from './rules.js';
import { CodeBreaker } from './code-breaker.js';

export const DIFFICULTY_OPTION: GameOption<Difficulty> = {
  key: 'difficulty',
  label: 'Difficulty',
  choices: [
    { value: 'easy', label: 'Easy' },
    { value: 'normal', label: 'Normal' },
    { value: 'hard', label: 'Hard' },
  ],
  defaultValue: 'normal',
};

export const TRIES_OPTION: GameOption<'8' | '10' | '12'> = {
  key: 'tries',
  label: 'Tries',
  choices: [{ value: '8', label: '8' }, { value: '10', label: '10' }, { value: '12', label: '12' }],
  defaultValue: '10',
};

export const CODE_BREAKER_OPTIONS: GameOption[] = [DIFFICULTY_OPTION, TRIES_OPTION];

export const codeBreakerGame: BonusGameDefinition<CodeBreaker, CodeBreakerBoardConfig> = {
  id: 'code-breaker',
  options: CODE_BREAKER_OPTIONS,
  create: (settings: Settings, random: Random) => new CodeBreaker({
    rules: RULES[choiceOf(settings, DIFFICULTY_OPTION)],
    tries: Number(choiceOf(settings, TRIES_OPTION)),
    random,
  }),
  board: {
    create: (el, config, onSelect) => new CodeBreakerBoardComponent(el, config, onSelect),
    config: (game) => ({
      pegs: game.ruleSet.pegs,
      rules: describeRules(game.ruleSet),
      tries: game.tries,
      guesses: game.guesses.map(({ pegs, exact, misplaced }) => ({ pegs, exact, misplaced })),
      current: game.current,
      cursor: game.cursor,
      palette: game.palette.map((peg) => ({ peg, disabled: !game.canPlace(peg) })),
      // Shown once the round is over.
      code: game.isOver ? game.code : null,
      full: game.isFull,
      locked: game.isOver,
    }),
  },
  // A tally (and the fewest guesses) per difficulty and tries.
  results: {
    kind: 'tally',
    key: (settings) => `${choiceOf(settings, DIFFICULTY_OPTION)}-${choiceOf(settings, TRIES_OPTION)}`,
    draws: false,
    best: { label: 'Fewest guesses', score: (game) => game.guesses.length },
  },
};
