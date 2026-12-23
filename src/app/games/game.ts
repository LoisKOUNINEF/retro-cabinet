// A cell holds a CSS modifier (e.g. 'blocks-I', 'snake-head'), or null when empty.
export type Cell = string | null;
export type Grid = Cell[][];
export type Random = () => number;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export interface Velocity {
  vx: number;
  vy: number;
}

// Same velocity direction, new speed.
export function withSpeed({ vx, vy }: Velocity, speed: number): Velocity {
  const current = Math.hypot(vx, vy) || 1;
  return { vx: (vx / current) * speed, vy: (vy / current) * speed };
}

// Turns a velocity by `angle` radians.
export function rotate({ vx, vy }: Velocity, angle: number): Velocity {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { vx: vx * cos - vy * sin, vy: vx * sin + vy * cos };
}

// `value`, kept from `min` to `max`.
export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// `value` moved towards `target` by at most `maxStep` (e.g. a paddle chasing the mouse at its top speed).
export function approach(value: number, target: number, maxStep: number): number {
  const gap = target - value;
  return value + Math.sign(gap) * Math.min(Math.abs(gap), maxStep);
}

// How many steps of at most `size` a move of `distance` is split into, checking collisions after each:
// a fast ball or shot can't skip over what it should hit.
export const stepCount = (distance: number, size: number) => Math.max(1, Math.ceil(distance / size));

// A position on a field that wraps around: always within [0, size).
export const wrap = (value: number, size: number) => ((value % size) + size) % size;

// The fire keys: Z and W. KeyboardEvent.code names *physical* keys by their QWERTY position,
// and AZERTY swaps Z and W, so accepting both codes makes both letters fire on either layout.
export const FIRE_KEYS = ['KeyZ', 'KeyW'];

export const isFireKey = (code: string) => FIRE_KEYS.includes(code);

// A line of the Play section's controls, e.g. { action: 'Fire', codes: ['ArrowUp', ...FIRE_KEYS] }:
// the keys are named in the player's layout. For a range of keys (digits, whose labels vary
// with the layout), fixed text instead: { action: 'Drop in a column', keys: '1 to 7' }.
// Only characters the body font (Overpass Mono) draws, so the hints look the same on every
// system (key-labels.test.js checks every game).
export type KeyHint = { action: string; codes: string[] } | { action: string; keys: string };

// The usual hints' keys: the four arrows, and the two that pick what the cursor is on.
export const ARROW_CODES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
export const PICK_CODES = ['Enter', 'Space'];

export type MouseButton = 'left' | 'middle' | 'right';
// A wheel step: 'up' is the finger pushing the wheel away.
export type MouseWheel = 'up' | 'down';

export const UP: Point = { x: 0, y: -1 };
export const DOWN: Point = { x: 0, y: 1 };
export const LEFT: Point = { x: -1, y: 0 };
export const RIGHT: Point = { x: 1, y: 0 };

// KeyboardEvent.code → direction.
export const ARROW_DIRECTIONS: Record<string, Point | undefined> = { ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT };

// A direction turned a quarter, clockwise or counter-clockwise as seen on screen (y points down).
// `|| 0` keeps -0 out of saved and compared directions.
export function quarterTurn({ x, y }: Point, clockwise: boolean): Point {
  return clockwise ? { x: -y || 0, y: x } : { x: y, y: -x || 0 };
}

export const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export const directionName = ({ x, y }: Point) => y < 0 ? 'up' : y > 0 ? 'down' : x < 0 ? 'left' : 'right';

// Touch controls: which way the D-pad or virtual stick points, and the right-thumb button.
// They send the same key codes as the keyboard, so games need no touch-specific rules.
export type StickDirection = 'up' | 'down' | 'left' | 'right';

export interface TouchLayout {
  // 'cross' (default): a D-pad of buttons, one press per tap. 'stick': a joystick,
  // for steering (Snake).
  pad?: 'stick' | 'cross';
  directions: StickDirection[];
  // Re-sends the held direction every repeatMs, on either pad (e.g. Falling Blocks sliding a piece).
  repeatMs?: number;
  // onPad: the button takes the D-pad's empty up slot (Falling Blocks' Rotate) instead of the right thumb.
  action?: { label: string; code: string; onPad?: boolean };
  // The action key stays pressed while playing; holding the button, or a fire key on the
  // keyboard (GameView), lets go of it (cease fire).
  autoFire?: boolean;
}

export const DEFAULT_TOUCH: TouchLayout = { directions: ['up', 'down', 'left', 'right'] };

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

// A user-selectable setting shown in the HUD, e.g. Maze Chase's maze. The default is
// `defaultValue`, else the first choice. T narrows the values, read back with choiceOf().
export interface GameOption<T extends string = string> {
  key: string;
  label: string;
  choices: readonly { value: T; label: string }[];
  defaultValue?: T;
}

// The option's value in `settings`, typed; its default when missing or not one of its choices.
export function choiceOf<T extends string>(settings: Settings, option: GameOption<T>): T {
  const chosen = option.choices.find((choice) => choice.value === settings[option.key]);
  return chosen?.value ?? option.defaultValue ?? option.choices[0]!.value;
}

export type Settings = Record<string, string>;

// What a route hands to the GameView: how to build the game from the chosen options.
export interface GameDefinition extends SavableDefinition {
  // Same as the game's id: names its stored options, scores and save.
  id: string;
  options?: GameOption[];
  create(settings: Settings): Game;
}

// Each option's value in `stored`, which may be anything (a save, an older version's settings):
// its default when missing or no longer one of its choices.
export function validSettings(stored: unknown, options: readonly GameOption[] = []): Settings {
  const settings = typeof stored === 'object' && stored !== null ? stored as Settings : {};
  return Object.fromEntries(options.map((option) => [option.key, choiceOf(settings, option)]));
}

export const defaultSettings = (options?: readonly GameOption[]) => validSettings({}, options);

export type Difficulty = 'easy' | 'medium' | 'hard';

// How well the computer plays, in the games with an opponent.
export const DIFFICULTY_OPTION: GameOption<Difficulty> = {
  key: 'difficulty',
  label: 'Difficulty',
  choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }],
  defaultValue: 'medium',
};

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

const LIVES_CHOICES = [3, 6, 9, 99];

// "Lives": the game's original count (its arcade cabinet's default), or a fixed one other than it.
export function livesOption(original: number): GameOption {
  return {
    key: 'lives',
    label: 'Lives',
    choices: [
      { value: 'original', label: `Original (${original})` },
      ...LIVES_CHOICES.filter((n) => n !== original).map((n) => ({ value: String(n), label: String(n) })),
    ],
  };
}

// The chosen lives; `original` when missing, 'original' or not one of the choices.
export function livesFrom(settings: Settings, original: number): number {
  const lives = Number(settings.lives);
  return LIVES_CHOICES.includes(lives) ? lives : original;
}

export type OnOff = GameOption<'on' | 'off'>;

// A boolean setting, off unless defaultOn; read it with isOn().
export function onOff(key: string, label: string, defaultOn = false): OnOff {
  return { key, label, choices: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }], defaultValue: defaultOn ? 'on' : 'off' };
}

export const isOn = (settings: Settings, option: OnOff) => choiceOf(settings, option) === 'on';

// Shooters: fire on their own, the action button or a fire key held to cease fire (TouchLayout.autoFire).
export const autoFireOption = onOff('autoFire', 'Auto-fire');

// A game's saved state; versioned per game (GameDefinition.saveVersion).
export type Snapshot = Record<string, unknown>;
// The version every game's saves started at. Bump a game's own saveVersion, not this.
export const SAVE_VERSION = 7;

// Saving, shared by the cabinet's games (Game) and the bonus games (BonusGame):
// a JSON-safe copy of the game's state, and putting it back.
export interface SavableGame {
  snapshot?(): Snapshot;
  restore?(snapshot: Snapshot): void;
}

// Shared by GameDefinition and BonusGameDefinition.
export interface SavableDefinition {
  // Bump whenever this game's saved fields change: its older saves are then dropped
  // instead of restored into the wrong shape. Defaults to SAVE_VERSION.
  saveVersion?: number;
}

// Deep copies of the listed fields (private ones included: they are plain properties at runtime).
// A field the game doesn't have is a typo or a rename: it throws rather than save nothing.
export function pickFields(game: object, fields: readonly string[]): Snapshot {
  const source = game as Record<string, unknown>;
  return Object.fromEntries(fields.map((field) => {
    if (!(field in source)) throw new Error(`Can't save "${field}": the game has no such field.`);
    return [field, structuredClone(source[field])];
  }));
}

export function applyFields(game: object, snapshot: Snapshot, fields: readonly string[]): void {
  const target = game as Record<string, unknown>;
  fields.forEach((field) => {
    if (!(field in snapshot)) throw new Error(`Saved game is missing "${field}".`);
    target[field] = structuredClone(snapshot[field]);
  });
}

// Each level is 20% faster than the base.
export function levelSpeed(base: number, level: number): number {
  return base / (1 + (level - 1) / 5);
}

export function emptyGrid(width: number, height: number): Grid {
  return Array.from({ length: height }, () => Array<Cell>(width).fill(null));
}

// undefined when (x, y) is outside the grid.
export function cellAt(grid: Grid, x: number, y: number): Cell | undefined {
  return grid[y]?.[x];
}

// Writes outside the grid are ignored.
export function setCell(grid: Grid, x: number, y: number, value: Cell): void {
  const row = grid[y];
  if (row && x >= 0 && x < row.length) row[x] = value;
}

// Unpredictable, unlike Math.random: the browser's cryptographic generator, in [0, 1).
export const cryptoRandom: Random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

export function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]!;
}

// A shuffled copy (Fisher–Yates); the input is left as is.
export function shuffle<T>(items: readonly T[], random: Random = cryptoRandom): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [array[i], array[j]] = [array[j]!, array[i]!];
  }
  return array;
}

export function randomFreeCell(grid: Grid, random: Random): Point | null {
  const free: Point[] = [];
  grid.forEach((row, y) => row.forEach((cell, x) => {
    if (cell === null) free.push({ x, y });
  }));
  return free.length ? pick(free, random) : null;
}
