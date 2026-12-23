import { SavedGameSlot } from '#root/dist/src/app/views/saved-game.js';
import { PersistenceService } from '#root/dist/src/app/services/persistence/persistence.service.js';

const SPEED = { key: 'speed', label: 'Speed', choices: [{ value: 'slow', label: 'Slow' }, { value: 'fast', label: 'Fast' }] };

class Counter {
  count = 0;
  isOver = false;
  constructor(settings) { this.settings = settings; }
  snapshot() { return { count: this.count }; }
  restore({ count }) {
    if (typeof count !== 'number') throw new Error('No count.');
    this.count = count;
  }
}

const slot = (definition = {}) => new SavedGameSlot('counter', { options: [SPEED], ...definition }, (settings) => new Counter(settings));
const stored = () => PersistenceService.getInstance().savedGame('counter');
const saveCount = (count) => {
  const game = new Counter();
  game.count = count;
  slot().save(game, { speed: 'fast' });
};

describe('SavedGameSlot', () => {
  beforeEach(() => localStorage.clear());

  it('opens a new game with the remembered options, without a save', () => {
    PersistenceService.getInstance().saveSettings('counter', { speed: 'fast' });
    const { game, settings, isResumed } = slot().open();
    expect([game.count, settings, isResumed]).toEqual([0, { speed: 'fast' }, false]);
  });

  it('brings a saved game back with its own options', () => {
    saveCount(3);
    const { game, settings, isResumed } = slot().open();
    expect([game.count, settings, isResumed]).toEqual([3, { speed: 'fast' }, true]);
    expect(game.settings).toEqual({ speed: 'fast' });
  });

  it('starts over, and drops the save, when it is broken, outdated or from another version', () => {
    const open = (definition) => {
      const { game, isResumed } = slot(definition).open();
      return [game.count, isResumed, stored()];
    };
    saveCount('three');
    expect(open()).toEqual([0, false, null]);
    saveCount(3);
    expect(open({ options: [{ ...SPEED, choices: [SPEED.choices[0]] }] })).toEqual([0, false, null]);
    saveCount(3);
    expect(open({ saveVersion: 99 })).toEqual([0, false, null]);
  });

  it('keeps no finished game', () => {
    const game = new Counter();
    game.isOver = true;
    slot().save(game, {});
    expect(stored()).toBe(null);
  });
});
