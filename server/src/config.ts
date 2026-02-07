import { z } from 'zod';

// ========== Environment Variable Validation ==========

const ServerEnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  AGENT_PROVIDER_URL: z.string().url().optional(),
  PROVIDER_AUTH_TOKEN: z.string().min(1).optional(),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

let _validatedEnv: ServerEnv | null = null;

export function validateEnv(): ServerEnv {
  if (_validatedEnv) return _validatedEnv;
  const result = ServerEnvSchema.safeParse(process.env);
  if (!result.success) {
    console.error('Invalid environment variables:', result.error.format());
    process.exit(1);
  }
  _validatedEnv = result.data;
  return _validatedEnv;
}

// Game server constants

/** Server tick rate in Hz (ticks per second) */
export const TICK_RATE = 10;

/** Tick interval in milliseconds */
export const TICK_INTERVAL_MS = 1000 / TICK_RATE;

/** Character movement speed in world-% per second */
export const MOVE_SPEED = 30;

/** Collision detection radius in world-% */
export const COLLISION_RADIUS = 2;

/** Server port */
export const SERVER_PORT = 3001;

/** World coordinate bounds (0-100%) */
export const WORLD_MIN = 0;
export const WORLD_MAX = 100;

/** NPC wander range from spawn point (world-%) */
export const NPC_WANDER_RANGE = 15;

/** NPC wander pause duration range in seconds */
export const NPC_WANDER_PAUSE_MIN = 2;
export const NPC_WANDER_PAUSE_MAX = 5;

/** NPC patrol speed multiplier (relative to player MOVE_SPEED) */
export const NPC_PATROL_SPEED_MULT = 0.5;

// ========== Agent AI Configuration ==========

/** Base think interval for AI NPCs (ms) */
export const AGENT_THINK_INTERVAL_MS = 3000;

/** Think interval when no players nearby (ms) */
export const AGENT_THINK_INTERVAL_IDLE_MS = 10000;

/** Max concurrent Claude CLI calls */
export const AGENT_MAX_CONCURRENT_THINKS = 2;

/** Stagger offset between NPC think schedules (ms) */
export const AGENT_STAGGER_OFFSET_MS = 500;

/** Perception radius in world-% */
export const AGENT_PERCEPTION_RADIUS = 30;

/** Close interaction radius in world-% */
export const AGENT_CLOSE_RADIUS = 10;

/** Plan expiry in ticks (30 seconds at 10Hz) */
export const AGENT_PLAN_EXPIRY_TICKS = 300;

/** Max memories per NPC */
export const AGENT_MAX_MEMORIES = 200;

/** Retrieval: number of memories to include in prompt */
export const AGENT_RETRIEVAL_LIMIT = 15;

/** Recency decay factor per tick */
export const AGENT_RECENCY_DECAY = 0.995;

/** Retrieval weight for recency score */
export const AGENT_WEIGHT_RECENCY = 0.5;

/** Retrieval weight for importance score */
export const AGENT_WEIGHT_IMPORTANCE = 0.5;

/** Reflection trigger: importance sum threshold */
export const AGENT_REFLECTION_THRESHOLD = 50;

/** Reflection cooldown (ms) */
export const AGENT_REFLECTION_COOLDOWN_MS = 60000;

/** Claude CLI timeout (ms) */
export const AGENT_CLI_TIMEOUT_MS = 30000;

// ========== External Provider Configuration ==========

/** Max snapshot/plan payload size in bytes */
export const SNAPSHOT_MAX_BYTES = 65536;

/** Provider HTTP request timeout (ms) */
export const PROVIDER_TIMEOUT_MS = 10000;

// ========== NPC Combat Configuration ==========

/** Range in world-% within which an NPC attack deals damage */
export const NPC_ATTACK_RANGE = 5;

/** Damage dealt by an NPC attack */
export const NPC_ATTACK_DAMAGE = 15;

/** Animation lock duration for NPC attack on arrival (seconds) */
export const NPC_ATTACK_ANIM_LOCK = 0.8;

/** Default player max health */
export const PLAYER_MAX_HEALTH = 100;

// ========== Game Theory: Encounter Matrix ==========

/** Damage outcomes based on player strategy vs NPC tactical mode */
export const ENCOUNTER_MATRIX: Record<string, { playerDmg: number; npcDmg: number }> = {
  'attack_vs_aggressive':  { playerDmg: 10, npcDmg: 12 },
  'attack_vs_evasive':     { playerDmg: 0,  npcDmg: 10 },
  'attack_vs_stationary':  { playerDmg: 0,  npcDmg: 20 },
  'runaway_vs_aggressive': { playerDmg: 2,  npcDmg: 0 },
  'runaway_vs_evasive':    { playerDmg: 0,  npcDmg: 0 },
  'runaway_vs_stationary': { playerDmg: 0,  npcDmg: 0 },
  'idle_vs_aggressive':    { playerDmg: 12, npcDmg: 0 },
  'idle_vs_evasive':       { playerDmg: 0,  npcDmg: 0 },
  'idle_vs_stationary':    { playerDmg: 5,  npcDmg: 0 },
};

// ========== Game Theory: Energy System ==========

/** Max player energy */
export const PLAYER_MAX_ENERGY = 100;

/** Energy cost per attack action */
export const ENERGY_COST_ATTACK = 20;

/** Energy cost per tick while in runaway strategy (0.5/tick = 5/sec) */
export const ENERGY_COST_RUNAWAY_PER_TICK = 0.5;

/** Passive energy regen per tick (0.5/tick = 5/sec) */
export const ENERGY_REGEN_PASSIVE = 0.5;

/** Additional energy regen per tick while idle (1.0/tick = 10/sec extra, 15/sec total) */
export const ENERGY_REGEN_IDLE_BONUS = 1.0;

/** Energy threshold below which attack damage and runaway distance are halved */
export const ENERGY_LOW_THRESHOLD = 15;

/** Lockout duration in ticks when energy hits 0 (10 ticks = 1 second) */
export const ENERGY_DEPLETION_LOCKOUT_TICKS = 10;

// ========== Game Theory: Escalation ==========

export interface EscalationPhase {
  name: string;
  startTick: number;
  dmgBonus: number;
  speedMult: number;
  aggroBias: number;
}

export const ESCALATION_PHASES: EscalationPhase[] = [
  { name: 'calm',       startTick: 0,    dmgBonus: 0,  speedMult: 1.0,  aggroBias: 0 },
  { name: 'alert',      startTick: 600,  dmgBonus: 0,  speedMult: 1.1,  aggroBias: 0 },
  { name: 'aggressive', startTick: 1500, dmgBonus: 3,  speedMult: 1.15, aggroBias: 0.3 },
  { name: 'frenzy',     startTick: 2400, dmgBonus: 6,  speedMult: 1.2,  aggroBias: 0.5 },
  { name: 'apocalypse', startTick: 3600, dmgBonus: 10, speedMult: 1.3,  aggroBias: 1.0 },
];

// ========== Game Theory: Scoring ==========

/** Base score per tick (0.15/tick = 1.5 points/sec) */
export const SCORE_PER_TICK = 0.15;

/** Bonus score for counter-play (favorable matrix outcome) */
export const SCORE_COUNTERPLAY_BONUS = 15;

/** Strategy variety window in ticks (300 ticks = 30 seconds) */
export const SCORE_VARIETY_WINDOW_TICKS = 300;

/** Score multipliers by escalation phase */
export const SCORE_ESCALATION_MULT: Record<string, number> = {
  calm: 1,
  alert: 1.2,
  aggressive: 1.5,
  frenzy: 2,
  apocalypse: 3,
};

// ========== NPC-vs-NPC Combat ==========

/** Flat damage for NPC-on-NPC attacks (phase 1: no matrix) */
export const NPC_VS_NPC_DAMAGE = 20;

// ========== Area Names ==========

/** Map area names keyed by "col,row" (world divided into 3x3 grid) */
export const AREA_NAMES: Record<string, string> = {
  '0,0': 'Northwest Forest',
  '1,0': 'North Plaza',
  '2,0': 'Northeast Hill',
  '0,1': 'West Meadow',
  '1,1': 'Central Market',
  '2,1': 'East Workshop',
  '0,2': 'Southwest River',
  '1,2': 'South Garden',
  '2,2': 'Southeast Farm',
};

export const AREA_UNKNOWN = 'Unknown Area';

// ========== NPC Kill Scoring ==========

/** Score bonus for killing an NPC */
export const SCORE_NPC_KILL = 75;

// ========== PvP Combat ==========

/** Range in world-% within which PvP attacks deal damage */
export const PVP_ATTACK_RANGE = 5;

/** Damage outcomes based on attacker strategy vs defender strategy */
export const PVP_ENCOUNTER_MATRIX: Record<string, { attackerDmg: number; defenderDmg: number }> = {
  'attack_vs_attack':   { attackerDmg: 12, defenderDmg: 12 },
  'attack_vs_runaway':  { attackerDmg: 6,  defenderDmg: 2 },
  'attack_vs_idle':     { attackerDmg: 15, defenderDmg: 0 },
  'runaway_vs_attack':  { attackerDmg: 2,  defenderDmg: 6 },
  'runaway_vs_runaway': { attackerDmg: 0,  defenderDmg: 0 },
  'runaway_vs_idle':    { attackerDmg: 0,  defenderDmg: 0 },
  'idle_vs_attack':     { attackerDmg: 0,  defenderDmg: 15 },
  'idle_vs_runaway':    { attackerDmg: 0,  defenderDmg: 0 },
  'idle_vs_idle':       { attackerDmg: 0,  defenderDmg: 0 },
};

/** Score bonus for a PvP kill */
export const SCORE_PVP_KILL = 100;
