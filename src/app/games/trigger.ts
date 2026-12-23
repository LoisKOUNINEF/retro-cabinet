import type { KeyHint, MouseButton, TouchLayout } from './controls.js';

// The left mouse button, among the keys held to fire.
const MOUSE = 'Mouse';

// A shooter's trigger: its fire keys and the left mouse button, each firing at once and going on
// while held. Letting go of one doesn't stop the others.
export class Trigger {
  private readonly _held = new Set<string>();

  constructor(private readonly keys: readonly string[], private readonly fire: () => void) {}

  press(code: string): void {
    if (this.keys.includes(code)) this.hold(code);
  }

  release(code: string): void {
    this._held.delete(code);
  }

  mouseDown(button: MouseButton): void {
    if (button === 'left') this.hold(MOUSE);
  }

  mouseUp(button: MouseButton): void {
    if (button === 'left') this.release(MOUSE);
  }

  releaseAll(): void {
    this._held.clear();
  }

  tick(): void {
    if (this._held.size) this.fire();
  }

  private hold(source: string): void {
    this._held.add(source);
    this.fire();
  }
}

// The touch button of a shooter: it fires, or with auto-fire (see TouchLayout) holds fire.
export const fireTouch = (code: string, autoFire = false): Pick<TouchLayout, 'action' | 'autoFire'> => ({
  action: { label: autoFire ? 'Hold' : 'Fire', code },
  ...(autoFire && { autoFire }),
});

export const fireHint = (codes: string[], autoFire = false): KeyHint => ({ action: autoFire ? 'Hold fire' : 'Fire', codes });
