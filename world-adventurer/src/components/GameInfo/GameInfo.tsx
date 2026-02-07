'use client';

import { Bot, Users, Timer } from 'lucide-react';
import styles from './GameInfo.module.css';

interface GameInfoProps {
  agentCount: number;
  totalAgents: number;
  playerCount: number;
  playTime: number; // seconds
}

/**
 * GameInfo - Compact floating game statistics display
 * Shows agent count, player count, and play time at the top center of the screen
 */
export function GameInfo({ agentCount, totalAgents, playerCount, playTime }: GameInfoProps) {
  // Format play time as MM:SS
  const minutes = Math.floor(playTime / 60);
  const seconds = playTime % 60;
  const playTimeStr = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  return (
    <div className={styles.container}>
      {/* Agent Count */}
      <div className={styles.infoItem}>
        <Bot size={14} strokeWidth={2} className={styles.icon} />
        <span>{agentCount}/{totalAgents}</span>
      </div>

      <div className={styles.divider} />

      {/* Player Count */}
      <div className={styles.infoItem}>
        <Users size={14} strokeWidth={2} className={styles.icon} />
        <span>{playerCount}</span>
      </div>

      <div className={styles.divider} />

      {/* Play Time */}
      <div className={styles.infoItem}>
        <Timer size={14} strokeWidth={2} className={styles.icon} />
        <span>{playTimeStr}</span>
      </div>
    </div>
  );
}
