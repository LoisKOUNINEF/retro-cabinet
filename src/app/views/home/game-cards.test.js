import { GAME_CARDS } from '#root/dist/src/app/views/home/game-cards.js';
import { RANDOM_CARD, randomCardPath } from '#root/dist/src/app/components/game-card/game-card.js';

describe('Home game cards', () => {
  it('picks a random game among the nine', () => {
    expect(randomCardPath(GAME_CARDS, () => 0)).toBe('/games/falling-blocks');
    expect(randomCardPath(GAME_CARDS, () => 0.999)).toBe('/games/table-tennis');

    const paths = GAME_CARDS.map((card) => card.path);
    for (let r = 0; r < 1; r += 0.05) expect(paths).toContain(randomCardPath(GAME_CARDS, () => r));
  });

  it('never picks the bonus game', () => {
    for (let r = 0; r < 1; r += 0.01) expect(randomCardPath(GAME_CARDS, () => r)).not.toContain('bonus');
  });

  it('makes Random an action card, not a link', () => {
    expect(RANDOM_CARD.title).toBe('Random');
    expect(RANDOM_CARD.path).toBeUndefined();
    expect(RANDOM_CARD.icon.length).toBe(9);
  });
});
