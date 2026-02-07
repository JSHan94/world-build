import { z } from 'zod';

// ========== Shared sub-schemas ==========

const PositionSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

// ========== Provider → Server: Action Plan (in HTTP response body) ==========

export const ExternalActionPlanSchema = z.object({
  schemaVersion: z.literal(1),
  npcId: z.string().min(1),
  planId: z.string().min(1),
  expiresAtTick: z.number().int().nonnegative(),
  interruptible: z.boolean(),
  dialogue: z.string().optional(),
  actions: z
    .array(
      z.object({
        type: z.enum(['MOVE', 'IDLE', 'ATTACK']),
        params: z.object({
          target: PositionSchema.optional(),
          duration: z.number().min(0).max(60).optional(),
        }),
      }),
    )
    .min(1)
    .max(5),
  extensions: z.record(z.string(), z.unknown()).optional(),
});

export type ExternalActionPlan = z.infer<typeof ExternalActionPlanSchema>;

// ========== Server → Provider: Snapshot Payload ==========

export interface NpcEvent {
  type: 'player_click' | 'damage_received';
  tick: number;
  playerName: string;
  playerId: string;
  details: Record<string, unknown>;
}

export interface SnapshotPayload {
  schemaVersion: 1;
  npc: { id: string; name: string; spriteId: string };
  tick: number;
  mapId: string;
  perceptionRadius: number;
  position: { x: number; y: number };
  direction: string;
  health: { current: number; max: number; deathThreshold: number };
  status: { isDead: boolean; animation: string };
  players: {
    id: string;
    name: string;
    position: { x: number; y: number };
    distance: number;
    currentStrategy: string;
  }[];
  npcs: {
    id: string;
    name: string;
    position: { x: number; y: number };
    distance: number;
  }[];
  environment: { area: string };
  recentEvents: NpcEvent[];
  extensions: Record<string, unknown>;
}
