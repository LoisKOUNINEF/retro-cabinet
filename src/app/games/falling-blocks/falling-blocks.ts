import type { GridGame, GameDefinition } from '../game.js';
import { cellAt, emptyGrid, setCell, type Grid } from '../cells.js';
import type { MouseButton, MouseWheel, KeyHint } from '../controls.js';
import { clamp } from '../geometry.js';
import { levelFrom, levelOption } from '../levels.js';
import { cryptoRandom, pick, type Random } from '../random.js';
import { applyFields, pickFields, type Snapshot } from '../saving.js';
import { DROP_REPEAT, fallingTouch, keyOfButton, keyOfWheel } from '../falling-controls.js';
import { KINDS, TETROMINOES, type Shape, type TetrominoKind } from './tetrominoes.js';

// Game Boy values: its well, gravity and scoring.
const WIDTH = 10;
const HEIGHT = 18;
const FRAME_MS = 1000 / 59.73;
// Frames per row, from the Game Boy's level 0 (our level 1) up to its level 20.
const GRAVITY_FRAMES = [53, 49, 45, 41, 37, 33, 28, 22, 17, 11, 10, 9, 8, 7, 6, 6, 5, 5, 4, 4, 3];
// For 1, 2, 3 and 4 rows at once.
const LINE_POINTS = [40, 100, 300, 1200];
const LINES_PER_LEVEL = 10;
const PREVIEW_SIZE = 4;
// How long completed lines flash before they vanish: the Game Boy's 93-frame pause.
export const FLASH_MS = Math.round(93 * FRAME_MS);
// On game over the well fills up from the bottom, one row per tick.
export const CURTAIN_MS = 40;

export interface Piece {
  kind: TetrominoKind;
  shape: Shape;
  x: number;
  y: number;
}

// Clockwise: transpose then reverse each row. Counter-clockwise: transpose then reverse the rows.
// Shapes are square.
export function rotate(shape: Shape, clockwise: boolean): Shape {
  const transposed = shape.map((_, i) => shape.map(row => row[i] ?? 0));
  return clockwise ? transposed.map(row => row.reverse()) : transposed.reverse();
}

// What a save keeps (the random source never is).
const SAVED_FIELDS = ['board', 'piece', 'next', 'score', 'level', 'lines', 'isOver', 'phase', 'clearingRows', 'curtainRows'];

export interface FallingBlocksOptions {
  firstLevel?: number;
  random?: Random;
}

export class FallingBlocks implements GridGame {
  readonly rules = [
    'Goal: complete rows to clear them, before the pile reaches the top.',
    `1 to 4 rows at once score ${LINE_POINTS.slice(0, -1).join(', ')} or ${LINE_POINTS.at(-1)}, times the level.`,
    `Every ${LINES_PER_LEVEL} rows raise the level: blocks fall faster.`,
  ];
  readonly kind = 'grid';
  readonly id = 'falling-blocks';
  readonly title = 'Falling Blocks';
  readonly width = WIDTH;
  readonly height = HEIGHT;
  readonly touch = fallingTouch('Rotate');
  readonly keyHints: KeyHint[] = [
    { action: 'Move', codes: ['ArrowLeft', 'ArrowRight', 'ArrowDown'] },
    { action: 'Rotate', codes: ['ArrowUp', 'KeyE'] },
    { action: 'Rotate back', codes: ['KeyQ'] },
  ];
  readonly mouseHint = 'Mouse: move, left click or wheel up to rotate, right click or wheel down to drop';
  readonly mouseRepeat = DROP_REPEAT;

  score = 0;
  level = 1;
  lines = 0;
  isOver = false;
  board: Grid = emptyGrid(WIDTH, HEIGHT);
  piece!: Piece;
  next!: TetrominoKind;
  // Falling; flashing completed lines; or filling the well after the last piece (game over).
  phase: 'falling' | 'clearing' | 'curtain' = 'falling';
  clearingRows: number[] = [];
  // Rows filled by the game-over curtain, counted from the bottom.
  curtainRows = 0;

  private readonly random: Random;
  private readonly firstLevel: number;

  constructor({ firstLevel = 1, random = cryptoRandom }: FallingBlocksOptions = {}) {
    this.random = random;
    this.firstLevel = firstLevel;
    this.reset();
  }

  reset(): void {
    this.score = 0;
    this.level = this.firstLevel;
    this.lines = 0;
    this.isOver = false;
    this.board = emptyGrid(WIDTH, HEIGHT);
    this.phase = 'falling';
    this.clearingRows = [];
    this.curtainRows = 0;
    this.next = this.randomKind();
    this.spawn();
  }

  tick(): void {
    if (this.isOver) return;
    if (this.phase === 'clearing') return this.removeClearedLines();
    if (this.phase === 'curtain') return this.lowerCurtain();
    if (this.fits(this.piece.shape, this.piece.x, this.piece.y + 1)) {
      this.piece.y += 1;
      return;
    }
    this.lock();
  }

  // The flash and the curtain get their own, shorter ticks.
  speed(): number {
    if (this.phase === 'clearing') return FLASH_MS;
    if (this.phase === 'curtain') return CURTAIN_MS;
    const frames = GRAVITY_FRAMES[Math.min(this.level, GRAVITY_FRAMES.length) - 1]!;
    return frames * FRAME_MS;
  }

  snapshot(): Snapshot {
    return pickFields(this, SAVED_FIELDS);
  }

  restore(snapshot: Snapshot): void {
    applyFields(this, snapshot, SAVED_FIELDS);
  }

  handleKey(code: string): void {
    if (this.isOver || this.phase !== 'falling') return;
    switch (code) {
      case 'ArrowLeft': return this.move(-1);
      case 'ArrowRight': return this.move(1);
      case 'ArrowDown': return this.tick();
      case 'ArrowUp':
      case 'KeyE': return this.rotatePiece(true);
      case 'KeyQ': return this.rotatePiece(false);
    }
  }

  // The piece slides towards the column under the mouse (its middle column there),
  // one step at a time, so it stops at a wall or a block rather than jumping across.
  handleMouseMove(x: number): void {
    if (this.isOver || this.phase !== 'falling') return;
    const target = clamp(Math.floor(x), 0, WIDTH - 1);
    const columns: number[] = [];
    this.eachBlock(this.piece.shape, 0, 0, (bx) => columns.push(bx));
    const middle = Math.floor((Math.min(...columns) + Math.max(...columns)) / 2);
    const dx = Math.sign(target - (this.piece.x + middle));
    while (dx !== 0 && this.piece.x + middle !== target) {
      const before = this.piece.x;
      this.move(dx);
      if (this.piece.x === before) return;
    }
  }

  handleMouseDown(button: MouseButton): void {
    const key = keyOfButton(button);
    if (key) this.handleKey(key);
  }

  handleMouseWheel(direction: MouseWheel): void {
    this.handleKey(keyOfWheel(direction));
  }

  cells(): Grid {
    const grid = this.board.map((row, y) => this.clearingRows.includes(y)
      ? row.map(cell => cell && `${cell}-flash`)
      : [...row]);
    if (this.phase === 'falling') {
      this.eachBlock(this.piece.shape, this.piece.x, this.piece.y, (x, y) => {
        setCell(grid, x, y, `blocks-${this.piece.kind}`);
      });
    }
    for (let y = HEIGHT - this.curtainRows; y < HEIGHT; y++) grid[y] = Array<string>(WIDTH).fill('blocks-curtain');
    return grid;
  }

  // The next piece's blocks, centred in the preview (rounding up and left): T, S and Z
  // sit one row down against the left edge, O in the middle, I, J and L as drawn.
  preview(): Grid {
    const grid = emptyGrid(PREVIEW_SIZE, PREVIEW_SIZE);
    const shape = TETROMINOES[this.next];
    const xs: number[] = [];
    const ys: number[] = [];
    this.eachBlock(shape, 0, 0, (x, y) => { xs.push(x); ys.push(y); });
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    const dx = Math.floor((PREVIEW_SIZE - (Math.max(...xs) - left + 1)) / 2) - left;
    const dy = Math.floor((PREVIEW_SIZE - (Math.max(...ys) - top + 1)) / 2) - top;
    this.eachBlock(shape, dx, dy, (x, y) => setCell(grid, x, y, `blocks-${this.next}`));
    return grid;
  }

  stats(): Record<string, number> {
    return { lines: this.lines };
  }

  private move(dx: number): void {
    if (this.fits(this.piece.shape, this.piece.x + dx, this.piece.y)) this.piece.x += dx;
  }

  // Wall kick: if the rotated piece doesn't fit, shift it 1, -1, 2, -2… up to its width.
  private rotatePiece(clockwise: boolean): void {
    const shape = rotate(this.piece.shape, clockwise);
    const kicks = [0];
    for (let i = 1; i <= shape.length; i++) kicks.push(i, -i);

    const kick = kicks.find(dx => this.fits(shape, this.piece.x + dx, this.piece.y));
    if (kick === undefined) return;
    this.piece.shape = shape;
    this.piece.x += kick;
  }

  private lock(): void {
    const { kind, shape, x, y } = this.piece;
    this.eachBlock(shape, x, y, (bx, by) => setCell(this.board, bx, by, `blocks-${kind}`));
    // Topped out: the curtain falls, then the game is over.
    if (y < 1) {
      this.phase = 'curtain';
      return;
    }
    this.clearingRows = this.board.flatMap((row, rowY) => (row.every(cell => cell !== null) ? [rowY] : []));
    if (!this.clearingRows.length) return this.spawn();

    // Scored now, so the HUD updates while the lines flash.
    const cleared = this.clearingRows.length;
    this.score += (LINE_POINTS[cleared - 1] ?? 0) * this.level;
    this.lines += cleared;
    if (this.lines >= this.level * LINES_PER_LEVEL) this.level += 1;
    this.phase = 'clearing';
  }

  // After the flash: the lines go, everything above drops, and the next piece comes in.
  private removeClearedLines(): void {
    const remaining = this.board.filter((_, y) => !this.clearingRows.includes(y));
    this.board = [...emptyGrid(WIDTH, this.clearingRows.length), ...remaining];
    this.clearingRows = [];
    this.phase = 'falling';
    this.spawn();
  }

  private lowerCurtain(): void {
    this.curtainRows += 1;
    if (this.curtainRows >= HEIGHT) this.isOver = true;
  }

  private spawn(): void {
    this.piece = { kind: this.next, shape: TETROMINOES[this.next], x: WIDTH / 2 - 2, y: 0 };
    this.next = this.randomKind();
    // No room for it: topped out, as when a piece locks at the top.
    if (!this.fits(this.piece.shape, this.piece.x, this.piece.y)) this.phase = 'curtain';
  }

  private randomKind(): TetrominoKind {
    return pick(KINDS, this.random);
  }

  private fits(shape: Shape, px: number, py: number): boolean {
    let fits = true;
    this.eachBlock(shape, px, py, (x, y) => {
      // Above the board (y < 0) is free, so pieces can rotate at the top.
      if (x < 0 || x >= WIDTH || y >= HEIGHT || (y >= 0 && cellAt(this.board, x, y) !== null)) fits = false;
    });
    return fits;
  }

  private eachBlock(shape: Shape, px: number, py: number, fn: (x: number, y: number) => void): void {
    shape.forEach((row, dy) => row.forEach((filled, dx) => {
      if (filled) fn(px + dx, py + dy);
    }));
  }
}

export const fallingBlocksGame: GameDefinition = {
  id: 'falling-blocks',
  options: [levelOption],
  create: (settings) => new FallingBlocks({ firstLevel: levelFrom(settings) }),
};
