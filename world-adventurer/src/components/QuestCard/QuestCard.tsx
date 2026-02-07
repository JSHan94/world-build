'use client';

import { motion } from 'framer-motion';
import { Trophy, Target, Check, Swords, MapPin, Star } from 'lucide-react';
import { spring } from '@/config/animations';
import styles from './QuestCard.module.css';

const ICON_STROKE_WIDTH = 1.5;

interface QuestCardProps {
  id: string;
  questId: string;
  title: string;
  description: string;
  type: string;
  objective: { type: string; target: number };
  reward: number;
  progress: number;
  completed: boolean;
  claimedAt: string | null;
  onClaim: (questId: string) => void;
  disabled?: boolean;
}

function getQuestIcon(type: string) {
  switch (type) {
    case 'combat': return <Swords className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
    case 'explore': return <MapPin className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
    case 'collect': return <Star className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
    default: return <Target className={styles.icon} strokeWidth={ICON_STROKE_WIDTH} />;
  }
}

export function QuestCard({
  questId,
  title,
  description,
  type,
  objective,
  reward,
  progress,
  completed,
  claimedAt,
  onClaim,
  disabled,
}: QuestCardProps) {
  const isClaimed = !!claimedAt;
  const progressPercent = Math.min(100, Math.round((progress / objective.target) * 100));

  const iconWrapperClass = isClaimed
    ? styles.iconWrapperClaimed
    : completed
      ? styles.iconWrapperCompleted
      : styles.iconWrapperActive;

  const cardClass = `${styles.card} ${isClaimed ? styles.cardClaimed : completed ? styles.cardCompleted : ''}`;

  return (
    <motion.div
      className={cardClass}
      whileTap={{ scale: 0.98 }}
      transition={spring.stiff}
    >
      <div className={`${styles.iconWrapper} ${iconWrapperClass}`}>
        {getQuestIcon(type)}
      </div>

      <div className={styles.info}>
        <span className={styles.title}>{title}</span>
        <span className={styles.description}>{description}</span>
        <div className={styles.progressRow}>
          <div className={styles.progressBarContainer}>
            <div
              className={`${styles.progressBar} ${completed ? styles.progressBarComplete : ''}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className={styles.progressText}>
            {progress}/{objective.target}
          </span>
        </div>
      </div>

      <div className={styles.rightSection}>
        <div className={styles.reward}>
          <Trophy className={styles.rewardIcon} strokeWidth={ICON_STROKE_WIDTH} />
          <span className={styles.rewardAmount}>{reward}</span>
        </div>

        {isClaimed ? (
          <div className={styles.claimedBadge}>
            <Check className={styles.checkIcon} strokeWidth={2} />
          </div>
        ) : completed ? (
          <button
            className={styles.claimButton}
            onClick={() => onClaim(questId)}
            disabled={disabled}
          >
            <span className={styles.claimButtonText}>Claim</span>
          </button>
        ) : null}
      </div>
    </motion.div>
  );
}
