import type { LeaderboardEntry } from '@/types/multiplayer';
import styles from './Leaderboard.module.css';

interface LeaderboardProps {
  entries: LeaderboardEntry[];
  currentPlayerId: string | null;
}

export function Leaderboard({ entries, currentPlayerId }: LeaderboardProps) {
  if (entries.length === 0) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>LEADERBOARD</div>
      <div className={styles.list}>
        {entries.map((entry, index) => {
          const isSelf = entry.playerId === currentPlayerId;
          const rankClass = index === 0
            ? styles.rankGold
            : index === 1
              ? styles.rankSilver
              : index === 2
                ? styles.rankBronze
                : styles.rankDefault;

          return (
            <div
              key={entry.playerId}
              className={`${styles.row} ${isSelf ? styles.rowSelf : ''} ${!entry.isAlive ? styles.rowDead : ''}`}
            >
              <span className={`${styles.rank} ${rankClass}`}>
                {index + 1}
              </span>
              <span className={styles.name} title={entry.playerName}>
                {entry.playerName}
              </span>
              <span className={styles.kills} title="NPC / PvP kills">
                {entry.npcKills}/{entry.pvpKills}
              </span>
              <span className={styles.score}>
                {entry.score}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
