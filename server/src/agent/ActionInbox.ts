import type { ActionPlan } from '../types.js';
import type { NPCManager } from '../NPCManager.js';

/** Minimum ticks between accepted plans per NPC */
const MIN_TICKS_BETWEEN_PLANS = 10; // 1 second at 10Hz

export interface PlanRejection {
  reason:
    | 'npc_not_found'
    | 'npc_dead'
    | 'plan_expired'
    | 'plan_not_interruptible'
    | 'rate_limited';
  details?: string;
}

/**
 * Validates and applies externally-supplied action plans to NPCs.
 * Enforces interruptibility, death checks, expiry validation,
 * and rate limiting before delegating to NPCManager.setActionPlan().
 */
export class ActionInbox {
  private npcManager: NPCManager;
  private lastAcceptedTick: Map<string, number> = new Map();

  constructor(npcManager: NPCManager) {
    this.npcManager = npcManager;
  }

  /**
   * Attempt to set an action plan on an NPC.
   * Returns null on success, or a PlanRejection on failure.
   */
  trySetPlan(
    npcId: string,
    plan: ActionPlan,
    currentTick: number,
  ): PlanRejection | null {
    const npc = this.npcManager.getNPCState(npcId);

    if (!npc) {
      return { reason: 'npc_not_found' };
    }

    if (npc.isDead) {
      return { reason: 'npc_dead' };
    }

    // Rate limiting: reject if too soon since last accepted plan
    const lastTick = this.lastAcceptedTick.get(npcId) ?? -Infinity;
    if (currentTick - lastTick < MIN_TICKS_BETWEEN_PLANS) {
      return {
        reason: 'rate_limited',
        details: `Only ${currentTick - lastTick} ticks since last plan (min ${MIN_TICKS_BETWEEN_PLANS})`,
      };
    }

    // Reject if the incoming plan is already expired
    if (plan.expiresAtTick > 0 && plan.expiresAtTick <= currentTick) {
      return {
        reason: 'plan_expired',
        details: `expiresAtTick ${plan.expiresAtTick} <= currentTick ${currentTick}`,
      };
    }

    // Protect non-interruptible current plans
    const currentPlan = npc.currentPlan;
    if (currentPlan && !currentPlan.interruptible) {
      const planStillActive = npc.planStepIndex < currentPlan.actions.length;
      const planNotExpired =
        currentPlan.expiresAtTick === 0 ||
        currentTick < currentPlan.expiresAtTick;

      if (planStillActive && planNotExpired) {
        return {
          reason: 'plan_not_interruptible',
          details: `Current plan ${currentPlan.id} is non-interruptible and still active`,
        };
      }
    }

    // All checks passed — apply the plan
    this.npcManager.setActionPlan(npcId, plan);
    this.lastAcceptedTick.set(npcId, currentTick);
    return null;
  }
}
