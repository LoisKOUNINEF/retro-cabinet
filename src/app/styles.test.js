import { readFileSync } from 'node:fs';
import { PHONE_QUERY } from '#root/dist/src/app/views/game/hud-drawer.js';

describe('Styles', () => {
  it('switch to phones at the same width as the HUD drawer', () => {
    const mixins = readFileSync('src/styles/base/_mixins.scss', 'utf8');
    const [, width] = /medium: (\d+px)/.exec(mixins);
    expect(PHONE_QUERY).toBe(`(max-width: ${width})`);
  });

  // Sass starts a stylesheet holding a non-ASCII character with a byte order mark. The build joins the
  // stylesheets: anywhere but at the very start, the mark breaks the rule after it.
  it('have no byte order mark in the middle', () => {
    const css = readFileSync('dist/src/main.css', 'utf8');
    expect(css.lastIndexOf('\uFEFF')).toBeLessThan(1);
  });
});
