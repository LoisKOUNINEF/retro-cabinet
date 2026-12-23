import { digitFrom } from '#root/dist/src/app/games/bonus/digit-key.js';

describe('digitFrom', () => {
  it('reads both rows of digits, and no other key', () => {
    expect(['Digit0', 'Digit7', 'Numpad9', 'KeyA', 'NumpadAdd', 'Enter'].map(digitFrom)).toEqual([0, 7, 9, null, null, null]);
  });
});
