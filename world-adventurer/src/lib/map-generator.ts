// Procedural map generator for World Adventurer
// Uses seeded random for reproducible map generation

import type {
  TileConfig,
  TileLayer,
  MapGenerationOptions,
  BiomeType,
} from '@/types/map';
import { AVAILABLE_TILESETS } from '@/types/map';

/**
 * Seeded random number generator (Mulberry32)
 * Returns a function that generates random numbers 0-1
 */
function createRNG(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a ground layer based on biome
 */
function generateGroundLayer(
  options: MapGenerationOptions,
  rng: () => number
): TileLayer {
  const { width, height, biome } = options;
  const tiles: number[][] = [];

  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      const noise = rng();

      switch (biome) {
        case 'grass':
          // Single grass tile
          row.push(1);
          break;

        case 'plains':
          // Use grass tileset (plains removed)
          row.push(1);
          break;

        case 'water':
          // Water with some land
          if (noise < 0.3) {
            row.push(1); // Land
          } else {
            row.push(Math.floor(noise * 4) + 1); // Water variation
          }
          break;

        case 'mixed':
          // Mix of grass and plains
          if (noise < 0.4) {
            row.push(1); // Basic grass
          } else {
            row.push(Math.floor(noise * 4) + 1);
          }
          break;

        default:
          row.push(1);
      }
    }
    tiles.push(row);
  }

  const tileset = biome === 'grass' ? 'grass' : biome === 'water' ? 'water' : 'grass';

  return {
    name: 'ground',
    tileset,
    zIndex: 0,
    tiles,
  };
}

/**
 * Simple 2D noise function for region-based generation
 * Creates smooth, region-like patterns using grid-based interpolation
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function noise2D(x: number, y: number, scale: number, rng: () => number): number {
  // Scale down coordinates
  const sx = x / scale;
  const sy = y / scale;

  // Get grid cell coordinates
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const x1 = x0 + 1;
  const y1 = y0 + 1;

  // Get fractional position within cell
  const fx = sx - x0;
  const fy = sy - y0;

  // Smooth interpolation (smoothstep)
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);

  // Generate deterministic random values for grid corners
  const hash = (ix: number, iy: number) => {
    const h = (ix * 374761393 + iy * 668265263) % 1000000;
    return (h % 1000) / 1000;
  };

  // Get corner values
  const c00 = hash(x0, y0);
  const c10 = hash(x1, y0);
  const c01 = hash(x0, y1);
  const c11 = hash(x1, y1);

  // Bilinear interpolation
  const c0 = c00 * (1 - u) + c10 * u;
  const c1 = c01 * (1 - u) + c11 * u;

  return c0 * (1 - v) + c1 * v;
}

/**
 * Generate a decoration layer with region-based clustering
 * Creates distinct regions with different decoration types
 */
function generateDecorationLayer(
  options: MapGenerationOptions,
  rng: () => number
): TileLayer {
  const { width, height, decorationDensity = 0.08 } = options;
  const tiles: number[][] = [];

  // Region scale - larger values = bigger regions
  const regionScale = 8;

  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      // Don't place decorations on edges (2 tile margin)
      const isEdge = x < 2 || x >= width - 2 || y < 2 || y >= height - 2;

      if (isEdge) {
        row.push(0);
        continue;
      }

      // Generate noise value for this position (0-1)
      // Use multiple octaves for more natural variation
      const noise1 = noise2D(x, y, regionScale, rng);
      const noise2 = noise2D(x, y, regionScale * 2, rng);
      const combinedNoise = noise1 * 0.7 + noise2 * 0.3;

      // Use only tile 5 (row 2, column 1 from decor_8x8.png)
      const DECOR_TILE_INDEX = 2;

      // Density variation based on noise
      // Some regions are denser than others
      const localDensity = decorationDensity * (0.5 + combinedNoise * 1.5);

      // Place decoration based on local density
      if (rng() < localDensity) {
        row.push(DECOR_TILE_INDEX);
      } else {
        row.push(0); // Empty
      }
    }
    tiles.push(row);
  }

  return {
    name: 'decoration',
    tileset: 'decor',
    zIndex: 1,
    tiles,
  };
}

/**
 * Generate a complete map configuration from seed
 */
export function generateMap(options: MapGenerationOptions): TileConfig {
  const rng = createRNG(options.seed);

  // Select tilesets based on biome
  const tilesets: Record<string, (typeof AVAILABLE_TILESETS)[keyof typeof AVAILABLE_TILESETS]> = {
    grass: AVAILABLE_TILESETS.grass,
  };

  // Generate layers
  const groundLayer = generateGroundLayer(options, rng);
  const decorLayer = generateDecorationLayer(options, rng);

  return {
    tileSize: 16,
    renderScale: 3,
    tilesets,
    layers: [groundLayer, decorLayer],
  };
}

/**
 * Generate a simple grass-only map (for default/fallback)
 */
export function generateSimpleGrassMap(width: number, height: number): TileConfig {
  const tiles: number[][] = [];
  for (let y = 0; y < height; y++) {
    tiles.push(Array(width).fill(1));
  }

  return {
    tileSize: 16,
    renderScale: 3,
    tilesets: {
      grass: AVAILABLE_TILESETS.grass,
    },
    layers: [
      {
        name: 'ground',
        tileset: 'grass',
        zIndex: 0,
        tiles,
      },
    ],
  };
}

/**
 * Get biome-specific tile configuration
 * Used when generating from database WorldMap record
 */
export function generateMapFromRecord(
  widthTiles: number,
  heightTiles: number,
  seed: number | null,
  biome: string
): TileConfig {
  // If no seed, generate a random one based on dimensions
  const effectiveSeed = seed ?? widthTiles * 1000 + heightTiles;

  return generateMap({
    width: widthTiles,
    height: heightTiles,
    seed: effectiveSeed,
    biome: (biome as BiomeType) || 'grass',
    decorationDensity: 0.08,
  });
}
