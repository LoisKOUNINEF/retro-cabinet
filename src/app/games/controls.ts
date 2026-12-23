import { UP, DOWN, LEFT, RIGHT, type Point } from './geometry.js';

// The fire keys: Z and W. KeyboardEvent.code names *physical* keys by their QWERTY position,
// and AZERTY swaps Z and W, so accepting both codes makes both letters fire on either layout.
export const FIRE_KEYS = ['KeyZ', 'KeyW'];

export const isFireKey = (code: string) => FIRE_KEYS.includes(code);

// A line of the Play section's controls, e.g. { action: 'Fire', codes: ['ArrowUp', ...FIRE_KEYS] }:
// the keys are named in the player's layout. For a range of keys (digits, whose labels vary
// with the layout), fixed text instead: { action: 'Drop in a column', keys: '1 to 7' }.
// Only characters the body font (Overpass Mono) draws, so the hints look the same on every
// system (key-labels.test.js checks every game).
export type KeyHint = { action: string; codes: string[] } | { action: string; keys: string };

// The usual hints' keys: the four arrows, and the two that pick what the cursor is on.
export const ARROW_CODES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
export const PICK_CODES = ['Enter', 'Space'];

export type MouseButton = 'left' | 'middle' | 'right';
// A wheel step: 'up' is the finger pushing the wheel away.
export type MouseWheel = 'up' | 'down';

// KeyboardEvent.code → direction.
export const ARROW_DIRECTIONS: Record<string, Point | undefined> = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT };

// Touch controls: which way the D-pad or virtual stick points, and the right-thumb button.
// They send the same key codes as the keyboard, so games need no touch-specific rules.
export type StickDirection = 'up' | 'down' | 'left' | 'right';

export const DIRECTION_CODES: Record<StickDirection, string> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
};

export interface TouchLayout {
  // 'cross' (default): a D-pad of buttons, one press per tap. 'stick': a joystick,
  // for steering (Snake).
  pad?: 'stick' | 'cross';
  directions: StickDirection[];
  // Re-sends the held direction every repeatMs, on either pad (e.g. Falling Blocks sliding a piece).
  repeatMs?: number;
  // onPad: the button takes the D-pad's empty up slot (Falling Blocks' Rotate) instead of the right thumb.
  action?: { label: string; code: string; onPad?: boolean };
  // The action key stays pressed while playing; holding the button, or a fire key on the
  // keyboard (GameInput), lets go of it (cease fire).
  autoFire?: boolean;
}

export const DEFAULT_TOUCH: TouchLayout = { directions: ['up', 'down', 'left', 'right'] };
