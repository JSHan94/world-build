'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './HealthBar.module.css';

interface HealthBarProps {
  current: number;
  max: number;
}

export function HealthBar({ current, max }: HealthBarProps) {
  const ratio = max > 0 ? current / max : 0;
  const percent = Math.max(0, Math.min(100, ratio * 100));
  const prevRef = useRef(current);
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (current < prevRef.current) {
      setFlashing(true);
      const timer = setTimeout(() => setFlashing(false), 400);
      return () => clearTimeout(timer);
    }
    prevRef.current = current;
  }, [current]);

  // Color based on health ratio
  let colorClass = styles.green;
  if (ratio <= 0.3) {
    colorClass = styles.red;
  } else if (ratio <= 0.6) {
    colorClass = styles.yellow;
  }

  const containerClass = `${styles.container}${flashing ? ` ${styles.flashing}` : ''}`;

  return (
    <div className={containerClass}>
      <div
        className={`${styles.fill} ${colorClass}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
