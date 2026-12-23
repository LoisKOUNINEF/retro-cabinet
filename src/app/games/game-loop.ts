import type { Game } from './game.js';

// Longest step a canvas game gets, and longest delay past a grid game's own wait: a stalled frame can't
// make the ball jump through bricks, nor a freeze make a game's timers leap ahead.
const MAX_FRAME_MS = 50;

// Drives a game: grid games with chained timeouts, reading speed() before every
// tick so a level-up takes effect immediately; canvas games on every animation frame.
export class GameLoop {
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _frame: number | null = null;
  private _lastTick = 0;
  // The wait before a grid game's next tick.
  private _delay = 0;

  constructor(
    private readonly game: Game,
    private readonly onTick: () => void,
  ) {}

  get isRunning(): boolean {
    return this._timer !== null || this._frame !== null;
  }

  start(): void {
    if (this.isRunning || this.game.isOver) return;
    this._lastTick = Date.now();
    this.schedule();
  }

  pause(): void {
    if (this._timer !== null) clearTimeout(this._timer);
    if (this._frame !== null) cancelAnimationFrame(this._frame);
    this._timer = null;
    this._frame = null;
  }

  toggle(): void {
    if (this.isRunning) this.pause();
    else this.start();
  }

  // After an input: when it changed the game's speed (a piece dropped by hand completes a line,
  // and it flashes), the new wait starts now instead of after the rest of the old one.
  syncSpeed(): void {
    if (this._timer === null || this.game.kind === 'canvas' || this.game.speed() === this._delay) return;
    this.pause();
    this.start();
  }

  private schedule(): void {
    if (this.game.kind === 'canvas') {
      this._frame = requestAnimationFrame(() => this.step());
      return;
    }
    this._delay = this.game.speed();
    this._timer = setTimeout(() => this.step(), this._delay);
  }

  private step(): void {
    // Cleared first: if tick() throws, the loop is stopped rather than stuck "running".
    this._timer = null;
    this._frame = null;
    const now = Date.now();
    // Never negative: Date.now() goes back when the system clock is set back.
    const elapsed = Math.max(0, now - this._lastTick);
    this._lastTick = now;
    const wait = this.game.kind === 'canvas' ? 0 : this._delay;
    this.game.tick(Math.min(elapsed, wait + MAX_FRAME_MS));
    if (!this.game.isOver) this.schedule();
    this.onTick();
  }
}
