'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { Direction } from '@/types/sprite';

export interface Position {
  x: number;
  y: number;
}

interface UseCharacterMovementOptions {
  /** Initial character position (percentages 0-100) */
  initialPosition?: Position;
  /** Movement duration in milliseconds */
  moveDuration?: number;
  /** Callback when character arrives at destination */
  onArrival?: (position: Position) => void;
}

interface UseCharacterMovementReturn {
  /** Current character position */
  position: Position;
  /** Target position (null if not moving) */
  targetPosition: Position | null;
  /** Whether character is currently moving */
  isMoving: boolean;
  /** Direction character is facing */
  direction: Direction;
  /** Start moving to a target position */
  moveTo: (target: Position) => void;
  /** Reference to attach to character element for transition events */
  characterRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Hook for managing character movement with CSS transitions
 */
export function useCharacterMovement({
  initialPosition = { x: 50, y: 50 },
  moveDuration = 600,
  onArrival,
}: UseCharacterMovementOptions = {}): UseCharacterMovementReturn {
  const [position, setPosition] = useState<Position>(initialPosition);
  const [targetPosition, setTargetPosition] = useState<Position | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [direction, setDirection] = useState<Direction>('right');

  const characterRef = useRef<HTMLDivElement>(null);
  const onArrivalRef = useRef(onArrival);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Keep onArrival ref updated
  onArrivalRef.current = onArrival;

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const moveTo = useCallback((target: Position) => {
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Calculate direction based on target vs current position
    const currentPos = targetPosition || position;
    const newDirection: Direction = target.x < currentPos.x ? 'left' : 'right';

    setDirection(newDirection);
    setTargetPosition(target);
    setIsMoving(true);

    // Use timeout to detect arrival (CSS transition end backup)
    timeoutRef.current = setTimeout(() => {
      setPosition(target);
      setTargetPosition(null);
      setIsMoving(false);
      onArrivalRef.current?.(target);
    }, moveDuration + 50); // Small buffer for transition
  }, [position, targetPosition, moveDuration]);

  // Handle transition end event
  useEffect(() => {
    const element = characterRef.current;
    if (!element) return;

    const handleTransitionEnd = (e: TransitionEvent) => {
      // Only handle left/top transitions
      if (e.propertyName !== 'left' && e.propertyName !== 'top') return;

      if (targetPosition && isMoving) {
        // Clear the backup timeout
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }

        setPosition(targetPosition);
        setTargetPosition(null);
        setIsMoving(false);
        onArrivalRef.current?.(targetPosition);
      }
    };

    element.addEventListener('transitionend', handleTransitionEnd);
    return () => element.removeEventListener('transitionend', handleTransitionEnd);
  }, [targetPosition, isMoving]);

  // Return the display position (target if moving, otherwise current)
  const displayPosition = targetPosition || position;

  return {
    position: displayPosition,
    targetPosition,
    isMoving,
    direction,
    moveTo,
    characterRef,
  };
}
