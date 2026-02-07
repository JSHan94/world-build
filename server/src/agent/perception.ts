import type {
  NPCState,
  Position,
  GameStateSnapshot,
  MemoryEntry,
  AgentInput,
} from '../types.js';
import type { SnapshotPayload, NpcEvent } from './externalSchemas.js';
import { AREA_NAMES, AREA_UNKNOWN } from '../config.js';
import { getNPCProfile } from './npcProfiles.js';

function distance(a: Position, b: Position): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Get area name based on position (divides world into 9 zones).
 */
function getAreaName(pos: Position): string {
  const col = pos.x < 33 ? 0 : pos.x < 66 ? 1 : 2;
  const row = pos.y < 33 ? 0 : pos.y < 66 ? 1 : 2;
  return AREA_NAMES[`${col},${row}`] ?? AREA_UNKNOWN;
}

// ========== External Provider Snapshot (v1) ==========

/**
 * Build a v1 snapshot payload to send to an external AI provider.
 * Reuses existing perception logic for nearby entity filtering.
 */
export function buildSnapshotPayload(
  npc: NPCState,
  gameState: GameStateSnapshot,
  mapId: string,
  perceptionRadius: number,
  recentEvents: NpcEvent[],
): SnapshotPayload {
  const nearbyPlayers = gameState.players
    .map((player) => ({
      id: player.id,
      name: player.name,
      position: { x: player.position.x, y: player.position.y },
      distance: Math.round(distance(npc.position, player.position) * 10) / 10,
      currentStrategy: player.currentStrategy ?? 'idle',
    }))
    .filter((p) => p.distance <= perceptionRadius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);

  const nearbyNPCs = gameState.npcs
    .filter((other) => other.id !== npc.id)
    .map((other) => ({
      id: other.id,
      name: other.name,
      position: { x: other.position.x, y: other.position.y },
      distance: Math.round(distance(npc.position, other.position) * 10) / 10,
    }))
    .filter((n) => n.distance <= perceptionRadius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);

  return {
    schemaVersion: 1,
    npc: { id: npc.id, name: npc.name, spriteId: npc.spriteId },
    tick: gameState.tick,
    mapId,
    perceptionRadius,
    position: { x: npc.position.x, y: npc.position.y },
    direction: npc.direction,
    health: {
      current: npc.health,
      max: npc.maxHealth,
      deathThreshold: npc.deathThreshold,
    },
    status: {
      isDead: npc.isDead,
      animation: npc.animation,
    },
    players: nearbyPlayers,
    npcs: nearbyNPCs,
    environment: { area: getAreaName(npc.position) },
    recentEvents,
    extensions: { aggroBias: gameState.aggroBias },
  };
}

// ========== AgentInput builder (v2 — used by Sprint 3+) ==========

/**
 * Build an AgentInput payload for an NPC.
 * Compatible with the AgentInput type in types.ts and Python models.
 */
export function buildAgentInput(
  npc: NPCState,
  gameState: GameStateSnapshot,
  perceptionRadius: number,
  recentEvents: NpcEvent[],
  memories: MemoryEntry[],
): AgentInput {
  const profile = getNPCProfile(npc.id);

  const nearbyPlayers = gameState.players
    .map((player) => ({
      id: player.id,
      name: player.name,
      position: { x: player.position.x, y: player.position.y },
      distance: Math.round(distance(npc.position, player.position) * 10) / 10,
      isApproaching: false,
    }))
    .filter((p) => p.distance <= perceptionRadius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);

  const nearbyNPCs = gameState.npcs
    .filter((other) => other.id !== npc.id && !other.isDead)
    .map((other) => ({
      id: other.id,
      name: other.name,
      position: { x: other.position.x, y: other.position.y },
      distance: Math.round(distance(npc.position, other.position) * 10) / 10,
      relationship: profile?.relationships?.[other.id] ?? 'stranger',
    }))
    .filter((n) => n.distance <= perceptionRadius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);

  const currentTick = gameState.tick;
  const memoryEntries = memories.map((m) => ({
    content: m.content,
    type: m.type,
    importance: m.importance,
    ticksAgo: currentTick - m.tick,
  }));

  return {
    agent: {
      id: npc.id,
      name: npc.name,
      personality: profile?.personality ?? '',
      position: { x: npc.position.x, y: npc.position.y },
      currentAnimation: npc.animation,
    },
    perception: {
      nearbyPlayers,
      nearbyNPCs,
      area: getAreaName(npc.position),
    },
    memories: memoryEntries,
    availableActions: ['MOVE', 'IDLE', 'ATTACK'],
    health: {
      current: npc.health,
      max: npc.maxHealth,
      deathThreshold: npc.deathThreshold,
    },
    recentEvents,
    extensions: { aggroBias: gameState.aggroBias },
  };
}
