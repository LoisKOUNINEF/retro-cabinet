import { defaultSettings } from '#root/dist/src/app/games/options.js';
import { alienSmashGame } from '#root/dist/src/app/games/bonus/alien-smash/alien-smash.definition.js';
import { codeBreakerGame } from '#root/dist/src/app/games/bonus/code-breaker/code-breaker.definition.js';
import { dotsAndBoxesGame } from '#root/dist/src/app/games/bonus/dots-and-boxes/dots-and-boxes.definition.js';
import { matchFourGame } from '#root/dist/src/app/games/bonus/match-four/match-four.definition.js';
import { matchingPairsGame } from '#root/dist/src/app/games/bonus/matching-pairs/matching-pairs.definition.js';
import { minefieldGame } from '#root/dist/src/app/games/bonus/minefield/minefield.definition.js';
import { navalBattleGame } from '#root/dist/src/app/games/bonus/naval-battle/naval-battle.definition.js';
import { pegSolitaireGame } from '#root/dist/src/app/games/bonus/peg-solitaire/peg-solitaire.definition.js';
import { noughtsCrossesGame } from '#root/dist/src/app/games/bonus/noughts-and-crosses/noughts-and-crosses.definition.js';
import { shutTheBoxGame } from '#root/dist/src/app/games/bonus/shut-the-box/shut-the-box.definition.js';
import { wariGame } from '#root/dist/src/app/games/bonus/wari/wari.definition.js';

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

// The opponent is to play, cards to turn back…
const isWaiting = (game) => game.nextTickIn() !== null;

// Ticks until the round waits for the player again. Minefield's clock never stops: it just runs a little.
const settle = (game) => {
  for (let i = 0; i < 200 && isWaiting(game); i++) game.tick(game.nextTickIn());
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
      const copy = roundTrip(definition, game);
      expect(copy.status).toBe(game.status);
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

  it('go on when saved during a wait: the opponent plays, the cards turn back', () => {
    [...OPPONENTS, [matchingPairsGame, {}]].forEach(([definition, settings]) => {
      const game = create(definition, settings);
      MOVES[definition.id](game);
      expect(isWaiting(game)).toBe(true);
      const copy = roundTrip(definition, game);
      expect(isWaiting(copy)).toBe(true);
      settle(copy);
      expect(isWaiting(copy)).toBe(false);
    });
  });

  it("have the restored game's methods: the opponent plays on a restored board", () => {
    const game = create(matchFourGame);
    game.select(3);
    settle(game);
    const copy = roundTrip(matchFourGame, game);
    copy.select(2);
    expect(isWaiting(copy)).toBe(true);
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
