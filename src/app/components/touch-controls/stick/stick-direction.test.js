import { stickDirection } from '#root/dist/src/app/components/touch-controls/stick/stick-direction.js';

const ALL = ['up', 'down', 'left', 'right'];

describe('stickDirection', () => {
  it('reads a centred stick, within the dead zone, as no direction', () => {
    expect(stickDirection(0, 0, ALL)).toBe(null);
    expect(stickDirection(10, 5, ALL)).toBe(null);
  });

  it('points along the dominant axis', () => {
    expect(stickDirection(40, 10, ALL)).toBe('right');
    expect(stickDirection(-40, 10, ALL)).toBe('left');
    expect(stickDirection(5, -40, ALL)).toBe('up');
    expect(stickDirection(5, 40, ALL)).toBe('down');
    expect(stickDirection(30, -25, ALL)).toBe('right');
  });

  it('only uses the directions the game allows', () => {
    // Paddle and cannon games: left/right only.
    expect(stickDirection(5, -40, ['left', 'right'])).toBe(null);
    expect(stickDirection(25, -40, ['left', 'right'])).toBe('right');
    // Falling Blocks: no up.
    expect(stickDirection(0, -40, ['left', 'right', 'down'])).toBe(null);
    expect(stickDirection(-30, -40, ['left', 'right', 'down'])).toBe('left');
  });
});
