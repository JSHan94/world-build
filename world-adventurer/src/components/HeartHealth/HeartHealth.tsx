'use client';

import { Heart } from 'lucide-react';
import styles from './HeartHealth.module.css';

interface HeartHealthProps {
  current: number;
  max: number;
}

/**
 * HeartHealth - Displays health as hearts (filled/empty)
 * Each heart represents 20 HP
 */
export function HeartHealth({ current, max }: HeartHealthProps) {
  const hpPerHeart = 20;
  const totalHearts = Math.ceil(max / hpPerHeart);
  const filledHearts = Math.floor(current / hpPerHeart);
  const partialHeart = (current % hpPerHeart) / hpPerHeart;

  return (
    <div className={styles.container}>
      {Array.from({ length: totalHearts }, (_, i) => {
        const isFilled = i < filledHearts;
        const isPartial = i === filledHearts && partialHeart > 0;

        return (
          <div key={i} className={styles.heartWrapper}>
            {/* Empty heart background */}
            <Heart
              className={styles.heartEmpty}
              size={16}
              strokeWidth={2}
            />

            {/* Filled heart overlay */}
            {(isFilled || isPartial) && (
              <Heart
                className={styles.heartFilled}
                size={16}
                strokeWidth={2}
                fill="currentColor"
                style={{
                  clipPath: isPartial
                    ? `inset(0 ${(1 - partialHeart) * 100}% 0 0)`
                    : undefined,
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
