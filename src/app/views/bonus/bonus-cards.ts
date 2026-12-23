import type { GameLink } from '../../components/game-card/game-card.js';
import { BONUS_GAMES, bonusGamePath } from '../../games/bonus/registry.js';

// The hub's games, in the bonus registry's order: its Random never picks the main cabinet's.
export const BONUS_CARDS: GameLink[] = BONUS_GAMES.map(({ id, title, icon }) => ({ title, path: bonusGamePath(id), icon: [...icon] }));
