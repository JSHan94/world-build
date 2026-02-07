'use client';

import type { InterpolatedCharacter, Position } from '@/types/multiplayer';
import styles from './MinimapOverlay.module.css';

interface MinimapOverlayProps {
  characters: InterpolatedCharacter[];
  playerPosition: Position;
  playerId: string | null;
}

/**
 * MinimapOverlay - 120x120px always-visible minimap
 * - Player: Green dot
 * - NPCs: Red dots
 * - Other players: Blue dots
 * - Dead characters are hidden
 */
export function MinimapOverlay({ characters, playerPosition, playerId }: MinimapOverlayProps) {
  const aliveCharacters = characters.filter((c) => !c.isDead && c.id !== playerId);

  return (
    <div className={styles.wrapper}>
      <div className={styles.mapContainer}>
        {/* Other Characters */}
        {aliveCharacters.map((char) => (
          <div
            key={char.id}
            className={char.isNPC ? styles.dotNpc : styles.dotOtherPlayer}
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
    </div>
  );
}
