'use client';

import { useEffect, useRef, useMemo, useCallback } from 'react';
import type { TileConfig } from '@/types/map';
import styles from './TileMap.module.css';

interface TileMapCanvasProps {
  /** Tile configuration with layers and tilesets */
  config: TileConfig;
  /** Optional className for styling */
  className?: string;
}

/**
 * Canvas-based tile map renderer
 * Efficiently renders multi-layer tile maps from configuration
 */
export function TileMapCanvas({ config, className = '' }: TileMapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const loadedRef = useRef(false);

  // Calculate canvas dimensions from config
  const dimensions = useMemo(() => {
    // Find max dimensions from all layers
    let maxWidth = 0;
    let maxHeight = 0;

    for (const layer of config.layers) {
      if (layer.tiles.length > 0) {
        maxHeight = Math.max(maxHeight, layer.tiles.length);
        maxWidth = Math.max(maxWidth, layer.tiles[0]?.length ?? 0);
      }
    }

    // If layers have single tile, use default world size
    if (maxWidth <= 1) maxWidth = 24;
    if (maxHeight <= 1) maxHeight = 32;

    const tileRenderSize = config.tileSize * config.renderScale;

    return {
      width: maxWidth * tileRenderSize,
      height: maxHeight * tileRenderSize,
      tileSize: config.tileSize,
      renderSize: tileRenderSize,
      tilesX: maxWidth,
      tilesY: maxHeight,
    };
  }, [config]);

  // Render the map to canvas
  const renderMap = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Enable crisp pixel rendering
    ctx.imageSmoothingEnabled = false;

    // Clear canvas
    ctx.clearRect(0, 0, dimensions.width, dimensions.height);

    // Sort layers by zIndex
    const sortedLayers = [...config.layers].sort((a, b) => a.zIndex - b.zIndex);

    // Render each layer
    for (const layer of sortedLayers) {
      const tilesetImage = imagesRef.current.get(layer.tileset);
      if (!tilesetImage) continue;

      const tileset = config.tilesets[layer.tileset];
      if (!tileset) continue;

      // Handle single-tile layers (fill entire map)
      const isSingleTile = layer.tiles.length === 1 && layer.tiles[0].length === 1;

      for (let y = 0; y < dimensions.tilesY; y++) {
        for (let x = 0; x < dimensions.tilesX; x++) {
          // Get tile index (repeat if single tile pattern)
          const tileRow = isSingleTile ? layer.tiles[0] : layer.tiles[y];
          const tileIndex = isSingleTile
            ? tileRow?.[0] ?? 0
            : tileRow?.[x] ?? 0;

          if (tileIndex === 0) continue; // Skip empty tiles

          // Calculate source position in tileset (0-indexed from tile index 1)
          const srcX = ((tileIndex - 1) % tileset.tileWidth) * config.tileSize;
          const srcY =
            Math.floor((tileIndex - 1) / tileset.tileWidth) * config.tileSize;

          // Calculate destination position
          const destX = x * dimensions.renderSize;
          const destY = y * dimensions.renderSize;

          // Draw tile
          ctx.drawImage(
            tilesetImage,
            srcX,
            srcY,
            config.tileSize,
            config.tileSize,
            destX,
            destY,
            dimensions.renderSize,
            dimensions.renderSize
          );
        }
      }
    }
  }, [config, dimensions]);

  // Load tileset images
  useEffect(() => {
    loadedRef.current = false;
    imagesRef.current.clear();

    const tilesetEntries = Object.entries(config.tilesets);
    let loadedCount = 0;

    const checkAllLoaded = () => {
      loadedCount++;
      if (loadedCount === tilesetEntries.length) {
        loadedRef.current = true;
        renderMap();
      }
    };

    for (const [key, tileset] of tilesetEntries) {
      const img = new Image();
      img.onload = () => {
        imagesRef.current.set(key, img);
        checkAllLoaded();
      };
      img.onerror = () => {
        console.warn(`Failed to load tileset: ${tileset.src}`);
        checkAllLoaded();
      };
      img.src = tileset.src;
    }

    // Handle case of no tilesets
    if (tilesetEntries.length === 0) {
      renderMap();
    }
  }, [config, renderMap]);

  // Re-render when dimensions change
  useEffect(() => {
    if (loadedRef.current) {
      renderMap();
    }
  }, [dimensions, renderMap]);

  return (
    <canvas
      ref={canvasRef}
      width={dimensions.width}
      height={dimensions.height}
      className={`${styles.tileMapCanvas} ${className}`}
    />
  );
}
