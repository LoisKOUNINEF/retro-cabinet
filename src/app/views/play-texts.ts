import { isTouchDevice } from '../components/touch-device.js';
import { MAX_SCORES } from '../services/persistence/persistence.service.js';

// The Play section's texts, for both game views: the button's label, and what Space (▶ on touch) does.

export const playAction = () => (isTouchDevice() ? 'tap ▶' : 'press Space');

export function toggleLabel({ isOver, isRunning, isStarted }: { isOver: boolean; isRunning: boolean; isStarted: boolean }): string {
  if (isOver) return '↻ Play again';
  if (isRunning) return '⏸ Pause';
  return isStarted ? '▶ Resume' : '▶ Start';
}

export const pausedText = () => `Paused - ${playAction()} to resume`;

// Nothing played yet on this visit: "Press Space to start", or to resume a restored game.
export function readyText(verb: 'start' | 'resume'): string {
  const text = `${playAction()} to ${verb}`;
  return text[0]!.toUpperCase() + text.slice(1);
}

// What a finished game's score is worth, from its place in the table (0 = best); nothing if it isn't in it.
export function newScoreText(rank: number | null): string {
  if (rank === null) return '';
  return rank === 0 ? 'New high score!' : `New top ${MAX_SCORES} score!`;
}
