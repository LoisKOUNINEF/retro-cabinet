import { TicTacToeBoardComponent, type TicTacToeBoardConfig } from '../../../components/tictactoe-board/tictactoe-board.component.js';
import { choiceOf, DIFFICULTY_OPTION, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { FIRST_OPTION } from '../turns.js';
import type { Mark } from './tictactoe.js';
import { NoughtsCrosses } from './noughts-and-crosses.js';

export const MARK_OPTION: GameOption<Mark> = { key: 'mark', label: 'I play', choices: [{ value: 'X', label: 'X' }, { value: 'O', label: 'O' }] };

// Me against Evil Me (as in Malcolm in the Middle): the player is Me, the AI Evil Me.
export const EVIL_ME_FIRST_OPTION: GameOption<'you' | 'ai'> = { ...FIRST_OPTION, choices: [{ value: 'you', label: 'Me' }, { value: 'ai', label: 'Evil Me' }] };

export const TICTACTOE_OPTIONS: GameOption[] = [DIFFICULTY_OPTION, MARK_OPTION, EVIL_ME_FIRST_OPTION];

export const noughtsCrossesGame: BonusGameDefinition<NoughtsCrosses, TicTacToeBoardConfig> = {
  id: 'noughts-and-crosses',
  // Its id when it was the only bonus game: tallies and options carry over.
  storageId: 'secret',
  options: TICTACTOE_OPTIONS,
  create: (settings: Settings, random: Random) => new NoughtsCrosses({
    playerMark: choiceOf(settings, MARK_OPTION),
    difficulty: choiceOf(settings, DIFFICULTY_OPTION),
    aiFirst: choiceOf(settings, FIRST_OPTION) === 'ai',
    random,
  }),
  board: {
    create: (el, config, onSelect) => new TicTacToeBoardComponent(el, config, onSelect),
    config: ({ game, cursor, locked }) => ({ board: [...game.board], winLine: game.winLine, cursor, locked }),
  },
  // Results are kept per difficulty, tallied as the two sides: me against Evil Me.
  results: { kind: 'tally', key: (settings) => choiceOf(settings, DIFFICULTY_OPTION), labels: { wins: 'Me', losses: 'Evil Me' } },
};
