import fs from 'node:fs';
import { NavigationManager } from '#root/dist/src/core/index.js';
import { GAMES, gamePath } from '#root/dist/src/app/games/registry.js';
import { BONUS_GAMES, BONUS_PATH, bonusGamePath } from '#root/dist/src/app/games/bonus/registry.js';
import { appRoutes } from '#root/dist/src/app/routes.js';

const { routes } = JSON.parse(fs.readFileSync('dist/config/seo.json', 'utf-8'));
const PAGES = [
  ...GAMES.map(({ id, title }) => ({ path: gamePath(id), title })),
  { path: BONUS_PATH, title: 'Bonus Games' },
  ...BONUS_GAMES.map(({ id, title }) => ({ path: bonusGamePath(id), title })),
];

// config/seo.json: the pages published for search engines and share cards.
describe('seo.json', () => {
  it('has one page per game, bonus games included, with its own title and description', () => {
    PAGES.forEach(({ path, title }) => {
      const entries = routes.filter((route) => route.path === path);
      expect(entries.length).toBe(1);
      expect(entries[0].title).toBe(`${title} - Retro Cabinet`);
    });
    expect(new Set(routes.map(({ description }) => description)).size).toBe(routes.length);
  });

  it('gives every page a share image that exists', () => {
    routes.forEach(({ ogImage }) => expect(fs.existsSync(`dist/src${ogImage}`)).toBe(true));
  });

  it('names the browser tab of each page', async () => {
    for (const { path, title } of PAGES) {
      const view = await appRoutes[path]();
      NavigationManager.updateDocumentTitle(view, path);
      view.destroy();
      expect(document.title).toBe(`${title} - Retro Cabinet`);
    }
  });
});
