import type { GameOption } from '../options.js';

// What the bonus games played in turns against an AI share.

// Hard plays its best, except this share of its moves: then it slips. (Naval Battle's never does.)
export const MISTAKE_CHANCE = 0.1;

export const FIRST_OPTION: GameOption<'you' | 'ai'> = {
  key: 'first',
  label: 'First move',
  choices: [{ value: 'you', label: 'You' }, { value: 'ai', label: 'Opponent' }],
};

// The AI "thinks" this long before playing, so its move doesn't feel instant.
export const AI_DELAY_MS = 400;
