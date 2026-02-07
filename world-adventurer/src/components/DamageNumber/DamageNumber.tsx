'use client';

import styles from './DamageNumber.module.css';

export interface DamageNumberEntry {
  id: number;
  x: number;
  y: number;
  amount: number;
  isHeal?: boolean;
}

interface DamageNumberProps {
  entry: DamageNumberEntry;
}

/** Single floating damage number positioned in world space. */
function DamageNumberItem({ entry }: DamageNumberProps) {
  const prefix = entry.isHeal ? '+' : '-';
  return (
    <div
      className={styles.damageNumber}
      style={{
        left: `${entry.x}%`,
        top: `${entry.y}%`,
      }}
    >
      <span className={`${styles.amount} ${entry.isHeal ? styles.heal : ''}`}>
        {prefix}{entry.amount}
      </span>
    </div>
  );
}

interface DamageNumberLayerProps {
  numbers: DamageNumberEntry[];
}

/** Render all active damage numbers in world space. */
export function DamageNumberLayer({ numbers }: DamageNumberLayerProps) {
  if (numbers.length === 0) return null;
  return (
    <>
      {numbers.map((entry) => (
        <DamageNumberItem key={entry.id} entry={entry} />
      ))}
    </>
  );
}
