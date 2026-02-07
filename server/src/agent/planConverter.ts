import type { ActionPlan, AgentAction } from '../types.js';
import type { ExternalActionPlan } from './externalSchemas.js';
import { TICK_RATE } from '../config.js';

/**
 * Convert an external action plan (from provider HTTP response)
 * into the internal ActionPlan format used by NPCManager.
 *
 * Computes durationTicks for each action (providers don't know tick rate).
 */
export function convertExternalPlan(
  external: ExternalActionPlan,
  currentTick: number,
): { plan: ActionPlan; dialogue: string | undefined } {
  const actions: AgentAction[] = external.actions.map((a) => {
    let durationTicks: number;

    switch (a.type) {
      case 'MOVE':
        durationTicks = 50; // ~5 seconds max for a move
        break;
      case 'IDLE':
        durationTicks = (a.params.duration ?? 5) * TICK_RATE;
        break;
      case 'ATTACK':
        durationTicks = 50; // ~5 seconds to rush at target
        break;
      default:
        durationTicks = 30;
    }

    return {
      type: a.type,
      params: {
        target: a.params.target,
        duration: a.params.duration,
      },
      durationTicks,
      ticksElapsed: 0,
      completed: false,
    };
  });

  return {
    plan: {
      id: external.planId,
      actions,
      createdAtTick: currentTick,
      expiresAtTick: external.expiresAtTick,
      interruptible: external.interruptible,
      summary: external.dialogue ?? '',
      extensions: external.extensions,
    },
    dialogue: external.dialogue,
  };
}
