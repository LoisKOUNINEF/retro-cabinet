import { Trigger, fireHint, fireTouch } from '#root/dist/src/app/games/trigger.js';

describe('Trigger', () => {
  let shots;
  let trigger;

  beforeEach(() => {
    shots = 0;
    trigger = new Trigger(['KeyZ', 'KeyW'], () => (shots += 1));
  });

  it('fires at once, then on each tick while a key or the left button is held', () => {
    trigger.tick();
    trigger.press('ArrowUp');
    trigger.mouseDown('right');
    expect(shots).toBe(0);
    trigger.press('KeyZ');
    trigger.mouseDown('left');
    expect(shots).toBe(2);
    trigger.release('KeyZ');
    trigger.tick();
    expect(shots).toBe(3);
    trigger.mouseUp('left');
    trigger.tick();
    expect(shots).toBe(3);
  });

  it('stops when everything is let go', () => {
    trigger.press('KeyZ');
    trigger.releaseAll();
    trigger.tick();
    expect(shots).toBe(1);
  });

  it('names the button and the keys after auto-fire', () => {
    expect(fireTouch('KeyZ')).toEqual({ action: { label: 'Fire', code: 'KeyZ' } });
    expect(fireTouch('KeyZ', true)).toEqual({ action: { label: 'Hold', code: 'KeyZ' }, autoFire: true });
    expect([fireHint(['KeyZ']).action, fireHint(['KeyZ'], true).action]).toEqual(['Fire', 'Hold fire']);
  });
});
