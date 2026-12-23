import { NavalBattleBoardComponent, type NavalBattleBoardConfig } from '../../../components/naval-battle-board/naval-battle-board.component.js';
import { choiceOf, DIFFICULTY_OPTION, type GameOption, type Settings } from '../../options.js';
import type { Random } from '../../random.js';
import type { BonusGameDefinition } from '../bonus-game.js';
import { FIRST_OPTION } from '../turns.js';
import { NavalBattle } from './naval-battle.js';

export const TURNS_OPTION: GameOption<'one' | 'again'> = {
  key: 'turns',
  label: 'Turns',
  choices: [{ value: 'one', label: 'One shot each' }, { value: 'again', label: 'Hit = shoot again' }],
};

export const SHIPS_OPTION: GameOption<'touch' | 'apart'> = {
  key: 'ships',
  label: 'Ships',
  choices: [{ value: 'touch', label: 'May touch' }, { value: 'apart', label: "Can't touch" }],
};

export const NAVAL_BATTLE_OPTIONS: GameOption[] = [DIFFICULTY_OPTION, { ...FIRST_OPTION, label: 'First shot', choices: [{ value: 'you', label: 'You' }, { value: 'ai', label: 'Enemy' }] }, TURNS_OPTION, SHIPS_OPTION];

export const navalBattleGame: BonusGameDefinition<NavalBattle, NavalBattleBoardConfig> = {
  id: 'naval-battle',
  options: NAVAL_BATTLE_OPTIONS,
  create: (settings: Settings, random: Random) => new NavalBattle({
    difficulty: choiceOf(settings, DIFFICULTY_OPTION),
    aiFirst: choiceOf(settings, FIRST_OPTION) === 'ai',
    hitAgain: choiceOf(settings, TURNS_OPTION) === 'again',
    touching: choiceOf(settings, SHIPS_OPTION) === 'touch',
    random,
  }),
  board: {
    create: (el, config, onSelect) => new NavalBattleBoardComponent(el, config, onSelect),
    config: (game) => ({
      phase: game.phase,
      ownShips: game.player?.ships ?? game.placed,
      // Copies: the board compares them with the last ones shown.
      ownShots: [...(game.player?.shots ?? [])],
      // The AI's ships the player may see: sunk ones, and all of them once the round is lost.
      enemyShips: game.outcome === 'losses' ? game.enemy.ships : game.enemy.sunk,
      enemyShots: [...game.enemy.shots],
      ownSunk: (game.player?.sunk ?? []).map(({ id }) => id),
      enemySunk: game.enemy.sunk.map(({ id }) => id),
      nextShip: game.nextShip?.id ?? null,
      preview: game.preview,
      lastShot: game.lastShot ? { side: game.lastShot.side, cell: game.lastShot.cell } : null,
      cursor: game.cursor,
      locked: game.locked,
    }),
  },
  // A tally (and the fewest shots) per difficulty and turn rule.
  results: {
    kind: 'tally',
    key: (settings) => `${choiceOf(settings, DIFFICULTY_OPTION)}-${choiceOf(settings, TURNS_OPTION)}`,
    draws: false,
    best: { label: 'Fewest shots', score: (game) => game.playerShots },
  },
};
