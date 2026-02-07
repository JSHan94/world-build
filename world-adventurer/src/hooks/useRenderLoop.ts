'use client';

import { useRef, useState, useEffect, useCallback } from 'react';
import type {
  SnapshotBuffer,
  InterpolatedCharacter,
  CharacterState,
  Position,
} from '@/types/multiplayer';
import type { Direction } from '@/types/sprite';
import { clamp } from '@/lib/math';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPosition(a: Position, b: Position, t: number): Position {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
  };
}

function findCharacter(
  characters: CharacterState[],
  id: string,
): CharacterState | undefined {
  return characters.find((c) => c.id === id);
}

/**
 * requestAnimationFrame-based render loop that interpolates
 * between server tick snapshots for smooth character rendering.
 *
 * @param snapshotBuffer - Two consecutive world snapshots from the game server
 * @param myUserId - Current user's ID (excluded from interpolated output)
 * @returns Array of interpolated characters ready for rendering
 */
export function useRenderLoop(
  snapshotBuffer: SnapshotBuffer,
  myUserId: string | null | undefined,
): InterpolatedCharacter[] {
  const [characters, setCharacters] = useState<InterpolatedCharacter[]>([]);
  const bufferRef = useRef(snapshotBuffer);
  const myUserIdRef = useRef(myUserId);
  const rafRef = useRef<number | null>(null);

  // Keep refs updated without triggering rAF restart
  bufferRef.current = snapshotBuffer;
  myUserIdRef.current = myUserId;

  const interpolate = useCallback(() => {
    const { prev, current } = bufferRef.current;

    if (!current) {
      setCharacters([]);
      rafRef.current = requestAnimationFrame(interpolate);
      return;
    }

    const now = Date.now();

    // All characters from current snapshot (players + NPCs)
    const allCurrent = [
      ...current.players.map((c) => ({ ...c, isNPC: false })),
      ...current.npcs.map((c) => ({ ...c, isNPC: true })),
    ];

    // Calculate interpolation factor (0 = prev snapshot, 1 = current snapshot)
    let t = 1;
    if (prev && current.timestamp > prev.timestamp) {
      const timeBetweenSnapshots = current.timestamp - prev.timestamp;
      const timeSincePrev = now - prev.timestamp;
      // Tighten clamp to reduce overshoot and improve smoothness
      t = clamp(timeSincePrev / timeBetweenSnapshots, 0, 1.2);
    }

    const interpolated: InterpolatedCharacter[] = [];

    for (const char of allCurrent) {
      // Skip self
      if (!char.isNPC && char.id === myUserIdRef.current) continue;

      // Find matching character in previous snapshot
      const prevList = char.isNPC
        ? prev?.npcs ?? []
        : prev?.players ?? [];
      const prevChar = findCharacter(prevList, char.id);

      let position: Position;
      let direction: Direction;

      if (prevChar && prev) {
        // Interpolate position
        position = lerpPosition(prevChar.position, char.position, t);
        // Use current direction (from latest data)
        direction = char.direction;
      } else {
        // New character, no interpolation
        position = { ...char.position };
        direction = char.direction;
      }

      interpolated.push({
        id: char.id,
        name: char.name,
        spriteId: char.spriteId,
        position,
        direction,
        animation: char.animation,
        isNPC: char.isNPC,
        health: char.health,
        maxHealth: char.maxHealth,
        isDead: char.isDead,
        energy: char.energy,
        maxEnergy: char.maxEnergy,
        tacticalMode: char.tacticalMode,
        score: char.score,
      });
    }

    setCharacters(interpolated);

    rafRef.current = requestAnimationFrame(interpolate);
  }, []);

  // Start/stop rAF loop
  useEffect(() => {
    rafRef.current = requestAnimationFrame(interpolate);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [interpolate]);

  return characters;
}
