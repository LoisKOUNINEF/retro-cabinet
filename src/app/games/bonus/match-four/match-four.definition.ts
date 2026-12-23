import { MatchFourBoardComponent, type MatchFourBoardConfig } from '../../../components/match-four-board/match-four-board.component.js';
import { DIFFICULTY_OPTION, choiceOf, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import { FIRST_OPTION } from '../turns.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import type { Disc } from './rules.js';
import { MatchFourRound } from './match-four.js';

export const COLOUR_OPTION: GameOption<Disc> = {
  key: 'colour',
  label: 'You play',
  choices: [{ value: 'red', label: 'Red' }, { value: 'yellow', label: 'Yellow' }],
};

export const MATCH_FOUR_OPTIONS: GameOption[] = [DIFFICULTY_OPTION, COLOUR_OPTION, FIRST_OPTION];

export const matchFourGame: BonusGameDefinition<MatchFourRound, MatchFourBoardConfig> = {
  id: 'match-four',
  options: MATCH_FOUR_OPTIONS,
  create: (settings: Settings, random: Random) => new MatchFourRound({
    playerDisc: choiceOf(settings, COLOUR_OPTION),
    difficulty: choiceOf(settings, DIFFICULTY_OPTION),
    aiFirst: choiceOf(settings, FIRST_OPTION) === 'ai',
    random,
  }),
  board: {
    create: (el, config, onSelect) => new MatchFourBoardComponent(el, config, onSelect),
    config: ({ game, cursor, locked }) => ({ board: [...game.board], winLine: game.winLine, lastCell: game.lastCell, cursor, locked }),
  },
  // Results are kept per difficulty.
  results: { kind: 'tally', key: (settings) => choiceOf(settings, DIFFICULTY_OPTION) },
};
