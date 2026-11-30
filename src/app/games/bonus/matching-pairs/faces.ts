import { CABINET_ICON, CUP_ICON, ICONS } from '../../icons.js';
import { CANNON, ALIEN_SPRITES, UFO } from '../../alien-attack/sprites.js';
import { MINEFIELD_ICON, NAVAL_BATTLE_ICON } from '../icons.js';
import type { Sprite } from '../../sprites.js';

export interface Face {
  // Read out for a turned card.
  name: string;
  sprite: Sprite;
}

// The cards' pictures: the cabinet's pixel art (the games' icons, Alien Attack's sprites, a few
// bonus games' icons, the cup and the cabinet), enough for the biggest deck's 12 pairs and then some.
// Saved rounds store indexes into this list: add new faces at the end, never reorder.
export const FACES: readonly Face[] = [
  { name: 'Falling Blocks', sprite: ICONS['falling-blocks'] },
  { name: 'Maze Chase', sprite: ICONS['maze-chase'] },
  { name: 'Crab alien', sprite: ICONS['alien-attack'] },
  { name: 'Snake', sprite: ICONS.snake },
  { name: 'Brick Breaker', sprite: ICONS['brick-breaker'] },
  { name: 'Space Rocks', sprite: ICONS['space-rocks'] },
  { name: 'Jewel Drop', sprite: ICONS['jewel-drop'] },
  { name: 'Frog Crossing', sprite: ICONS['frog-crossing'] },
  { name: 'Table Tennis', sprite: ICONS['table-tennis'] },
  { name: 'Squid alien', sprite: ALIEN_SPRITES.squid[0] },
  { name: 'Octopus alien', sprite: ALIEN_SPRITES.octopus[0] },
  { name: 'UFO', sprite: UFO },
  { name: 'Laser cannon', sprite: CANNON },
  { name: 'Minefield', sprite: MINEFIELD_ICON },
  { name: 'Naval Battle', sprite: NAVAL_BATTLE_ICON },
  { name: 'Trophy cup', sprite: CUP_ICON },
  { name: 'Arcade cabinet', sprite: CABINET_ICON },
];
