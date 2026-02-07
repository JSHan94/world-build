'use client';

import styles from './TileMap.module.css';

interface TileMapProps {
  /** Tile image source path */
  tileSrc?: string;
  /** Tile size in pixels */
  tileSize?: number;
  /** Optional className for styling */
  className?: string;
}

/**
 * TileMap component renders a repeating tile background
 * Used to provide visual reference for camera/character movement
 */
export function TileMap({
  tileSrc = '/sprites/woody/tilesets/grass.png',
  tileSize = 16,
  className = '',
}: TileMapProps) {
  return (
    <div
      className={`${styles.tileMap} ${className}`}
      style={{
        backgroundImage: `url(${tileSrc})`,
        backgroundSize: `${tileSize * 3}px ${tileSize * 3}px`,
      }}
    />
  );
}
