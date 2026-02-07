'use client';

import type { Strategy } from '@/hooks/useStrategy';
import styles from './StrategyPanel.module.css';

interface StrategyPanelProps {
  strategy: Strategy;
  onStrategyChange: (s: Strategy) => void;
  isOnCooldown: boolean;
  energy?: number;
  maxEnergy?: number;
  isLocked?: boolean;
}

const STRATEGY_OPTIONS: { value: Strategy; label: string; icon: string; cost: string }[] = [
  { value: 'attack', label: 'Attack', icon: '⚔️', cost: '-25' },
  { value: 'runaway', label: 'Run', icon: '🏃', cost: '-8/s' },
  { value: 'idle', label: 'Idle', icon: '💤', cost: '+10/s' },
];

export function StrategyPanel({
  strategy,
  onStrategyChange,
  isOnCooldown,
  energy = 100,
  maxEnergy = 100,
  isLocked = false,
}: StrategyPanelProps) {
  const energyPercent = maxEnergy > 0 ? (energy / maxEnergy) * 100 : 0;
  const isLowEnergy = energy <= 20;

  return (
    <div className={styles.panel}>
      {/* Energy bar */}
      <div className={styles.energyContainer}>
        <div className={styles.energyBar}>
          <div
            className={`${styles.energyFill} ${isLowEnergy ? styles.energyLow : ''}`}
            style={{ width: `${energyPercent}%` }}
          />
        </div>
        <span className={styles.energyText}>{Math.round(energy)}</span>
      </div>
      {isLocked && <div className={styles.lockOverlay}>LOCKED</div>}
      <div className={styles.buttons}>
        {STRATEGY_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={`${styles.button} ${strategy === opt.value ? styles.active : ''} ${isLocked ? styles.disabled : ''}`}
            onClick={() => !isLocked && onStrategyChange(opt.value)}
            aria-pressed={strategy === opt.value}
            aria-label={`Strategy: ${opt.label}`}
            disabled={isLocked}
          >
            <span className={styles.icon}>{opt.icon}</span>
            <span className={styles.label}>{opt.label}</span>
            <span className={styles.cost}>{opt.cost}</span>
            {strategy === opt.value && opt.value === 'attack' && isOnCooldown && (
              <span className={styles.cooldown} />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
