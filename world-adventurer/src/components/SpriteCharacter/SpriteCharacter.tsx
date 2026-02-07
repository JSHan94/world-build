'use client';

import { memo } from 'react';
import { useSpriteAnimation } from '@/hooks/useSpriteAnimation';
import type { SpriteConfig, Direction } from '@/types/sprite';
import styles from './SpriteCharacter.module.css';

interface SpriteCharacterProps {
  /** Sprite configuration defining the character */
  config: SpriteConfig;
  /** Animation to play (must exist in config.animations) */
  animation?: string;
  /** Direction the character is facing */
  direction?: Direction;
  /** Scale multiplier (default: 1) */
  scale?: number;
  /** Additional CSS class */
  className?: string;
  /** Whether to show shadow beneath character */
  showShadow?: boolean;
  /** Whether animation is paused */
  paused?: boolean;
  /** Callback when non-looping animation completes */
  onAnimationComplete?: () => void;
}

/**
 * Generic sprite character component
 * Renders any sprite sheet with configurable animations
 * Memoized to prevent unnecessary re-renders
 */
const SpriteCharacterComponent = function SpriteCharacter({
  config,
  animation,
  direction = 'right',
  scale = 1,
  className = '',
  showShadow = true,
  paused = false,
  onAnimationComplete,
}: SpriteCharacterProps) {
  const currentAnimation = animation || config.defaultAnimation;

  const { backgroundPosition, isComplete } = useSpriteAnimation({
    config,
    animation: currentAnimation,
    paused,
    onComplete: onAnimationComplete,
  });

  // Calculate dimensions based on scale
  const width = config.frameWidth * scale;
  const height = config.frameHeight * scale;

  // Calculate background size for scaled sprite
  const bgWidth = config.columns * config.frameWidth * scale;
  const bgHeight = config.rows * config.frameHeight * scale;

  // Adjust background position for scale
  const [bgX, bgY] = backgroundPosition.split(' ').map((v) => parseFloat(v) * scale);
  const scaledBgPosition = `${bgX}px ${bgY}px`;

  // Determine if character is moving (for shadow animation)
  const isMoving = currentAnimation === 'move';

  return (
    <div
      className={`${styles.container} ${className}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
      }}
    >
      {/* Sprite */}
      <div
        className={`${styles.sprite} ${direction === 'left' ? styles.flipLeft : ''}`}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          backgroundImage: `url(${config.src})`,
          backgroundPosition: scaledBgPosition,
          backgroundSize: `${bgWidth}px ${bgHeight}px`,
        }}
        data-animation={currentAnimation}
        data-complete={isComplete}
      />

      {/* Shadow */}
      {showShadow && (
        <div
          className={`${styles.shadow} ${isMoving ? styles.shadowMoving : ''}`}
          style={{
            width: `${width * 0.6}px`,
            height: `${Math.max(height * 0.15, 8)}px`,
          }}
        />
      )}
    </div>
  );
};

// Export memoized component to prevent unnecessary re-renders
export const SpriteCharacter = memo(SpriteCharacterComponent);
