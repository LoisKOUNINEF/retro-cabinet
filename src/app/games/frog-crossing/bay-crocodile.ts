import { pick, type Random } from '../random.js';

// The bay crocodile peeks out of an empty bay (harmless), then comes out (deadly), then leaves.
export const BAY_CROCODILE_EVERY_MS: [number, number] = [8000, 12_000];
export const BAY_CROCODILE_PEEK_MS = 1500;
export const BAY_CROCODILE_OUT_MS = 3000;

// In bay `bay`, for `ms` so far.
export interface BayCrocodile {
  bay: number;
  ms: number;
}

export const newBayCrocodile = (bays: readonly number[], random: Random): BayCrocodile | null =>
  (bays.length ? { bay: pick(bays, random), ms: 0 } : null);

// null once it has left.
export function ageBayCrocodile({ bay, ms }: BayCrocodile, dt: number): BayCrocodile | null {
  return ms + dt < BAY_CROCODILE_PEEK_MS + BAY_CROCODILE_OUT_MS ? { bay, ms: ms + dt } : null;
}

export const isDeadly = (crocodile: BayCrocodile | null) => crocodile !== null && crocodile.ms >= BAY_CROCODILE_PEEK_MS;
