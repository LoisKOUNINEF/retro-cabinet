import { pick, type Random } from '../random.js';

// The fly waits in an empty bay: a bonus for the frog that lands there.
export const FLY_EVERY_MS: [number, number] = [6000, 10_000];
export const FLY_STAYS_MS = 4000;

// In bay `bay`, for `ms` more.
export interface Fly {
  bay: number;
  ms: number;
}

export const newFly = (bays: readonly number[], random: Random): Fly | null =>
  (bays.length ? { bay: pick(bays, random), ms: FLY_STAYS_MS } : null);

// null once its time is up.
export function ageFly({ bay, ms }: Fly, dt: number): Fly | null {
  return ms - dt > 0 ? { bay, ms: ms - dt } : null;
}
