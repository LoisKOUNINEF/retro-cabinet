import { defaultSettings } from '#root/dist/src/app/games/game.js';
import { alienSmashGame } from '#root/dist/src/app/games/bonus/alien-smash/alien-smash.js';
import { codeBreakerGame } from '#root/dist/src/app/games/bonus/code-breaker/code-breaker.js';
import { dotsAndBoxesGame } from '#root/dist/src/app/games/bonus/dots-and-boxes/dots-and-boxes.js';
import { matchFourGame } from '#root/dist/src/app/games/bonus/match-four/match-four.js';
import { matchingPairsGame } from '#root/dist/src/app/games/bonus/matching-pairs/matching-pairs.js';
import { minefieldGame } from '#root/dist/src/app/games/bonus/minefield/minefield.js';
import { navalBattleGame } from '#root/dist/src/app/games/bonus/naval-battle/naval-battle.js';
import { pegSolitaireGame } from '#root/dist/src/app/games/bonus/peg-solitaire/peg-solitaire.js';
import { noughtsCrossesGame } from '#root/dist/src/app/games/bonus/noughts-and-crosses/noughts-and-crosses.js';
import { shutTheBoxGame } from '#root/dist/src/app/games/bonus/shut-the-box/shut-the-box.js';
import { wariGame } from '#root/dist/src/app/games/bonus/wari/wari.js';

// A seeded random, so each round is the same on every run but not all zeros.
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Each game's first move(s) as the player would play them.
const MOVES = {
  'match-four': (game) => game.select(3),
  'noughts-and-crosses': (game) => game.select(4),
  'dots-and-boxes': (game) => game.select(0),
  wari: (game) => game.select(2),
  minefield: (game) => {
    game.select(0);
    game.select(game.cells.findIndex((cell) => cell.state === 'hidden'), 'flag');
  },
  'code-breaker': (game) => {
    game.palette.slice(0, game.ruleSet.pegs).forEach((peg) => game.select(peg));
    game.select(0, 'check');
    game.select(game.palette[0]);
  },
  'matching-pairs': (game) => {
    game.select(0);
    game.select(1);
  },
  'naval-battle': (game) => {
    game.select(0, 'random');
    game.select(0, 'start');
    game.select(0);
  },
  'shut-the-box': (game) => game.select(2, 'roll'),
  'peg-solitaire': (game) => {
    game.select(10);
    game.select(24);
    game.select(31);
  },
};

// Ticks until the round waits for the player again (the opponent answered, the dice landed…).
const settle = (game) => {
  for (let i = 0; i < 1000 && !game.isOver && game.awaitsPlayer === false; i++) game.tick(game.nextTickIn() ?? 0);
};

const DEFINITIONS = [matchFourGame, noughtsCrossesGame, dotsAndBoxesGame, wariGame, minefieldGame, codeBreakerGame, matchingPairsGame, navalBattleGame, shutTheBoxGame, pegSolitaireGame];
// Each game played against an opponent, with the options giving it one.
const OPPONENTS = [
  [matchFourGame, {}],
  [noughtsCrossesGame, {}],
  [dotsAndBoxesGame, {}],
  [wariGame, {}],
  [navalBattleGame, {}],
  [shutTheBoxGame, { players: 'ai' }],
];

const create = (definition, settings = {}) => definition.create({ ...defaultSettings(definition.options), ...settings }, seeded());

// Saves are stored as JSON: anything it can't hold (undefined, Map, NaN, a class's methods…) would be lost.
const roundTrip = (definition, game) => {
  const snapshot = game.snapshot();
  const stored = JSON.parse(JSON.stringify(snapshot));
  expect(stored).toEqual(snapshot);
  const copy = create(definition);
  copy.restore(stored);
  expect(copy.snapshot()).toEqual(snapshot);
  return copy;
};

describe('Saved bonus rounds', () => {
  it('come back the same after a trip through localStorage, for every turn-based game', () => {
    DEFINITIONS.forEach((definition) => {
      const game = create(definition);
      MOVES[definition.id](game);
      settle(game);
      expect(game.awaitsPlayer).toBe(true);
      const copy = roundTrip(definition, game);
      expect(copy.status).toBe(game.status);
      expect(copy.awaitsPlayer).toBe(true);
      expect(copy.nextTickIn()).toBe(game.nextTickIn());
    });
  });

  it('come back the same for Alien Smash, aliens up included', () => {
    const game = create(alienSmashGame);
    for (let i = 0; i < 40; i++) game.tick(50);
    game.select(game.holes.findIndex((hole) => hole.target && hole.state === 'up'));
    expect(game.score).toBeGreaterThan(0);
    roundTrip(alienSmashGame, game);
  });

  it("don't wait for the player while the opponent is to play, then do once it has", () => {
    OPPONENTS.forEach(([definition, settings]) => {
      const game = create(definition, settings);
      MOVES[definition.id](game);
      expect(game.awaitsPlayer).toBe(false);
      settle(game);
      expect(game.awaitsPlayer).toBe(true);
    });
  });

  it("have the restored game's methods: the opponent plays on a restored board", () => {
    const game = create(matchFourGame);
    game.select(3);
    settle(game);
    const copy = roundTrip(matchFourGame, game);
    copy.select(2);
    expect(copy.awaitsPlayer).toBe(false);
    settle(copy);
    expect(copy.game.board.filter((disc) => disc !== null).length).toBe(4);
  });

  it('throw on a save that does not fit the round, rather than restoring it wrong', () => {
    const game = create(minefieldGame);
    expect(() => game.restore({ ...game.snapshot(), cells: [] })).toThrow();
    const dots = create(dotsAndBoxesGame);
    expect(() => dots.restore({ ...dots.snapshot(), board: undefined })).toThrow();
    const naval = create(navalBattleGame);
    expect(() => naval.restore({ ...naval.snapshot(), enemy: { ships: [], shots: [] } })).toThrow();
  });
});
