import { fallingTouch, keyOfButton, keyOfWheel } from '#root/dist/src/app/games/falling-controls.js';

describe('Falling piece controls', () => {
  it('turns with the left button or wheel up, drops with the right one or wheel down', () => {
    expect(['left', 'middle', 'right'].map(keyOfButton)).toEqual(['ArrowUp', null, 'ArrowDown']);
    expect(['up', 'down'].map(keyOfWheel)).toEqual(['ArrowUp', 'ArrowDown']);
  });

  it('turns with the touch button only', () => {
    const { directions, action } = fallingTouch('Rotate');
    expect(directions).toEqual(['left', 'right', 'down']);
    expect(action).toEqual({ label: 'Rotate', code: 'ArrowUp', onPad: true });
  });
});
