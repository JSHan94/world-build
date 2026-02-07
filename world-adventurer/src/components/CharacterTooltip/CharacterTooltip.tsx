'use client';

import { HeartHealth } from '@/components/HeartHealth';
import styles from './CharacterTooltip.module.css';

interface CharacterTooltipProps {
  name: string;
  isNPC: boolean;
  health?: number;
  maxHealth?: number;
  animation: string;
  isDead?: boolean;
}

const ANIMATION_LABELS: Record<string, string> = {
  idle: 'Idle',
  move: 'Moving',
  attack: 'Attacking',
  damaged: 'Damaged',
  death: 'Dead',
};

export function CharacterTooltip({
  name,
  isNPC,
  health,
  maxHealth,
  animation,
  isDead,
}: CharacterTooltipProps) {
  return (
    <div className={styles.tooltip}>
      <div className={styles.header}>
        <span className={styles.name}>{name}</span>
        <span className={`${styles.badge} ${isNPC ? styles.npcBadge : styles.playerBadge}`}>
          {isNPC ? 'NPC' : 'Player'}
        </span>
      </div>
      {health != null && maxHealth != null && (
        <div className={styles.healthRow}>
          <HeartHealth current={health} max={maxHealth} />
          <span className={styles.healthText}>
            {health}/{maxHealth}
          </span>
        </div>
      )}
      <div className={styles.status}>
        {isDead ? 'Dead' : ANIMATION_LABELS[animation] ?? animation}
      </div>
    </div>
  );
}
