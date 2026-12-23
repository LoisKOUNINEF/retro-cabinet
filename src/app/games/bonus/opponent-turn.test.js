import { OpponentTurn } from '#root/dist/src/app/games/bonus/opponent-turn.js';
import { AI_DELAY_MS } from '#root/dist/src/app/games/bonus/turns.js';

describe('OpponentTurn', () => {
  it('plays once, when its wait is over', () => {
    let plays = 0;
    const opponent = new OpponentTurn(() => (plays += 1));
    opponent.tick(1000);
    expect([plays, opponent.wait]).toEqual([0, null]);
    opponent.start();
    opponent.tick(AI_DELAY_MS - 1);
    expect([plays, opponent.wait]).toEqual([0, 1]);
    opponent.tick(1);
    opponent.tick(1000);
    expect([plays, opponent.wait]).toEqual([1, null]);
  });

  it('can start another wait as it plays', () => {
    const opponent = new OpponentTurn(() => opponent.start(50));
    opponent.start();
    opponent.tick(AI_DELAY_MS);
    expect(opponent.wait).toBe(50);
  });

  it('waits again after a save made before its answer', () => {
    const opponent = new OpponentTurn(() => {});
    opponent.resume(true);
    expect(opponent.wait).toBe(AI_DELAY_MS);
    opponent.resume(false);
    expect(opponent.wait).toBe(null);
  });
});
