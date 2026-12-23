import { TickTimer } from '#root/dist/src/app/views/bonus/bonus-game/tick-timer.js';

describe('TickTimer', () => {
  let elapsed;
  let timer;

  beforeEach(() => {
    useFakeTimers();
    elapsed = [];
    timer = new TickTimer(() => elapsed.push(timer.stop()));
  });

  afterEach(() => useRealTimers());

  it('tells how long the wait lasted, at its end or cut short', () => {
    timer.start(400);
    advanceTimersByTime(400);
    expect(elapsed).toEqual([400]);
    timer.start(400);
    advanceTimersByTime(150);
    expect(timer.stop()).toBe(150);
    advanceTimersByTime(1000);
    expect(elapsed).toEqual([400]);
  });

  it('has nothing to stop when no wait is pending', () => {
    expect(timer.stop()).toBe(null);
  });

  it('replaces an earlier wait', () => {
    timer.start(100);
    timer.start(300);
    advanceTimersByTime(200);
    expect(elapsed).toEqual([]);
    advanceTimersByTime(100);
    expect(elapsed).toEqual([300]);
  });

  it('never tells a negative time, when the system clock is set back', () => {
    const now = Date.now();
    timer.start(400);
    const clock = spyOn(Date, 'now').andReturn(now - 60_000);
    expect(timer.stop()).toBe(0);
    clock.restore();
  });
});
