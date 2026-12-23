import { BONUS_GAMES, RETIRED_GAMES, bonusGamePath } from '#root/dist/src/app/games/bonus/registry.js';
import { appRoutes } from '#root/dist/src/app/routes.js';

describe('Bonus game registry', () => {
  it('loads, for each entry, the game with the same id', async () => {
    for (const { id, load } of BONUS_GAMES) expect((await load()).id).toBe(id);
  });

  it('lists each game once, each with its own route', () => {
    const ids = BONUS_GAMES.map((game) => game.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(Object.keys(appRoutes)).toContain(bonusGamePath(id)));
  });

  it('gives the retired games no route', () => {
    RETIRED_GAMES.forEach(({ id }) => expect(Object.keys(appRoutes)).not.toContain(bonusGamePath(id)));
  });
});
