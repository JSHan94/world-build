'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { SpriteConfig, SpriteFrame } from '@/types/sprite';

interface UseSpriteAnimationOptions {
  /** Sprite configuration */
  config: SpriteConfig;
  /** Animation name to play */
  animation: string;
  /** Whether the animation is paused */
  paused?: boolean;
  /** Callback when non-looping animation completes */
  onComplete?: () => void;
}

interface UseSpriteAnimationReturn {
  /** Current frame position */
  frame: SpriteFrame;
  /** CSS background-position value */
  backgroundPosition: string;
  /** Whether a non-looping animation has completed */
  isComplete: boolean;
  /** Reset animation to beginning */
  reset: () => void;
  /** Total frames in current animation */
  totalFrames: number;
  /** Current frame index (0-based) */
  currentFrameIndex: number;
}

/**
 * Hook for managing sprite sheet animations
 * Handles frame cycling, timing, and animation state
 */
export function useSpriteAnimation({
  config,
  animation,
  paused = false,
  onComplete,
}: UseSpriteAnimationOptions): UseSpriteAnimationReturn {
  const [frameIndex, setFrameIndex] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);
  const onCompleteRef = useRef(onComplete);

  // Keep onComplete ref updated
  onCompleteRef.current = onComplete;

  // Get animation definition
  const animDef = config.animations[animation] || config.animations[config.defaultAnimation];
  const startRow = animDef.startRow;
  const endRow = animDef.endRow;
  const totalRows = endRow - startRow + 1;
  const totalFrames = totalRows * config.columns;
  const frameRate = animDef.frameRate ?? 100;

  // Calculate current frame position
  const currentRow = startRow + Math.floor(frameIndex / config.columns);
  const currentCol = frameIndex % config.columns;

  // Calculate background position for CSS
  const bgX = -(currentCol * config.frameWidth);
  const bgY = -(currentRow * config.frameHeight);
  const backgroundPosition = `${bgX}px ${bgY}px`;

  // Reset function
  const reset = useCallback(() => {
    setFrameIndex(0);
    setIsComplete(false);
    startTimeRef.current = 0;
    lastFrameRef.current = 0;
  }, []);

  // Reset when animation changes
  useEffect(() => {
    reset();
  }, [animation, reset]);

  // Animation loop using requestAnimationFrame
  useEffect(() => {
    if (paused || isComplete) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const animate = (timestamp: number) => {
      // Initialize start time on first frame
      if (startTimeRef.current === 0) {
        startTimeRef.current = timestamp;
        lastFrameRef.current = 0;
      }

      const elapsed = timestamp - startTimeRef.current;
      const newFrameIndex = Math.floor(elapsed / frameRate);

      // Only update state when frame actually changes
      if (newFrameIndex !== lastFrameRef.current) {
        lastFrameRef.current = newFrameIndex;

        if (newFrameIndex >= totalFrames) {
          if (animDef.loop) {
            // Loop back to start
            startTimeRef.current = timestamp;
            lastFrameRef.current = 0;
            setFrameIndex(0);
          } else {
            // One-shot animation completed
            setFrameIndex(totalFrames - 1);
            setIsComplete(true);
            onCompleteRef.current?.();
            return; // Stop animation
          }
        } else {
          setFrameIndex(newFrameIndex);
        }
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [paused, isComplete, totalFrames, frameRate, animDef.loop]);

  return {
    frame: { row: currentRow, col: currentCol },
    backgroundPosition,
    isComplete,
    reset,
    totalFrames,
    currentFrameIndex: frameIndex,
  };
}
