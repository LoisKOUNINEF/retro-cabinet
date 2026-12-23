import { PaddleInput, bounceAngle } from '#root/dist/src/app/games/paddle.js';

describe('Paddle input', () => {
  it('moves with the held key, and stays put with both', () => {
    const input = new PaddleInput('ArrowLeft', 'ArrowRight');
    expect(input.move(50, 5)).toBe(50);
    input.press('ArrowRight');
    expect(input.move(50, 5)).toBe(55);
    input.press('ArrowLeft');
    expect(input.move(50, 5)).toBe(50);
    input.release('ArrowRight');
    expect(input.move(50, 5)).toBe(45);
  });

  it('brings its centre to the mouse, no faster than with the keys', () => {
    const input = new PaddleInput('ArrowLeft', 'ArrowRight');
    input.aimAt(70);
    expect(input.move(50, 5, 10)).toBe(55);
    expect(input.move(58, 5, 10)).toBe(60);
  });

  it('forgets the mouse once a key is held, or everything is let go', () => {
    const input = new PaddleInput('ArrowLeft', 'ArrowRight');
    input.aimAt(70);
    input.press('ArrowLeft');
    expect(input.move(50, 5)).toBe(45);
    input.release('ArrowLeft');
    expect(input.move(45, 5)).toBe(45);
    input.aimAt(70);
    input.press('ArrowLeft');
    input.releaseAll();
    expect(input.move(45, 5)).toBe(45);
  });

  it('bounces straight from the centre, up to 60° off the ends', () => {
    expect([0, 0.5, 1, 3, -3].map(bounceAngle)).toEqual([0, Math.PI / 6, Math.PI / 3, Math.PI / 3, -Math.PI / 3]);
  });
});
