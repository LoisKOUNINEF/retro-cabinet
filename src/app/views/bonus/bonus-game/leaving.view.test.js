import { BonusGameView } from '#root/dist/src/app/views/bonus/bonus-game/bonus-game.view.js';
import { matchFourGame } from '#root/dist/src/app/games/bonus/match-four/match-four.definition.js';
import { wariGame } from '#root/dist/src/app/games/bonus/wari/wari.definition.js';
import { matchingPairsGame } from '#root/dist/src/app/games/bonus/matching-pairs/matching-pairs.definition.js';
import { dotsAndBoxesGame } from '#root/dist/src/app/games/bonus/dots-and-boxes/dots-and-boxes.definition.js';
import { navalBattleGame } from '#root/dist/src/app/games/bonus/naval-battle/naval-battle.definition.js';
import { PersistenceService } from '#root/dist/src/app/services/persistence/persistence.service.js';

const click = (key) => $(`[data-focus-key="${key}"]`).click();

// A move of the player's that something follows: the opponent's answer, or two cards turning back.
const GAMES = [
  { name: 'Match Four', game: matchFourGame, move: () => click('column-2'), shown: (game) => game.game.board.filter((disc) => disc === 'red').length === 1 },
  { name: 'Wari', game: wariGame, move: () => click('pit-2'), shown: (game) => game.state.pits[2] === 0 && game.state.turn === 'ai' },
  {
    name: 'Matching Pairs',
    game: matchingPairsGame,
    move: (game) => {
      const other = game.cards.findIndex((card) => card.face !== game.cards[0].face);
      click('card-0');
      click(`card-${other}`);
    },
    shown: (game) => game.misses === 1 && game.turningBack,
  },
  { name: 'Dots and Boxes', game: dotsAndBoxesGame, move: () => click('line-2'), shown: (game) => game.board.lines[2] === 'player' },
  {
    name: 'Naval Battle',
    game: navalBattleGame,
    move: () => {
      $('[data-action="random"]').click();
      $('[data-action="start"]').click();
      click('fire-2');
    },
    shown: (game) => game.enemy.shots[2] !== null,
  },
];

describe('BonusGameView (leaving during a wait)', () => {
  let view;

  const open = (game) => {
    view = new BonusGameView(game, () => 0.4);
    view.render();
    view.onEnter();
  };

  beforeEach(() => {
    localStorage.clear();
    PersistenceService.getInstance().saveReward('explorer');
    useFakeTimers();
  });

  afterEach(() => {
    view.onExit();
    view.destroy();
    useRealTimers();
  });

  GAMES.forEach(({ name, game, move, shown }) => {
    it(`${name}: the last move is still there, and the round goes on`, () => {
      open(game);
      move(view._game);
      expect(view._game.nextTickIn() !== null).toBe(true);

      view.onExit();
      view.destroy();
      open(game);
      expect(shown(view._game)).toBe(true);
      advanceTimersByTime(20_000);
      expect(view._game.nextTickIn()).toBe(null);
    });
  });
});
