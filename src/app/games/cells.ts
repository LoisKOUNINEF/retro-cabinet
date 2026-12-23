import { pick, type Random } from './random.js';
import type { Point } from './geometry.js';

// A cell holds a CSS modifier (e.g. 'blocks-I', 'snake-head'), or null when empty.
export type Cell = string | null;
export type Grid = Cell[][];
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

export function randomFreeCell(grid: Grid, random: Random): Point | null {
  const free: Point[] = [];
  grid.forEach((row, y) => row.forEach((cell, x) => {
    if (cell === null) free.push({ x, y });
  }));
  return free.length ? pick(free, random) : null;
}
