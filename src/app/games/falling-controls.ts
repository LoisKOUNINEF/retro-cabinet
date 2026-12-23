import type { MouseButton, MouseWheel, TouchLayout } from './controls.js';

// The controls of the games with a falling piece (Falling Blocks, Jewel Drop): ↑ turns it, ↓ drops it a row.

// A held move or drop repeats this often: the D-pad's, and the mouse's right button.
const REPEAT_MS = 120;

// The button turns the piece: the D-pad has no 'up', so it never turns by accident.
export const fallingTouch = (turnLabel: string): TouchLayout => ({
  directions: ['left', 'right', 'down'],
  repeatMs: REPEAT_MS,
  action: { label: turnLabel, code: 'ArrowUp', onPad: true },
});

// Held, the right button keeps dropping, as ↓ does.
export const DROP_REPEAT = { button: 'right', ms: REPEAT_MS } as const;

// The key a mouse button stands for: left turns, right drops a row, the wheel's button does nothing.
export function keyOfButton(button: MouseButton): string | null {
  if (button === 'middle') return null;
  return button === 'left' ? 'ArrowUp' : 'ArrowDown';
}

// Wheel up turns, as a left click does; wheel down drops a row, as a right click does.
export const keyOfWheel = (direction: MouseWheel) => (direction === 'up' ? 'ArrowUp' : 'ArrowDown');
