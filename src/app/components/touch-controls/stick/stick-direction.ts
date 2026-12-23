import type { StickDirection } from '../../../games/controls.js';

// Matches the stick's size in touch-controls.component.scss (112px wide).
export const STICK_RADIUS = 56;
// Below this share of the radius, the stick counts as centred.
const DEAD_ZONE = 0.35;

// Where the stick points, given the finger's offset from its centre: the dominant
// axis among the directions the game uses (a left/right stick ignores dy), or null
// inside the dead zone.
export function stickDirection(
  dx: number,
  dy: number,
  allowed: StickDirection[],
  radius = STICK_RADIUS,
): StickDirection | null {
  const horizontal: StickDirection = dx < 0 ? 'left' : 'right';
  const vertical: StickDirection = dy < 0 ? 'up' : 'down';
  const x = allowed.includes(horizontal) ? Math.abs(dx) : 0;
  const y = allowed.includes(vertical) ? Math.abs(dy) : 0;
  if (Math.max(x, y) < radius * DEAD_ZONE) return null;
  return x >= y ? horizontal : vertical;
}
