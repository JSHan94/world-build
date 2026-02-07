import type { NPCConfig, GameStateSnapshot } from '../types.js';
import {
  AGENT_THINK_INTERVAL_MS,
  AGENT_THINK_INTERVAL_IDLE_MS,
  AGENT_MAX_CONCURRENT_THINKS,
  AGENT_STAGGER_OFFSET_MS,
  AGENT_PERCEPTION_RADIUS,
  PROVIDER_TIMEOUT_MS,
  SNAPSHOT_MAX_BYTES,
} from '../config.js';
import type { NPCManager } from '../NPCManager.js';
import { ActionInbox } from './ActionInbox.js';
import {
  ExternalActionPlanSchema,
  type ExternalActionPlan,
  type NpcEvent,
  type SnapshotPayload,
} from './externalSchemas.js';
import { convertExternalPlan } from './planConverter.js';
import { buildSnapshotPayload, buildAgentInput } from './perception.js';
import type { MemoryEntry } from '../types.js';

interface ProviderConfig {
  providerUrl: string;
  thinkIntervalMs: number;
  thinkIntervalIdleMs: number;
  perceptionRadius: number;
}

function distance(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Replaces AgentOrchestrator. Periodically sends snapshot payloads to
 * external AI providers and applies their action plan responses.
 *
 * Uses the synchronous communication model: POST snapshot → receive
 * action plan in HTTP response body.
 */
export class SnapshotDispatcher {
  private npcManager: NPCManager;
  private actionInbox: ActionInbox;
  private mapId: string;
  private configs: Map<string, ProviderConfig> = new Map();
  private latestGameState: GameStateSnapshot | null = null;
  private eventQueues: Map<string, NpcEvent[]> = new Map();
  private npcMemories: Map<string, MemoryEntry[]> = new Map();
  private static readonly MAX_MEMORIES_PER_NPC = 20;
  private running = false;
  private timers: Set<NodeJS.Timeout> = new Set();
  private activeRequests = 0;
  private authToken: string | undefined;
  private onDialogue:
    | ((
        npcId: string,
        thought: string,
        summary: string,
        tick: number,
      ) => void)
    | null = null;

  constructor(
    mapId: string,
    npcManager: NPCManager,
    npcConfigs: NPCConfig[],
  ) {
    this.mapId = mapId;
    this.npcManager = npcManager;
    this.actionInbox = new ActionInbox(npcManager);
    this.authToken = process.env.PROVIDER_AUTH_TOKEN;

    for (const config of npcConfigs) {
      if (config.behavior === 'ai' && config.providerUrl) {
        this.configs.set(config.id, {
          providerUrl: config.providerUrl,
          thinkIntervalMs: config.thinkIntervalMs ?? AGENT_THINK_INTERVAL_MS,
          thinkIntervalIdleMs: AGENT_THINK_INTERVAL_IDLE_MS,
          perceptionRadius: AGENT_PERCEPTION_RADIUS,
        });
        this.eventQueues.set(config.id, []);
        this.npcMemories.set(config.id, []);
      }
    }
  }

  /**
   * Called every tick from GameRoom.tick(). MUST NOT BLOCK.
   * Captures the latest game state snapshot.
   */
  onTick(gameState: GameStateSnapshot): void {
    this.latestGameState = gameState;
  }

  /**
   * Queue an event for inclusion in the next snapshot to a provider.
   */
  queueEvent(npcId: string, event: NpcEvent): void {
    const queue = this.eventQueues.get(npcId);
    if (queue) {
      queue.push(event);
      // Prevent unbounded growth
      if (queue.length > 20) queue.shift();
    }
  }

  /**
   * Start periodic snapshot dispatch loops for all configured AI NPCs.
   * Uses staggered start to avoid thundering herd.
   */
  start(): void {
    if (this.running) return;
    this.running = true;

    const npcIds = Array.from(this.configs.keys());
    npcIds.forEach((npcId, index) => {
      const delay = index * AGENT_STAGGER_OFFSET_MS;
      this.scheduleTimer(() => this.dispatchLoop(npcId), delay);
    });

    console.log(
      `[SnapshotDispatcher] Started with ${npcIds.length} AI NPCs`,
    );
  }

  /**
   * Stop all dispatch loops. Called when room is destroyed.
   */
  stop(): void {
    this.running = false;
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
    console.log('[SnapshotDispatcher] Stopped');
  }

  /** Set callback for NPC dialogue events. */
  setDialogueCallback(
    cb: (
      npcId: string,
      thought: string,
      summary: string,
      tick: number,
    ) => void,
  ): void {
    this.onDialogue = cb;
  }

  /** Number of configured AI NPCs. */
  get providerCount(): number {
    return this.configs.size;
  }

  // ---- Internal ----

  private async dispatchLoop(npcId: string): Promise<void> {
    if (!this.running) return;

    const config = this.configs.get(npcId);
    if (!config || !this.latestGameState) {
      this.scheduleTimer(
        () => this.dispatchLoop(npcId),
        config?.thinkIntervalMs ?? AGENT_THINK_INTERVAL_MS,
      );
      return;
    }

    // Concurrency limit
    if (this.activeRequests >= AGENT_MAX_CONCURRENT_THINKS) {
      this.scheduleTimer(() => this.dispatchLoop(npcId), 200);
      return;
    }

    this.activeRequests++;
    const startTime = Date.now();

    try {
      const npcState = this.npcManager.getNPCState(npcId);
      if (!npcState || npcState.isDead) {
        return;
      }

      // Drain event queue
      const events = this.eventQueues.get(npcId) ?? [];
      const eventsCopy = [...events];
      events.length = 0;

      // Build snapshot payload (v1 SnapshotPayload for backward compat)
      const snapshot = buildSnapshotPayload(
        npcState,
        this.latestGameState,
        this.mapId,
        config.perceptionRadius,
        eventsCopy,
      );

      // Also build AgentInput (v2) and attach as extension for providers that support it
      const memories = this.npcMemories.get(npcId) ?? [];
      const agentInput = buildAgentInput(
        npcState,
        this.latestGameState,
        config.perceptionRadius,
        eventsCopy,
        memories,
      );
      snapshot.extensions = {
        ...snapshot.extensions,
        agentInput,
      };

      // POST to provider and get action plan in response
      const response = await this.postSnapshot(config, snapshot);

      if (response) {
        const tick = this.latestGameState?.tick ?? 0;
        const { plan, dialogue } = convertExternalPlan(response, tick);

        // Store new memory if provider returned one
        const newMemory = (response.extensions as Record<string, unknown> | undefined)?.newMemory;
        if (typeof newMemory === 'string' && newMemory.length > 0) {
          this.addMemory(npcId, {
            content: newMemory,
            type: 'observation',
            importance: 5,
            tick,
            createdAt: Date.now(),
          });
        }

        const rejection = this.actionInbox.trySetPlan(npcId, plan, tick);

        if (rejection) {
          console.warn(
            `[SnapshotDispatcher] Plan rejected for ${npcId}: ${rejection.reason}`,
            rejection.details ?? '',
          );
        } else {
          console.log(
            `[SnapshotDispatcher] Plan applied for ${npcId}: ${plan.summary || '(no dialogue)'}`,
          );
          if (dialogue && this.onDialogue) {
            this.onDialogue(npcId, dialogue, dialogue, tick);
          }
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error(
        `[SnapshotDispatcher] Dispatch failed for ${npcId}: ${msg}`,
      );
      // Fallback: NPCManager.tickAI() automatically uses fallbackBehavior
      // when currentPlan is null, so no explicit fallback needed here.
    } finally {
      this.activeRequests--;

      const elapsed = Date.now() - startTime;
      const interval = this.getAdaptiveInterval(npcId, config, elapsed);

      if (this.running) {
        this.scheduleTimer(() => this.dispatchLoop(npcId), interval);
      }
    }
  }

  private scheduleTimer(fn: () => void, delay: number): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      fn();
    }, delay);
    this.timers.add(timer);
  }

  private getAdaptiveInterval(
    npcId: string,
    config: ProviderConfig,
    requestDuration: number,
  ): number {
    if (!this.latestGameState) return config.thinkIntervalIdleMs;

    const npcState = this.npcManager.getNPCState(npcId);
    if (!npcState) return config.thinkIntervalIdleMs;

    // Think faster when players are nearby
    const hasNearbyPlayers = this.latestGameState.players.some(
      (p) =>
        distance(p.position, npcState.position) <= config.perceptionRadius,
    );

    const baseInterval = hasNearbyPlayers
      ? config.thinkIntervalMs
      : config.thinkIntervalIdleMs;

    // At minimum, wait 2x the request duration to avoid overloading
    return Math.max(baseInterval, requestDuration * 2);
  }

  /** Store a memory entry for an NPC (capped at MAX_MEMORIES_PER_NPC). */
  private addMemory(npcId: string, entry: MemoryEntry): void {
    let memories = this.npcMemories.get(npcId);
    if (!memories) {
      memories = [];
      this.npcMemories.set(npcId, memories);
    }
    memories.push(entry);
    if (memories.length > SnapshotDispatcher.MAX_MEMORIES_PER_NPC) {
      memories.shift();
    }
  }

  private async postSnapshot(
    config: ProviderConfig,
    snapshot: SnapshotPayload,
  ): Promise<ExternalActionPlan | null> {
    const controller = new AbortController();
    const timeoutHandle = setTimeout(
      () => controller.abort(),
      PROVIDER_TIMEOUT_MS,
    );

    try {
      const jsonBody = JSON.stringify(snapshot);

      // Payload size check
      if (jsonBody.length > SNAPSHOT_MAX_BYTES) {
        console.warn(
          `[SnapshotDispatcher] Snapshot payload too large (${jsonBody.length} bytes > ${SNAPSHOT_MAX_BYTES})`,
        );
        return null;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (this.authToken) {
        headers['Authorization'] = `Bearer ${this.authToken}`;
      }

      const res = await fetch(config.providerUrl, {
        method: 'POST',
        headers,
        body: jsonBody,
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Provider returned ${res.status}: ${await res.text()}`);
      }

      // Check response size
      const contentLength = res.headers.get('content-length');
      if (contentLength && parseInt(contentLength, 10) > SNAPSHOT_MAX_BYTES) {
        console.warn(
          `[SnapshotDispatcher] Response too large (${contentLength} bytes)`,
        );
        return null;
      }

      let body: unknown;
      try {
        body = await res.json();
      } catch {
        throw new Error(
          `Provider returned non-JSON response (content-type: ${res.headers.get('content-type')})`,
        );
      }

      const result = ExternalActionPlanSchema.safeParse(body);
      if (!result.success) {
        console.warn(
          `[SnapshotDispatcher] Invalid action plan from provider:`,
          result.error.issues,
        );
        return null;
      }
      return result.data;
    } finally {
      clearTimeout(timeoutHandle);
    }
  }
}
