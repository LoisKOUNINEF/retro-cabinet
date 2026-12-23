import { shuffle, type Random } from '../../random.js';
import { neighbours } from '../grid.js';

export type Size = 'easy' | 'medium' | 'hard';

export interface Field {
  rows: number;
  columns: number;
  mines: number;
}

export const SIZES: Record<Size, Field> = {
  easy: { rows: 9, columns: 9, mines: 10 },
  medium: { rows: 16, columns: 16, mines: 40 },
  hard: { rows: 16, columns: 30, mines: 99 },
};

// hidden → flag → question → hidden, with the flag action; open once dug.
export type CellState = 'hidden' | 'flag' | 'question' | 'open';

export interface MineCell {
  mine: boolean;
  // Mines among its 8 neighbours.
  count: number;
  state: CellState;
}

export const hiddenCells = ({ rows, columns }: Field): MineCell[] =>
  Array.from({ length: rows * columns }, () => ({ mine: false, count: 0, state: 'hidden' }));

const NEXT_MARK: Record<CellState, CellState> = { hidden: 'flag', flag: 'question', question: 'hidden', open: 'open' };

export const nextMark = (state: CellState) => NEXT_MARK[state];

const around = (index: number, { rows, columns }: Field) => neighbours(index, rows, columns);

// The mines go anywhere but the first cell dug and its neighbours; then each cell counts those around it.
export function layMines(cells: MineCell[], field: Field, first: number, random: Random): void {
  const keepClear = new Set([first, ...around(first, field)]);
  let free = cells.map((_, i) => i).filter((i) => !keepClear.has(i));
  if (free.length < field.mines) free = cells.map((_, i) => i).filter((i) => i !== first);
  shuffle(free, random).slice(0, field.mines).forEach((i) => (cells[i]!.mine = true));
  cells.forEach((cell, i) => (cell.count = around(i, field).filter((n) => cells[n]!.mine).length));
}

// Digging an open number with as many flags around it as its count opens the other cells around;
// none otherwise.
export function cellsAroundNumber(cells: readonly MineCell[], field: Field, index: number): number[] {
  const { count } = cells[index]!;
  const near = around(index, field);
  if (!count || near.filter((i) => cells[i]!.state === 'flag').length !== count) return [];
  return near.filter((i) => cells[i]!.state === 'hidden' || cells[i]!.state === 'question');
}

// Opens the cells, and around each 0 the cells next to it, as far as they go.
// Returns the first mine opened, null for none.
export function openCells(cells: MineCell[], field: Field, start: readonly number[]): number | null {
  let exploded: number | null = null;
  const stack = [...start];
  while (stack.length) {
    const index = stack.pop()!;
    const cell = cells[index]!;
    if (cell.state === 'open' || cell.state === 'flag') continue;
    cell.state = 'open';
    if (cell.mine) {
      exploded ??= index;
      continue;
    }
    if (cell.count === 0) stack.push(...around(index, field));
  }
  return exploded;
}

export const isCleared = (cells: readonly MineCell[]) => cells.every((cell) => cell.mine || cell.state === 'open');
