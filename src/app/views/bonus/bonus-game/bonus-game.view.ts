import { View, html, nutinIf } from '../../../../core/index.js';
import { GameOptionsComponent, type GameOptionsConfig } from '../../../components/game-options/game-options.component.js';
import { createGamesMenu } from '../../../components/games-menu/games-menu.js';
import { discoverBonus } from '../../../components/reward-notices/reward-notices.js';
import { PlayControlsComponent, type PlayState } from '../../../components/play-controls/play-controls.component.js';
import { PlayToggleComponent } from '../../../components/play-toggle/play-toggle.component.js';
import { ScoreTableComponent, type ScoreTableConfig } from '../../../components/score-table/score-table.component.js';
import { StatsComponent, type StatsConfig } from '../../../components/stats/stats.component.js';
import { isTouchDevice } from '../../../components/touch-controls/stick.js';
import { ARROW_CODES, SAVE_VERSION, cryptoRandom, pick, type Random, type Settings } from '../../../games/game.js';
import { BONUS_GAMES, BONUS_PATH, bonusGamePath, bonusGameTitle } from '../../../games/bonus/registry.js';
import type { BoardComponent, BonusGame, BonusGameDefinition } from '../../../games/bonus/bonus-game.js';
import { PersistenceService, validSettings } from '../../../services/persistence/persistence.service.js';
import { isPageKey, releaseMouseFocus } from '../../keyboard.js';
import { HudDrawer } from '../../game/hud-drawer.js';
import type { DropdownElement } from 'a11y-elements/overlays/dropdown/element';

const templateFn = (id: string, title: string, realtime: boolean, hasStats: boolean, results: 'tally' | 'scores') => html`__TEMPLATE_PLACEHOLDER__`;

// One view for every bonus game, as the GameView is for the cabinet's: renders once,
// then updates its children (board, play, stats, results, options) after each move or tick.
// The game asks for ticks (nextTickIn): the view waits that long, ticks it, and asks again.
// Realtime games only tick while running: Start/Pause (or Space), paused when the page
// loses focus. Changing an option, or New round, builds a new round from the definition.
// The round is saved, and comes back on the next visit: a turn-based one whenever it waits
// for the player (after their move, or the opponent's answer), a realtime one when it pauses.
// On phones, the panel goes into the HUD drawer (⚙), as in the GameView.
export class BonusGameView extends View {
  private readonly _storage = PersistenceService.getInstance();
  private _settings: Settings = {};
  private _game: BonusGame;
  // Phones: the panel goes into a drawer; the header has play/pause (realtime games) or New.
  private readonly _hud = new HudDrawer();
  private _playToggle: PlayToggleComponent | null = null;
  private _board: BoardComponent<object> | null = null;
  private _play: PlayControlsComponent | null = null;
  private _stats: StatsComponent | null = null;
  private _tally: StatsComponent | null = null;
  private _scores: ScoreTableComponent | null = null;
  private _options: GameOptionsComponent | null = null;
  private _menu: DropdownElement | null = null;
  private _timer: ReturnType<typeof setTimeout> | null = null;
  // When the pending wait was set (Date.now()).
  private _timerSetAt = 0;
  // The ticks only run while the page is shown (between onEnter and onExit).
  private _shown = false;
  // Realtime games: the clock runs, and the round has been started (so it's paused, not new).
  private _running = false;
  private _started = false;
  // The round's result has been recorded; `_rank` is where its score placed, if it did.
  private _recorded = false;
  private _rank: number | null = null;
  // Turn-based games: the round waited for the player after the last move or tick. A tick that
  // makes it wait again (the opponent answered) saves it; one that changes nothing (a clock) doesn't.
  private _awaited = false;

  constructor(private readonly _definition: BonusGameDefinition, private readonly _random: Random = cryptoRandom) {
    super({ viewName: _definition.id });
    this._game = this.openRound();
    this._awaited = this.awaitsPlayer;
  }

  private get storageId(): string {
    return this._definition.storageId ?? this._definition.id;
  }

  private get saveVersion(): number {
    return this._definition.saveVersion ?? SAVE_VERSION;
  }

  // A turn-based round in progress with nothing pending: a state to save.
  private get awaitsPlayer(): boolean {
    return !this.isRealtime && !this._game.isOver && this._game.awaitsPlayer === true;
  }

  private get isRealtime(): boolean {
    return this._definition.realtime !== undefined;
  }

  // Whether the player's input goes to the game: always for turn-based games, while running for realtime ones.
  private get isActive(): boolean {
    return !this.isRealtime || this._running;
  }

  // The results key for the current settings, e.g. the difficulty.
  private get resultKey(): string {
    return this._definition.results.key(this._settings);
  }

  // Score tables are kept per key, each under its own id.
  private get scoresId(): string {
    return `${this.storageId}:${this.resultKey}`;
  }

  override registerChildren(): Nutin.ComponentConfig[] {
    const { board } = this._definition;
    return [{
      selector: 'board',
      keep: 'board',
      factory: (el) => this._board = board.create(el, board.config(this._game, this.isActive), this._onSelect),
    }, {
      selector: 'play',
      // New rules or key hints (another option, e.g. Code Breaker's difficulty) need new controls.
      keep: this.infoKey,
      factory: (el) => this._play = new PlayControlsComponent(el, this.playState(), {
        togglePlay: () => (this.isRealtime ? this.togglePlay() : this.newRound()),
        newGame: () => this.newRound(),
      }, { rules: this._game.rules, keyHints: this._game.keyHints, clickHints: this.clickHints }),
    }, {
      selector: 'play-toggle',
      keep: 'play-toggle',
      factory: (el) => this._playToggle = new PlayToggleComponent(el, { running: this._running }, () => this.togglePlay()),
    }, {
      selector: 'stats',
      keep: 'stats',
      factory: (el) => this._stats = new StatsComponent(el, { items: this._game.stats?.() ?? [] }),
    }, {
      selector: 'tally',
      keep: 'tally',
      factory: (el) => this._tally = new StatsComponent(el, this.tallyConfig()),
    }, {
      selector: 'scores',
      keep: 'scores',
      factory: (el) => this._scores = new ScoreTableComponent(el, this.scoresConfig()),
    }, {
      selector: 'options',
      keep: 'options',
      factory: (el) => this._options = new GameOptionsComponent(el, this.optionsConfig()),
    }];
  }

  override onEnter(): void {
    discoverBonus();
    this._shown = true;
    document.addEventListener('keydown', this._onKeydown);
    this._hud.listen();
    if (this.isRealtime) {
      document.addEventListener('visibilitychange', this._onBlur);
      window.addEventListener('blur', this._onBlur);
      window.addEventListener('pagehide', this._onBlur);
    }
    this.schedule();
  }

  override onExit(): void {
    this._shown = false;
    this.pause();
    // A turn-based game's wait (the AI thinking) resumes on the next visit.
    this.cancelTick();
    document.removeEventListener('keydown', this._onKeydown);
    this._hud.unlisten();
    document.removeEventListener('visibilitychange', this._onBlur);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('pagehide', this._onBlur);
  }

  override documentTitle(): string {
    return bonusGameTitle(this._definition.id);
  }

  protected override generateTemplate(): Nutin.Template {
    return templateFn(this._definition.id, this.documentTitle(), this.isRealtime, Boolean(this._game.stats), this._definition.results.kind);
  }

  protected override onBeforeRender(): void {
    this._hud.beforeRender();
  }

  protected override onAfterRender(): void {
    this._hud.afterRender(this.element);
    // A new render has a new button: the menu follows it.
    this.gamesMenu().anchorElement = this.element.querySelector<HTMLElement>('#game-menu-button');
    this.element.addEventListener('click', releaseMouseFocus);
    this.eventListeners.push([this.element, 'click', releaseMouseFocus as EventListener]);
    this.update();
  }

  protected override onBeforeDestroy(): void {
    this.cancelTick();
    // Overlays live in <body>: nothing removes them with the view.
    this._hud.destroy();
    this._menu?.remove();
    this._menu = null;
  }

  private readonly _onKeydown = (event: KeyboardEvent): void => {
    if (this._hud.isOpen || isPageKey(event)) return;
    const { code } = event;
    // Held, only the arrows go on: another key would play again, or skip the result it led to.
    if (event.repeat && !ARROW_CODES.includes(code)) {
      // A held Space would scroll the page.
      if (code === 'Space') event.preventDefault();
      return;
    }
    // Realtime games: Space starts and pauses, as in the cabinet's games.
    if (this.isRealtime && code === 'Space') {
      event.preventDefault();
      return this.togglePlay();
    }
    // A finished round: Enter (or Space) starts the next one.
    if (this._game.isOver && (code === 'Enter' || code === 'Space')) {
      event.preventDefault();
      return this.isRealtime ? this.togglePlay() : this.newRound();
    }
    if (this.isActive && this.takeInput(() => this._game.handleKey(code))) event.preventDefault();
  };

  // Passed to the board once: unchanged, so its cells stay equal and are kept.
  private readonly _onSelect = (index: number, action?: string): void => {
    if (!this.isActive) return;
    this.takeInput(() => {
      this._game.select(index, action);
      return true;
    });
  };

  // Window blur, hidden tab or closed page: a realtime game pauses.
  private readonly _onBlur = (): void => this.pause();

  // The header's New, for turn-based games (realtime ones have play/pause there).
  protected _newRound(): void {
    this.newRound();
  }

  // The drawer covers the board: a realtime game pauses first.
  protected _openHud(): void {
    this.pause();
    this._hud.open();
  }

  // The saved round if there is a usable one, else a new round with the remembered options.
  private openRound(): BonusGame {
    const { options } = this._definition;
    const id = this.storageId;
    const save = this._storage.savedGame(id, this.saveVersion);
    if (save) {
      try {
        // Settings no longer valid (an option or choice removed): the state may not fit either.
        // An option added since the save takes its default.
        const settings = validSettings(save.settings, options);
        const outdated = options.some(({ key }) => key in save.settings && settings[key] !== save.settings[key]);
        if (outdated) throw new Error(`${id}'s saved options are outdated.`);
        const game = this._definition.create(settings, this._random);
        if (!game.restore) throw new Error(`${id} can't restore a save.`);
        game.restore(save.state);
        this._settings = settings;
        // A realtime round comes back paused.
        this._started = true;
        return game;
      } catch {
        // Corrupt or outdated save: start over.
        this._storage.deleteSave(id);
      }
    }
    this._settings = this._storage.settings(id, options);
    return this._definition.create(this._settings, this._random);
  }

  // A round in progress (not over), for games that can be saved.
  private save(): void {
    if (this._game.isOver || !this._game.snapshot) return;
    this._storage.saveGame(this.storageId, {
      version: this.saveVersion,
      settings: this._settings,
      state: this._game.snapshot(),
      savedAt: new Date().toISOString(),
    });
  }

  // Drops the saved round: the new one is saved after the player's first move.
  private newRound(): void {
    this.cancelTick();
    this._storage.deleteSave(this.storageId);
    const hints = this.infoKey;
    this._game = this._definition.create(this._settings, this._random);
    this._running = false;
    this._started = false;
    this._recorded = false;
    this._rank = null;
    this._awaited = this.awaitsPlayer;
    // Other options may mean other rules or keys: the Play controls are rebuilt with them.
    if (this.infoKey !== hints) this.render();
    this.afterAction();
  }

  private get infoKey(): string {
    return JSON.stringify([this._game.rules, this._game.keyHints ?? null, this.clickHints]);
  }

  private get clickHints(): string[] {
    const { mouse, touch } = this._game.clickHints;
    return isTouchDevice() ? touch : mouse;
  }

  // Realtime games: start, pause or resume; a finished round starts over.
  private togglePlay(): void {
    if (this._game.isOver) this.newRound();
    if (this._running) return this.pause();
    this._running = true;
    this._started = true;
    this.afterAction();
  }

  // Every pause saves a realtime round in progress, as in the cabinet's games.
  private pause(): void {
    if (!this._running) return;
    this.catchUp();
    this._running = false;
    this.record();
    this.save();
    this.update();
  }

  // Hands the player's input to the game, once it knows the time gone by: true when it was used.
  // A round that ended in the meantime takes no more input, and shows its result.
  private takeInput(input: () => boolean): boolean {
    const wasOver = this._game.isOver;
    this.catchUp();
    const used = (this._game.isOver && !wasOver) || input();
    this.afterAction(used);
    return used;
  }

  // After the player (fromInput) or a tick changed the game: results, save, next tick, children.
  private afterAction(fromInput = false): void {
    if (this._game.isOver) this._running = false;
    this.record();
    this.saveIfAwaited(fromInput);
    this.schedule();
    this.update();
  }

  // Turn-based games: saved after each move of the player's that leaves the round waiting for
  // them, else once it waits for them again (the opponent answered, the cards turned back).
  private saveIfAwaited(fromInput: boolean): void {
    const awaited = this.awaitsPlayer;
    if (awaited && (fromInput || !this._awaited)) this.save();
    this._awaited = awaited;
  }

  // Waits for whatever the game asks to wait for (the AI thinking...), replacing any earlier wait.
  private schedule(): void {
    this.cancelTick();
    const delay = this._game.nextTickIn();
    if (!this._shown || !this.isActive || delay === null) return;
    this._timerSetAt = Date.now();
    this._timer = setTimeout(() => {
      this.catchUp();
      this.afterAction();
    }, delay);
  }

  // Ends the pending wait, ticking the time it really took: a running clock loses none of it.
  private catchUp(): void {
    if (this._timer === null) return;
    // Never negative: Date.now() goes back when the system clock is set back.
    const waited = Math.max(Date.now() - this._timerSetAt, 0);
    this.cancelTick();
    this._game.tick(waited);
  }

  private cancelTick(): void {
    if (this._timer !== null) clearTimeout(this._timer);
    this._timer = null;
  }

  // Records the round once, when it ends: its tally (and best), or its score.
  private record(): void {
    if (!this._game.isOver || this._recorded) return;
    this._recorded = true;
    // A finished round: nothing to come back to.
    this._storage.deleteSave(this.storageId);
    const { results } = this._definition;
    if (results.kind === 'scores') {
      const { score = 0, level = 1 } = this._game;
      this._rank = this._storage.addScore(this.scoresId, { score, level, date: new Date().toISOString() });
      return;
    }
    const { outcome } = this._game;
    if (!outcome) return;
    this._storage.recordResult(this.storageId, this.resultKey, outcome);
    if (results.best && (outcome === 'wins' || results.best.everyRound)) this._storage.recordBest(this.storageId, this.resultKey, results.best.score(this._game));
  }

  // One function for the options box, so its config stays the same between moves.
  private readonly _setOption = (key: string, value: string): void => {
    this._settings = { ...this._settings, [key]: value };
    this._storage.saveSettings(this.storageId, this._settings);
    this.newRound();
  };

  // The bonus hub, each bonus game, and a random other bonus game: no way back to the main cabinet's.
  private gamesMenu(): DropdownElement {
    return this._menu ??= createGamesMenu({
      home: [{ label: 'All bonus games', path: BONUS_PATH }],
      games: BONUS_GAMES.map(({ id, title }) => ({ label: title, path: bonusGamePath(id) })),
      currentPath: bonusGamePath(this._definition.id),
      randomPath: () => {
        const others = BONUS_GAMES.filter(({ id }) => id !== this._definition.id);
        // While there is a single bonus game, Random has nowhere else to go but the hub.
        return others.length ? bonusGamePath(pick(others, cryptoRandom).id) : BONUS_PATH;
      },
      // The menu covers the board: a realtime game pauses first.
      onOpen: () => this.pause(),
    });
  }

  private update(): void {
    this._board?.update(this._definition.board.config(this._game, this.isActive));
    this._play?.update(this.playState());
    this._playToggle?.update({ running: this._running });
    this._stats?.update({ items: this._game.stats?.() ?? [] });
    this._tally?.update(this.tallyConfig());
    this._scores?.update(this.scoresConfig());
    this._options?.update(this.optionsConfig());
  }

  private playState(): PlayState {
    if (!this.isRealtime) return { label: 'New round', status: this._game.status, over: false, canStartOver: false, running: false };
    const over = this._game.isOver;
    return {
      label: over ? '↻ Play again' : this._running ? '⏸ Pause' : this._started ? '▶ Resume' : '▶ Start',
      status: this.realtimeStatus(),
      over,
      // Only when there is a round to drop: Play again already covers a finished one.
      canStartOver: this._started && !over,
      running: this._running,
    };
  }

  private realtimeStatus(): string {
    const action = isTouchDevice() ? 'tap ▶' : 'press Space';
    if (this._game.isOver) return `${this._game.status}${this._rank === null ? '' : ' New high score!'}`;
    if (this._running) return this._game.status;
    if (this._started) return `Paused - ${action} to resume`;
    return isTouchDevice() ? 'Tap ▶ to start' : 'Press Space to start';
  }

  // The results under the current key, and the best round if kept.
  private tallyConfig(): StatsConfig {
    const { results } = this._definition;
    if (results.kind !== 'tally') return { items: [] };
    const { draws: showsDraws = true, best, labels = { wins: 'Wins', losses: 'Losses' } } = results;
    const hasDraws = typeof showsDraws === 'function' ? showsDraws(this._settings) : showsDraws;
    const { wins, draws, losses } = this._storage.tally(this.storageId, this.resultKey);
    return {
      items: [
        { key: 'wins', label: labels.wins, value: wins },
        ...(hasDraws ? [{ key: 'draws', label: 'Draws', value: draws }] : []),
        { key: 'losses', label: labels.losses, value: losses },
        ...(best ? [{ key: 'best', label: best.label, value: this._storage.best(this.storageId, this.resultKey) ?? '-' }] : []),
      ],
    };
  }

  private scoresConfig(): ScoreTableConfig {
    return { entries: this._storage.scores(this.scoresId), highlight: this._rank };
  }

  private optionsConfig(): GameOptionsConfig {
    return {
      options: this._definition.options,
      settings: this._settings,
      // Realtime games: options only change between rounds, the box is locked while running.
      locked: this.isRealtime && this._running,
      onChange: this._setOption,
    };
  }
}
