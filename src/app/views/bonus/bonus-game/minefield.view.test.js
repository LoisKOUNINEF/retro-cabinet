import { BonusGameView } from '#root/dist/src/app/views/bonus/bonus-game/bonus-game.view.js';
import { minefieldGame } from '#root/dist/src/app/games/bonus/minefield/minefield.definition.js';
import { LONG_PRESS_MS } from '#root/dist/src/app/components/minefield-board/long-press.js';
import { PersistenceService } from '#root/dist/src/app/services/persistence/persistence.service.js';

const cell = (index) => $(`.minefield__cell[data-index="${index}"]`);
const status = () => $('.game__status').textContent;
const stat = (key) => $(`.game__stat-value[data-stat="${key}"]`)?.textContent;

describe('BonusGameView (Minefield)', () => {
  let view;

  const open = (random = Math.random) => {
    view = new BonusGameView(minefieldGame, random);
    view.render();
    view.onEnter();
  };

  beforeEach(() => {
    localStorage.clear();
    // The bonus games already earned: no Explorer toast.
    PersistenceService.getInstance().saveReward('explorer');
    useFakeTimers();
  });

  afterEach(() => {
    view.onExit();
    view.destroy();
    useRealTimers();
  });

  it('starts its clock on the first dig, losing no time to the moves in between', () => {
    open();
    expect($('h1').textContent).toBe('Minefield');
    expect($$('.minefield__cell').length).toBe(81);
    expect(status()).toBe('Dig anywhere: the first cell is always safe.');
    advanceTimersByTime(3000);
    expect(stat('time')).toBe('0');

    cell(40).click();
    advanceTimersByTime(1500);
    expect(stat('time')).toBe('1');
    // A flag half-way through a second: the clock keeps the half second already gone.
    const hidden = $$('.minefield__cell--hidden')[0];
    hidden.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    advanceTimersByTime(500);
    expect(stat('time')).toBe('2');
  });

  it('is lost on a mine, and tallied', () => {
    open();
    cell(40).click();
    const mine = view._game.cells.findIndex((c) => c.mine);
    cell(mine).click();
    expect(status()).toContain('Boom!');
    expect(PersistenceService.getInstance().tally('minefield', 'easy')).toEqual({ wins: 0, draws: 0, losses: 1 });
    expect($$('.minefield__cell--mine').length).toBe(9);
    expect(cell(mine).classList.contains('minefield__cell--exploded')).toBeTruthy();
  });

  it('counts the last part of a second in the best time', () => {
    // The same field each time, whose numbers can be opened one by one.
    let seed = 1;
    open(() => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647);
    cell(40).click();
    const safe = () => view._game.cells.flatMap((c, i) => (!c.mine && c.state !== 'open' ? [i] : []));
    while (safe().length > 1) cell(safe()[0]).click();
    expect(safe().length).toBe(1);
    advanceTimersByTime(12_900);
    cell(safe()[0]).click();
    expect(status()).toContain('Cleared in 13 s!');
    expect(PersistenceService.getInstance().best('minefield', 'easy')).toBe(13);
  });

  it('turns a flag into a question mark on a long press, without digging the cell on release', () => {
    open();
    const mark = () => cell(3).className.match(/minefield__cell--(hidden|flag|question|open)/)[1];
    const hold = () => {
      cell(3).dispatchEvent(new window.PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
      advanceTimersByTime(LONG_PRESS_MS);
      // The cell was rebuilt meanwhile: the rest of the press lands on the new one.
      cell(3).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      cell(3).dispatchEvent(new window.PointerEvent('pointerup', { pointerType: 'touch', bubbles: true }));
      cell(3).click();
    };
    hold();
    expect(mark()).toBe('flag');
    hold();
    expect(mark()).toBe('question');
    // The next tap is a dig again.
    cell(3).dispatchEvent(new window.PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
    cell(3).dispatchEvent(new window.PointerEvent('pointerup', { pointerType: 'touch', bubbles: true }));
    cell(3).click();
    expect(mark()).toBe('open');
  });

  it('goes on from the same time after a reload, the last part of a second included', () => {
    open(() => 0);
    cell(40).click();
    advanceTimersByTime(3500);
    window.dispatchEvent(new window.Event('pagehide'));
    const stored = localStorage.getItem('retro-cabinet:save:minefield');
    view.onExit();
    view.destroy();
    // The page is gone: only what pagehide stored counts, and the time away doesn't.
    localStorage.setItem('retro-cabinet:save:minefield', stored);
    advanceTimersByTime(60_000);

    open();
    expect(stat('time')).toBe('3');
    advanceTimersByTime(500);
    expect(stat('time')).toBe('4');
  });

  it('keeps its clock running on a page that comes back after pagehide', () => {
    open(() => 0);
    cell(40).click();
    advanceTimersByTime(1500);
    window.dispatchEvent(new window.Event('pagehide'));
    advanceTimersByTime(1500);
    expect(stat('time')).toBe('3');
  });
});
