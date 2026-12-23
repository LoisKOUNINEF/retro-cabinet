import type { Rect } from '../geometry.js';
import { pick, type Random } from '../random.js';
import { TILE, WIDTH, type LaneRect } from './field.js';

// The lady frog rides a log of LOG_LANE, until the frog picks her up: a bonus once home.
export const LADY_EVERY_MS: [number, number] = [15_000, 25_000];

// Riding object `object` of the lane.
export interface LadyFrog {
  object: number;
}

// She boards a whole log on screen, without the log snake (`taken`).
export function newLadyFrog(logs: readonly LaneRect[], taken: number | undefined, random: Random): LadyFrog | null {
  const free = logs.filter(({ rect, index }) => rect.x >= 0 && rect.x + rect.width <= WIDTH && index !== taken);
  return free.length ? { object: pick(free, random).index } : null;
}

// She leaves with her log at the edge, where it's in two places at once.
export const hasLeft = (lady: LadyFrog, logs: readonly LaneRect[]) => logs.filter(({ index }) => index === lady.object).length > 1;

export function ladyFrogRect(lady: LadyFrog, logs: readonly LaneRect[]): Rect | null {
  const log = logs.find(({ index }) => index === lady.object)?.rect;
  return log ? { x: log.x + (log.width - TILE) / 2, y: log.y, width: TILE, height: TILE } : null;
}
