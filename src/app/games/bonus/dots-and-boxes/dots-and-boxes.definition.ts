import { DotsAndBoxesBoardComponent, type DotsAndBoxesBoardConfig } from '../../../components/dots-and-boxes-board/dots-and-boxes-board.component.js';
import { choiceOf, DIFFICULTY_OPTION, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { FIRST_OPTION } from '../turns.js';
import { DotsAndBoxes } from './dots-and-boxes.js';

export const SIZE_OPTION: GameOption<'3' | '4' | '5' | '6' | '7'> = {
  key: 'size',
  label: 'Size',
  choices: (['3', '4', '5', '6', '7'] as const).map((n) => ({ value: n, label: `${n}x${n}` })),
  defaultValue: '5',
};

export const DOTS_AND_BOXES_OPTIONS: GameOption[] = [SIZE_OPTION, DIFFICULTY_OPTION, FIRST_OPTION];

export const dotsAndBoxesGame: BonusGameDefinition<DotsAndBoxes, DotsAndBoxesBoardConfig> = {
  id: 'dots-and-boxes',
  options: DOTS_AND_BOXES_OPTIONS,
  create: (settings: Settings, random: Random) => new DotsAndBoxes({
    size: Number(choiceOf(settings, SIZE_OPTION)),
    difficulty: choiceOf(settings, DIFFICULTY_OPTION),
    aiFirst: choiceOf(settings, FIRST_OPTION) === 'ai',
    random,
  }),
  board: {
    create: (el, config, onSelect) => new DotsAndBoxesBoardComponent(el, config, onSelect),
    config: (game) => ({
      size: game.board.size,
      lines: [...game.board.lines],
      boxes: [...game.board.boxes],
      lastLine: game.lastLine,
      cursor: game.cursor.row * game.board.gridSize + game.cursor.column,
      locked: game.locked,
    }),
  },
  // A tally per size and difficulty.
  results: { kind: 'tally', key: (settings) => `${choiceOf(settings, SIZE_OPTION)}-${choiceOf(settings, DIFFICULTY_OPTION)}` },
};
