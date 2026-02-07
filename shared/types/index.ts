/**
 * Shared types between server and client.
 * Both server/tsconfig.json and world-adventurer/tsconfig.json
 * should have path alias @shared/* pointing here.
 */

export type Direction = 'left' | 'right';
export type Animation = 'idle' | 'move' | 'attack' | 'damaged' | 'death';
export type NPCBehavior = 'idle' | 'patrol' | 'wander' | 'ai';
export type NPCTacticalMode = 'aggressive' | 'evasive' | 'stationary';
export type PlayerStrategy = 'attack' | 'runaway' | 'idle';

/** 2D position in world-% coordinates (0-100) */
export interface Position {
  x: number;
  y: number;
}

/** State of a single character (player or NPC) for snapshot broadcast */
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
  escalationPhase?: string;
  totalAgents: number;
  leaderboard?: LeaderboardEntry[];
}

/** NPC dialogue/thought event payload */
export interface NPCDialoguePayload {
  npcId: string;
  thought: string;
  summary: string;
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
