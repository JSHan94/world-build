import type {
  NPCConfig,
  NPCState,
  CharacterState,
  Position,
  Direction,
  ActionPlan,
  Animation,
  NPCTacticalMode,
} from './types.js';
import {
  MOVE_SPEED,
  NPC_PATROL_SPEED_MULT,
  NPC_WANDER_RANGE,
  NPC_WANDER_PAUSE_MIN,
  NPC_WANDER_PAUSE_MAX,
  WORLD_MIN,
  WORLD_MAX,
  NPC_ATTACK_DAMAGE,
  NPC_ATTACK_ANIM_LOCK,
} from './config.js';

export interface PendingNPCAttack {
  npcId: string;
  npcName: string;
  position: Position;
  damage: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function distance(a: Position, b: Position): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function directionFromDelta(dx: number): Direction {
  return dx < 0 ? 'left' : 'right';
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export class NPCManager {
  private npcs: Map<string, NPCState> = new Map();
  private currentTick = 0;
  private pendingAttacks: PendingNPCAttack[] = [];

  constructor(configs: NPCConfig[]) {
    for (const config of configs) {
      this.npcs.set(config.id, this.createNPCState(config));
    }
  }

  private createNPCState(config: NPCConfig): NPCState {
    return {
      id: config.id,
      name: config.name,
      spriteId: config.spriteId,
      position: { ...config.spawnPosition },
      direction: 'right',
      animation: 'idle',
      behavior: config.behavior,
      spawnPosition: { ...config.spawnPosition },
      targetPosition: null,
      patrolPoints: config.patrolPoints ? [...config.patrolPoints] : [],
      patrolIndex: 0,
      patrolForward: true,
      wanderPauseTimer: randomRange(NPC_WANDER_PAUSE_MIN, NPC_WANDER_PAUSE_MAX),
      moveSpeed: config.moveSpeed ?? MOVE_SPEED * NPC_PATROL_SPEED_MULT,
      currentPlan: null,
      planStepIndex: 0,
      fallbackBehavior: config.fallbackBehavior ?? 'wander',
      health: config.maxHealth ?? 100,
      maxHealth: config.maxHealth ?? 100,
      deathThreshold: config.deathThreshold ?? 0,
      isDead: false,
      animationLockTimer: 0,
    };
  }

  tick(delta: number, tickCount?: number): void {
    if (tickCount !== undefined) this.currentTick = tickCount;
    for (const npc of this.npcs.values()) {
      // Handle animation locks and death
      if (npc.animationLockTimer > 0) {
        npc.animationLockTimer = Math.max(0, npc.animationLockTimer - delta);
      }

      if (npc.isDead) {
        npc.animation = 'death';
        npc.targetPosition = null;
        continue;
      }

      if (
        npc.animationLockTimer > 0 &&
        (npc.animation === 'attack' || npc.animation === 'damaged')
      ) {
        npc.targetPosition = null;
        continue; // keep current locked animation
      }

      switch (npc.behavior) {
        case 'idle':
          this.tickIdle(npc);
          break;
        case 'patrol':
          this.tickPatrol(npc, delta);
          break;
        case 'wander':
          this.tickWander(npc, delta);
          break;
        case 'ai':
          this.tickAI(npc, delta);
          break;
      }
    }
  }

  private tickIdle(npc: NPCState): void {
    this.setAnimation(npc, 'idle');
    npc.targetPosition = null;
  }

  private tickPatrol(npc: NPCState, delta: number): void {
    if (npc.patrolPoints.length < 2) {
      this.tickIdle(npc);
      return;
    }

    // Set target to current patrol point
    if (!npc.targetPosition) {
      npc.targetPosition = npc.patrolPoints[npc.patrolIndex];
    }

    const arrived = this.moveToward(npc, npc.targetPosition, delta);

    if (arrived) {
      // Advance to next patrol point
      if (npc.patrolForward) {
        npc.patrolIndex++;
        if (npc.patrolIndex >= npc.patrolPoints.length) {
          npc.patrolIndex = npc.patrolPoints.length - 2;
          npc.patrolForward = false;
        }
      } else {
        npc.patrolIndex--;
        if (npc.patrolIndex < 0) {
          npc.patrolIndex = 1;
          npc.patrolForward = true;
        }
      }
      npc.targetPosition = npc.patrolPoints[npc.patrolIndex];
    }
  }

  private tickWander(npc: NPCState, delta: number): void {
    // If no target, wait then pick a new one
    if (!npc.targetPosition) {
      npc.wanderPauseTimer -= delta;
      this.setAnimation(npc, 'idle');

      if (npc.wanderPauseTimer <= 0) {
        // Pick random target near spawn
        npc.targetPosition = {
          x: clamp(
            npc.spawnPosition.x + randomRange(-NPC_WANDER_RANGE, NPC_WANDER_RANGE),
            WORLD_MIN + 5,
            WORLD_MAX - 5,
          ),
          y: clamp(
            npc.spawnPosition.y + randomRange(-NPC_WANDER_RANGE, NPC_WANDER_RANGE),
            WORLD_MIN + 5,
            WORLD_MAX - 5,
          ),
        };
      }
      return;
    }

    const arrived = this.moveToward(npc, npc.targetPosition, delta);
    if (arrived) {
      npc.targetPosition = null;
      npc.wanderPauseTimer = randomRange(NPC_WANDER_PAUSE_MIN, NPC_WANDER_PAUSE_MAX);
    }
  }

  private tickAI(npc: NPCState, delta: number): void {
    const plan = npc.currentPlan;

    if (!plan || npc.planStepIndex >= plan.actions.length) {
      // No active plan or plan completed — use fallback behavior
      switch (npc.fallbackBehavior) {
        case 'wander':
          this.tickWander(npc, delta);
          break;
        case 'patrol':
          this.tickPatrol(npc, delta);
          break;
        default:
          this.tickIdle(npc);
      }
      return;
    }

    // Check plan expiry
    if (plan.expiresAtTick > 0 && this.currentTick >= plan.expiresAtTick) {
      npc.currentPlan = null;
      npc.planStepIndex = 0;
      return;
    }

    const action = plan.actions[npc.planStepIndex];

    switch (action.type) {
      case 'MOVE': {
        const target = action.params.target;
        if (!target) {
          action.completed = true;
          npc.planStepIndex++;
          break;
        }
        if (!npc.targetPosition) {
          npc.targetPosition = { ...target };
        }
        const arrived = this.moveToward(npc, npc.targetPosition, delta);
        if (arrived) {
          npc.targetPosition = null;
          action.completed = true;
          npc.planStepIndex++;
        }
        break;
      }

      case 'IDLE': {
        this.setAnimation(npc, 'idle');
        npc.targetPosition = null;
        action.ticksElapsed += 1;
        if (action.ticksElapsed >= action.durationTicks) {
          action.completed = true;
          npc.planStepIndex++;
        }
        break;
      }

      case 'ATTACK': {
        // Rush toward target position to attack
        const attackTarget = action.params.target;
        if (!attackTarget) {
          action.completed = true;
          npc.planStepIndex++;
          break;
        }
        if (!npc.targetPosition) {
          npc.targetPosition = { ...attackTarget };
        }
        // Attack moves faster than normal movement (1.5x speed)
        const attackArrived = this.moveToward(
          npc,
          npc.targetPosition,
          delta * 1.5,
        );
        if (attackArrived) {
          // Play attack animation on arrival and deal damage
          npc.animation = 'attack';
          npc.animationLockTimer = NPC_ATTACK_ANIM_LOCK;
          this.pendingAttacks.push({
            npcId: npc.id,
            npcName: npc.name,
            position: { ...npc.position },
            damage: NPC_ATTACK_DAMAGE,
          });
          npc.targetPosition = null;
          action.completed = true;
          npc.planStepIndex++;
        }
        break;
      }

      default: {
        action.completed = true;
        npc.planStepIndex++;
      }
    }
  }

  /** Set an AI-generated action plan on an NPC. */
  setActionPlan(npcId: string, plan: ActionPlan): void {
    const npc = this.npcs.get(npcId);
    if (!npc) return;
    npc.currentPlan = plan;
    npc.planStepIndex = 0;
    npc.targetPosition = null; // reset any in-progress movement
  }

  /** Get a single NPC's state. */
  getNPCState(npcId: string): NPCState | undefined {
    return this.npcs.get(npcId);
  }

  /** Get all NPC states (internal). */
  getAllNPCStates(): NPCState[] {
    return Array.from(this.npcs.values());
  }

  /**
   * Move NPC toward target. Returns true if arrived.
   */
  private moveToward(
    npc: NPCState,
    target: Position,
    delta: number,
    animationOverride?: Animation,
  ): boolean {
    const dist = distance(npc.position, target);
    const step = npc.moveSpeed * delta;

    if (dist <= step) {
      npc.position.x = target.x;
      npc.position.y = target.y;
      this.setAnimation(npc, 'idle');
      return true;
    }

    const dx = target.x - npc.position.x;
    const dy = target.y - npc.position.y;
    const ratio = step / dist;

    npc.position.x += dx * ratio;
    npc.position.y += dy * ratio;
    npc.direction = directionFromDelta(dx);
    this.setAnimation(npc, animationOverride ?? 'move');

    return false;
  }

  /**
   * Force an NPC to play the attack animation (e.g., when clicked).
   * Returns the updated NPC state or undefined if not found/dead.
   */
  triggerAttack(npcId: string, attackerPosition?: Position): NPCState | undefined {
    const npc = this.npcs.get(npcId);
    if (!npc || npc.isDead) return undefined;

    if (attackerPosition) {
      npc.direction = directionFromDelta(attackerPosition.x - npc.position.x);
    }

    npc.targetPosition = null;
    npc.animation = 'attack';
    npc.animationLockTimer = 0.6; // keep attack anim for ~0.6s
    return npc;
  }

  /**
   * Apply damage to an NPC. Plays damaged/death animations as needed.
   * Returns the updated NPC state or undefined if not found.
   */
  applyDamage(npcId: string, amount: number): NPCState | undefined {
    const npc = this.npcs.get(npcId);
    if (!npc) return undefined;
    if (npc.isDead) return npc;

    const damage = Math.max(0, amount);
    npc.health = clamp(npc.health - damage, 0, npc.maxHealth);

    if (npc.health <= npc.deathThreshold) {
      npc.isDead = true;
      npc.targetPosition = null;
      npc.currentPlan = null;
      npc.planStepIndex = 0;
      npc.animationLockTimer = 0;
      npc.animation = 'death';
    } else {
      npc.targetPosition = null;
      npc.animation = 'damaged';
      npc.animationLockTimer = 2.5; // hold damaged anim long enough for client to play full sprite animation
    }

    return npc;
  }

  /** Set animation unless locked (attack/damaged) or dead. */
  private setAnimation(npc: NPCState, animation: Animation): void {
    if (npc.isDead) {
      npc.animation = 'death';
      return;
    }
    if (
      npc.animationLockTimer > 0 &&
      (npc.animation === 'attack' || npc.animation === 'damaged')
    ) {
      return;
    }
    npc.animation = animation;
  }

  /** Classify NPC's current tactical mode based on active plan and strategy. */
  getTacticalMode(npcId: string): NPCTacticalMode {
    const npc = this.npcs.get(npcId);
    if (!npc || npc.isDead) return 'stationary';

    const plan = npc.currentPlan;
    if (!plan || npc.planStepIndex >= plan.actions.length) return 'stationary';

    const currentAction = plan.actions[npc.planStepIndex];
    if (!currentAction) return 'stationary';

    // ATTACK action → aggressive
    if (currentAction.type === 'ATTACK') return 'aggressive';

    // Check strategy from plan extensions (set by demo.py)
    const strategy = (plan.extensions?.strategy as string | undefined) ?? plan.summary;

    const aggressiveStrategies = ['hunter', 'avenger', 'sentinel', 'scout', 'spinner'];
    const evasiveStrategies = ['kite', 'panic'];

    if (evasiveStrategies.some((s) => strategy?.includes(s))) return 'evasive';
    if (aggressiveStrategies.some((s) => strategy?.includes(s))) {
      // If the NPC is moving (chasing), it's aggressive
      if (currentAction.type === 'MOVE') return 'aggressive';
    }

    return 'stationary';
  }

  /** Permanently remove a dead NPC from the game. */
  removeNPC(npcId: string): void {
    this.npcs.delete(npcId);
  }

  getStates(): CharacterState[] {
    return Array.from(this.npcs.values()).map((npc) => ({
      id: npc.id,
      name: npc.name,
      spriteId: npc.spriteId,
      position: { ...npc.position },
      direction: npc.direction,
      animation: npc.animation,
      health: npc.health,
      maxHealth: npc.maxHealth,
      isDead: npc.isDead,
      tacticalMode: this.getTacticalMode(npc.id),
    }));
  }

  /** Return and clear pending NPC attack events (for GameRoom to resolve damage). */
  getPendingAttacks(): PendingNPCAttack[] {
    const attacks = this.pendingAttacks;
    this.pendingAttacks = [];
    return attacks;
  }

  /** Total number of NPCs (alive + dead, before removal). */
  get totalCount(): number {
    return this.npcs.size;
  }

  /** Check if a position collides with any NPC */
  checkCollision(pos: Position, excludeId?: string): boolean {
    for (const npc of this.npcs.values()) {
      if (npc.id === excludeId) continue;
      if (distance(pos, npc.position) < 2) return true;
    }
    return false;
  }
}
