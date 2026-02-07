'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { InterpolatedCharacter, Position } from '@/types/multiplayer';
import { clamp } from '@/lib/math';

export type Strategy = 'attack' | 'runaway' | 'idle';

const PROXIMITY_THRESHOLD = 8; // world-% distance to trigger auto-behavior
const ATTACK_COOLDOWN_MS = 1000;
const STRATEGY_CHECK_INTERVAL_MS = 200;

function distance(a: Position, b: Position): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

interface UseStrategyOptions {
  playerPosition: Position;
  characters: InterpolatedCharacter[];
  sendNPCDamage: (npcId: string, amount: number) => void;
  sendNPCClick: (npcId: string) => void;
  moveTo: (pos: Position) => void;
  sendMove: (pos: Position) => void;
  /** Notify server about strategy changes */
  sendStrategy?: (strategy: Strategy) => void;
  /** Called when auto-attack fires (npcId, npcPosition) */
  onAutoAttack?: (npcId: string, npcPosition: Position) => void;
  /** When true, all auto-actions are suppressed (player is dead) */
  isDead?: boolean;
}

interface UseStrategyReturn {
  strategy: Strategy;
  setStrategy: (s: Strategy) => void;
  isOnCooldown: boolean;
}

export function useStrategy({
  playerPosition,
  characters,
  sendNPCDamage,
  sendNPCClick,
  moveTo,
  sendMove,
  sendStrategy: sendStrategyToServer,
  onAutoAttack,
  isDead,
}: UseStrategyOptions): UseStrategyReturn {
  const [strategy, setStrategyState] = useState<Strategy>('idle');
  const [isOnCooldown, setIsOnCooldown] = useState(false);
  const cooldownRef = useRef(false);
  const strategyRef = useRef(strategy);
  const playerPosRef = useRef(playerPosition);
  const charactersRef = useRef(characters);
  const isDeadRef = useRef(isDead);

  const onAutoAttackRef = useRef(onAutoAttack);
  const sendStrategyRef = useRef(sendStrategyToServer);

  // Wrap setStrategy to also notify server
  const setStrategy = useCallback((s: Strategy) => {
    setStrategyState(s);
    sendStrategyRef.current?.(s);
  }, []);

  // Keep refs in sync without re-triggering interval
  strategyRef.current = strategy;
  playerPosRef.current = playerPosition;
  charactersRef.current = characters;
  isDeadRef.current = isDead;
  onAutoAttackRef.current = onAutoAttack;
  sendStrategyRef.current = sendStrategyToServer;

  const executeStrategy = useCallback(() => {
    if (isDeadRef.current) return; // Stop all auto-actions while dead
    const currentStrategy = strategyRef.current;
    if (currentStrategy === 'idle') return;

    const pos = playerPosRef.current;
    const chars = charactersRef.current;

    // Find nearest NPC within proximity
    const nearbyNPCs = chars
      .filter((c) => c.isNPC && !c.isDead)
      .map((c) => ({ ...c, dist: distance(pos, c.position) }))
      .filter((c) => c.dist < PROXIMITY_THRESHOLD)
      .sort((a, b) => a.dist - b.dist);

    if (nearbyNPCs.length === 0) return;

    const nearest = nearbyNPCs[0];

    if (currentStrategy === 'attack') {
      if (cooldownRef.current) return;

      // Attack nearest NPC
      sendNPCClick(nearest.id);
      sendNPCDamage(nearest.id, 10);
      onAutoAttackRef.current?.(nearest.id, nearest.position);

      // Set cooldown
      cooldownRef.current = true;
      setIsOnCooldown(true);
      setTimeout(() => {
        cooldownRef.current = false;
        setIsOnCooldown(false);
      }, ATTACK_COOLDOWN_MS);
    } else if (currentStrategy === 'runaway') {
      // Calculate flee direction (away from nearest NPC)
      const dx = pos.x - nearest.position.x;
      const dy = pos.y - nearest.position.y;
      const dist = nearest.dist || 1;
      const fleeDistance = 15;

      const fleeX = clamp(pos.x + (dx / dist) * fleeDistance, 0, 100);
      const fleeY = clamp(pos.y + (dy / dist) * fleeDistance, 0, 100);

      const fleePos = { x: fleeX, y: fleeY };
      moveTo(fleePos);
      sendMove(fleePos);
    }
  }, [sendNPCDamage, sendNPCClick, moveTo, sendMove]);

  // Periodic strategy check
  useEffect(() => {
    const interval = setInterval(executeStrategy, STRATEGY_CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [executeStrategy]);

  return { strategy, setStrategy, isOnCooldown };
}
