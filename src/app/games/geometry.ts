export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export interface Velocity {
  vx: number;
  vy: number;
}

// Same velocity direction, new speed.
export function withSpeed({ vx, vy }: Velocity, speed: number): Velocity {
  const current = Math.hypot(vx, vy) || 1;
  return { vx: (vx / current) * speed, vy: (vy / current) * speed };
}

// Turns a velocity by `angle` radians.
export function rotateVelocity({ vx, vy }: Velocity, angle: number): Velocity {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { vx: vx * cos - vy * sin, vy: vx * sin + vy * cos };
}

// `value`, kept from `min` to `max`.
export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// `value` moved towards `target` by at most `maxStep` (e.g. a paddle chasing the mouse at its top speed).
export function approach(value: number, target: number, maxStep: number): number {
  const gap = target - value;
  return value + Math.sign(gap) * Math.min(Math.abs(gap), maxStep);
}

// How many steps of at most `size` a move of `distance` is split into, checking collisions after each:
// a fast ball or shot can't skip over what it should hit.
export const stepCount = (distance: number, size: number) => Math.max(1, Math.ceil(distance / size));

// A position on a field that wraps around: always within [0, size).
export const wrap = (value: number, size: number) => ((value % size) + size) % size;

export const UP: Point = { x: 0, y: -1 };
export const DOWN: Point = { x: 0, y: 1 };
export const LEFT: Point = { x: -1, y: 0 };
export const RIGHT: Point = { x: 1, y: 0 };

// A direction turned a quarter, clockwise or counter-clockwise as seen on screen (y points down).
// `|| 0` keeps -0 out of saved and compared directions.
export function quarterTurn({ x, y }: Point, clockwise: boolean): Point {
  return clockwise ? { x: -y || 0, y: x } : { x: y, y: -x || 0 };
}

export const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export const directionName = ({ x, y }: Point) => y < 0 ? 'up' : y > 0 ? 'down' : x < 0 ? 'left' : 'right';
