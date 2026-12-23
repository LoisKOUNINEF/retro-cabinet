import type { GameLink } from '../../components/game-card/game-card.js';
import { ICONS } from '../../games/icons.js';
import { GAMES, gamePath } from '../../games/registry.js';

// The home page's games, in the registry's order. The bonus games are deliberately not listed.
export const GAME_CARDS: GameLink[] = GAMES.map(({ id, title }) => ({ title, path: gamePath(id), icon: ICONS[id] }));
