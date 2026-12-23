import type { Rect } from '../geometry.js';
import { pick, type Random } from '../random.js';
import { LANES, TILE, WIDTH, isRiver, type Direction } from './field.js';

// Otters swim across a river row, against its flow.
export const OTTER_EVERY_MS: [number, number] = [10_000, 15_000];
export const OTTER_SPEED = 60;

const RIVER_LANES = LANES.filter((lane) => isRiver(lane.kind));

export interface Otter {
  row: number;
  x: number;
  direction: Direction;
}

export function newOtter(random: Random): Otter {
  const lane = pick(RIVER_LANES, random);
  const direction = lane.direction === 1 ? -1 : 1;
  return { row: lane.row, x: direction === 1 ? -TILE : WIDTH, direction };
}

// null once across.
export function moveOtter({ row, x, direction }: Otter, seconds: number): Otter | null {
  const next = x + direction * OTTER_SPEED * seconds;
  return next < -TILE || next > WIDTH ? null : { row, x: next, direction };
}

export const otterRect = ({ x, row }: Otter): Rect => ({ x, y: row * TILE, width: TILE, height: TILE });
