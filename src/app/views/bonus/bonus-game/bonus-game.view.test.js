import { BonusGameView } from '#root/dist/src/app/views/bonus/bonus-game/bonus-game.view.js';
import { CAPTURE_MS, SOW_MS } from '#root/dist/src/app/games/bonus/wari/wari.js';
import { wariGame } from '#root/dist/src/app/games/bonus/wari/wari.definition.js';
import { codeBreakerGame } from '#root/dist/src/app/games/bonus/code-breaker/code-breaker.definition.js';
import { AI_DELAY_MS } from '#root/dist/src/app/games/bonus/turns.js';
import { Navigation } from '#root/dist/src/core/index.js';
import { PersistenceService } from '#root/dist/src/app/services/persistence/persistence.service.js';

const pit = (index) => $(`.wari__pit-button[data-index="${index}"]`);
// Every pit's seeds, 0–11: the player's row, then the opponent's (shown from its pit 11).
const seeds = () => [
  ...$$('.wari__pit-button .wari__count'),
  ...$$('.wari__row--ai .wari__count').reverse(),
].map((count) => Number(count.textContent));
const FRESH = Array(12).fill(4);
const status = () => $('.game__status').textContent;
const stat = (key) => $(`.game__stat-value[data-stat="${key}"]`)?.textContent;
const menuItems = () => $$('#game-menu [role="menuitem"]');
const item = (label) => menuItems().find((el) => el.textContent === label);
const navigations = (fn) => {
  const paths = [];
  const stop = Navigation.onNavigate(({ path }) => paths.push(path));
  fn();
  stop();
  return paths;
};
const controlLines = () => $$('[id^="game-controls-"] li').map((li) => li.textContent);
const ruleLines = () => $$('[id^="game-rules-"] li').map((li) => li.textContent);
const press = (code) => document.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));

// Wari dealt one move from the player's win: pit 6 (1 seed) makes 2 in the AI's pit 7.
const nearWin = {
  ...wariGame,
  create: (settings, random) => {
    const game = wariGame.create(settings, random);
    game.state = { ...game.state, pits: [0, 0, 0, 0, 0, 1, 1, 0, 0, 3, 0, 0], stores: { player: 23, ai: 18 } };
    return game;
  },
};

const storage = () => PersistenceService.getInstance();
// The saved round, if any (the bonus games' saves start at the cabinet's SAVE_VERSION).
const saved = () => storage().savedGame('wari', 7);

// Phone width (jsdom has no matchMedia): matches the view's mobile query until resize(false).
const stubPhone = () => {
  const listeners = [];
  const phone = {
    mobile: true,
    resize(mobile) {
      phone.mobile = mobile;
      listeners.forEach((listener) => listener({ matches: mobile }));
    },
    restore: () => delete window.matchMedia,
  };
  window.matchMedia = (query) => ({
    matches: query === '(max-width: 768px)' && phone.mobile,
    addEventListener: (type, listener) => listeners.push(listener),
    removeEventListener: (type, listener) => listeners.splice(listeners.indexOf(listener), 1),
  });
  return phone;
};

// The view as every bonus game uses it, played here with Wari.
describe('BonusGameView', () => {
  let view;

  const open = (definition = wariGame, random = () => 0) => {
    view = new BonusGameView(definition, random);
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

  it('plays a move on a click, shown step by step, then lets the AI think before answering', () => {
    open();
    expect($('h1').textContent).toBe('Wari');
    expect(status()).toBe('Your turn: pick a pit.');

    pit(0).click();
    expect(status()).toBe('Sowing…');
    expect($$('.wari__pit-button').every((button) => button.getAttribute('aria-disabled') === 'true')).toBeTruthy();
    advanceTimersByTime(SOW_MS);
    expect(seeds().slice(0, 3)).toEqual([0, 5, 4]);

    advanceTimersByTime(3 * SOW_MS);
    expect(seeds()).toEqual([0, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4]);
    expect(status()).toBe('Thinking…');

    advanceTimersByTime(AI_DELAY_MS + 4 * SOW_MS);
    // The AI emptied one of its pits.
    expect(seeds().slice(6).filter((n) => n === 0).length).toBe(1);
    expect(status()).toBe('Your turn: pick a pit.');
  });

  it('lets the AI open when chosen, and remembers the options', () => {
    PersistenceService.getInstance().saveSettings('wari', { difficulty: 'hard', first: 'ai' });
    open();

    expect(status()).toBe('Thinking…');
    expect($('select[data-option="first"]').value).toBe('ai');
    expect($('select[data-option="difficulty"]').value).toBe('hard');

    advanceTimersByTime(AI_DELAY_MS + 4 * SOW_MS);
    expect(seeds().slice(6).filter((n) => n === 0).length).toBe(1);
    expect(status()).toBe('Your turn: pick a pit.');
  });

  it('plays with the keyboard: arrows move the cursor, Enter plays', () => {
    open();
    press('ArrowRight');
    press('ArrowRight');
    expect(pit(2).classList.contains('wari__pit--cursor')).toBeTruthy();

    press('Enter');
    expect(status()).toBe('Sowing…');
    advanceTimersByTime(4 * SOW_MS);
    expect(seeds().slice(0, 7)).toEqual([4, 4, 0, 5, 5, 5, 5]);
  });

  it('lists the round\'s keys under Controls', async () => {
    open();
    await flushPromises();
    expect(controlLines()).toEqual(['Aim: ← →', 'Sow: Enter or Space', 'Sow a pit: 1 to 6', 'Or click one of your pits.']);
  });

  it('says tap instead of click on touch devices', async () => {
    document.documentElement.classList.add('touch');
    open();
    await flushPromises();
    expect(controlLines().at(-1)).toBe('Or tap one of your pits.');
    document.documentElement.classList.remove('touch');
  });

  it('rebuilds the Controls when an option changes the keys', async () => {
    PersistenceService.getInstance().saveSettings('code-breaker', { difficulty: 'easy' });
    open(codeBreakerGame);
    await flushPromises();
    expect(controlLines()[0]).toBe('Peg: 1 to 6');
    expect(ruleLines()[0]).toBe('Goal: find the secret code of 4 pegs in 10 tries.');

    const select = $('select[data-option="difficulty"]');
    select.value = 'hard';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    await flushPromises();
    expect(controlLines()[0]).toBe('Peg: 1 to 9');
    expect(ruleLines()[0]).toBe('Goal: find the secret code of 5 pegs in 10 tries.');
    expect($$('a11y-popover').length).toBe(2);
  });

  it('records the result in the tally for the difficulty', () => {
    open(nearWin);
    pit(5).click();
    advanceTimersByTime(SOW_MS + CAPTURE_MS);

    expect(status()).toContain('You take 2. You win 25 to 18!');
    expect($$('.game__stat-label').map((label) => label.textContent)).toEqual(['You', 'Opponent', 'Wins', 'Draws', 'Losses']);
    expect(stat('you')).toBe('25');
    expect(stat('wins')).toBe('1');
    expect(PersistenceService.getInstance().tally('wari', 'medium')).toEqual({ wins: 1, draws: 0, losses: 0 });
    expect(PersistenceService.getInstance().tally('wari', 'hard')).toEqual({ wins: 0, draws: 0, losses: 0 });

    press('Enter');
    expect(status()).toBe('Your turn: pick a pit.');
  });

  it('cancels the AI move on a new round or an option change', () => {
    open();
    pit(0).click();
    $('.game__toggle').click();
    advanceTimersByTime(AI_DELAY_MS + 8 * SOW_MS);
    expect(seeds()).toEqual(FRESH);

    pit(0).click();
    const select = $('select[data-option="difficulty"]');
    select.value = 'hard';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    advanceTimersByTime(AI_DELAY_MS + 8 * SOW_MS);
    expect(seeds()).toEqual(FRESH);
    expect(PersistenceService.getInstance().settings('wari', [{ key: 'difficulty', choices: [{ value: 'hard' }] }]))
      .toEqual({ difficulty: 'hard' });
  });

  it('has a games menu: the bonus hub, each bonus game (this one current) and Random', () => {
    open();
    expect($('.game__back').textContent).toBe('Games');
    expect(menuItems().map((el) => el.textContent)).toEqual(['All bonus games', 'Match Four', 'Dots and Boxes', 'Wari', 'Minefield', 'Peg Solitaire', 'Code Breaker', 'Naval Battle', 'Alien Smash', 'Matching Pairs', 'Random']);
    expect(item('Wari').getAttribute('aria-current')).toBe('page');

    // No way back to the main cabinet's games from here.
    expect(menuItems().some((el) => el.textContent === 'All games')).toBe(false);
    expect(navigations(() => item('All bonus games').click())).toEqual(['/bonus']);
    expect(navigations(() => item('Wari').click())).toEqual([]);
    // Random never leaves the bonus games.
    const [random] = navigations(() => item('Random').click());
    expect(random.startsWith('/bonus')).toBe(true);
    expect(random).not.toBe('/bonus/wari');
  });

  it('waits for nothing while the page is hidden', () => {
    PersistenceService.getInstance().saveSettings('wari', { difficulty: 'easy', first: 'ai' });
    open();
    view.onExit();
    advanceTimersByTime(AI_DELAY_MS * 2);
    expect(seeds()).toEqual(FRESH);
    view.onEnter();
    advanceTimersByTime(AI_DELAY_MS + 4 * SOW_MS);
    // Easy with random() = 0 sows its first pit.
    expect(seeds()).toEqual([4, 4, 4, 4, 4, 4, 0, 5, 5, 5, 5, 4]);
  });

  it('takes its menu away with the view', () => {
    open();
    expect($$('a11y-dropdown').length).toBe(1);
    view.onExit();
    view.destroy();
    expect($('a11y-dropdown')).toBeFalsy();
    open();
  });

  it('grants the bonus games to a player who found one of them first', () => {
    localStorage.clear();
    open();
    expect(PersistenceService.getInstance().reward().achievement).toBe('explorer');
  });
  it('saves the round on the player\'s move and on the answer, and brings it back on the next visit', () => {
    open();
    expect(saved()).toBe(null);
    pit(0).click();
    expect(saved().state.state.turn).toBe('ai');
    advanceTimersByTime(4 * SOW_MS);
    expect(status()).toBe('Thinking…');

    advanceTimersByTime(AI_DELAY_MS + 8 * SOW_MS);
    expect(status()).toBe('Your turn: pick a pit.');
    expect(saved().state.state.turn).toBe('player');
    const board = seeds();

    view.onExit();
    view.destroy();
    open();
    expect(seeds()).toEqual(board);
    expect(status()).toBe('Your turn: pick a pit.');
  });

  it('keeps the last move when left while its seeds are being sown, then lets the AI answer', () => {
    open();
    pit(0).click();
    advanceTimersByTime(SOW_MS);

    view.onExit();
    view.destroy();
    open();
    expect(seeds()).toEqual([0, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4]);
    expect(status()).toBe('Thinking…');
    advanceTimersByTime(AI_DELAY_MS + 8 * SOW_MS);
    expect(status()).toBe('Your turn: pick a pit.');
  });

  it('records a win once when left during the winning move', () => {
    open(nearWin);
    pit(5).click();
    advanceTimersByTime(SOW_MS);
    view.onExit();
    view.destroy();
    expect(storage().tally('wari', 'medium').wins).toBe(0);

    open();
    expect(status()).toContain('You win');
    expect(stat('wins')).toBe('1');
    expect(saved()).toBe(null);
    view.onExit();
    view.destroy();
    open();
    expect(seeds()).toEqual(FRESH);
    expect(storage().tally('wari', 'medium').wins).toBe(1);
  });

  it('saves nothing for a round not played yet, whatever key is pressed', () => {
    open();
    press('KeyQ');
    view.onExit();
    expect(saved()).toBe(null);
  });

  it('saves on each move of the player that leaves the round waiting for them', () => {
    open();
    press('ArrowRight');
    expect(saved().state.cursor).toBe(1);
  });

  it('drops the save on New round, an option change, and the end of the round', () => {
    open();
    press('ArrowRight');
    expect(saved()).toBeTruthy();
    $('.game__toggle').click();
    expect(saved()).toBe(null);

    press('ArrowRight');
    const select = $('select[data-option="difficulty"]');
    select.value = 'hard';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    expect(saved()).toBe(null);

    view.onExit();
    view.destroy();
    open(nearWin);
    press('ArrowRight');
    expect(saved()).toBeTruthy();
    pit(5).click();
    advanceTimersByTime(SOW_MS + CAPTURE_MS);
    expect(status()).toContain('You win');
    expect(saved()).toBe(null);
  });

  it('starts over on a corrupt save, or one whose options are outdated', () => {
    storage().saveGame('wari', { version: 7, settings: {}, state: { nope: true }, savedAt: '' });
    open();
    expect(seeds()).toEqual(FRESH);
    expect(saved()).toBe(null);
    view.onExit();
    view.destroy();

    open();
    press('ArrowRight');
    storage().saveGame('wari', { ...saved(), settings: { ...saved().settings, difficulty: 'impossible' } });
    view.onExit();
    view.destroy();
    open();
    expect(saved()).toBe(null);
    // A new round: the cursor is back on the first pit.
    expect(pit(0).classList.contains('wari__pit--cursor')).toBe(true);
    expect(pit(1).classList.contains('wari__pit--cursor')).toBe(false);
  });

  it('moves the panel into the HUD drawer on phones, with New in the header', () => {
    const phone = stubPhone();
    open();

    expect($('a11y-drawer#game-hud > .game__panel .game__toggle').textContent).toBe('New round');
    expect($('.game__layout .game__panel')).toBeFalsy();
    // A turn-based game has New where the realtime ones have play/pause.
    expect($('.game__toolbar .play-toggle')).toBeFalsy();
    expect($('.game__toolbar .game__header-new').textContent).toBe('New');

    $('.game__hud-toggle').click();
    expect($('#game-hud').open).toBe(true);
    expect($('.game__hud-toggle').getAttribute('aria-label')).toBe('Game menu');
    phone.restore();
  });

  it('puts the panel back beside the board when the screen gets wider', () => {
    const phone = stubPhone();
    open();

    phone.resize(false);
    expect($('.game__stage + .game__panel')).toBeTruthy();
    expect($('#game-hud .game__panel')).toBeFalsy();
    phone.resize(true);
    expect($('#game-hud > .game__panel')).toBeTruthy();
    phone.restore();
  });

  it("starts a new round with the header's New, dropping the save", () => {
    open();
    pit(0).click();
    advanceTimersByTime(AI_DELAY_MS + 8 * SOW_MS);
    expect(saved()).toBeTruthy();

    $('.game__header-new').click();
    expect(seeds()).toEqual(FRESH);
    expect(status()).toBe('Your turn: pick a pit.');
    expect(saved()).toBe(null);
  });

  it('removes the HUD drawer with the view, and keeps the panel in place on desktop', () => {
    const phone = stubPhone();
    open();
    view.onExit();
    view.destroy();
    phone.restore();

    expect($('a11y-drawer')).toBeFalsy();
    open();
    expect($('.game__layout > .game__panel')).toBeTruthy();
    expect($('a11y-drawer')).toBeFalsy();
  });

  // A click as browsers send it: the button takes the focus, then the click says what made it ('' for a key).
  const clickWith = (pointerType, button) => {
    button.focus();
    button.dispatchEvent(new window.PointerEvent('click', { pointerType, bubbles: true, cancelable: true }));
  };

  it('gives Enter back to the cursor after a mouse click on the board, New round or the header\'s New', () => {
    open();
    [() => pit(0), () => $('.game__toggle'), () => $('.game__header-new')].forEach((button) => {
      clickWith('mouse', button());
      expect(document.activeElement).toBe(document.body);
      advanceTimersByTime(AI_DELAY_MS + 12 * SOW_MS);
    });
  });

  it('leaves the focus on a button clicked with a key or a finger, or outside the board', () => {
    open();
    clickWith('', $('.game__toggle'));
    expect(document.activeElement).toBe($('.game__toggle'));
    clickWith('touch', $('.game__toggle'));
    expect(document.activeElement).toBe($('.game__toggle'));
    clickWith('mouse', $('.game__panel select'));
    expect(document.activeElement).toBe($('.game__panel select'));
  });

  it('leaves the keys to the HUD drawer while it is open', () => {
    const phone = stubPhone();
    open();
    $('.game__hud-toggle').click();
    press('Digit1');
    expect(status()).toBe('Your turn: pick a pit.');

    $('#game-hud').open = false;
    press('Digit1');
    expect(status()).toBe('Sowing…');
    phone.restore();
  });

  it('shows the status in the strip under the header, without a score', () => {
    open();
    expect($('.status-strip__status').textContent).toBe('Your turn: pick a pit.');
    expect($('.status-strip__score')).toBe(null);
    press('Digit1');
    expect($('.status-strip__status').textContent).toBe('Sowing…');
  });

  // See GameView: a prerendered page's round isn't the player's.
  it('shows its round once entered', () => {
    view = new BonusGameView(wariGame, () => 0);
    view.render();
    expect(view.getElement().matches('.game-view--live')).toBe(false);
    view.onEnter();
    expect(view.getElement().matches('.game-view--live')).toBe(true);
  });

  it('words the end of a round for the device', () => {
    const win = () => {
      open(nearWin);
      pit(5).click();
      advanceTimersByTime(SOW_MS + CAPTURE_MS);
      return status();
    };
    expect(win()).toBe('You take 2. You win 25 to 18! Press Enter or New round to play again.');
    view.onExit();
    view.destroy();
    document.documentElement.classList.add('touch');
    expect(win()).toBe('You take 2. You win 25 to 18! Tap New to play again.');
    document.documentElement.classList.remove('touch');
  });
});
