import { WariBoardComponent, type WariBoardConfig } from '../../../components/wari-board/wari-board.component.js';
import { DIFFICULTY_OPTION, choiceOf, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import { FIRST_OPTION } from '../turns.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { PITS_PER_SIDE } from './rules.js';
import { WariRound } from './wari.js';

export const WARI_OPTIONS: GameOption[] = [DIFFICULTY_OPTION, FIRST_OPTION];

export const wariGame: BonusGameDefinition<WariRound, WariBoardConfig> = {
  id: 'wari',
  options: WARI_OPTIONS,
  create: (settings: Settings, random: Random) => new WariRound({
    difficulty: choiceOf(settings, DIFFICULTY_OPTION),
    aiFirst: choiceOf(settings, FIRST_OPTION) === 'ai',
    random,
  }),
  board: {
    create: (el, config, onSelect) => new WariBoardComponent(el, config, onSelect),
    config: (game) => {
      const legal = game.legal;
      return {
        pits: game.pits,
        stores: { ...game.state.stores },
        legal: Array.from({ length: PITS_PER_SIDE }, (_, pit) => legal.includes(pit)),
        lastSown: game.lastSown,
        capturing: game.capturing,
        cursor: game.cursor,
        turn: game.state.turn,
      };
    },
  },
  // Results are kept per difficulty.
  results: { kind: 'tally', key: (settings) => choiceOf(settings, DIFFICULTY_OPTION) },
};
