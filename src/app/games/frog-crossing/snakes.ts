import type { Rect } from '../geometry.js';
import { MEDIAN_ROW, TILE, WIDTH, type Direction, type LaneRect } from './field.js';

// Snakes: a head and a tail, one tile each; only the head bites.
export const SNAKE_SPEED = 24;
export const SNAKE_LENGTH = 2 * TILE;
// The log snake crawls along this log of LOG_LANE.
const SNAKE_LOG = 1;

// Along the median: x is the snake's left end.
export interface MedianSnake {
  x: number;
  direction: Direction;
}

// On log `object`: `along` px from the log's left end.
export interface LogSnake {
  object: number;
  along: number;
  direction: Direction;
}

export interface SnakeRects {
  head: Rect;
  tail: Rect;
}

export const newMedianSnake = (): MedianSnake => ({ x: -SNAKE_LENGTH, direction: 1 });
export const newLogSnake = (): LogSnake => ({ object: SNAKE_LOG, along: 0, direction: 1 });

// It leaves one edge and comes back in at the other.
export function moveMedianSnake({ x, direction }: MedianSnake, seconds: number): MedianSnake {
  const next = x + direction * SNAKE_SPEED * seconds;
  if (next > WIDTH) return { x: -SNAKE_LENGTH, direction };
  return { x: next < -SNAKE_LENGTH ? WIDTH : next, direction };
}

// It crawls to and fro along its log, which carries it.
export function moveLogSnake({ object, along, direction }: LogSnake, logWidth: number, seconds: number): LogSnake {
  const next = along + direction * SNAKE_SPEED * seconds;
  const end = logWidth - SNAKE_LENGTH;
  if (next <= 0) return { object, along: 0, direction: 1 };
  return next >= end ? { object, along: end, direction: -1 } : { object, along: next, direction };
}

function snakeRects(x: number, y: number, direction: Direction): SnakeRects {
  const left = { x, y, width: TILE, height: TILE };
  const right = { ...left, x: x + TILE };
  return direction === 1 ? { head: right, tail: left } : { head: left, tail: right };
}

export const medianSnakeRects = ({ x, direction }: MedianSnake): SnakeRects => snakeRects(x, MEDIAN_ROW * TILE, direction);

// Twice while its log crosses an edge, once on each part.
export const logSnakeRects = ({ object, along, direction }: LogSnake, logs: readonly LaneRect[]): SnakeRects[] =>
  logs.filter(({ index }) => index === object).map(({ rect }) => snakeRects(rect.x + along, rect.y, direction));
