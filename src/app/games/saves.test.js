import { defaultSettings } from '#root/dist/src/app/games/options.js';
import { GAMES } from '#root/dist/src/app/games/registry.js';

// A game part-way through, so the save holds more than the starting state.
const played = (definition) => {
  const game = definition.create(defaultSettings(definition.options));
  game.handleKey?.('ArrowLeft');
  for (let i = 0; i < 20; i++) game.tick(16);
  return game;
};

describe('Saved games', () => {
  it('come back the same after a trip through localStorage, for every game', async () => {
    for (const { load } of GAMES) {
      const definition = await load();
      const snapshot = played(definition).snapshot();
      // Saves are stored as JSON: anything it can't hold (undefined, Map, NaN…) would be lost.
      const stored = JSON.parse(JSON.stringify(snapshot));
      expect(stored).toEqual(snapshot);

      const copy = definition.create(defaultSettings(definition.options));
      copy.restore(stored);
      expect(copy.snapshot()).toEqual(snapshot);
    }
  });
});
