'use client';

import { useState, useCallback, useRef } from 'react';
import type { Position } from './useCharacterMovement';
import { clamp } from '@/lib/math';

interface UseCameraFollowOptions {
  /** World scale relative to viewport (e.g., 1.5 = 150%) */
  worldScale?: number;
  /** Initial camera offset */
  initialOffset?: Position;
}

interface UseCameraFollowReturn {
  /** Current camera offset (percentages) */
  offset: Position;
  /** Center camera on a position */
  centerOn: (position: Position) => void;
  /** Container ref for measuring viewport */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** Convert viewport click to world position */
  viewportToWorld: (viewportX: number, viewportY: number) => Position;
}

/**
 * Hook for managing camera follow behavior
 *
 * Coordinate System:
 * - worldContent: width: 150%, height: 150%, left: -25%, top: -25%
 * - transform: translate(offset.x%, offset.y%) applied to worldContent
 * - Character viewport position = -25 + 1.5 * (offset + worldPos)
 */
export function useCameraFollow({
  worldScale = 1.5,
  initialOffset = { x: 0, y: 0 },
}: UseCameraFollowOptions = {}): UseCameraFollowReturn {
  const [offset, setOffset] = useState<Position>(initialOffset);
  const containerRef = useRef<HTMLDivElement>(null);

  // Max offset to keep world in bounds
  // CSS translate(%) is relative to element's own size (worldScale * viewport),
  // so: worldEdge = -initialOffset + offset * worldScale
  // Clamp so worldEdge never reveals outside the map
  const maxOffset = ((worldScale - 1) * 100) / (2 * worldScale);

  /**
   * Center camera on a world position
   * Formula: To place worldPos at viewport 50%
   * -25 + 1.5 * (offset + worldPos) = 50
   * offset = 50 - worldPos
   */
  const centerOn = useCallback((position: Position) => {
    const offsetX = 50 - position.x;
    const offsetY = 50 - position.y;

    setOffset({
      x: clamp(offsetX, -maxOffset, maxOffset),
      y: clamp(offsetY, -maxOffset, maxOffset),
    });
  }, [maxOffset]);

  /**
   * Convert viewport click position to world position
   * Formula: worldPos = (viewportPos + 25) / 1.5 - offset
   */
  const viewportToWorld = useCallback((clickX: number, clickY: number): Position => {
    const container = containerRef.current;
    if (!container) {
      return { x: 50, y: 50 };
    }

    const rect = container.getBoundingClientRect();

    // Click as percentage of viewport (0-100)
    const vpX = (clickX / rect.width) * 100;
    const vpY = (clickY / rect.height) * 100;

    // Convert to world coordinates
    // From: viewportPos = -25 + 1.5 * (offset + worldPos)
    // Solve: worldPos = (viewportPos + 25) / 1.5 - offset
    const worldX = (vpX + 25) / worldScale - offset.x;
    const worldY = (vpY + 25) / worldScale - offset.y;

    // Margin keeps character sprite fully visible at world edges
    const margin = 10;
    return {
      x: clamp(worldX, margin, 100 - margin),
      y: clamp(worldY, margin, 100 - margin),
    };
  }, [worldScale, offset]);

  return {
    offset,
    centerOn,
    containerRef,
    viewportToWorld,
  };
}
