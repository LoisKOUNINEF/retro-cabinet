import { cryptoRandom, shuffle } from '#root/dist/src/app/games/random.js';

describe('Randomness', () => {
  it('draws crypto random numbers in [0, 1)', () => {
    const draws = Array.from({ length: 1000 }, () => cryptoRandom());
    expect(draws.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(new Set(draws).size).toBeGreaterThan(1);
  });

  it('shuffles a copy, keeping every item', () => {
    const items = [1, 2, 3, 4, 5];
    const shuffled = shuffle(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
    expect(shuffled).not.toBe(items);
    expect([...shuffled].sort()).toEqual(items);
  });

  it('shuffles with the given random source', () => {
    // random() = 0 swaps each item with the first: [1, 2, 3, 4] → [2, 3, 4, 1].
    expect(shuffle([1, 2, 3, 4], () => 0)).toEqual([2, 3, 4, 1]);
    expect(shuffle([], () => 0)).toEqual([]);
    expect(shuffle([7], () => 0)).toEqual([7]);
  });
});
