import { SpaceRocks } from '#root/dist/src/app/games/space-rocks/space-rocks.js';
import { drawSpaceRocks } from '#root/dist/src/app/games/space-rocks/space-rocks.draw.js';

// Counts drawing calls by name.
const fakeContext = () => {
  const counts = {};
  const ctx = { counts };
  ['fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'stroke', 'arc', 'fill'].forEach((name) => {
    ctx[name] = () => { counts[name] = (counts[name] ?? 0) + 1; };
  });
  return ctx;
};

describe('drawSpaceRocks', () => {
  let game;
  let now;

  beforeEach(() => {
    game = new SpaceRocks({ random: () => 0.5 });
    // Away from the edges, where a rock is drawn once.
    game.rocks.forEach((rock) => Object.assign(rock, { x: 80, y: 60 }));
    // An even 50 ms slot: the thrust flame is in its visible phase.
    now = spyOn(Date, 'now').andReturn(0);
  });

  afterEach(() => now.restore());

  it('outlines every rock and the ship, on a black background', () => {
    const ctx = fakeContext();
    drawSpaceRocks(ctx, game);

    expect(ctx.counts.fillRect).toBe(1);
    // 4 rocks + the ship.
    expect(ctx.counts.stroke).toBe(5);
    // 10 points per rock, 4 for the ship: one moveTo each, the rest lineTo.
    expect(ctx.counts.moveTo).toBe(5);
    expect(ctx.counts.lineTo).toBe(4 * 9 + 3);
  });

  it('adds the flame only while thrusting', () => {
    game.handleKey('ArrowUp');
    const ctx = fakeContext();
    drawSpaceRocks(ctx, game);
    expect(ctx.counts.stroke).toBe(6);
  });

  it('draws bullets as dots and the saucer as two outlines', () => {
    game.bullets = [{ x: 10, y: 10, vx: 0, vy: 0, life: 500 }];
    game.saucerBullets = [{ x: 20, y: 20, vx: 0, vy: 0, life: 500 }];
    game.saucer = { small: false, x: 100, y: 50, vx: 0, vy: 0, fireMs: 1000, turnMs: 1000 };
    const ctx = fakeContext();
    drawSpaceRocks(ctx, game);

    expect(ctx.counts.arc).toBe(2);
    expect(ctx.counts.stroke).toBe(5 + 2);
  });

  it('blinks the ship while it is protected after a respawn', () => {
    game.invulnerableMs = 300;
    const ctx = fakeContext();
    drawSpaceRocks(ctx, game);
    expect(ctx.counts.stroke).toBe(4);
  });

  const strokes = () => {
    const ctx = fakeContext();
    drawSpaceRocks(ctx, game);
    return ctx.counts.stroke;
  };

  it('draws a rock across each edge it reaches over', () => {
    const [rock] = game.rocks;
    game.rocks = [rock];
    // The rock and the ship, each once.
    expect(strokes()).toBe(2);
    [[4, 120], [316, 120], [160, 4], [160, 236]].forEach(([x, y]) => {
      Object.assign(rock, { x, y });
      expect(strokes()).toBe(3);
    });
    Object.assign(rock, { x: 4, y: 4 });
    expect(strokes()).toBe(5);
  });

  it('draws the ship across an edge, and the saucer only across the top and bottom', () => {
    game.rocks = [];
    game.ship.x = 2;
    expect(strokes()).toBe(2);

    game.ship.x = 160;
    game.saucer = { small: false, x: 2, y: 120, vx: 0, vy: 0, fireMs: 1000, turnMs: 1000 };
    expect(strokes()).toBe(1 + 2);
    game.saucer.y = 2;
    expect(strokes()).toBe(1 + 4);
  });

  it('is what the game draws itself with', () => {
    const ctx = fakeContext();
    game.draw(ctx);
    expect(ctx.counts.stroke).toBeGreaterThan(0);
  });
});
