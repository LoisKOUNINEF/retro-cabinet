import { GameView } from '#root/dist/src/app/views/game/game.view.js';
import { Snake } from '#root/dist/src/app/games/snake/snake.js';
import { FLASH_MS, FallingBlocks } from '#root/dist/src/app/games/falling-blocks/falling-blocks.js';
import { mazeChaseGame } from '#root/dist/src/app/games/maze-chase/maze-chase.js';
import { frogCrossingGame } from '#root/dist/src/app/games/frog-crossing/frog-crossing.js';
import { BrickBreaker, brickBreakerGame } from '#root/dist/src/app/games/brick-breaker/brick-breaker.js';
import { AlienAttack, alienAttackGame } from '#root/dist/src/app/games/alien-attack/alien-attack.js';
import { SpaceRocks, spaceRocksGame } from '#root/dist/src/app/games/space-rocks/space-rocks.js';
import { tableTennisGame } from '#root/dist/src/app/games/table-tennis/table-tennis.js';
import { levelOption } from '#root/dist/src/app/games/levels.js';
import { onOff } from '#root/dist/src/app/games/options.js';
import { Navigation, AppPipeRegistry, datePipe } from '#root/dist/src/core/index.js';
import { resetKeyLabels } from '#root/dist/src/app/components/key-labels.js';
import { PersistenceService } from '#root/dist/src/app/services/persistence/persistence.service.js';

// A definition that always hands back the given game instance.
const definitionOf = (game) => ({ id: game.id, create: () => game });
// A definition building a fresh, predictable Snake each time (a restored save, or Play again, needs a new game).
const snakeDefinition = { id: 'snake', create: () => new Snake({ random: () => 0 }) };
const SNAKE_SAVE = 'retro-cabinet:save:snake';

// The Controls popover's lines (in <body>: the previous one is removed with its component).
const controlLines = () => $$('[id^="game-controls-"] li').map((li) => li.textContent);
const ruleLines = () => $$('[id^="game-rules-"] li').map((li) => li.textContent);
const press = (code) => document.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));
const release = (code) => document.dispatchEvent(new KeyboardEvent('keyup', { code }));

// Touch: jsdom lays nothing out, so clientX/Y are offsets from the stick's centre.
const touch = (selector) => (type, { x = 0, y = 0, id = 1 } = {}) =>
  $(selector).dispatchEvent(new window.PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true }));
const stickPush = touch('.touch-controls__stick');
const crossPush = (direction) => touch(`.touch-controls__cross-button--${direction}`);
const actionPush = (type) => touch('.touch-controls__action')(type, { id: 2 });

// A 2D context that only counts what gets drawn (jsdom has no canvas).
const fakeCanvasContext = () => {
  const ctx = { drawn: 0 };
  ['clearRect', 'fillRect', 'beginPath', 'arc', 'fill', 'fillText'].forEach((name) => {
    ctx[name] = () => { ctx.drawn += 1; };
  });
  return ctx;
};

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

// Snake is 21 wide: (x, y) is cell y * 21 + x.
const snakeCell = (x, y) => $$('.game-board__cell')[y * 21 + x];

// The header's games menu.
const menuItems = () => $$('#game-menu [role="menuitem"]');
const item = (label) => menuItems().find((el) => el.textContent === label);
const navigations = (fn) => {
  const paths = [];
  const stop = Navigation.onNavigate(({ path }) => paths.push(path));
  fn();
  stop();
  return paths;
};

// The dropdown's bundle, as the view loads it: its element is then defined and upgraded.
const defineMenu = () => import('a11y-elements/overlays/dropdown');

describe('GameView', () => {
  let view;

  // The score table's date pipe; another test file may have registered them already.
  // The overlays' open/close events: a CustomEvent from jsdom's realm (Node's own is rejected).
  const nodeCustomEvent = global.CustomEvent;
  beforeAll(() => {
    silenceConsole('warn', () => AppPipeRegistry.register('date', datePipe));
    global.CustomEvent = window.CustomEvent;
  });
  afterAll(() => {
    global.CustomEvent = nodeCustomEvent;
  });

  beforeEach(() => {
    localStorage.clear();
    useFakeTimers();
  });

  afterEach(() => {
    view.onExit();
    view.destroy();
    useRealTimers();
  });

  it('renders the board, HUD and start prompt', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();

    expect($('h1').textContent).toBe('Snake');
    expect($$('.game-board__cell').length).toBe(21 * 21);
    expect(snakeCell(10, 10).className).toContain('game-board__cell--snake-head-right');
    expect($('[data-stat="score"]').textContent).toBe('0');
    expect($('.game__status').textContent).toBe('Press Space to start');
  });

  it('starts with Space, ticks the game and repaints the board', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();

    press('Space');
    expect($('.game__status').textContent).toBe('Playing - press Space to pause');

    advanceTimersByTime(250);
    expect(snakeCell(11, 10).className).toContain('snake-head-right');
    expect(snakeCell(10, 10).className).toBe('game-board__cell');
  });

  it('forwards keys to the game only while running', () => {
    const game = new Snake({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();

    press('ArrowUp');
    expect(game.direction).toEqual({ x: 1, y: 0 });

    press('Space');
    press('ArrowUp');
    expect(game.direction).toEqual({ x: 0, y: -1 });
    // The head only turns once the snake moves that way, on the next tick.
    expect(snakeCell(10, 10).className).toContain('snake-head-right');
  });

  it('pauses on Space and when the window loses focus', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();

    press('Space');
    press('Space');
    expect($('.game__status').textContent).toContain('Paused');

    press('Space');
    window.dispatchEvent(new window.Event('blur'));
    advanceTimersByTime(1000);
    expect(snakeCell(10, 10).className).toContain('snake-head-right');

    press('Space');
    document.dispatchEvent(new window.Event('visibilitychange'));
    expect($('.game__status').textContent).toContain('Paused');
  });

  it('restarts a finished game with Space', () => {
    view = new GameView(snakeDefinition);
    view.render();
    view.onEnter();
    view._game.body = [{ x: 20, y: 10 }];

    press('Space');
    advanceTimersByTime(250);
    expect($('.game__status').textContent).toContain('Game over');
    expect($('.game__status').classList.contains('game__status--over')).toBeTruthy();
    // Play again does the same: no need for New game.
    expect($('.game__new').hidden).toBeTruthy();

    press('Space');
    expect(view._game.isOver).toBeFalsy();
    expect(view._game.head).toEqual({ x: 10, y: 10 });
    expect($('.game__status').classList.contains('game__status--over')).toBeFalsy();
  });

  it('stops listening to the keyboard on exit', () => {
    const game = new Snake({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    view.onExit();

    press('Space');
    advanceTimersByTime(1000);
    expect(game.head).toEqual({ x: 10, y: 10 });
  });

  it('shows game options, locked while playing', () => {
    view = new GameView(mazeChaseGame);
    view.render();
    view.onEnter();
    const select = $('select[data-option="maze"]');
    // The box is rebuilt when it locks; its selects are kept.
    const box = () => $('fieldset.game__options');

    expect(select.value).toBe('compact');
    expect(box().querySelector('legend').textContent).toBe('⚙ Options');
    expect(box().disabled).toBeFalsy();
    expect($('[data-stat="lives"]').textContent).toBe('3');

    // The whole box locks while playing, which disables every select in it.
    press('Space');
    expect(box().disabled).toBeTruthy();
    expect($('select[data-option="maze"]')).toBe(select);
    expect(select.matches(':disabled')).toBeTruthy();
    press('Space');
    expect(box().disabled).toBeFalsy();
  });

  it('builds a new game and board when an option changes', () => {
    view = new GameView(mazeChaseGame);
    view.render();
    view.onEnter();
    expect($$('.game-board__cell').length).toBe(19 * 21);

    const select = $('select[data-option="maze"]');
    select.value = 'arcade';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));

    expect($$('.game-board__cell').length).toBe(28 * 31);
    expect($('select[data-option="maze"]').value).toBe('arcade');
    expect($('.game__status').textContent).toBe('Press Space to start');
  });

  it('adds a stat when an option turns it on', () => {
    view = new GameView(frogCrossingGame);
    view.render();

    expect($$('select[data-option]').length).toBe(4);
    expect($('[data-stat="time"]')).toBeFalsy();

    const select = $('select[data-option="time"]');
    select.value = 'on';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));

    expect($('[data-stat="time"]').textContent).toBe('60');
    expect($('select[data-option="time"]').value).toBe('on');
  });

  it('shows the Falling Blocks preview and lines stat', () => {
    view = new GameView(definitionOf(new FallingBlocks({ random: () => 3 / 7 })));
    view.render();

    expect($$('.game__preview .game-board__cell').length).toBe(16);
    // O sits in the middle of the 4×4 preview: row 2, column 2 is cell 5.
    const cells = $$('.game__preview .game-board__cell');
    expect(cells[0].className).not.toContain('blocks-O');
    expect(cells[5].className).toContain('blocks-O');
    expect($('[data-stat="lines"]').textContent).toBe('0');
  });

  it('draws canvas games on a canvas instead of cells', () => {
    const ctx = fakeCanvasContext();
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(ctx);
    view = new GameView(brickBreakerGame);
    view.render();

    expect($('canvas.game-canvas')).toBeTruthy();
    expect($$('.game-board__cell').length).toBe(0);
    expect(ctx.drawn).toBeGreaterThan(0);
    getContext.restore();
  });

  it('leaves the level out of the stats and scores for games without levels', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    localStorage.setItem('retro-cabinet:scores:table-tennis', JSON.stringify([{ score: 900, level: 2, date: '2026-10-16T10:00:00.000Z' }]));
    view = new GameView(tableTennisGame);
    view.render();

    expect($('[data-stat="score"]')).toBeTruthy();
    expect($('[data-stat="level"]')).toBeFalsy();
    expect($('.score-table__row .score-table__score').textContent).toBe('900');
    expect($('.score-table__level')).toBeFalsy();
    localStorage.removeItem('retro-cabinet:scores:table-tennis');
    getContext.restore();
  });

  it('forwards held keys to the game and releases them on pause', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new BrickBreaker();
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();

    press('Space');
    press('ArrowRight');
    advanceTimersByTime(96);
    const moved = game.paddle.x;
    expect(moved).toBeGreaterThan(88);

    release('ArrowRight');
    advanceTimersByTime(96);
    expect(game.paddle.x).toBe(moved);

    // Held while pausing: the key is released, the paddle stays put on resume.
    press('ArrowLeft');
    press('Space');
    press('Space');
    advanceTimersByTime(96);
    expect(game.paddle.x).toBe(moved);
    getContext.restore();
  });

  it('remembers the chosen options for the next visit', () => {
    view = new GameView(mazeChaseGame);
    view.render();
    const select = $('select[data-option="maze"]');
    select.value = 'arcade';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    view.destroy();

    view = new GameView(mazeChaseGame);
    view.render();

    expect($('select[data-option="maze"]').value).toBe('arcade');
    expect($$('.game-board__cell').length).toBe(28 * 31);
  });

  it('saves on pause and brings the game back paused on the next visit', () => {
    view = new GameView(snakeDefinition);
    view.render();
    view.onEnter();
    press('Space');
    advanceTimersByTime(250);
    press('Space');
    expect(localStorage.getItem(SNAKE_SAVE)).toBeTruthy();
    view.onExit();
    view.destroy();

    view = new GameView(snakeDefinition);
    view.render();
    view.onEnter();

    expect($('.game__status').textContent).toBe('Press Space to resume');
    expect($('.game__new').hidden).toBeFalsy();
    expect(snakeCell(11, 10).className).toContain('snake-head-right');

    press('Space');
    expect($('.game__status').textContent).toBe('Playing - press Space to pause');
    advanceTimersByTime(250);
    expect(snakeCell(12, 10).className).toContain('snake-head-right');
  });

  it('saves when the page is left or hidden, but not before the game started', () => {
    view = new GameView(snakeDefinition);
    view.render();
    view.onEnter();

    window.dispatchEvent(new window.Event('blur'));
    expect(localStorage.getItem(SNAKE_SAVE)).toBe(null);

    press('Space');
    window.dispatchEvent(new window.Event('pagehide'));
    expect(localStorage.getItem(SNAKE_SAVE)).toBeTruthy();
  });

  it('records the score on game over and drops the save', () => {
    const game = new Snake({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    expect($('.score-table__empty')).toBeTruthy();

    press('Space');
    press('Space');
    expect(localStorage.getItem(SNAKE_SAVE)).toBeTruthy();
    game.score = 50;
    game.body = [{ x: 20, y: 10 }];
    press('Space');
    advanceTimersByTime(250);

    expect($('.game__status').textContent).toBe('Game over - New high score!');
    expect($('.score-table__row--new .score-table__score').textContent).toBe('50');
    expect(localStorage.getItem(SNAKE_SAVE)).toBe(null);
  });

  it('only calls the best score a high score: the others made the top 5', () => {
    [40, 100].forEach((score) => PersistenceService.getInstance().addScore('snake', { score, level: 1, date: '2026-11-24T10:00:00.000Z' }));
    const game = new Snake({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    game.score = 50;
    game.body = [{ x: 20, y: 10 }];
    press('Space');
    advanceTimersByTime(250);

    expect($('.game__status').textContent).toBe('Game over - New top 5 score!');
  });

  it('names the board for screen readers', () => {
    view = new GameView(snakeDefinition);
    view.render();
    const board = $('.game-board');
    expect(board.getAttribute('role')).toBe('img');
    expect(board.getAttribute('aria-label')).toBe('Snake board');
    view.destroy();

    view = new GameView(definitionOf(new AlienAttack({ random: () => 0 })));
    view.render();
    expect($('.game-canvas').getAttribute('role')).toBe('img');
    expect($('.game-canvas').getAttribute('aria-label')).toBe('Alien Attack board');
  });

  it('grants the bonus games with a banner the first time a score earns them', async () => {
    await import('a11y-elements/overlays/notification-banner');
    const banners = () => $$('.a11y-notification-banner').map((banner) => banner.querySelector('.a11y-notification-banner__message').textContent);
    // 11 scores so far (5 + 5 + 1): the next one is the 12th.
    const storage = PersistenceService.getInstance();
    [10, 20, 30, 40, 50].forEach((score) => storage.addScore('falling-blocks', { score, level: 1, date: '2026-11-24T10:00:00.000Z' }));
    [10, 20, 30, 40, 50].forEach((score) => storage.addScore('table-tennis', { score, level: 1, date: '2026-11-24T10:00:00.000Z' }));
    storage.addScore('frog-crossing', { score: 10, level: 1, date: '2026-11-24T10:00:00.000Z' });
    const endGame = async () => {
      const game = new Snake({ random: () => 0 });
      view = new GameView(definitionOf(game));
      view.render();
      view.onEnter();
      press('Space');
      game.score = 50;
      game.body = [{ x: 20, y: 10 }];
      advanceTimersByTime(250);
      await flushPromises();
    };

    await endGame();
    expect(storage.reward().achievement).toBe('dedicated');
    expect(banners()).toEqual(['Congrats for having 12 high scores across the games! A gift is waiting for you on the home page.']);

    const paths = navigations(() => $('.a11y-notification-banner__action').click());
    expect(paths).toEqual(['/']);
    expect(banners()).toEqual([]);

    view.onExit();
    view.destroy();
    await endGame();
    expect(banners()).toEqual([]);
  });

  it('starts over with New game, dropping the save', () => {
    view = new GameView(snakeDefinition);
    view.render();
    view.onEnter();
    // Nothing to drop before the first start.
    expect($('.game__new').hidden).toBeTruthy();
    press('Space');
    advanceTimersByTime(250);
    // Disabled while playing: pause first.
    expect($('.game__new').hidden).toBeFalsy();
    expect($('.game__new').disabled).toBeTruthy();
    press('Space');
    expect($('.game__new').disabled).toBeFalsy();

    $('.game__new').click();

    expect(localStorage.getItem(SNAKE_SAVE)).toBe(null);
    expect($('.game__status').textContent).toBe('Press Space to start');
    expect($('.game__new').hidden).toBeTruthy();
    expect(snakeCell(10, 10).className).toContain('snake-head-right');
  });

  it('starts a fresh game when the save is corrupt', () => {
    localStorage.setItem(SNAKE_SAVE, JSON.stringify({ version: 1, settings: {}, state: { nope: true } }));

    view = new GameView(snakeDefinition);
    view.render();

    expect($('.game__status').textContent).toBe('Press Space to start');
    expect(localStorage.getItem(SNAKE_SAVE)).toBe(null);
  });

  it('drops a save whose options are no longer valid', () => {
    const definition = { ...snakeDefinition, options: [levelOption] };
    view = new GameView(definition);
    view.render();
    view.onEnter();
    press('Space');
    advanceTimersByTime(250);
    press('Space');
    view.onExit();
    view.destroy();

    const saved = JSON.parse(localStorage.getItem(SNAKE_SAVE));
    localStorage.setItem(SNAKE_SAVE, JSON.stringify({ ...saved, settings: { level: '99' } }));
    view = new GameView(definition);
    view.render();

    expect($('.game__status').textContent).toBe('Press Space to start');
    expect(localStorage.getItem(SNAKE_SAVE)).toBe(null);
  });

  it('keeps a save from before an option was added, with that option at its default', () => {
    const definition = { ...snakeDefinition, options: [levelOption] };
    view = new GameView(definition);
    view.render();
    view.onEnter();
    press('Space');
    advanceTimersByTime(250);
    press('Space');
    view.onExit();
    view.destroy();

    view = new GameView({ ...definition, options: [levelOption, onOff('extra', 'Extra')] });
    view.render();

    expect($('.game__status').textContent).toBe('Press Space to resume');
    expect(localStorage.getItem(SNAKE_SAVE)).not.toBe(null);
  });

  it('plays Snake with the touch stick', () => {
    const game = new Snake({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();

    $('.play-toggle').click();
    stickPush('pointerdown', { y: -40 });

    expect(game.direction).toEqual({ x: 0, y: -1 });
  });

  it('holds Brick Breaker moves on the stick and launches with the action button', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new BrickBreaker();
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    expect($('.touch-controls__action').textContent).toBe('Launch');

    press('Space');
    stickPush('pointerdown', { x: 40 });
    advanceTimersByTime(96);
    const moved = game.paddle.x;
    expect(moved).toBeGreaterThan(88);

    stickPush('pointerup', { x: 40 });
    advanceTimersByTime(96);
    expect(game.paddle.x).toBe(moved);

    actionPush('pointerdown');
    expect(game.balls[0].stuck).toBeFalsy();
    getContext.restore();
  });

  it('keeps firing in Alien Attack while the action button is held', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new AlienAttack({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    press('Space');

    actionPush('pointerdown');
    expect(game.shotsFired).toBe(1);
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);

    actionPush('pointerup');
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);
    getContext.restore();
  });

  it('auto-fires on touch screens with the option, holding the button to cease fire', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    document.documentElement.classList.add('touch');
    const game = new AlienAttack({ random: () => 0, autoFire: true });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    expect($('.touch-controls__action').textContent).toBe('Hold');

    $('.play-toggle').click();
    expect(game.shotsFired).toBe(1);
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);

    actionPush('pointerdown');
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);

    actionPush('pointerup');
    expect(game.shotsFired).toBe(3);

    // A pause stops it, the next resume starts it again.
    $('.play-toggle').click();
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(3);
    $('.play-toggle').click();
    expect(game.shotsFired).toBe(4);
    document.documentElement.classList.remove('touch');
    getContext.restore();
  });

  it('rebuilds the touch controls when turning auto-fire on changes their layout', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    document.documentElement.classList.add('touch');
    view = new GameView(alienAttackGame);
    view.render();
    view.onEnter();
    expect($('.touch-controls__action').textContent).toBe('Fire');

    const select = $('select[data-option="autoFire"]');
    select.value = 'on';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    expect($('.touch-controls__action').textContent).toBe('Hold');

    $('.play-toggle').click();
    document.documentElement.classList.remove('touch');
    getContext.restore();
    expect(view._game.shotsFired).toBe(1);
  });

  it('follows the hyperspace option on the touch D-pad', () => {
    // Space Rocks draws paths: any drawing call does nothing.
    const anyContext = new Proxy({}, { get: (target, key) => target[key] ?? (() => {}) });
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(anyContext);
    view = new GameView(spaceRocksGame);
    view.render();
    view.onEnter();
    expect($('.touch-controls__cross-button--down')).toBeTruthy();

    const select = $('select[data-option="hyperspace"]');
    select.value = 'off';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));

    expect($('.touch-controls__cross-button--down')).toBeFalsy();
    getContext.restore();
  });

  it('auto-fires on the keyboard with the option, holding a fire key to cease fire', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new AlienAttack({ random: () => 0, autoFire: true });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();

    press('Space');
    expect(game.shotsFired).toBe(1);
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);

    // Two fire keys held: fire resumes once both are let go.
    press('KeyZ');
    press('ArrowUp');
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);
    release('KeyZ');
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);
    release('ArrowUp');
    expect(game.shotsFired).toBe(3);

    // A pause stops it, the next resume starts it again.
    press('Space');
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(3);
    press('Space');
    expect(game.shotsFired).toBe(4);
    getContext.restore();
  });

  it('mouse: fires while the left button is held, until it is let go or the press is cancelled', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new AlienAttack({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    const mouse = (type, button = 0) =>
      $('canvas.game-canvas').dispatchEvent(new window.PointerEvent(type, { button, pointerType: 'mouse', bubbles: true, cancelable: true }));
    press('Space');

    mouse('pointerdown');
    expect(game.shotsFired).toBe(1);
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);

    mouse('pointerup');
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(2);

    mouse('pointerdown');
    mouse('pointercancel', -1);
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(3);
    getContext.restore();
  });

  it('mouse: holds auto-fire while the left button is held, as a fire key does', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new AlienAttack({ random: () => 0, autoFire: true });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    const mouse = (type) =>
      $('canvas.game-canvas').dispatchEvent(new window.PointerEvent(type, { button: 0, pointerType: 'mouse', bubbles: true, cancelable: true }));
    press('Space');
    expect(game.shotsFired).toBe(1);

    mouse('pointerdown');
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(1);

    // With a fire key held too, fire resumes once both are let go.
    press('KeyZ');
    mouse('pointerup');
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(1);
    release('KeyZ');
    expect(game.shotsFired).toBe(2);

    // A pause forgets the held button: the resume fires again.
    mouse('pointerdown');
    press('Space');
    press('Space');
    game.shot = null;
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(3);
    getContext.restore();
  });

  it('does not resume keyboard auto-fire while a fire key is held', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new AlienAttack({ random: () => 0, autoFire: true });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();

    press('KeyZ');
    press('Space');
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(0);
    release('KeyZ');
    expect(game.shotsFired).toBe(1);
    getContext.restore();
  });

  it('keeps thrust apart from fire with keyboard auto-fire', () => {
    const anyContext = new Proxy({}, { get: (target, key) => target[key] ?? (() => {}) });
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(anyContext);
    const game = new SpaceRocks({ random: () => 0, autoFire: true });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    const keyUp = spyOn(game, 'handleKeyUp');
    const keyDown = spyOn(game, 'handleKey');

    press('Space');
    expect(keyDown).toHaveBeenCalledWith('KeyZ');
    press('ArrowUp');
    expect(keyDown).toHaveBeenCalledWith('ArrowUp');
    expect(keyUp).not.toHaveBeenCalled();
    press('KeyW');
    expect(keyUp).toHaveBeenCalledWith('KeyZ');
    getContext.restore();
  });

  it('mouse: jumps through Space Rocks hyperspace on a wheel click, with no autoscroll, or a scroll', () => {
    const anyContext = new Proxy({}, { get: (target, key) => target[key] ?? (() => {}) });
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(anyContext);
    const game = new SpaceRocks({ random: () => 0.25, hyperspace: true });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    press('Space');
    const hyperspace = spyOn(game, 'hyperspace');

    const middle = new window.PointerEvent('pointerdown', { button: 1, pointerType: 'mouse', bubbles: true, cancelable: true });
    $('canvas.game-canvas').dispatchEvent(middle);
    expect(middle.defaultPrevented).toBeTruthy();
    expect(hyperspace.callCount).toBe(1);

    const wheel = new window.WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
    $('canvas.game-canvas').dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBeTruthy();
    expect(hyperspace.callCount).toBe(2);
    getContext.restore();
  });

  it('mouse: takes a second button pressed and let go while the first is held', () => {
    const anyContext = new Proxy({}, { get: (target, key) => target[key] ?? (() => {}) });
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(anyContext);
    const game = new SpaceRocks({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    press('Space');
    const pointer = (type, button, buttons) => $('canvas.game-canvas').dispatchEvent(
      new window.PointerEvent(type, { button, buttons, pointerType: 'mouse', bubbles: true, cancelable: true }));

    // Right held, then left pressed: browsers send that second press as a move.
    pointer('pointerdown', 2, 2);
    pointer('pointermove', 0, 3);
    expect(game.thrusting).toBeTruthy();
    expect(game.bullets.length).toBe(1);

    // A plain move (button -1) changes nothing; letting go of right comes as a move too.
    pointer('pointermove', -1, 3);
    pointer('pointermove', 2, 1);
    expect(game.thrusting).toBeFalsy();
    expect(game.bullets.length).toBe(1);
    pointer('pointerup', 0, 0);
    getContext.restore();
  });

  it('mouse: hops the frog sideways on clicks and up on the wheel', () => {
    const anyContext = new Proxy({}, { get: () => () => {} });
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(anyContext);
    const game = frogCrossingGame.create({});
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    press('Space');
    const { x, row } = game.frog;

    $('canvas.game-canvas').dispatchEvent(new window.PointerEvent('pointerdown', { button: 2, pointerType: 'mouse', bubbles: true, cancelable: true }));
    expect(game.frog).toEqual({ x: x + 16, row, facing: 'right' });
    $('canvas.game-canvas').dispatchEvent(new window.PointerEvent('pointerup', { button: 2, pointerType: 'mouse', bubbles: true, cancelable: true }));

    game.hop = null;
    const wheel = new window.WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true });
    $('canvas.game-canvas').dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBeTruthy();
    expect(game.frog).toEqual({ x: x + 16, row: row - 1, facing: 'up' });
    getContext.restore();
  });

  it('updates the key hints when turning auto-fire on', async () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    view = new GameView(alienAttackGame);
    view.render();
    view.onEnter();
    await flushPromises();
    expect(controlLines().join('\n')).not.toContain('Hold fire');

    const select = $('select[data-option="autoFire"]');
    select.value = 'on';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    await flushPromises();
    expect(controlLines().join('\n')).toContain('Hold fire');
    expect($$('a11y-popover').length).toBe(2);
    getContext.restore();
  });

  it('leaves the keyboard alone with auto-fire off', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new AlienAttack({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();

    press('Space');
    advanceTimersByTime(32);
    expect(game.shotsFired).toBe(0);
    getContext.restore();
  });

  it('lets go of the stick when the game pauses', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    const game = new BrickBreaker();
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();

    press('Space');
    stickPush('pointerdown', { x: 40 });
    press('Space');
    press('Space');
    const x = game.paddle.x;
    advanceTimersByTime(96);

    expect(game.paddle.x).toBe(x);
    getContext.restore();
  });

  it('keeps sliding a Falling Blocks piece while a D-pad button is held', () => {
    const game = new FallingBlocks({ random: () => 3 / 7 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    expect($('.touch-controls__stick')).toBeFalsy();

    $('.play-toggle').click();
    const start = game.piece.x;
    crossPush('left')('pointerdown');
    advanceTimersByTime(240);

    expect(game.piece.x).toBe(start - 3);
  });

  it('ignores clicks on the board', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();

    $('.game__stage').click();
    expect($('.game__status').textContent).toBe('Press Space to start');
    expect($('.game__toggle').textContent).toBe('▶ Start');
  });

  // jsdom lays nothing out: the Falling Blocks board (10 × 18) gets 10px cells.
  const mouseOnBoard = (type, { x = 0, y = 0, button = 0, pointerType = 'mouse' } = {}) =>
    $('.game-board').dispatchEvent(new window.PointerEvent(type, { clientX: x, clientY: y, button, pointerType, bubbles: true, cancelable: true }));
  const fallingBlocks = (random = () => 0) => {
    const game = new FallingBlocks({ random });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    $('.game-board').getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 180, right: 100, bottom: 180 });
    return game;
  };

  it('mouse: moves the Falling Blocks piece under the mouse and rotates on click, only while playing', () => {
    const game = fallingBlocks();

    mouseOnBoard('pointermove', { x: 75 });
    mouseOnBoard('pointerdown');
    expect(game.piece.x).toBe(3);
    expect(game.piece.shape[1]).toEqual([0, 1, 0, 0]);

    press('Space');
    // Column 7: the I's middle column (x + 1) goes there.
    mouseOnBoard('pointermove', { x: 75 });
    expect(game.piece.x).toBe(6);
    expect($$('.game-board__cell')[7].classList.contains('game-board__cell--blocks-I')).toBeTruthy();

    mouseOnBoard('pointerdown');
    expect(game.piece.shape[1]).toEqual([1, 1, 1, 1]);

    const y = game.piece.y;
    mouseOnBoard('pointerdown', { button: 2 });
    expect(game.piece.y).toBe(y + 1);
  });

  // An O piece about to complete the bottom line, 300 ms into its wait to fall.
  const openAlmostCleared = () => {
    const game = fallingBlocks(() => 3 / 7);
    game.board[17] = game.board[17].map((_, x) => (x === 3 || x === 4 ? null : 'blocks-Z'));
    while (game.piece.y < 15) game.tick();
    press('Space');
    advanceTimersByTime(300);
    return game;
  };

  [
    ['↓', () => press('ArrowDown')],
    ['the right button', () => { mouseOnBoard('pointerdown', { button: 2 }); mouseOnBoard('pointerup', { button: 2 }); }],
  ].forEach(([name, drop]) => {
    it(`flashes a line for its full time when the piece is dropped with ${name}`, () => {
      const game = openAlmostCleared();
      while (game.phase === 'falling') drop();
      expect(game.phase).toBe('clearing');

      advanceTimersByTime(FLASH_MS - 1);
      expect(game.phase).toBe('clearing');
      advanceTimersByTime(1);
      expect(game.phase).toBe('falling');
    });
  });

  it('does not delay the fall when the piece is moved', () => {
    const game = fallingBlocks();
    press('Space');
    advanceTimersByTime(game.speed() - 100);
    press('ArrowLeft');
    expect(game.piece.y).toBe(0);
    advanceTimersByTime(101);
    expect(game.piece.y).toBe(1);
  });

  it('mouse: keeps dropping while the right button is held, as a held ↓ does', () => {
    const game = fallingBlocks();
    press('Space');

    // Every 120ms (well before gravity's first row), until let go.
    mouseOnBoard('pointerdown', { button: 2 });
    advanceTimersByTime(360);
    expect(game.piece.y).toBe(4);
    mouseOnBoard('pointerup', { button: 2 });
    advanceTimersByTime(360);
    expect(game.piece.y).toBe(4);

    // A held left button turns the piece once.
    const shape = game.piece.shape;
    mouseOnBoard('pointerdown');
    const turned = game.piece.shape;
    expect(turned).not.toBe(shape);
    advanceTimersByTime(360);
    expect(game.piece.shape).toBe(turned);
    mouseOnBoard('pointerup');

    // A pause lets go too (resuming restarts gravity: its next row is 887ms away).
    const before = game.piece.y;
    mouseOnBoard('pointerdown', { button: 2 });
    press('Space');
    press('Space');
    advanceTimersByTime(360);
    expect(game.piece.y).toBe(before + 1);
  });

  it('mouse: follows the mouse on a canvas game, in court units', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(new Proxy({}, { get: () => () => {} }));
    const game = tableTennisGame.create({});
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    // The 320 × 240 court drawn at half size.
    const canvas = $('canvas.game-canvas');
    canvas.getBoundingClientRect = () => ({ left: 10, top: 20, width: 160, height: 120, right: 170, bottom: 140 });
    const move = () => canvas.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 15, clientY: 110, pointerType: 'mouse', bubbles: true }));

    move();
    game.tick(1000);
    expect(game.playerY).toBe(120);

    press('Space');
    move();
    game.tick(1000);
    expect(game.playerY).toBe(180);
    getContext.restore();
  });

  const wheelOnBoard = (deltaY, { deltaX = 0, ctrlKey = false, inverted } = {}) => {
    const event = new window.WheelEvent('wheel', { deltaY, deltaX, ctrlKey, bubbles: true, cancelable: true });
    // Safari's flag for natural scrolling, which jsdom doesn't have.
    if (inverted !== undefined) Object.defineProperty(event, 'webkitDirectionInvertedFromDevice', { value: inverted });
    $('.game-board').dispatchEvent(event);
    return event;
  };

  it('mouse: rotates on wheel up and drops a row on wheel down, only while playing', () => {
    const game = fallingBlocks();
    const shape = game.piece.shape;

    const paused = wheelOnBoard(-100);
    expect(paused.defaultPrevented).toBeFalsy();
    expect(game.piece.shape).toBe(shape);

    press('Space');
    const up = wheelOnBoard(-100);
    expect(up.defaultPrevented).toBeTruthy();
    expect(game.piece.shape).not.toBe(shape);

    const y = game.piece.y;
    expect(wheelOnBoard(100).defaultPrevented).toBeTruthy();
    expect(game.piece.y).toBe(y + 1);
  });

  it('mouse: takes one wheel step per 60ms in one direction, still keeping the page from scrolling', () => {
    const game = fallingBlocks();
    press('Space');

    const y = game.piece.y;
    wheelOnBoard(100);
    expect(wheelOnBoard(100).defaultPrevented).toBeTruthy();
    expect(game.piece.y).toBe(y + 1);

    advanceTimersByTime(60);
    wheelOnBoard(100);
    expect(game.piece.y).toBe(y + 2);

    // A change of direction goes through at once.
    const shape = game.piece.shape;
    wheelOnBoard(-100);
    expect(game.piece.shape).not.toBe(shape);
  });

  it('mouse: flips the wheel under Safari natural scrolling, and leaves zoom and sideways scrolls alone', () => {
    const game = fallingBlocks();
    press('Space');
    const shape = game.piece.shape;
    const y = game.piece.y;

    // Finger away, flipped by the system: a scroll down that is a wheel up.
    wheelOnBoard(100, { inverted: true });
    expect(game.piece.shape).not.toBe(shape);
    expect(game.piece.y).toBe(y);

    advanceTimersByTime(60);
    const zoom = wheelOnBoard(100, { ctrlKey: true });
    const sideways = wheelOnBoard(10, { deltaX: 50 });
    expect(zoom.defaultPrevented).toBeFalsy();
    expect(sideways.defaultPrevented).toBeFalsy();
    expect(game.piece.y).toBe(y);
  });

  it('mouse: ignores touch on the board, and the middle button', () => {
    const game = fallingBlocks();
    press('Space');

    mouseOnBoard('pointermove', { x: 75, pointerType: 'touch' });
    mouseOnBoard('pointerdown', { pointerType: 'touch' });
    mouseOnBoard('pointerdown', { button: 1 });

    expect(game.piece.x).toBe(3);
    expect(game.piece.shape[1]).toEqual([0, 1, 0, 0]);
  });

  it('mouse: keeps the context menu off the board of a mouse game only', () => {
    fallingBlocks();
    const menu = new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    $('.game-board').dispatchEvent(menu);
    expect(menu.defaultPrevented).toBeTruthy();
    view.onExit();
    view.destroy();

    // Every cabinet game takes the mouse: a Frog Crossing without its mouse controls stands in
    // for one that doesn't. It draws paths: a context taking any call.
    const anyContext = new Proxy({}, { get: () => () => {} });
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(anyContext);
    const noMouse = frogCrossingGame.create({});
    noMouse.handleMouseDown = undefined;
    noMouse.handleMouseWheel = undefined;
    view = new GameView(definitionOf(noMouse));
    view.render();
    const frogMenu = new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    $('canvas.game-canvas').dispatchEvent(frogMenu);
    expect(frogMenu.defaultPrevented).toBeFalsy();
    getContext.restore();
  });

  it('mouse: mentions the mouse after the keys, except on touch devices', async () => {
    resetKeyLabels();
    fallingBlocks();
    await flushPromises();
    expect(controlLines()).toEqual(['Move: ← → ↓', 'Rotate: ↑ or E', 'Rotate back: Q', 'Mouse: move, left click or wheel up to rotate, right click or wheel down to drop']);
    view.onExit();
    view.destroy();

    document.documentElement.classList.add('touch');
    fallingBlocks();
    await flushPromises();
    expect(controlLines()).toEqual(['Move: ← → ↓', 'Rotate: ↑ or E', 'Rotate back: Q']);
    document.documentElement.classList.remove('touch');
  });

  it('lists the rules, following the options', () => {
    view = new GameView(frogCrossingGame);
    view.render();
    view.onEnter();
    expect(ruleLines()[0]).toBe('Goal: bring a frog home to each of the 5 bays.');
    expect(ruleLines().join('\n')).not.toContain('60 seconds');

    const select = $('select[data-option="time"]');
    select.value = 'on';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    expect(ruleLines().join('\n')).toContain('60 seconds');
    expect($$('[id^="game-rules-"]').length).toBe(1);
  });

  it('talks about tapping on touch devices', () => {
    document.documentElement.classList.add('touch');
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();

    expect($('.game__status').textContent).toBe('Tap ▶ to start');
    $('.play-toggle').click();
    $('.play-toggle').click();
    expect($('.game__status').textContent).toBe('Paused - tap ▶ to resume');
    document.documentElement.classList.remove('touch');
  });

  it('hops once per tap on Frog Crossing\'s D-pad', () => {
    const game = frogCrossingGame.create({});
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    expect($('.touch-controls__stick')).toBeFalsy();

    $('.play-toggle').click();
    const up = $('.touch-controls__cross-button--up');
    [1, 2].forEach((id) => {
      up.dispatchEvent(new window.PointerEvent('pointerdown', { pointerId: id, bubbles: true }));
      up.dispatchEvent(new window.PointerEvent('pointerup', { pointerId: id, bubbles: true }));
      // Let the hop land: taps during a hop are ignored.
      game.tick(200);
    });

    expect(game.frog.row).toBe(10);
  });

  it('shows the game\'s keys, named by the player\'s keyboard layout', async () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(fakeCanvasContext());
    resetKeyLabels();
    Object.defineProperty(navigator, 'keyboard', {
      configurable: true,
      value: { getLayoutMap: async () => new Map([['KeyZ', 'w'], ['KeyW', 'z']]) },
    });
    view = new GameView(definitionOf(new BrickBreaker()));
    view.render();
    await flushPromises();

    expect(controlLines()).toEqual(['Move: ← →', 'Launch: ↑, W or Z', 'Mouse: move the paddle, click to launch']);
    delete navigator.keyboard;
    resetKeyLabels();
    getContext.restore();
  });

  it('shows no Controls button for games without key or mouse hints', () => {
    const getContext = spyOn(window.HTMLCanvasElement.prototype, 'getContext').andReturn(new Proxy({}, { get: () => () => {} }));
    view = new GameView(frogCrossingGame);
    view.render();
    expect($('.game__controls')).toBeFalsy();
    getContext.restore();
  });

  it('lowers the Falling Blocks curtain before announcing the game over', () => {
    const game = new FallingBlocks({ random: () => 3 / 7 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    game.score = 120;
    game.board[2] = game.board[2].map(() => 'blocks-Z');

    press('Space');
    // The O piece can't fall: the curtain starts…
    advanceTimersByTime(1000);
    advanceTimersByTime(40 * 5);
    const curtain = $$('.game__stage .game-board__cell--blocks-curtain').length;
    expect(curtain).toBeGreaterThan(0);
    expect($('.game__status').textContent).toBe('Playing - press Space to pause');

    // …and only once the well is full does the game end.
    advanceTimersByTime(40 * 20);
    expect($$('.game__stage .game-board__cell--blocks-curtain').length).toBe(10 * 18);
    expect($('.game__status').textContent).toContain('Game over');
    expect($('.score-table__row--new .score-table__score').textContent).toBe('120');
  });

  it('has a play/pause button that follows the game, like Space', () => {
    view = new GameView(snakeDefinition);
    view.render();
    view.onEnter();
    // The button is rebuilt when its label changes: look it up each time.
    const toggle = () => $('.game__toggle');
    expect(toggle().textContent).toBe('▶ Start');

    toggle().click();
    expect(toggle().textContent).toBe('⏸ Pause');
    expect($('.game__status').textContent).toBe('Playing - press Space to pause');

    toggle().click();
    expect(toggle().textContent).toBe('▶ Resume');
    expect($('.game__status').textContent).toContain('Paused');

    toggle().click();
    view._game.body = [{ x: 20, y: 10 }];
    advanceTimersByTime(250);
    expect(toggle().textContent).toBe('↻ Play again');

    toggle().click();
    expect(view._game.isOver).toBeFalsy();
    expect(toggle().textContent).toBe('⏸ Pause');
  });

  it('shows the game\'s state on the header\'s play/pause button', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();
    const toggle = () => $('.play-toggle');
    expect(toggle().getAttribute('aria-label')).toBe('Play');

    toggle().click();
    expect(toggle().textContent).toBe('⏸');
    expect(toggle().getAttribute('aria-label')).toBe('Pause');

    press('Space');
    expect(toggle().textContent).toBe('▶');
  });

  it('leaves Space on a focused button to the button, so it toggles once', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();
    const toggle = () => $('.game__toggle');
    toggle().focus();

    toggle().dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true }));
    // The browser turns it into a click on the button; the view itself didn't toggle.
    expect(toggle().textContent).toBe('▶ Start');
    toggle().click();
    expect(toggle().textContent).toBe('⏸ Pause');
    // Still focused after the rebuild: Space keeps going to the button.
    expect(document.activeElement).toBe(toggle());
  });

  it('moves the HUD into a drawer on phones, and Next above the board', () => {
    const phone = stubPhone();
    view = new GameView(definitionOf(new FallingBlocks({ random: () => 3 / 7 })));
    view.render();
    view.onEnter();

    expect($('a11y-drawer#game-hud > .game__panel .game__stats')).toBeTruthy();
    expect($('.game__layout .game__panel')).toBeFalsy();
    expect($('.game__stage > .game__next + .game__screen .game-board')).toBeTruthy();
    phone.restore();
  });

  it('pauses the game when the HUD drawer opens', () => {
    const phone = stubPhone();
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();
    press('Space');

    $('.game__hud-toggle').click();

    expect($('#game-hud').open).toBe(true);
    expect($('.game__hud-toggle').textContent).toBe('⚙');
    expect($('.game__hud-toggle').getAttribute('aria-label')).toBe('Game menu');
    expect($('.game__status').textContent).toBe('Paused - press Space to resume');
    phone.restore();
  });

  it('keeps one panel in the drawer across a new game', () => {
    const phone = stubPhone();
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();
    press('Space');
    press('Space');

    $('.game__new').click();

    expect($$('#game-hud > .game__panel').length).toBe(1);
    expect($('#game-hud .game__toggle').textContent).toBe('▶ Start');
    expect($$('a11y-drawer').length).toBe(1);
    phone.restore();
  });

  it('puts the HUD back beside the board when the screen gets wider', () => {
    const phone = stubPhone();
    view = new GameView(definitionOf(new FallingBlocks({ random: () => 3 / 7 })));
    view.render();
    view.onEnter();

    phone.resize(false);

    expect($('.game__stage + .game__panel > .game__next')).toBeTruthy();
    expect($('#game-hud .game__panel')).toBeFalsy();
    phone.resize(true);
    expect($('#game-hud > .game__panel > .game__next')).toBeFalsy();
    expect($('.game__stage > .game__next')).toBeTruthy();
    phone.restore();
  });

  it('removes the HUD drawer with the view, and keeps the panel in place on desktop', () => {
    const phone = stubPhone();
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();
    view.onExit();
    view.destroy();
    phone.restore();

    expect($('a11y-drawer')).toBeFalsy();
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    expect($('.game__layout > .game__panel')).toBeTruthy();
    expect($('a11y-drawer')).toBeFalsy();
  });

  it('shows no Options box for games without options', () => {
    const game = new Snake({ random: () => 0 });
    view = new GameView({ id: 'snake', create: () => game });
    view.render();
    expect($('.game__options')).toBeFalsy();
  });

  it('games menu: opens from the header button, listing home, every game and Random', async () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    await defineMenu();

    const button = $('.game__header .game__back');
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-controls')).toBe('game-menu');
    button.click();

    expect($('#game-menu').open).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(menuItems().map((el) => el.textContent)).toEqual([
      'All games', 'Falling Blocks', 'Maze Chase', 'Alien Attack', 'Snake', 'Brick Breaker', 'Space Rocks', 'Jewel Drop', 'Frog Crossing', 'Table Tennis', 'Random',
    ]);
    expect(menuItems().filter((el) => el.getAttribute('aria-current') === 'page')).toEqual([item('Snake')]);
  });

  it('games menu: navigates to the picked game, or home', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();

    expect(navigations(() => item('Maze Chase').click())).toEqual(['/games/maze-chase']);
    expect(navigations(() => item('All games').click())).toEqual(['/']);
    expect(navigations(() => item('Snake').click())).toEqual([]);
  });

  it('games menu: leaves modified clicks to the browser', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });

    expect(navigations(() => item('Maze Chase').dispatchEvent(event))).toEqual([]);
    expect(event.defaultPrevented).toBe(false);
  });

  it('games menu: opens a random game other than this one', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();

    for (let i = 0; i < 20; i++) {
      const [path] = navigations(() => item('Random').click());
      expect(path.startsWith('/games/')).toBe(true);
      expect(path).not.toBe('/games/snake');
    }
  });

  it('games menu: Random links to that game, for a click that opens a new tab', async () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    await defineMenu();
    const paths = new Set();
    for (let i = 0; i < 30; i++) {
      $('.game__back').click();
      paths.add(item('Random').getAttribute('href'));
      $('#game-menu').open = false;
    }
    expect([...paths].every((path) => path.startsWith('/games/') && path !== '/games/snake')).toBe(true);
    // Another pick each time the menu opens.
    expect(paths.size).toBeGreaterThan(1);
  });

  it('games menu: pauses the game when it opens', async () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();
    await defineMenu();
    press('Space');

    $('.game__back').click();

    expect($('.game__status').textContent).toBe('Paused - press Space to resume');
  });

  it('games menu: leaves keys in the menu to it', async () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    view.onEnter();
    await defineMenu();
    $('.game__back').click();

    const event = new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true });
    $('#game-menu').closest('[role="menu"]').dispatchEvent(event);

    expect($('.game__status').textContent).toBe('Press Space to start');
  });

  it('games menu: keeps one menu across a new game, on the new button, and goes with the view', async () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    await defineMenu();
    const first = $('.game__back');

    $('.game__new').click();

    expect($$('a11y-dropdown').length).toBe(1);
    expect($('.game__back')).not.toBe(first);
    expect($('#game-menu').anchorElement).toBe($('.game__back'));
    expect($('.game__back').getAttribute('aria-controls')).toBe('game-menu');
    view.destroy();
    expect($('a11y-dropdown')).toBeFalsy();
  });

  // A key as browsers send it, with its modifiers or as a repeat: true when its default was prevented.
  const keydown = (code, init = {}) => {
    const event = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...init });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const openSnake = () => {
    const game = new Snake({ random: () => 0 });
    view = new GameView(definitionOf(game));
    view.render();
    view.onEnter();
    return game;
  };
  const statusText = () => $('.game__status').textContent;

  it('leaves Ctrl, Cmd and Alt shortcuts to the browser, but not Shift', () => {
    openSnake();
    ['ctrlKey', 'metaKey', 'altKey'].forEach((modifier) => {
      expect(keydown('Space', { [modifier]: true })).toBe(false);
      expect(statusText()).toBe('Press Space to start');
    });
    expect(keydown('Space', { shiftKey: true })).toBe(true);
    expect(statusText()).toContain('Playing');
    expect(keydown('ArrowLeft', { altKey: true })).toBe(false);
  });

  it('starts or pauses once while Space is held', () => {
    openSnake();
    keydown('Space');
    expect(keydown('Space', { repeat: true })).toBe(true);
    expect(statusText()).toContain('Playing');
  });

  it('leaves the keys to the HUD drawer while it is open', () => {
    const phone = stubPhone();
    openSnake();
    $('.game__hud-toggle').click();
    expect(keydown('Space')).toBe(false);
    expect(keydown('ArrowDown')).toBe(false);
    expect(statusText()).toBe('Press Space to start');

    $('#game-hud').open = false;
    keydown('Space');
    expect(statusText()).toContain('Playing');
    phone.restore();
  });

  it('lets the arrows scroll the page unless the game runs', () => {
    openSnake();
    expect(keydown('ArrowDown')).toBe(false);
    expect(keydown('ArrowDown', { repeat: true })).toBe(false);
    keydown('Space');
    expect(keydown('ArrowDown')).toBe(true);
    keydown('Space');
    // Still held from the game: no jump. Pressed again: the page's.
    expect(keydown('ArrowDown', { repeat: true })).toBe(true);
    expect(keydown('ArrowDown')).toBe(false);
    expect(keydown('ArrowDown', { repeat: true })).toBe(false);
  });

  it('shows the status and the score in the strip under the header', () => {
    const game = openSnake();
    expect($('.game__header + * .status-strip__status').textContent).toBe('Press Space to start');
    press('Space');
    game.score = 30;
    view.update();
    expect($('.status-strip__status').textContent).toBe($('.game__status').textContent);
    expect($('.status-strip__score').textContent).toBe('Score 30');
  });

  // A prerendered page is rendered but never entered: the styles hide its game, which isn't the player's.
  it('shows its game once entered, and still after a re-render', () => {
    view = new GameView(definitionOf(new Snake({ random: () => 0 })));
    view.render();
    const isLive = () => view.getElement().matches('.game-view--live');
    expect(isLive()).toBe(false);
    view.onEnter();
    expect(isLive()).toBe(true);
    view.render();
    expect(isLive()).toBe(true);
  });

  it('stops highlighting the last score once another game starts', () => {
    const lastGame = () => {
      const game = view._game;
      if (!view._loop.isRunning) press('Space');
      game.score = 50;
      game.isOver = true;
      view.update();
      expect($$('.score-table__row--new').length).toBe(1);
    };
    view = new GameView(snakeDefinition);
    view.render();
    view.onEnter();
    lastGame();
    press('Space');
    expect($$('.score-table__row--new').length).toBe(0);
  });
});
