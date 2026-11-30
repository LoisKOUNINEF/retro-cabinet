import { CENTRE, LAYOUTS, hasMoves, holesOf, jumps, onBoard, startPegs } from '#root/dist/src/app/games/bonus/peg-solitaire/boards.js';

// One solution per board, as [from, over, to] jumps (found with a search, see boards.ts).
// English: from the centre back to the centre.
const ENGLISH_SOLUTION = [
  [10, 17, 24], [15, 16, 17], [2, 9, 16], [4, 3, 2], [17, 16, 15], [14, 15, 16], [18, 11, 4], [20, 19, 18],
  [23, 16, 9], [2, 9, 16], [21, 22, 23], [23, 16, 9], [25, 24, 23], [27, 26, 25], [25, 18, 11], [4, 11, 18],
  [30, 23, 16], [9, 16, 23], [28, 29, 30], [31, 30, 29], [39, 32, 25], [34, 33, 32], [44, 37, 30], [23, 30, 37],
  [46, 45, 44], [44, 37, 30], [29, 30, 31], [31, 32, 33], [18, 25, 32], [33, 32, 31], [38, 31, 24],
];
// European: from the second hole of the middle column to the second last one.
const EUROPEAN_SOLUTION = [
  [8, 9, 10], [11, 10, 9], [22, 15, 8], [8, 9, 10], [17, 16, 15], [3, 10, 17], [14, 15, 16], [17, 16, 15],
  [19, 18, 17], [24, 17, 10], [28, 21, 14], [14, 15, 16], [23, 16, 9], [2, 9, 16], [33, 26, 19], [12, 19, 26],
  [31, 32, 33], [29, 30, 31], [33, 26, 19], [20, 19, 18], [25, 18, 11], [4, 11, 18], [44, 37, 30], [46, 39, 32],
  [31, 32, 33], [34, 33, 32], [45, 38, 31], [31, 32, 33], [40, 33, 26], [27, 26, 25], [25, 18, 11], [11, 10, 9],
  [9, 16, 23], [23, 30, 37], [36, 37, 38],
];

// Plays the jumps on the board's start, checking each one is legal.
const replay = (layout, solution) => {
  const pegs = startPegs(layout);
  for (const [from, over, to] of solution) {
    expect(jumps(layout, pegs, from).some((jump) => jump.over === over && jump.to === to)).toBe(true);
    pegs[from] = false;
    pegs[over] = false;
    pegs[to] = true;
  }
  return pegs;
};

describe('Peg Solitaire boards', () => {
  it('layouts: 33 holes on the English board, 37 on the European one', () => {
    expect(holesOf(LAYOUTS.english).length).toBe(33);
    expect(holesOf(LAYOUTS.european).length).toBe(37);
    expect(onBoard(LAYOUTS.english, 0)).toBe(false);
    expect(onBoard(LAYOUTS.english, 8)).toBe(false);
    expect(onBoard(LAYOUTS.european, 8)).toBe(true);
    expect(onBoard(LAYOUTS.english, -1)).toBe(false);
    expect(onBoard(LAYOUTS.english, 49)).toBe(false);
  });

  it('start: every hole holds a peg but the start one', () => {
    const pegs = startPegs(LAYOUTS.english);
    expect(pegs.filter(Boolean).length).toBe(32);
    expect(pegs[CENTRE]).toBe(false);
    expect(startPegs(LAYOUTS.european)[10]).toBe(false);
  });

  it('jumps: over a peg next to it into an empty hole, on the board, never diagonally', () => {
    const pegs = startPegs(LAYOUTS.english);
    // Into the empty centre: from the four holes two away.
    expect(jumps(LAYOUTS.english, pegs, 10)).toEqual([{ from: 10, over: 17, to: 24 }]);
    expect(jumps(LAYOUTS.english, pegs, 22)).toEqual([{ from: 22, over: 23, to: 24 }]);
    expect(jumps(LAYOUTS.english, pegs, 16)).toEqual([]);
    // No peg, no jump.
    expect(jumps(LAYOUTS.english, pegs, CENTRE)).toEqual([]);
    // A corner of the cross: its jumps would leave the board.
    const lone = Array(49).fill(false);
    lone[2] = true;
    lone[3] = true;
    expect(jumps(LAYOUTS.english, lone, 3)).toEqual([]);
    expect(jumps(LAYOUTS.english, lone, 2)).toEqual([{ from: 2, over: 3, to: 4 }]);
  });

  it('hasMoves: false once no peg has a neighbour to jump', () => {
    expect(hasMoves(LAYOUTS.english, startPegs(LAYOUTS.english))).toBe(true);
    const apart = Array(49).fill(false);
    apart[2] = true;
    apart[4] = true;
    expect(hasMoves(LAYOUTS.english, apart)).toBe(false);
  });

  it('solutions: the English board ends on one peg in the centre', () => {
    const pegs = replay(LAYOUTS.english, ENGLISH_SOLUTION);
    expect(pegs.filter(Boolean).length).toBe(1);
    expect(pegs[CENTRE]).toBe(true);
  });

  it('solutions: the European board ends on one peg', () => {
    const pegs = replay(LAYOUTS.european, EUROPEAN_SOLUTION);
    expect(pegs.filter(Boolean).length).toBe(1);
    expect(pegs[38]).toBe(true);
  });
});
