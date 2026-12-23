import { View, html, nutinIf } from '../../../core/index.js';
import { GameBoardComponent } from '../../components/game-board/game-board.component.js';
import { GameCanvasComponent } from '../../components/game-canvas/game-canvas.component.js';
import { GameOptionsComponent, type GameOptionsConfig } from '../../components/game-options/game-options.component.js';
import { ScoreTableComponent } from '../../components/score-table/score-table.component.js';
import { PlayControlsComponent, type PlayState } from '../../components/play-controls/play-controls.component.js';
import { PlayToggleComponent } from '../../components/play-toggle/play-toggle.component.js';
import { StatsComponent, type StatsConfig } from '../../components/stats/stats.component.js';
import { isTouchDevice } from '../../components/touch-controls/stick.js';
import { TouchControlsComponent } from '../../components/touch-controls/touch-controls.component.js';
import { GameLoop } from '../../games/game-loop.js';
import { isPageKey } from '../keyboard.js';
import type { MouseHandlers } from '../../components/mouse.js';
import { ARROW_CODES, DEFAULT_TOUCH, SAVE_VERSION, cryptoRandom, isFireKey, pick, type Game, type GameDefinition, type GameOption, type Grid, type MouseButton, type MouseWheel, type Settings } from '../../games/game.js';
import { PersistenceService, validSettings } from '../../services/persistence/persistence.service.js';
import { GAMES, gamePath, type GameId } from '../../games/registry.js';
import { createGamesMenu } from '../../components/games-menu/games-menu.js';
import { HudDrawer } from './hud-drawer.js';
import { showRewardBanner } from '../../components/reward-notices/reward-notices.js';
import { checkScoreReward } from '../../services/reward/reward.js';
import type { DropdownElement } from 'a11y-elements/overlays/dropdown/element';

const templateFn = (game: Game, hasPreview: boolean, hasOptions: boolean) => html`__TEMPLATE_PLACEHOLDER__`;

// The left mouse button among the fire keys held to cease auto-fire (GameView._fireHeld).
const MOUSE_FIRE = 'Mouse';
// At most one wheel step this often in one direction: a trackpad or a free-spinning
// wheel sends dozens of events per gesture.
const WHEEL_STEP_MS = 60;

// One view for every game: renders once, then the loop repaints the board and HUD
// directly on each tick. Changing an option builds a new game and re-renders.
// The game is saved whenever it pauses, and comes back paused on the next visit.
export class GameView extends View {
  private _game: Game;
  private _loop: GameLoop;
  private _settings: Settings = {};
  private readonly _storage = PersistenceService.getInstance();
  private _board: GameBoardComponent | null = null;
  private _canvas: GameCanvasComponent | null = null;
  private _preview: GameBoardComponent | null = null;
  private _scores: ScoreTableComponent | null = null;
  private _play: PlayControlsComponent | null = null;
  private _stats: StatsComponent | null = null;
  private _options: GameOptionsComponent | null = null;
  private _touch: TouchControlsComponent | null = null;
  private _playToggle: PlayToggleComponent | null = null;
  // Handed to the board for games with mouse controls: the same object on every render.
  private readonly _mouse: MouseHandlers = {
    move: (x, y) => {
      this._mouseAt = { x, y };
      if (!this._loop.isRunning || !this._game.handleMouseMove) return;
      this._game.handleMouseMove(x, y);
      this.afterInput();
    },
    down: (button, x, y) => {
      this._mouseAt = { x, y };
      if (!this._loop.isRunning || !this._game.handleMouseDown) return;
      this.stopMouseRepeat();
      // With auto-fire, the left button is one more fire key: held, it holds fire.
      const fire = this.autoFireCode;
      if (fire && button === 'left') {
        this._fireHeld.add(MOUSE_FIRE);
        return this.release(fire);
      }
      this._game.handleMouseDown(button, x, y);
      this.afterInput();
      // A held button repeats if the game asks, as a held key does.
      const repeat = this._game.mouseRepeat;
      if (repeat?.button === button) this._mouseRepeat = setInterval(() => this.repeatMouse(button), repeat.ms);
    },
    up: (button) => {
      this.stopMouseRepeat();
      if (this._fireHeld.delete(MOUSE_FIRE)) return this.resumeFire();
      if (!this._loop.isRunning) return;
      const released: MouseButton[] = button ? [button] : ['left', 'middle', 'right'];
      released.forEach((b) => this._game.handleMouseUp?.(b));
    },
    wheel: (direction) => {
      if (!this._loop.isRunning || !this._game.handleMouseWheel) return false;
      // Still used inside the cooldown, so the page doesn't scroll mid-gesture.
      const now = Date.now();
      const last = this._lastWheel;
      if (last?.direction === direction && now - last.at < WHEEL_STEP_MS) return true;
      this._lastWheel = { direction, at: now };
      this._game.handleMouseWheel(direction);
      this.afterInput();
      return true;
    },
  };
  // The last wheel step taken, for WHEEL_STEP_MS.
  private _lastWheel: { direction: MouseWheel; at: number } | null = null;
  // The mouse's last position on the board, and the timer repeating a held button.
  private _mouseAt = { x: 0, y: 0 };
  private _mouseRepeat: ReturnType<typeof setInterval> | null = null;
  // Auto-fire on the keyboard (and mouse): the fire keys held down to cease fire.
  private readonly _fireHeld = new Set<string>();
  // The arrows last pressed while the game ran: held on after it stops, they don't scroll the page.
  private readonly _playedArrows = new Set<string>();
  // Phones: the HUD panel goes into a drawer; the header has play/pause.
  private readonly _hud = new HudDrawer();
  // The header's games menu, anchored to the "← Games" button of the current render.
  private _gamesMenu: DropdownElement | null = null;
  private _started = false;
  // Restored from a save and not resumed yet.
  private _restored = false;
  // Game over handled (score recorded); `_rank` is where it placed, if it did.
  private _finished = false;
  private _rank: number | null = null;

  constructor(private readonly _definition: GameDefinition) {
    super({ viewName: _definition.id });
    this._game = this.openGame();
    this._loop = new GameLoop(this._game, () => this.update());
  }

  override registerChildren(): Nutin.ComponentConfig[] {
    const { width, height } = this._game;
    const touch = this._game.touch ?? DEFAULT_TOUCH;
    const mouse = this._game.handleMouseMove || this._game.handleMouseDown || this._game.handleMouseWheel ? this._mouse : undefined;
    const children: Nutin.ComponentConfig[] = [{
      selector: 'board',
      // A new size (e.g. another maze) needs a new board, and so does a game with(out) mouse controls.
      keep: `${width}x${height}:${mouse ? 'mouse' : ''}`,
      // Canvas games draw themselves; grid games are painted cell by cell.
      factory: (el) => this._game.kind === 'canvas'
        ? this._canvas = new GameCanvasComponent(el, { width, height, mouse })
        : this._board = new GameBoardComponent(el, { width, height, mouse }),
    }, {
      selector: 'play',
      // New rules or key hints (an option changed them, e.g. auto-fire) need new controls.
      keep: JSON.stringify([this._game.rules, this._game.keyHints ?? null, this._game.mouseHint ?? null]),
      factory: (el) => this._play = new PlayControlsComponent(el, this.playState(), {
        togglePlay: () => this.togglePlay(),
        newGame: () => this.startNewGame(),
      }, { rules: this._game.rules, keyHints: this._game.keyHints, mouseHint: this._game.mouseHint }),
    }, {
      selector: 'play-toggle',
      keep: 'play-toggle',
      factory: (el) => this._playToggle = new PlayToggleComponent(el, { running: this._loop.isRunning }, () => this.togglePlay()),
    }, {
      selector: 'stats',
      keep: 'stats',
      factory: (el) => this._stats = new StatsComponent(el, this.statsConfig()),
    }, {
      selector: 'options',
      keep: 'options',
      factory: (el) => this._options = new GameOptionsComponent(el, this.optionsConfig()),
    }, {
      selector: 'scores',
      keep: 'scores',
      factory: (el) => this._scores = new ScoreTableComponent(el, { entries: this._storage.scores(this._definition.id), highlight: null, showLevel: this.showsLevel }),
    }, {
      selector: 'touch',
      // A new layout (an option changed it, e.g. auto-fire) needs new controls.
      keep: JSON.stringify(touch),
      // Touch sends the same codes as the keyboard, through the same press/release path.
      factory: (el) => this._touch = new TouchControlsComponent(el, touch, {
        press: (code) => this.press(code),
        release: (code) => this.release(code),
      }),
    }];
    const preview = this.previewGrid();
    if (preview) children.push({
      selector: 'preview',
      keep: 'preview',
      factory: (el) => this._preview = new GameBoardComponent(el, { width: preview[0]?.length ?? 0, height: preview.length }),
    });
    return children;
  }

  override onEnter(): void {
    document.addEventListener('keydown', this._onKeydown);
    document.addEventListener('keyup', this._onKeyup);
    document.addEventListener('visibilitychange', this._onBlur);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('pagehide', this._onBlur);
    this._hud.listen();
  }

  override onExit(): void {
    this.pause();
    document.removeEventListener('keydown', this._onKeydown);
    document.removeEventListener('keyup', this._onKeyup);
    document.removeEventListener('visibilitychange', this._onBlur);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('pagehide', this._onBlur);
    this._hud.unlisten();
  }

  override documentTitle(): string {
    return this._game.title;
  }

  protected override generateTemplate(): Nutin.Template {
    return templateFn(this._game, this._game.kind === 'grid' && Boolean(this._game.preview), this.options.length > 0);
  }

  protected override onBeforeRender(): void {
    this._hud.beforeRender();
  }

  protected override onAfterRender(): void {
    this._hud.afterRender(this.element);
    // A new render has a new button: the menu follows it.
    this.gamesMenu().anchorElement = this.element.querySelector<HTMLElement>('#game-menu-button');
    this.update();
  }

  protected override onBeforeDestroy(): void {
    this.stopMouseRepeat();
    // Overlays live in <body>: nothing removes them with the view.
    this._hud.destroy();
    this._gamesMenu?.remove();
    this._gamesMenu = null;
  }

  // The header's games menu: home, every game (this one marked current), and a random other one.
  // Created on the first render, so it's defined by the time the button is first clicked.
  private gamesMenu(): DropdownElement {
    return this._gamesMenu ??= createGamesMenu({
      home: [{ label: 'All games', path: '/' }],
      games: GAMES.map(({ id, title }) => ({ label: title, path: gamePath(id) })),
      currentPath: gamePath(this._definition.id as GameId),
      randomPath: () => gamePath(pick(GAMES.filter(({ id }) => id !== this._definition.id), cryptoRandom).id),
      // The menu covers the board: the game pauses first, as with the HUD drawer.
      onOpen: () => {
        this.pause();
        this.update();
      },
    });
  }

  // The drawer covers the board: the game pauses first.
  protected _openHud(): void {
    this.pause();
    this.update();
    this._hud.open();
  }

  // The saved game if there is a usable one, else a new game with the remembered options.
  private openGame(): Game {
    const { id } = this._definition;
    const options = this.options;
    const save = this._storage.savedGame(id, this.saveVersion);
    if (save) {
      try {
        // Settings no longer valid (an option or choice removed): the state may not fit either.
        // An option added since the save takes its default.
        const settings = validSettings(save.settings, options);
        const outdated = options.some(({ key }) => key in save.settings && settings[key] !== save.settings[key]);
        if (outdated) throw new Error(`${id}'s saved options are outdated.`);
        const game = this._definition.create(settings);
        if (!game.restore) throw new Error(`${id} can't restore a save.`);
        game.restore(save.state);
        this._settings = settings;
        this._started = true;
        this._restored = true;
        return game;
      } catch {
        // Corrupt or outdated save: start over.
        this._storage.deleteSave(id);
      }
    }
    this._settings = this._storage.settings(id, options);
    return this._definition.create(this._settings);
  }

  private readonly _onKeydown = (event: KeyboardEvent): void => {
    if (this._hud.isOpen || isPageKey(event)) return;
    if (event.code === 'Space') {
      event.preventDefault();
      // Once per press, however long it's held.
      if (!event.repeat) this.togglePlay();
      return;
    }
    if (ARROW_CODES.includes(event.code) && this.claimArrow(event)) event.preventDefault();
    const fire = this.autoFireCode;
    if (fire && this.isHoldFireKey(event.code)) {
      // With auto-fire, holding a fire key holds fire (as the touch button does).
      this._fireHeld.add(event.code);
      return this.release(fire);
    }
    this.press(event.code);
  };

  private readonly _onKeyup = (event: KeyboardEvent): void => {
    if (this.autoFireCode && this.isHoldFireKey(event.code)) {
      this._fireHeld.delete(event.code);
      return this.resumeFire();
    }
    this.release(event.code);
  };

  // The game's while it runs, else the page's: a paused game can be scrolled.
  private claimArrow({ code, repeat }: KeyboardEvent): boolean {
    if (this._loop.isRunning) this._playedArrows.add(code);
    else if (!repeat) this._playedArrows.delete(code);
    return this._playedArrows.has(code);
  }

  // The key auto-fire keeps pressed, if the game has it on.
  private get autoFireCode(): string | undefined {
    const touch = this._game.touch;
    return touch?.autoFire ? touch.action?.code : undefined;
  }

  // The action key and the shared fire keys, but not e.g. Space Rocks' thrust.
  private isHoldFireKey(code: string): boolean {
    return code === this.autoFireCode || isFireKey(code);
  }

  // Keyboard auto-fire starts firing again, unless a fire key is held.
  private resumeFire(): void {
    const fire = this.autoFireCode;
    if (fire && this._fireHeld.size === 0) this.press(fire);
  }

  // Keyboard and touch controls both end up here.
  private press(code: string): void {
    if (!this._loop.isRunning) return;
    this._game.handleKey?.(code);
    this.afterInput();
  }

  private afterInput(): void {
    this._loop.syncSpeed();
    this.update();
  }

  private release(code: string): void {
    this._game.handleKeyUp?.(code);
  }

  private repeatMouse(button: MouseButton): void {
    if (!this._loop.isRunning) return this.stopMouseRepeat();
    this._game.handleMouseDown?.(button, this._mouseAt.x, this._mouseAt.y);
    this.afterInput();
  }

  private stopMouseRepeat(): void {
    if (this._mouseRepeat !== null) clearInterval(this._mouseRepeat);
    this._mouseRepeat = null;
  }

  // Window blur, hidden tab (which doesn't always blur the window) or closed page.
  private readonly _onBlur = (): void => {
    this.pause();
    this.update();
  };

  // Every pause saves a game in progress.
  private pause(): void {
    this._loop.pause();
    this._game.releaseKeys?.();
    this.stopMouseRepeat();
    this._touch?.reset();
    // A key let go while the page was blurred never sends its keyup.
    this._fireHeld.clear();
    this.save();
  }

  private save(): void {
    if (!this._started || this._game.isOver || !this._game.snapshot) return;
    this._storage.saveGame(this._definition.id, {
      version: this.saveVersion,
      settings: this._settings,
      state: this._game.snapshot(),
      savedAt: new Date().toISOString(),
    });
  }

  // One function for the options box, so its config stays the same between ticks.
  private readonly _setOption = (key: string, value: string): void => {
    this._settings = { ...this._settings, [key]: value };
    this._storage.saveSettings(this._definition.id, this._settings);
    this.startNewGame();
  };

  // Drops the saved game and builds a fresh one with the current options.
  private startNewGame(): void {
    this._loop.pause();
    this._game.releaseKeys?.();
    this.stopMouseRepeat();
    this._storage.deleteSave(this._definition.id);
    this._game = this._definition.create(this._settings);
    this._loop = new GameLoop(this._game, () => this.update());
    this._started = false;
    this._restored = false;
    this._finished = false;
    this._rank = null;
    this.render();
  }

  private togglePlay(): void {
    if (this._game.isOver) {
      this._game.reset();
      this._finished = false;
      this._rank = null;
    }
    this._started = true;
    this._restored = false;
    if (this._loop.isRunning) this.pause();
    else {
      this._loop.start();
      // Auto-fire: the touch controls or the keyboard keep the action key pressed.
      if (isTouchDevice()) this._touch?.resume();
      else this.resumeFire();
    }
    this.update();
  }

  // Records the result once per game: the score table (and the reward it may earn), and no save to come back to.
  private finish(): void {
    const { id } = this._definition;
    this._finished = true;
    this._storage.deleteSave(id);
    this._rank = this._storage.addScore(id, {
      score: this._game.score,
      level: this._game.level,
      date: new Date().toISOString(),
    });
    this._scores?.update({ entries: this._storage.scores(id), highlight: this._rank, showLevel: this.showsLevel });
    // A new score may earn the bonus games: the first time, a banner says so.
    const achievement = this._rank === null ? null : checkScoreReward();
    if (achievement) showRewardBanner(achievement).catch(() => {});
  }

  private update(): void {
    if (this._game.isOver && !this._finished) this.finish();

    if (this._game.kind === 'canvas') {
      this._canvas?.paint(this._game);
    } else {
      this._board?.paint(this._game.cells());
      const preview = this.previewGrid();
      if (preview) this._preview?.paint(preview);
    }

    this._play?.update(this.playState());
    this._playToggle?.update({ running: this._loop.isRunning });
    this._stats?.update(this.statsConfig());
    this._options?.update(this.optionsConfig());
  }

  private previewGrid(): Grid | undefined {
    return this._game.kind === 'grid' ? this._game.preview?.() : undefined;
  }

  private get saveVersion(): number {
    return this._definition.saveVersion ?? SAVE_VERSION;
  }

  private get showsLevel(): boolean {
    return this._game.showsLevel !== false;
  }

  private get options(): GameOption[] {
    return this._definition.options ?? [];
  }

  private statsConfig(): StatsConfig {
    const values = { score: this._game.score, ...(this.showsLevel && { level: this._game.level }), ...this._game.stats?.() };
    return {
      items: Object.entries(values).map(([key, value]) => ({ key, label: key[0]!.toUpperCase() + key.slice(1), value })),
    };
  }

  private optionsConfig(): GameOptionsConfig {
    return {
      options: this.options,
      settings: this._settings,
      // Options only change between games: the whole box is locked while playing.
      locked: this._loop.isRunning,
      onChange: this._setOption,
    };
  }

  private playState(): PlayState {
    return {
      label: this.toggleLabel(),
      status: this.statusText(),
      over: this._game.isOver,
      // Only when there is a game to drop: Play again already covers a finished one.
      canStartOver: this._started && !this._game.isOver,
      running: this._loop.isRunning,
    };
  }

  private toggleLabel(): string {
    if (this._game.isOver) return '↻ Play again';
    if (this._loop.isRunning) return '⏸ Pause';
    return this._started ? '▶ Resume' : '▶ Start';
  }

  private statusText(): string {
    const touch = isTouchDevice();
    const action = touch ? 'tap ▶' : 'press Space';
    if (this._game.isOver) {
      const highScore = this._rank === null ? '' : ` - New high score!`;
      return `Game over${highScore}`;
    }
    if (this._loop.isRunning) return `Playing - ${action} to pause`;
    if (this._restored) return `${action} to resume`;
    if (this._started) return `Paused - ${action} to resume`;
    return touch ? 'Tap ▶ to start' : 'Press Space to start';
  }
}
