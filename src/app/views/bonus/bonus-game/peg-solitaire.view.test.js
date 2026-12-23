import { BonusGameView } from '#root/dist/src/app/views/bonus/bonus-game/bonus-game.view.js';
import { pegSolitaireGame } from '#root/dist/src/app/games/bonus/peg-solitaire/peg-solitaire.definition.js';
import { PersistenceService } from '#root/dist/src/app/services/persistence/persistence.service.js';

const hole = (index) => $(`.peg-solitaire__hole[data-index="${index}"]`);
const status = () => $('.game__status').textContent;
const stat = (key) => $(`.game__stat-value[data-stat="${key}"]`)?.textContent;

describe('BonusGameView (Peg Solitaire)', () => {
  let view;

  const open = () => {
    view = new BonusGameView(pegSolitaireGame, Math.random);
    view.render();
    view.onEnter();
  };

  beforeEach(() => {
    localStorage.clear();
    // The bonus games already earned: no Explorer toast.
    PersistenceService.getInstance().saveReward('explorer');
  });

  afterEach(() => {
    view.onExit();
    view.destroy();
  });

  it('plays a jump with two clicks', () => {
    open();
    expect($('h1').textContent).toBe('Peg Solitaire');
    expect($$('.peg-solitaire__hole').length).toBe(33);
    expect(status()).toBe('Pick a peg to jump.');
    hole(10).click();
    expect(status()).toBe('Jump to a highlighted hole.');
    expect(hole(24).classList.contains('peg-solitaire__hole--target')).toBeTruthy();
    hole(24).click();
    expect(hole(10).classList.contains('peg-solitaire__hole--empty')).toBeTruthy();
    expect(hole(24).classList.contains('peg-solitaire__hole--peg')).toBeTruthy();
    expect(stat('pegs')).toBe('31');
    expect(stat('moves')).toBe('1');
  });

  it('tallies the round and keeps the fewest pegs left', () => {
    open();
    // Two pegs, one jump from the end.
    view._game.pegs.fill(false);
    view._game.pegs[2] = true;
    view._game.pegs[3] = true;
    // The board follows the pegs set above.
    view.update();
    hole(2).click();
    hole(4).click();
    expect(status()).toContain('One peg left: you win!');
    expect(PersistenceService.getInstance().tally('peg-solitaire', 'english-off')).toEqual({ wins: 1, draws: 0, losses: 0 });
    expect(PersistenceService.getInstance().best('peg-solitaire', 'english-off')).toBe(1);
  });
});
