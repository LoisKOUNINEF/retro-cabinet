import { ARROW_DIRECTIONS } from '../controls.js';
import { clamp } from '../geometry.js';

// Cells are named as on a chessboard turned around: rows A, B, C… from the top, columns 1, 2, 3…
export const rowLetter = (row: number) => String.fromCharCode(65 + row);
export const cellName = (row: number, column: number) => `${rowLetter(row)}${column + 1}`;
export const cellNameAt = (index: number, columns: number) => cellName(Math.floor(index / columns), index % columns);

// How a board's grid is shown: its columns, filled one after the other when byColumn, else row by row.
export interface GridLayout {
  columns: number;
  byColumn?: boolean;
}

// The cell an arrow key leads to in a full grid of `count` cells, stopping at its edges;
// null for any other key.
export function arrowTarget(code: string, index: number, count: number, { columns, byColumn }: GridLayout): number | null {
  const direction = ARROW_DIRECTIONS[code];
  if (!direction) return null;
  const rows = Math.ceil(count / columns);
  const shown = byColumn
    ? { row: index % rows, column: Math.floor(index / rows) }
    : { row: Math.floor(index / columns), column: index % columns };
  const row = clamp(shown.row + direction.y, 0, rows - 1);
  const column = clamp(shown.column + direction.x, 0, columns - 1);
  return byColumn ? column * rows + row : row * columns + column;
}

// The cells touching a cell (8 at most, corners included), inside the grid.
export function neighbours(index: number, rows: number, columns: number): number[] {
  const row = Math.floor(index / columns);
  const column = index % columns;
  const cells: number[] = [];
  for (let r = Math.max(row - 1, 0); r <= Math.min(row + 1, rows - 1); r++) {
    for (let c = Math.max(column - 1, 0); c <= Math.min(column + 1, columns - 1); c++) {
      if (r !== row || c !== column) cells.push(r * columns + c);
    }
  }
  return cells;
}
