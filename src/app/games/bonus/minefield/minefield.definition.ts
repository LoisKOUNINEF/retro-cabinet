import {
  MinefieldBoardComponent, type MinefieldBoardConfig, type MinefieldView,
} from '../../../components/minefield-board/minefield-board.component.js';
import { choiceOf, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { SIZES, type Size, type MineCell } from './rules.js';
import { Minefield } from './minefield.js';

export const SIZE_OPTION: GameOption<Size> = {
  key: 'size',
  label: 'Size',
  choices: [
    { value: 'easy', label: 'Easy: 9x9, 10 Mines' },
    { value: 'medium', label: 'Medium: 16x16, 40 Mines' },
    { value: 'hard', label: 'Hard: 30x16, 99 Mines' },
  ],
  defaultValue: 'easy',
};

export const MINEFIELD_OPTIONS: GameOption[] = [SIZE_OPTION];

// What the board shows of a cell: as played, and once lost, the mines and the wrong flags.
function viewOf(game: Minefield, cell: MineCell, index: number): MinefieldView {
  if (index === game.exploded) return 'exploded';
  if (game.exploded !== null) {
    if (cell.mine && cell.state !== 'flag') return 'mine';
    if (!cell.mine && cell.state === 'flag') return 'wrong';
  }
  return cell.state;
}

export const minefieldGame: BonusGameDefinition<Minefield, MinefieldBoardConfig> = {
  id: 'minefield',
  options: MINEFIELD_OPTIONS,
  create: (settings: Settings, random: Random) => new Minefield({ ...SIZES[choiceOf(settings, SIZE_OPTION)], random }),
  board: {
    create: (el, config, onSelect) => new MinefieldBoardComponent(el, config, onSelect),
    config: (game) => ({
      rows: game.rows,
      columns: game.columns,
      // Counts only once dug: a hidden cell gives nothing away, and stays equal when the mines are laid.
      cells: game.cells.map((cell, i) => ({ view: viewOf(game, cell, i), count: cell.state === 'open' ? cell.count : 0 })),
      cursor: game.cursor,
      locked: game.isOver,
    }),
  },
  // A tally (and the best time) per size.
  results: {
    kind: 'tally',
    key: (settings) => choiceOf(settings, SIZE_OPTION),
    draws: false,
    best: { label: 'Best time (s)', score: (game) => game.timeTaken },
  },
};
