'use client';

import type { InterpolatedCharacter, Position } from '@/types/multiplayer';
import styles from './Minimap.module.css';

interface MinimapProps {
  characters: InterpolatedCharacter[];
  playerPosition: Position;
  playerId: string | null;
}

/**
 * Minimap - Circular minimap showing character positions
 * - Player: Green dot (8px)
 * - Others: Red dots (6px)
 * - Dead characters are hidden
 */
export function Minimap({ characters, playerPosition, playerId }: MinimapProps) {
  return (
    <div className={styles.container}>
      {/* Other Characters (Red Dots) */}
      {characters
        .filter((char) => !char.isDead && char.id !== playerId)
        .map((char) => (
          <div
            key={char.id}
            className={styles.dotOther}
            style={{
              left: `${char.position.x}%`,
              top: `${char.position.y}%`,
            }}
          />
        ))}

      {/* Player (Green Dot) */}
      <div
        className={styles.dotPlayer}
        style={{
          left: `${playerPosition.x}%`,
          top: `${playerPosition.y}%`,
        }}
      />
    </div>
  );
}
