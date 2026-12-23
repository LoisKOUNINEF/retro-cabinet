import { arrowTarget, neighbours } from '#root/dist/src/app/games/bonus/grid.js';

describe('Bonus games grid', () => {
  it('moves a cursor with the arrows, stopping at the edges', () => {
    const from = (index) => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].map((code) => arrowTarget(code, index, 12, { columns: 4 }));
    expect(from(5)).toEqual([1, 9, 4, 6]);
    expect(from(0)).toEqual([0, 4, 0, 1]);
    expect(from(11)).toEqual([7, 11, 10, 11]);
    expect(arrowTarget('KeyA', 5, 12, { columns: 4 })).toBe(null);
  });

  it('finds the cells around one, inside the grid', () => {
    expect(neighbours(5, 3, 4)).toEqual([0, 1, 2, 4, 6, 8, 9, 10]);
    expect(neighbours(0, 3, 4)).toEqual([1, 4, 5]);
    expect(neighbours(11, 3, 4)).toEqual([6, 7, 10]);
  });
});
