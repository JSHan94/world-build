'use client';

import { useState, useEffect, useMemo } from 'react';
import { getWorldMaps } from '@/lib/actions';
import { generateMapFromRecord, generateSimpleGrassMap } from '@/lib/map-generator';
import type { TileConfig } from '@/types/map';

interface WorldMapData {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  activationRadius: number;
  widthTiles: number;
  heightTiles: number;
  tileConfig: unknown;
  seed: number | null;
  biome: string;
  priority: number;
}

interface UseWorldMapReturn {
  /** Current world map data from DB */
  worldMap: WorldMapData | null;
  /** Generated tile configuration for rendering */
  tileConfig: TileConfig;
  /** Loading state */
  loading: boolean;
  /** Error message if any */
  error: string | null;
  /** Force refresh the map */
  refresh: () => void;
}

/** Default map dimensions */
const DEFAULT_WIDTH = 24;
const DEFAULT_HEIGHT = 32;

/**
 * Hook to fetch and manage world map.
 * Loads the highest-priority world map and generates tiles from its seed.
 */
export function useWorldMap(): UseWorldMapReturn {
  const [worldMap, setWorldMap] = useState<WorldMapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  // Fetch the default (highest-priority) world map
  useEffect(() => {
    async function fetchMap() {
      try {
        setLoading(true);
        setError(null);

        const maps = await getWorldMaps();
        // Pick the first map (already ordered by priority desc)
        const map = maps.length > 0 ? maps[0] : null;
        setWorldMap(map as WorldMapData | null);
      } catch (err) {
        console.error('Failed to load world map:', err);
        setError('Failed to load world map');
        setWorldMap(null);
      } finally {
        setLoading(false);
      }
    }

    fetchMap();
  }, [refreshCount]);

  // Generate tile config from world map seed
  const tileConfig = useMemo<TileConfig>(() => {
    if (worldMap) {
      // Check if tileConfig is already a valid TileConfig object
      const existingConfig = worldMap.tileConfig as TileConfig | null;
      if (
        existingConfig &&
        typeof existingConfig === 'object' &&
        'tileSize' in existingConfig &&
        'layers' in existingConfig
      ) {
        return existingConfig;
      }

      // Generate from seed and biome
      return generateMapFromRecord(
        worldMap.widthTiles,
        worldMap.heightTiles,
        worldMap.seed,
        worldMap.biome
      );
    }

    // Default grass map when no world map found
    return generateSimpleGrassMap(DEFAULT_WIDTH, DEFAULT_HEIGHT);
  }, [worldMap]);

  // Force refresh function
  const refresh = () => {
    setRefreshCount((prev) => prev + 1);
  };

  return {
    worldMap,
    tileConfig,
    loading,
    error,
    refresh,
  };
}
