import type { Grid } from './cells.js';
import type { KeyHint, MouseButton, MouseWheel, TouchLayout } from './controls.js';
import type { GameOption, Settings } from './options.js';
import type { SavableGame, SavableDefinition } from './saving.js';

// What every game shows and does, the cabinet's (Game) and the bonus ones (BonusGame).
export interface PlayableGame extends SavableGame {
  readonly isOver: boolean;
  // How to play, listed by the Play section's Rules button: the goal first, then a few short lines.
  // A getter in games whose rules depend on their options. Only characters the body font draws (see KeyHint).
  readonly rules: string[];
  // The game's keys, listed by the Play section's Controls button (Space, play/pause, is in the status).
  // A getter for keys that depend on the options (e.g. Code Breaker's palette).
  readonly keyHints?: KeyHint[];
  // dt: the ms that really passed since the previous tick, or since the wait began (most grid games ignore it).
  tick(dt: number): void;
}

// Contract between a game and the GameView: the game owns its state and rules,
// knows nothing about the DOM or timers. It is either a GridGame or a CanvasGame.
interface BaseGame extends PlayableGame {
  readonly id: string;
  readonly title: string;
  readonly width: number;
  readonly height: number;
  readonly score: number;
  readonly level: number;
  // False for games without levels (e.g. Table Tennis): the HUD and score table leave the level out.
  readonly showsLevel?: boolean;

  // Touch layout, when it differs from DEFAULT_TOUCH (4-way D-pad, no button).
  readonly touch?: TouchLayout;

  reset(): void;
  handleKey?(code: string): void;
  // For keys held down, e.g. Brick Breaker's paddle.
  handleKeyUp?(code: string): void;
  // Called when the game pauses, so no key stays held down.
  releaseKeys?(): void;
  // Mouse controls, in board units: cells for grid games, canvas pixels for canvas games
  // (fractional: x 2.5 is the middle of column 2). Called only while the game runs.
  handleMouseMove?(x: number, y: number): void;
  handleMouseDown?(button: MouseButton, x: number, y: number): void;
  // A button let go, for one held down (e.g. Alien Attack's fire). Not called while paused:
  // releaseKeys() lets go of everything then.
  handleMouseUp?(button: MouseButton): void;
  // One wheel step (rate-limited by the view, so a trackpad doesn't spin the piece wildly).
  handleMouseWheel?(direction: MouseWheel): void;
  // A button pressed again every `ms` while held, as a held key repeats (e.g. Falling Blocks' right-click drop).
  readonly mouseRepeat?: { button: MouseButton; ms: number };
  // Shown after the key hints, except on touch devices, e.g. 'Mouse: move, left click to rotate, right click to drop'.
  readonly mouseHint?: string;
  // Extra HUD values, e.g. { lines: 12 }.
  stats?(): Record<string, number>;
}

// Drawn as a grid of cells, ticking every speed() ms (e.g. Falling Blocks).
export interface GridGame extends BaseGame {
  readonly kind: 'grid';
  // ms to wait before the next tick, read again before every tick.
  speed(): number;
  cells(): Grid;
  // Small side grid, e.g. Falling Blocks' next piece.
  preview?(): Grid;
}

// Drawn on a canvas, ticking on every animation frame (e.g. Brick Breaker's physics).
export interface CanvasGame extends BaseGame {
  readonly kind: 'canvas';
  draw(ctx: CanvasRenderingContext2D): void;
}

export type Game = GridGame | CanvasGame;

// What a route hands to the GameView: how to build the game from the chosen options.
export interface GameDefinition extends SavableDefinition {
  // Same as the game's id: names its stored options, scores and save.
  id: string;
  options?: GameOption[];
  create(settings: Settings): Game;
}
