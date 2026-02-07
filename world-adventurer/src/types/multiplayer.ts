/**
 * Multiplayer types - mirrors game-server/src/types.ts
 * Plus client-only types for interpolation and rendering
 */

import type { Direction } from './sprite';

export type Animation = 'idle' | 'move' | 'attack' | 'damaged' | 'death';
export type NPCTacticalMode = 'aggressive' | 'evasive' | 'stationary';
export type PlayerStrategy = 'attack' | 'runaway' | 'idle';

/** 2D position in world-% coordinates (0-100) */
export interface Position {
  x: number;
  y: number;
}

/** State of a single character (player or NPC) from server snapshot */
export interface CharacterState {
  id: string;
  name: string;
  spriteId: string;
  position: Position;
  direction: Direction;
  animation: Animation;
  health?: number;
  maxHealth?: number;
  isDead?: boolean;
  energy?: number;
  maxEnergy?: number;
  tacticalMode?: NPCTacticalMode;
  score?: number;
}

/** Leaderboard entry for snapshot broadcast */
export interface LeaderboardEntry {
  playerId: string;
  playerName: string;
  score: number;
  npcKills: number;
  pvpKills: number;
  isAlive: boolean;
}

/** World state broadcast from server each tick */
export interface WorldSnapshot {
  tick: number;
  timestamp: number;
  players: CharacterState[];
  npcs: CharacterState[];
  totalAgents?: number; // Total number of agents in this map
  escalationPhase?: string;
  leaderboard?: LeaderboardEntry[];
}

/** Client → Server: request to join a room */
export interface JoinRoomPayload {
  userId: string;
  name: string;
  spriteId: string;
  worldMapId: string;
  position: Position;
  stats?: PlayerStats;
}

/** Client → Server: movement intent */
export interface MoveIntentPayload {
  position: Position;
}

// --- Client-only types ---

/** Buffer holding two consecutive snapshots for interpolation */
export interface SnapshotBuffer {
  prev: WorldSnapshot | null;
  current: WorldSnapshot | null;
}

/** Final interpolated character state for rendering */
export interface InterpolatedCharacter {
  id: string;
  name: string;
  spriteId: string;
  position: Position;
  direction: Direction;
  animation: Animation;
  isNPC: boolean;
  health?: number;
  maxHealth?: number;
  isDead?: boolean;
  energy?: number;
  maxEnergy?: number;
  tacticalMode?: NPCTacticalMode;
  score?: number;
}

/** NPC dialogue/thought event payload */
export interface NPCDialoguePayload {
  npcId: string;
  thought: string;   // 내적 독백 (표시용)
  summary: string;   // 계획 요약 (대체용)
  tick: number;
}

/** Server → Client: a player took damage from an NPC */
export interface PlayerDamagePayload {
  playerId: string;
  damage: number;
  attackerId: string;
  attackerName: string;
}

/** Server → Client: player died */
export interface PlayerDeathPayload {
  playerId: string;
  finalScore: number;
  survivalTime: number;
  phase: string;
}

/** Game event types for quest progress tracking */
export type GameEventType =
  | 'npc_kill'
  | 'pvp_kill'
  | 'damage_dealt'
  | 'counter_play'
  | 'survival_time'
  | 'phase_reached'
  | 'score_reached'
  | 'strategy_variety'
  | 'strategy_switch';

/** Server → Client: game event for quest tracking */
export interface GameEventPayload {
  playerId: string;
  type: GameEventType;
  value: number;
}

/** Player stats from DB (boosted by items) */
export interface PlayerStats {
  str: number;
  agi: number;
  int: number;
  luk: number;
}

/** Client → Server: player strategy change */
export interface PlayerStrategyPayload {
  strategy: PlayerStrategy;
}

// Socket.io event map (client-side)
export interface ServerToClientEvents {
  'world:snapshot': (snapshot: WorldSnapshot) => void;
  'room:joined': (data: { roomId: string; playerCount: number }) => void;
  'room:error': (data: { message: string }) => void;
  'npc:dialogue': (payload: NPCDialoguePayload) => void;
  'player:damaged': (payload: PlayerDamagePayload) => void;
  'player:death': (payload: PlayerDeathPayload) => void;
  'game:event': (payload: GameEventPayload) => void;
}

/** Client → Server: NPC was clicked */
export interface NPCClickPayload {
  npcId: string;
}

/** Client → Server: apply damage to an NPC */
export interface NPCDamagePayload {
  npcId: string;
  amount: number;
}

export interface ClientToServerEvents {
  'room:join': (payload: JoinRoomPayload) => void;
  'room:leave': () => void;
  'player:move': (payload: MoveIntentPayload) => void;
  'npc:click': (payload: NPCClickPayload) => void;
  'npc:damage': (payload: NPCDamagePayload) => void;
  'player:strategy': (payload: PlayerStrategyPayload) => void;
  'ping': (cb: (ts: number) => void) => void; // Callback-based ping
}
