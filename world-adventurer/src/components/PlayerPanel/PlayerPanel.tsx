'use client';

import { Sword, Shield } from 'lucide-react';
import { HeartHealth } from '@/components/HeartHealth';
import styles from './PlayerPanel.module.css';

interface PlayerPanelProps {
  playerName: string;
  playerAvatar?: string;
  health: number;
  maxHealth: number;
  level: number;
  attackPower: number;
  defensePower: number;
}

/**
 * PlayerPanel - Player information display with avatar and stats
 * Shows circular avatar, health bar, level, attack power, and defense power
 */
export function PlayerPanel({
  playerName,
  playerAvatar,
  health,
  maxHealth,
  level,
  attackPower,
  defensePower,
}: PlayerPanelProps) {
  return (
    <div className={styles.container}>
      {/* Player Avatar - Show only first frame of sprite */}
      {playerAvatar && (
        <div
          className={styles.avatar}
          style={{ backgroundImage: `url(${playerAvatar})` }}
          role="img"
          aria-label={playerName}
        />
      )}
      {!playerAvatar && (
        <div className={styles.avatarPlaceholder}>
          {playerName.charAt(0).toUpperCase()}
        </div>
      )}

      {/* Player Stats */}
      <div className={styles.stats}>
        {/* Player Name */}
        <div className={styles.playerName}>{playerName}</div>

        {/* Health Display */}
        <div className={styles.healthContainer}>
          <HeartHealth current={health} max={maxHealth} />
        </div>

        {/* Level, Attack, Defense */}
        <div className={styles.statsRow}>
          <span className={styles.stat}>Lv.{level}</span>
          <span className={styles.stat}>
            <Sword size={14} strokeWidth={2} className={styles.statIcon} />
            {attackPower}
          </span>
          <span className={styles.stat}>
            <Shield size={14} strokeWidth={2} className={styles.statIcon} />
            {defensePower}
          </span>
        </div>
      </div>
    </div>
  );
}
