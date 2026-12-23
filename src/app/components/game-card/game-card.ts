import { html, nutinFor, nutinIf } from '../../../core/index.js';
import { ICONS } from '../../games/icons.js';
import { cryptoRandom, pick, type Random } from '../../games/random.js';
import { pixelArt } from '../pixel-art.js';

// A link to a game (path), or, without one, the "Random" action.
export interface GameCard {
  title: string;
  path?: string;
  // Pixel art: one string per row, '#' is a lit pixel.
  icon: string[];
  // Only the icon, no frame: e.g. the bonus games' cup above the home page's title.
  plain?: boolean;
}

// A card leading to a game.
export type GameLink = GameCard & { path: string };

// The last card of a list: not a game, it opens one of them at random.
export const RANDOM_CARD: GameCard = { title: 'Random', icon: ICONS.random };

// The path of one of the cards, at random.
export const randomCardPath = (cards: readonly GameLink[], random: Random = cryptoRandom): string => pick(cards, random).path;

const cardClass = (card: GameCard) => (card.plain ? 'game-card game-card--plain' : 'game-card');

// Icon and title, the same for link and button cards.
const cardContent = (card: GameCard) => html`
  ${pixelArt(card.icon, 'game-card__icon')}
  <span class="game-card__title">${card.title}</span>`;

// A card: its pixel-art icon and its title, as a link or a button. Markup for the view that
// lists it, which handles the clicks: it must define `_open(path)` and `_random()`.
// (A template outside a class isn't type-checked: the views' tests click both kinds.)
export const gameCard = (card: GameCard) => nutinIf(card.path !== undefined,
  () => html`<a class="${cardClass(card)}" href="${card.path}" data-event="click:_open:@attr:href">${cardContent(card)}</a>`,
).nutinElse(() => html`<button type="button" class="${cardClass(card)}" data-event="click:_random">${cardContent(card)}</button>`);

// The home and bonus pages' list: a card per game, then Random.
export const gameCardList = (cards: readonly GameLink[]) => html`
  <ul class="home__games">${nutinFor([...cards, RANDOM_CARD], (card) => html`<li>${gameCard(card)}</li>`)}</ul>`;
