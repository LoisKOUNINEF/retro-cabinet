import { levelFrom, levelOption } from '#root/dist/src/app/games/levels.js';
import { defaultSettings } from '#root/dist/src/app/games/options.js';

describe('Starting level', () => {
  it('offers starting levels 1 to 10, defaulting to 1', () => {
    expect(levelOption.choices.map((c) => c.value)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(defaultSettings([levelOption])).toEqual({ level: '1' });
  });

  it('reads the starting level from settings, clamped to 1-10', () => {
    expect(levelFrom({ level: '4' })).toBe(4);
    expect(levelFrom({ level: '0' })).toBe(1);
    expect(levelFrom({ level: '42' })).toBe(10);
    expect(levelFrom({ level: 'abc' })).toBe(1);
    expect(levelFrom({})).toBe(1);
  });
});
