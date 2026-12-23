// What changes with the level, as in the original arcade game.

export type PrizeKind = 'cherry' | 'strawberry' | 'orange' | 'apple' | 'melon' | 'ship' | 'bell' | 'key';

// Levels 1, 2, 3-4, 5-6, 7-8, 9-10, 11-12, 13+.
export const PRIZES: { kind: PrizeKind; points: number }[] = [
  { kind: 'cherry', points: 100 },
  { kind: 'strawberry', points: 300 },
  { kind: 'orange', points: 500 },
  { kind: 'apple', points: 700 },
  { kind: 'melon', points: 1000 },
  { kind: 'ship', points: 2000 },
  { kind: 'bell', points: 3000 },
  { kind: 'key', points: 5000 },
];

export const prizeFor = (level: number) => PRIZES[level <= 2 ? level - 1 : Math.min(Math.floor((level + 1) / 2), 7)]!;

// Speeds in % of 100%: each tick, a mover adds its speed to its budget and takes a step per 100.
export interface Speeds {
  runner: number;
  runnerFrightened: number;
  ghost: number;
  ghostFrightened: number;
  tunnel: number;
  // The chaser's two "rush" speed-ups, as the maze empties.
  rush: [number, number];
}

// Levels 1, 2-4, 5-20, 21+.
const SPEEDS: Speeds[] = [
  { runner: 80, runnerFrightened: 90, ghost: 75, ghostFrightened: 50, tunnel: 40, rush: [80, 85] },
  { runner: 90, runnerFrightened: 95, ghost: 85, ghostFrightened: 55, tunnel: 45, rush: [90, 95] },
  { runner: 100, runnerFrightened: 100, ghost: 95, ghostFrightened: 60, tunnel: 50, rush: [100, 105] },
  { runner: 90, runnerFrightened: 90, ghost: 95, ghostFrightened: 60, tunnel: 50, rush: [100, 105] },
];

export const speedsFor = (level: number): Speeds => SPEEDS[level === 1 ? 0 : level <= 4 ? 1 : level <= 20 ? 2 : 3]!;

// Pellets left when the chaser first rushes, by level; it speeds up again at half as many.
export function rushPellets(level: number): number {
  if (level === 1) return 20;
  if (level === 2) return 30;
  if (level <= 5) return 40;
  if (level <= 8) return 50;
  if (level <= 11) return 60;
  if (level <= 14) return 80;
  if (level <= 18) return 100;
  return 120;
}

// ms in each mode, alternating scatter, chase, scatter… then chase forever.
// Levels 1, 2-4, 5+.
const MODE_SCHEDULES = [
  [7000, 20_000, 7000, 20_000, 5000, 20_000, 5000, Infinity],
  [7000, 20_000, 7000, 20_000, 5000, 1_033_000, 17, Infinity],
  [5000, 20_000, 5000, 20_000, 5000, 1_037_000, 17, Infinity],
];

export const scheduleFor = (level: number) => MODE_SCHEDULES[level === 1 ? 0 : level <= 4 ? 1 : 2]!;

// Frightened seconds and flashes, by level (none after the table).
const FRIGHT_SECONDS = [6, 5, 4, 3, 2, 5, 2, 2, 1, 5, 2, 1, 1, 3, 1, 1, 0, 1];
const FLASHES = [5, 5, 5, 5, 5, 5, 5, 5, 3, 5, 5, 3, 3, 5, 3, 3, 0, 3];
// Each flash at the end of frightened time.
const FLASH_MS = 400;

export const frightMs = (level: number) => (FRIGHT_SECONDS[level - 1] ?? 0) * 1000;

// Time left when frightened ghosts start flashing.
export const flashingMs = (level: number) => (FLASHES[level - 1] ?? 0) * FLASH_MS;

// Pellets eaten before each ghost leaves the house: levels 1, 2, 3+, and after a lost life.
const RELEASE_PELLETS: Record<'ambusher' | 'flanker' | 'wanderer', number>[] = [
  { ambusher: 0, flanker: 30, wanderer: 60 },
  { ambusher: 0, flanker: 0, wanderer: 50 },
  { ambusher: 0, flanker: 0, wanderer: 0 },
];
const RELEASE_AFTER_DEATH = { ambusher: 7, flanker: 17, wanderer: 32 };

export const releasePellets = (level: number, lostLife: boolean) => (lostLife ? RELEASE_AFTER_DEATH : RELEASE_PELLETS[Math.min(level, 3) - 1]!);

// Without a pellet eaten for this long, the next ghost comes out anyway (3 s from level 5).
export const idleReleaseMs = (level: number) => (level < 5 ? 4000 : 3000);
