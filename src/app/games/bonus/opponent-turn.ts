import { AI_DELAY_MS } from './turns.js';

// The wait before the AI plays, in games where it answers with one move at a time.
export class OpponentTurn {
  // Time left before it plays; null while it isn't its turn.
  private _wait: number | null = null;

  constructor(private readonly play: () => void) {}

  get wait(): number | null {
    return this._wait;
  }

  start(delay = AI_DELAY_MS): void {
    this._wait = delay;
  }

  // After loading a save, which doesn't keep the wait: made before the AI's answer, it starts again.
  resume(isPending: boolean): void {
    this._wait = isPending ? AI_DELAY_MS : null;
  }

  tick(dt: number): void {
    if (this._wait === null) return;
    this._wait -= dt;
    if (this._wait > 0) return;
    // Cleared first: playing may start another wait.
    this._wait = null;
    this.play();
  }
}
