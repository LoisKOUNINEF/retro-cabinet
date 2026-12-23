import { ShutTheBoxBoardComponent, type ShutTheBoxBoardConfig } from '../../../components/shut-the-box-board/shut-the-box-board.component.js';
import { choiceOf, isOn, onOff, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { ShutTheBox } from './shut-the-box.js';

export const TILES_OPTION: GameOption<'9' | '10' | '12'> = {
  key: 'tiles',
  label: 'Tiles',
  choices: [{ value: '9', label: '1 to 9' }, { value: '10', label: '1 to 10' }, { value: '12', label: '1 to 12' }],
};

export const PLAYERS_OPTION: GameOption<'solo' | 'ai'> = {
  key: 'players',
  label: 'Players',
  choices: [{ value: 'solo', label: 'Solo' }, { value: 'ai', label: 'Vs opponent' }],
};

// Once every tile from 7 up is shut, a single die may be rolled instead of two.
export const ONE_DIE_OPTION = onOff('oneDie', 'One die');

export const SHUT_THE_BOX_OPTIONS: GameOption[] = [TILES_OPTION, PLAYERS_OPTION, ONE_DIE_OPTION];

export const shutTheBoxGame: BonusGameDefinition<ShutTheBox, ShutTheBoxBoardConfig> = {
  id: 'shut-the-box',
  options: SHUT_THE_BOX_OPTIONS,
  create: (settings: Settings, random: Random) => new ShutTheBox({
    tiles: Number(choiceOf(settings, TILES_OPTION)),
    vs: choiceOf(settings, PLAYERS_OPTION) === 'ai',
    oneDie: isOn(settings, ONE_DIE_OPTION),
    random,
  }),
  board: {
    create: (el, config, onSelect) => new ShutTheBoxBoardComponent(el, config, onSelect),
    config: (game) => ({
      tiles: game.shut.player.map((shut, i) => ({
        state: shut ? 'shut' as const : game.selected.includes(i + 1) ? 'selected' as const : 'open' as const,
        disabled: !game.canToggle(i + 1),
      })),
      opponent: game.vs ? [...game.shut.ai] : null,
      turn: game.turn,
      dice: [...game.dice],
      total: game.phase === 'pick' ? game.total : null,
      selectedSum: game.selectedSum,
      canRoll: game.canRoll,
      // null: the option is off, no single-die button.
      canRollOne: game.oneDie ? game.canRoll && game.canRollOne() : null,
      cursor: game.cursor,
    }),
  },
  // A tally, and the lowest score of any round, per tile count, players and dice rule.
  results: {
    kind: 'tally',
    key: (settings) => `${choiceOf(settings, TILES_OPTION)}-${choiceOf(settings, PLAYERS_OPTION)}-${choiceOf(settings, ONE_DIE_OPTION)}`,
    // Solo rounds are won or lost.
    draws: (settings) => choiceOf(settings, PLAYERS_OPTION) === 'ai',
    best: { label: 'Lowest score', score: (game) => game.playerScore, everyRound: true },
  },
};
