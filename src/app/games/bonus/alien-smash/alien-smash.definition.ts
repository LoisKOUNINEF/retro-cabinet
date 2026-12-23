import { AlienSmashBoardComponent, type AlienSmashBoardConfig } from '../../../components/alien-smash-board/alien-smash-board.component.js';
import { choiceOf, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { AlienSmash, type Speed } from './alien-smash.js';

export const TIME_OPTION: GameOption<'15' | '30' | '60'> = {
  key: 'time',
  label: 'Time',
  choices: [{ value: '15', label: '15 s' }, { value: '30', label: '30 s' }, { value: '60', label: '60 s' }],
  defaultValue: '30',
};

export const SPEED_OPTION: GameOption<Speed> = {
  key: 'speed',
  label: 'Speed',
  choices: [{ value: 'slow', label: 'Slow' }, { value: 'normal', label: 'Normal' }, { value: 'fast', label: 'Fast' }],
  defaultValue: 'normal',
};

export const ALIEN_SMASH_OPTIONS: GameOption[] = [TIME_OPTION, SPEED_OPTION];

export const alienSmashGame: BonusGameDefinition<AlienSmash, AlienSmashBoardConfig> = {
  id: 'alien-smash',
  options: ALIEN_SMASH_OPTIONS,
  create: (settings: Settings, random: Random) => new AlienSmash({
    seconds: Number(choiceOf(settings, TIME_OPTION)),
    speed: choiceOf(settings, SPEED_OPTION),
    random,
  }),
  board: {
    create: (el, config, onSelect) => new AlienSmashBoardComponent(el, config, onSelect),
    config: (game, active) => ({
      holes: game.holes.map(({ target, state, points }) => ({ target, state, points })),
      cursor: game.cursor,
      active,
    }),
  },
  // A score table per time and speed.
  results: { kind: 'scores', key: (settings) => `${choiceOf(settings, TIME_OPTION)}-${choiceOf(settings, SPEED_OPTION)}` },
  realtime: true,
};
