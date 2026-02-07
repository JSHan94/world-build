/**
 * Sprite Animation System Types
 * Extensible type definitions for sprite-based character animations
 */

/**
 * Definition for a single animation sequence
 */
export interface AnimationDefinition {
  /** Unique name for this animation */
  name: string;
  /** Starting row index (0-based) */
  startRow: number;
  /** Ending row index (inclusive) */
  endRow: number;
  /** Whether the animation should loop */
  loop: boolean;
  /** Frame duration in milliseconds (default: 100) */
  frameRate?: number;
}

/**
 * Configuration for a sprite sheet
 */
export interface SpriteConfig {
  /** Unique identifier for this sprite */
  id: string;
  /** Display name */
  name: string;
  /** Path to the sprite sheet image */
  src: string;
  /** Width of a single frame in pixels */
  frameWidth: number;
  /** Height of a single frame in pixels */
  frameHeight: number;
  /** Number of columns in the sprite sheet */
  columns: number;
  /** Number of rows in the sprite sheet */
  rows: number;
  /** Map of animation name to definition */
  animations: Record<string, AnimationDefinition>;
  /** Default animation to play */
  defaultAnimation: string;
}

/**
 * Current frame position in sprite sheet
 */
export interface SpriteFrame {
  /** Current row (0-based) */
  row: number;
  /** Current column (0-based) */
  col: number;
}

/**
 * Character facing direction
 */
export type Direction = 'left' | 'right';

/**
 * Standard animation states for characters
 */
export type StandardAnimation = 'idle' | 'move' | 'attack' | 'damaged' | 'death';
