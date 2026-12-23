import { clamp } from './geometry.js';
import type { GameOption, Settings } from './options.js';

const MAX_START_LEVEL = 10;

// "Select level": the game starts there and keeps levelling up.
export const levelOption: GameOption = {
  key: 'level',
  label: 'Level',
  choices: Array.from({ length: MAX_START_LEVEL }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
};

export function levelFrom(settings: Settings): number {
  const level = Math.floor(Number(settings.level));
  return Number.isFinite(level) ? clamp(level, 1, MAX_START_LEVEL) : 1;
}

// Each level is 20% faster than the base.
export function levelSpeed(base: number, level: number): number {
  return base / (1 + (level - 1) / 5);
}
