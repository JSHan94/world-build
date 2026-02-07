// Map and Tile types for World Adventurer

/**
 * Tileset definition - references a spritesheet image
 */
export interface TilesetDef {
  /** Path to the tileset image */
  src: string;
  /** Number of tile columns in the spritesheet */
  tileWidth: number;
  /** Number of tile rows in the spritesheet */
  tileHeight: number;
}

/**
 * Layer definition - a 2D grid of tile indices
 */
export interface TileLayer {
  /** Layer name for identification */
  name: string;
  /** Key referencing a tileset in tilesets map */
  tileset: string;
  /** Render order (lower = behind) */
  zIndex: number;
  /** 2D array of tile indices [row][col], 0 = empty/transparent */
  tiles: number[][];
}

/**
 * Complete tile configuration for a world map
 */
export interface TileConfig {
  /** Base tile size in pixels (typically 16) */
  tileSize: number;
  /** Display scale factor (e.g., 3 for 48px rendered tiles) */
  renderScale: number;
  /** Available tilesets keyed by name */
  tilesets: Record<string, TilesetDef>;
  /** Layers to render (bottom to top by zIndex) */
  layers: TileLayer[];
}

/**
 * Biome types for procedural generation
 */
export type BiomeType = 'grass' | 'plains' | 'water' | 'mixed';

/**
 * Map generation options
 */
export interface MapGenerationOptions {
  /** Map width in tiles */
  width: number;
  /** Map height in tiles */
  height: number;
  /** Random seed for reproducible generation */
  seed: number;
  /** Biome type determines tileset selection */
  biome: BiomeType;
  /** Decoration density (0-1, default 0.1) */
  decorationDensity?: number;
}

/**
 * Default tile configuration for fallback
 */
export const DEFAULT_TILE_CONFIG: TileConfig = {
  tileSize: 16,
  renderScale: 3,
  tilesets: {
    grass: {
      src: '/sprites/woody/tilesets/grass.png',
      tileWidth: 1,
      tileHeight: 1,
    },
  },
  layers: [
    {
      name: 'ground',
      tileset: 'grass',
      zIndex: 0,
      tiles: [[1]], // Will be expanded by renderer
    },
  ],
};

/**
 * Available tilesets in the project
 */
export const AVAILABLE_TILESETS: Record<string, TilesetDef> = {
  grass: {
    src: '/sprites/woody/tilesets/grass.png',
    tileWidth: 1,
    tileHeight: 1,
  }
};
