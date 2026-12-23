// A press held this long flags the cell, for touch screens.
export const LONG_PRESS_MS = 450;

// The long press on a cell, kept by the board: flagging a cell rebuilds it, so the cell can't
// remember that the finger still on it has already done its work.
export class LongPress {
  private _timer: ReturnType<typeof setTimeout> | null = null;
  private _done = false;

  // The press in progress already flagged its cell: the click or the context menu
  // it ends with does nothing more.
  get isDone(): boolean {
    return this._done;
  }

  start(onHeld: () => void): void {
    this.cancel();
    this.finish();
    this._timer = setTimeout(() => {
      this._timer = null;
      this._done = true;
      onHeld();
    }, LONG_PRESS_MS);
  }

  // Let go, or moved away, before it was long enough.
  cancel(): void {
    if (this._timer !== null) clearTimeout(this._timer);
    this._timer = null;
  }

  // The press is over: the next click counts again.
  finish(): void {
    this._done = false;
  }
}
