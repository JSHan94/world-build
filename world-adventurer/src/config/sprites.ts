/**
 * Sprite Configurations
 * Pre-defined configurations for all available sprite characters
 */

import type { SpriteConfig, AnimationDefinition } from '@/types/sprite';

/**
 * Helper to create animation definitions
 */
function createAnimation(
  name: string,
  startRow: number,
  endRow: number,
  loop: boolean = true,
  frameRate: number = 100
): AnimationDefinition {
  return { name, startRow, endRow, loop, frameRate };
}

/**
 * Player Character Configuration
 * 48x48 frames, 6 columns x 10 rows
 */
export const PLAYER_CONFIG: SpriteConfig = {
  id: 'player',
  name: 'Player',
  src: '/sprites/woody/characters/player.png',
  frameWidth: 48,
  frameHeight: 48,
  columns: 6,
  rows: 10,
  animations: {
    idle: createAnimation('idle', 0, 2, true, 120),
    move: createAnimation('move', 3, 5, true, 100),
    attack: createAnimation('attack', 6, 8, false, 80),
    death: createAnimation('death', 9, 9, false, 150),
  },
  defaultAnimation: 'idle',
};

/**
 * Slime Enemy Configuration
 * 32x32 frames, 7 columns x 13 rows
 */
export const SLIME_CONFIG: SpriteConfig = {
  id: 'slime',
  name: 'Slime',
  src: '/sprites/woody/characters/slime.png',
  frameWidth: 32,
  frameHeight: 32,
  columns: 7,
  rows: 13,
  animations: {
    idle: createAnimation('idle', 0, 2, true, 150),
    move: createAnimation('move', 3, 5, true, 100),
    attack: createAnimation('attack', 6, 8, false, 80),
    damaged: createAnimation('damaged', 9, 11, false, 100),
    death: createAnimation('death', 12, 12, false, 150),
  },
  defaultAnimation: 'idle',
};

/**
 * Map of all available sprite configurations
 */
export const SPRITE_CONFIGS: Record<string, SpriteConfig> = {
  player: PLAYER_CONFIG,
  slime: SLIME_CONFIG,
};
