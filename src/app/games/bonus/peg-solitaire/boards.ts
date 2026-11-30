import type { GameOption } from '../../game.js';

export const BOARD_OPTION: GameOption<'english' | 'european'> = {
  key: 'board',
  label: 'Board',
  choices: [{ value: 'english', label: 'English (33)' }, { value: 'european', label: 'European (37)' }],
};

export type BoardName = typeof BOARD_OPTION.choices[number]['value'];

// Both boards fit a 7×7 grid: a hole is at row * SIZE + column.
export const SIZE = 7;
export const CENTRE = 24;

export interface Layout {
  // One string per row, '#' is a hole, '.' is off the board.
  rows: readonly string[];
  // The hole left empty at the start.
  start: number;
}

// English: the cross, its centre hole empty; it can end on one peg in the centre.
// European: the cross with its corners filled in. No start ends on one peg in the centre there
// (nor in the hole it started from): the mod 3 colourings of the board rule it out. It starts
// with the second hole of the middle column empty, as in the classic French game, which can end
// on one peg (see boards.test.js).
export const LAYOUTS: Record<BoardName, Layout> = {
  english: {
    rows: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
    start: CENTRE,
  },
  european: {
    rows: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'],
    start: 10,
  },
};

export interface Jump {
  from: number;
  over: number;
  to: number;
}

const DIRECTIONS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

export const onBoard = (layout: Layout, index: number) =>
  index >= 0 && index < SIZE * SIZE && layout.rows[Math.floor(index / SIZE)]?.[index % SIZE] === '#';

// The holes of the board, in reading order.
export const holesOf = (layout: Layout) =>
  Array.from({ length: SIZE * SIZE }, (_, i) => i).filter((i) => onBoard(layout, i));

// The starting position: a peg in every hole but the start.
export const startPegs = (layout: Layout) =>
  Array.from({ length: SIZE * SIZE }, (_, i) => i !== layout.start && onBoard(layout, i));

// The jumps the peg at `from` can make: over a peg next to it, into the empty hole beyond.
export function jumps(layout: Layout, pegs: readonly boolean[], from: number): Jump[] {
  if (!pegs[from]) return [];
  const row = Math.floor(from / SIZE);
  const column = from % SIZE;
  return DIRECTIONS.flatMap(([dr, dc]) => {
    const r = row + 2 * dr;
    const c = column + 2 * dc;
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return [];
    const over = (row + dr) * SIZE + column + dc;
    const to = r * SIZE + c;
    return pegs[over] && !pegs[to] && onBoard(layout, to) ? [{ from, over, to }] : [];
  });
}

export const hasMoves = (layout: Layout, pegs: readonly boolean[]) =>
  pegs.some((_, i) => jumps(layout, pegs, i).length > 0);
