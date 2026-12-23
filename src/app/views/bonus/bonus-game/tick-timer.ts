// One pending wait at a time, which knows how long it really took: the browser's timers run late,
// and the player may act before the end.
export class TickTimer {
  private _timer: ReturnType<typeof setTimeout> | null = null;
  // When the pending wait was set (Date.now()).
  private _setAt = 0;

  constructor(private readonly onElapsed: () => void) {}

  // Replaces any earlier wait. onElapsed calls stop() for the time passed.
  start(delay: number): void {
    this.stop();
    this._setAt = Date.now();
    this._timer = setTimeout(this.onElapsed, delay);
  }

  // Ends the pending wait: the ms it lasted, null when nothing was pending.
  stop(): number | null {
    if (this._timer === null) return null;
    clearTimeout(this._timer);
    this._timer = null;
    // Never negative: Date.now() goes back when the system clock is set back.
    return Math.max(Date.now() - this._setAt, 0);
  }
}
