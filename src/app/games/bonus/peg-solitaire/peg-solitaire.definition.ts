import { PegSolitaireBoardComponent, type PegSolitaireBoardConfig } from '../../../components/peg-solitaire-board/peg-solitaire-board.component.js';
import { choiceOf, isOn, onOff, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { CENTRE, onBoard, type BoardName } from './boards.js';
import { PegSolitaire } from './peg-solitaire.js';

export const BOARD_OPTION: GameOption<BoardName> = {
  key: 'board',
  label: 'Board',
  choices: [{ value: 'english', label: 'English (33)' }, { value: 'european', label: 'European (37)' }],
};

// Moves may be taken back, one at a time, until the round ends.
export const UNDO_OPTION = onOff('undo', 'Undo');

// The last peg has to end in the centre to win. English board only: no round on the
// European one can end there (see boards.ts).
export const CENTRE_OPTION = onOff('centre', 'Finish in the centre');

export const PEG_SOLITAIRE_OPTIONS: GameOption[] = [BOARD_OPTION, UNDO_OPTION, CENTRE_OPTION];

export const pegSolitaireGame: BonusGameDefinition<PegSolitaire, PegSolitaireBoardConfig> = {
  id: 'peg-solitaire',
  options: PEG_SOLITAIRE_OPTIONS,
  create: (settings: Settings, _random: Random) => new PegSolitaire({
    board: choiceOf(settings, BOARD_OPTION),
    undo: isOn(settings, UNDO_OPTION),
    centre: isOn(settings, CENTRE_OPTION),
  }),
  board: {
    create: (el, config, onSelect) => new PegSolitaireBoardComponent(el, config, onSelect),
    config: (game) => {
      const targets = game.targets.map((jump) => jump.to);
      return {
        holes: game.pegs.map((peg, i) => ({
          state: !onBoard(game.layout, i) ? 'off' as const : peg ? 'peg' as const : 'empty' as const,
          selected: i === game.selected,
          target: targets.includes(i),
          disabled: !game.canPick(i),
        })),
        cursor: game.cursor,
        centre: game.centreFinish ? CENTRE : null,
        // null: the option is off, no Undo button.
        canUndo: game.undo ? game.canUndo : null,
      };
    },
  },
  // A tally, and the fewest pegs left in any round, per board (and, on the English board, centre rule).
  results: {
    kind: 'tally',
    key: (settings) => {
      const board = choiceOf(settings, BOARD_OPTION);
      return board === 'english' ? `${board}-${choiceOf(settings, CENTRE_OPTION)}` : board;
    },
    draws: false,
    best: { label: 'Fewest pegs left', score: (game) => game.pegsLeft, everyRound: true },
  },
};
