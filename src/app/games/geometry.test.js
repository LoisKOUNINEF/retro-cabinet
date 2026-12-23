import { approach, clamp, quarterTurn, stepCount } from '#root/dist/src/app/games/geometry.js';

describe('Movement helpers', () => {
  it('approaches a target by at most the given step, without overshooting', () => {
    expect(approach(10, 50, 15)).toBe(25);
    expect(approach(10, -50, 15)).toBe(-5);
    expect(approach(10, 12, 15)).toBe(12);
    expect(approach(10, 10, 15)).toBe(10);
  });

  it('turns a direction a quarter, clockwise or not, as seen on screen', () => {
    const right = { x: 1, y: 0 };
    const down = { x: 0, y: 1 };
    const left = { x: -1, y: 0 };
    const up = { x: 0, y: -1 };

    expect([right, down, left, up].map((d) => quarterTurn(d, true))).toEqual([down, left, up, right]);
    expect([right, down, left, up].map((d) => quarterTurn(d, false))).toEqual([up, right, down, left]);
    // No -0, which would tell apart in Object.is and toEqual.
    expect(Object.is(quarterTurn(right, true).x, 0)).toBeTruthy();
    expect(Object.is(quarterTurn(left, false).x, 0)).toBeTruthy();
  });

  it('keeps a value in range', () => {
    expect([-5, 3, 12].map((value) => clamp(value, 0, 10))).toEqual([0, 3, 10]);
  });

  it('splits a move into steps no longer than asked, one at least', () => {
    expect([0, 2, 2.1, 9].map((distance) => stepCount(distance, 2))).toEqual([1, 1, 2, 5]);
  });
});
