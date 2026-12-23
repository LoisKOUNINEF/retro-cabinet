import { BonusGameView } from '#root/dist/src/app/views/bonus/bonus-game/bonus-game.view.js';
import { matchFourGame } from '#root/dist/src/app/games/bonus/match-four/match-four.definition.js';
import { wariGame } from '#root/dist/src/app/games/bonus/wari/wari.definition.js';
import { matchingPairsGame } from '#root/dist/src/app/games/bonus/matching-pairs/matching-pairs.definition.js';
import { dotsAndBoxesGame } from '#root/dist/src/app/games/bonus/dots-and-boxes/dots-and-boxes.definition.js';
import { navalBattleGame } from '#root/dist/src/app/games/bonus/naval-battle/naval-battle.definition.js';
import { PersistenceService } from '#root/dist/src/app/services/persistence/persistence.service.js';

const startBattle = () => {
  $('[data-action="random"]').click();
  $('[data-action="start"]').click();
};

// A press on the focused button, as Tab and screen reader users make it.
const GAMES = [
  { name: 'Match Four', game: matchFourGame, key: 'column-2' },
  { name: 'Wari', game: wariGame, key: 'pit-2' },
  { name: 'Matching Pairs', game: matchingPairsGame, key: 'card-2', spent: true },
  { name: 'Dots and Boxes', game: dotsAndBoxesGame, key: 'line-2', spent: true },
  { name: 'Naval Battle', game: navalBattleGame, key: 'fire-2', spent: true, before: startBattle },
];

describe('BonusGameView (focus on the boards)', () => {
  let view;
  const focusKey = () => document.activeElement?.dataset.focusKey;

  const open = (game) => {
    view = new BonusGameView(game, () => 0);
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

  GAMES.forEach(({ name, game, key, spent, before }) => {
    it(`${name}: keeps the focus on the control used, through the opponent's answer`, () => {
      open(game);
      before?.();
      $(`[data-focus-key="${key}"]`).focus();

      document.activeElement.click();
      expect(focusKey()).toBe(key);
      advanceTimersByTime(20_000);
      expect(focusKey()).toBe(key);

      if (!spent) return;
      // Used up: it stays there, but a press does nothing.
      expect(document.activeElement.getAttribute('aria-disabled')).toBe('true');
      const board = JSON.stringify(view._game.snapshot());
      document.activeElement.click();
      expect(JSON.stringify(view._game.snapshot())).toBe(board);
    });
  });

  it('starts the next round with Enter from a control that is used up, not in mid-round', () => {
    open(matchFourGame);
    const enter = () => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true, cancelable: true }));
    $('[data-focus-key="column-2"]').focus();
    document.activeElement.click();
    const round = view._game;

    // The opponent is thinking: the column is unavailable, and Enter stays its own.
    enter();
    expect(view._game).toBe(round);

    round.game.result = 'draw';
    view.update();
    enter();
    expect(view._game).not.toBe(round);
    expect(focusKey()).toBe('column-2');
  });
});
