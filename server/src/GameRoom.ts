import type { Socket } from 'socket.io';
import type {
  PlayerState,
  CharacterState,
  WorldSnapshot,
  LeaderboardEntry,
  JoinRoomPayload,
  MoveIntentPayload,
  NPCDialoguePayload,
  PlayerDamagePayload,
  PlayerDeathPayload,
  PlayerStrategyPayload,
  PlayerStrategy,
  Position,
  Direction,
  NPCConfig,
  ServerToClientEvents,
  ClientToServerEvents,
  NPCClickPayload,
  NPCDamagePayload,
  GameEventPayload,
} from './types.js';
import { NPCManager } from './NPCManager.js';
import { SnapshotDispatcher } from './agent/SnapshotDispatcher.js';
import {
  MOVE_SPEED,
  COLLISION_RADIUS,
  WORLD_MIN,
  WORLD_MAX,
  NPC_ATTACK_RANGE,
  PLAYER_MAX_HEALTH,
  PLAYER_MAX_ENERGY,
  ENERGY_COST_ATTACK,
  ENERGY_COST_RUNAWAY_PER_TICK,
  ENERGY_REGEN_PASSIVE,
  ENERGY_REGEN_IDLE_BONUS,
  ENERGY_LOW_THRESHOLD,
  ENERGY_DEPLETION_LOCKOUT_TICKS,
  ENCOUNTER_MATRIX,
  ESCALATION_PHASES,
  NPC_VS_NPC_DAMAGE,
  SCORE_PER_TICK,
  SCORE_COUNTERPLAY_BONUS,
  SCORE_VARIETY_WINDOW_TICKS,
  SCORE_ESCALATION_MULT,
  SCORE_NPC_KILL,
  SCORE_PVP_KILL,
  PVP_ATTACK_RANGE,
  PVP_ENCOUNTER_MATRIX,
  TICK_RATE,
} from './config.js';
import type { EscalationPhase } from './config.js';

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

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export class GameRoom {
  readonly id: string;
  private players: Map<string, PlayerState> = new Map();
  private npcManager: NPCManager;
  private snapshotDispatcher: SnapshotDispatcher;
  private tickCount = 0;
  private playerDamageEvents: PlayerDamagePayload[] = [];
  private playerDeathEvents: PlayerDeathPayload[] = [];
  private gameEvents: GameEventPayload[] = [];

  constructor(worldMapId: string, npcConfigs: NPCConfig[]) {
    this.id = `world:${worldMapId}`;
    this.npcManager = new NPCManager(npcConfigs);
    this.snapshotDispatcher = new SnapshotDispatcher(
      this.id,
      this.npcManager,
      npcConfigs,
    );
  }

  join(socket: TypedSocket, payload: JoinRoomPayload): void {
    const player: PlayerState = {
      socketId: socket.id,
      id: payload.userId,
      name: payload.name,
      spriteId: payload.spriteId,
      position: {
        x: clamp(payload.position.x, WORLD_MIN, WORLD_MAX),
        y: clamp(payload.position.y, WORLD_MIN, WORLD_MAX),
      },
      direction: 'right',
      animation: 'idle',
      targetPosition: null,
      health: PLAYER_MAX_HEALTH,
      maxHealth: PLAYER_MAX_HEALTH,
      isDead: false,
      // Game theory fields
      currentStrategy: 'idle',
      energy: PLAYER_MAX_ENERGY,
      maxEnergy: PLAYER_MAX_ENERGY,
      energyLockoutTimer: 0,
      score: 0,
      survivalStartTick: this.tickCount,
      strategyHistory: [],
      // Player stats from items
      stats: payload.stats ?? { str: 0, agi: 0, int: 0, luk: 0 },
      // Quest tracking accumulators
      questTracking: {
        npcKills: 0,
        pvpKills: 0,
        damageDealt: 0,
        counterPlays: 0,
        strategySwitches: 0,
        uniqueStrategiesUsed: new Set(['idle']),
        lastReportedPhase: 0,
        lastReportedScore: 0,
      },
    };

    this.players.set(socket.id, player);
    socket.join(this.id);

    socket.emit('room:joined', {
      roomId: this.id,
      playerCount: this.players.size,
    });

    console.log(`[${this.id}] Player ${payload.name} joined (${this.players.size} players)`);
  }

  leave(socketId: string): void {
    const player = this.players.get(socketId);
    if (player) {
      console.log(`[${this.id}] Player ${player.name} left (${this.players.size - 1} players)`);
      this.players.delete(socketId);
    }
  }

  handleMove(socketId: string, payload: MoveIntentPayload): void {
    const player = this.players.get(socketId);
    if (!player) return;

    player.targetPosition = {
      x: clamp(payload.position.x, WORLD_MIN, WORLD_MAX),
      y: clamp(payload.position.y, WORLD_MIN, WORLD_MAX),
    };
  }

  handleStrategy(socketId: string, payload: PlayerStrategyPayload): void {
    const player = this.players.get(socketId);
    if (!player) return;
    const validStrategies: PlayerStrategy[] = ['attack', 'runaway', 'idle'];
    if (!validStrategies.includes(payload.strategy)) return;

    const previousStrategy = player.currentStrategy;
    player.currentStrategy = payload.strategy;

    // Record in strategy history
    player.strategyHistory.push({
      strategy: payload.strategy,
      tick: this.tickCount,
    });
    // Trim old history (keep last 30 seconds)
    const cutoff = this.tickCount - SCORE_VARIETY_WINDOW_TICKS;
    player.strategyHistory = player.strategyHistory.filter((h) => h.tick >= cutoff);

    // Quest tracking: strategy switch
    if (previousStrategy !== payload.strategy) {
      player.questTracking.strategySwitches++;
      this.gameEvents.push({
        playerId: player.id,
        type: 'strategy_switch',
        value: player.questTracking.strategySwitches,
      });

      // Track unique strategies used this session
      player.questTracking.uniqueStrategiesUsed.add(payload.strategy);
      if (player.questTracking.uniqueStrategiesUsed.size >= 3) {
        this.gameEvents.push({
          playerId: player.id,
          type: 'strategy_variety',
          value: player.questTracking.uniqueStrategiesUsed.size,
        });
      }
    }
  }

  handleNPCClick(socketId: string, payload: NPCClickPayload): void {
    const player = this.players.get(socketId);
    const npc = this.npcManager.triggerAttack(payload.npcId, player?.position);
    if (!npc) return;

    this.snapshotDispatcher.queueEvent(payload.npcId, {
      type: 'player_click',
      tick: this.tickCount,
      playerName: player?.name ?? '알 수 없는 플레이어',
      playerId: player?.id ?? 'unknown',
      details: {},
    });
  }

  handleNPCDamage(socketId: string, payload: NPCDamagePayload): void {
    const player = this.players.get(socketId);
    if (!player || player.isDead) return;

    // Server-side damage calculation using encounter matrix (ignore client amount)
    const npcTacticalMode = this.npcManager.getTacticalMode(payload.npcId);
    const matrixKey = `${player.currentStrategy}_vs_${npcTacticalMode}`;
    const outcome = ENCOUNTER_MATRIX[matrixKey] ?? { playerDmg: 0, npcDmg: 10 };

    // Apply escalation damage bonus to player damage received
    const phase = this.getEscalationPhase();

    // Deduct energy for attack
    if (player.currentStrategy === 'attack') {
      if (player.energy < ENERGY_COST_ATTACK || player.energyLockoutTimer > 0) {
        return; // not enough energy, attack rejected
      }
      player.energy -= ENERGY_COST_ATTACK;
      if (player.energy <= 0) {
        player.energy = 0;
        player.energyLockoutTimer = ENERGY_DEPLETION_LOCKOUT_TICKS;
        player.currentStrategy = 'idle';
      }
    }

    // Apply low energy penalty + STR bonus to NPC damage
    let npcDmg = outcome.npcDmg;
    // STR bonus: +1 damage per 2 STR
    npcDmg += Math.floor(player.stats.str / 2);
    if (player.energy < ENERGY_LOW_THRESHOLD) {
      npcDmg = Math.floor(npcDmg / 2);
    }

    // Apply NPC damage
    const npc = this.npcManager.applyDamage(payload.npcId, npcDmg);

    // Track damage dealt for quests
    if (npcDmg > 0) {
      player.questTracking.damageDealt += npcDmg;
      this.gameEvents.push({
        playerId: player.id,
        type: 'damage_dealt',
        value: player.questTracking.damageDealt,
      });
    }

    // Remove permanently dead NPCs + award kill score
    if (npc && npc.isDead) {
      // LUK bonus: +10% score per LUK point for NPC kills
      const lukBonus = Math.floor(SCORE_NPC_KILL * player.stats.luk * 0.1);
      player.score += SCORE_NPC_KILL + lukBonus;
      this.npcManager.removeNPC(payload.npcId);

      // Quest tracking: NPC kill
      player.questTracking.npcKills++;
      this.gameEvents.push({
        playerId: player.id,
        type: 'npc_kill',
        value: player.questTracking.npcKills,
      });
    }

    // Apply player damage from matrix
    const playerDmg = outcome.playerDmg + phase.dmgBonus;
    if (playerDmg > 0) {
      const hp = player.health ?? PLAYER_MAX_HEALTH;
      player.health = Math.max(0, hp - playerDmg);
      if (player.health <= 0) {
        this.handlePlayerDeath(player);
      }
      this.playerDamageEvents.push({
        playerId: player.id,
        damage: playerDmg,
        attackerId: payload.npcId,
        attackerName: npc?.name ?? 'NPC',
      });
    }

    // Counter-play bonus: if npcDmg > 0 and playerDmg === 0
    if (outcome.npcDmg > 0 && outcome.playerDmg === 0) {
      player.score += SCORE_COUNTERPLAY_BONUS;

      // Quest tracking: counter-play
      player.questTracking.counterPlays++;
      this.gameEvents.push({
        playerId: player.id,
        type: 'counter_play',
        value: player.questTracking.counterPlays,
      });
    }

    if (npc) {
      this.snapshotDispatcher.queueEvent(payload.npcId, {
        type: 'damage_received',
        tick: this.tickCount,
        playerName: player?.name ?? '알 수 없는 플레이어',
        playerId: player?.id ?? 'unknown',
        details: { amount: npcDmg },
      });
    }
  }

  tick(delta: number): void {
    this.tickCount++;
    const phase = this.getEscalationPhase();

    // --- Energy tick for all players ---
    for (const player of this.players.values()) {
      if (player.isDead) continue;

      // Energy lockout
      if (player.energyLockoutTimer > 0) {
        player.energyLockoutTimer--;
        player.currentStrategy = 'idle'; // forced idle during lockout
      }

      // Runaway energy cost (per tick) - INT reduces runaway cost by 5% per point
      if (player.currentStrategy === 'runaway' && player.energyLockoutTimer <= 0) {
        const intReduction = 1 - Math.min(0.5, player.stats.int * 0.05);
        player.energy -= ENERGY_COST_RUNAWAY_PER_TICK * intReduction;
        if (player.energy <= 0) {
          player.energy = 0;
          player.energyLockoutTimer = ENERGY_DEPLETION_LOCKOUT_TICKS;
          player.currentStrategy = 'idle';
        }
      }

      // Energy regen - INT boosts passive regen by 5% per point
      const intRegenBonus = 1 + player.stats.int * 0.05;
      player.energy += ENERGY_REGEN_PASSIVE * intRegenBonus;
      if (player.currentStrategy === 'idle') {
        player.energy += ENERGY_REGEN_IDLE_BONUS * intRegenBonus;
      }
      player.energy = Math.min(player.energy, player.maxEnergy);

      // Score tick - LUK adds bonus score per tick
      const varietyMult = this.getStrategyVarietyMultiplier(player);
      const phaseMult = SCORE_ESCALATION_MULT[phase.name] ?? 1;
      const lukScoreBonus = 1 + player.stats.luk * 0.02;
      player.score += SCORE_PER_TICK * varietyMult * phaseMult * lukScoreBonus;

      // --- Quest event: survival_time (every 10 seconds) ---
      const survivalTimeSec = Math.floor((this.tickCount - player.survivalStartTick) / TICK_RATE);
      if (survivalTimeSec > 0 && survivalTimeSec % 10 === 0 && (this.tickCount - player.survivalStartTick) % TICK_RATE === 0) {
        this.gameEvents.push({
          playerId: player.id,
          type: 'survival_time',
          value: survivalTimeSec,
        });
      }

      // --- Quest event: phase_reached ---
      const phaseIndex = ESCALATION_PHASES.findIndex((p) => p.name === phase.name) + 1;
      if (phaseIndex > player.questTracking.lastReportedPhase) {
        player.questTracking.lastReportedPhase = phaseIndex;
        this.gameEvents.push({
          playerId: player.id,
          type: 'phase_reached',
          value: phaseIndex,
        });
      }

      // --- Quest event: score_reached (every 50 points) ---
      const scoreFloor = Math.floor(player.score / 50) * 50;
      if (scoreFloor > player.questTracking.lastReportedScore && scoreFloor > 0) {
        player.questTracking.lastReportedScore = scoreFloor;
        this.gameEvents.push({
          playerId: player.id,
          type: 'score_reached',
          value: Math.round(player.score),
        });
      }
    }

    // Update player positions
    for (const player of this.players.values()) {
      this.tickPlayer(player, delta);
    }

    // Update NPC positions
    this.npcManager.tick(delta, this.tickCount);

    // Resolve NPC attacks on nearby players AND other NPCs
    const pendingAttacks = this.npcManager.getPendingAttacks();
    for (const attack of pendingAttacks) {
      // Damage to players (use encounter matrix)
      for (const player of this.players.values()) {
        if (player.isDead) continue;
        if (distance(attack.position, player.position) < NPC_ATTACK_RANGE) {
          const npcTacticalMode = this.npcManager.getTacticalMode(attack.npcId);
          const matrixKey = `${player.currentStrategy}_vs_${npcTacticalMode}`;
          const outcome = ENCOUNTER_MATRIX[matrixKey] ?? { playerDmg: 15, npcDmg: 0 };
          const playerDmg = outcome.playerDmg + phase.dmgBonus;

          if (playerDmg > 0) {
            const hp = player.health ?? PLAYER_MAX_HEALTH;
            player.health = Math.max(0, hp - playerDmg);
            if (player.health <= 0) {
              this.handlePlayerDeath(player);
            }
            this.playerDamageEvents.push({
              playerId: player.id,
              damage: playerDmg,
              attackerId: attack.npcId,
              attackerName: attack.npcName,
            });
          }
        }
      }

      // Damage to other NPCs (flat damage, phase 1)
      for (const targetNpc of this.npcManager.getAllNPCStates()) {
        if (targetNpc.id === attack.npcId) continue; // don't damage self
        if (targetNpc.isDead) continue;
        if (distance(attack.position, targetNpc.position) < NPC_ATTACK_RANGE) {
          const damaged = this.npcManager.applyDamage(targetNpc.id, NPC_VS_NPC_DAMAGE);
          if (damaged && damaged.isDead) {
            this.npcManager.removeNPC(targetNpc.id);
          }
        }
      }
    }

    // Resolve PvP combat between nearby players
    this.resolvePvPCombat(phase);

    // Feed game state to snapshot dispatcher (non-blocking, shallow copy positions)
    this.snapshotDispatcher.onTick({
      players: Array.from(this.players.values()).map((p) => ({
        ...p,
        position: { ...p.position },
        targetPosition: p.targetPosition ? { ...p.targetPosition } : null,
      })),
      npcs: this.npcManager.getAllNPCStates().map((n) => ({
        ...n,
        position: { ...n.position },
      })),
      tick: this.tickCount,
      aggroBias: phase.aggroBias,
    });
  }

  /** Start snapshot dispatch loops for AI NPCs. */
  start(): void {
    this.snapshotDispatcher.start();
  }

  /** Stop snapshot dispatch loops. */
  stop(): void {
    this.snapshotDispatcher.stop();
  }

  /** Wire NPC dialogue events to an external emitter (e.g., Socket.io). */
  setBroadcaster(emit: (event: string, payload: NPCDialoguePayload) => void): void {
    this.snapshotDispatcher.setDialogueCallback((npcId, thought, summary, tick) => {
      emit('npc:dialogue', { npcId, thought, summary, tick });
    });
  }

  private resolvePvPCombat(phase: EscalationPhase): void {
    const playersArr = Array.from(this.players.values()).filter((p) => !p.isDead);
    const processed = new Set<string>();

    for (let i = 0; i < playersArr.length; i++) {
      for (let j = i + 1; j < playersArr.length; j++) {
        const a = playersArr[i];
        const b = playersArr[j];

        // Skip if already processed or too far apart
        if (distance(a.position, b.position) >= PVP_ATTACK_RANGE) continue;

        // At least one must be attacking for combat to occur
        if (a.currentStrategy !== 'attack' && b.currentStrategy !== 'attack') continue;

        const pairKey = `${a.socketId}:${b.socketId}`;
        if (processed.has(pairKey)) continue;
        processed.add(pairKey);

        const matrixKey = `${a.currentStrategy}_vs_${b.currentStrategy}`;
        const outcome = PVP_ENCOUNTER_MATRIX[matrixKey] ?? { attackerDmg: 0, defenderDmg: 0 };

        // Apply escalation damage bonus
        const aDmg = outcome.defenderDmg + phase.dmgBonus; // damage A receives
        const bDmg = outcome.attackerDmg + phase.dmgBonus; // damage B receives

        // Deduct energy for attackers
        if (a.currentStrategy === 'attack') {
          if (a.energy < ENERGY_COST_ATTACK || a.energyLockoutTimer > 0) continue;
          a.energy -= ENERGY_COST_ATTACK;
          if (a.energy <= 0) {
            a.energy = 0;
            a.energyLockoutTimer = ENERGY_DEPLETION_LOCKOUT_TICKS;
            a.currentStrategy = 'idle';
          }
        }
        if (b.currentStrategy === 'attack') {
          if (b.energy < ENERGY_COST_ATTACK || b.energyLockoutTimer > 0) continue;
          b.energy -= ENERGY_COST_ATTACK;
          if (b.energy <= 0) {
            b.energy = 0;
            b.energyLockoutTimer = ENERGY_DEPLETION_LOCKOUT_TICKS;
            b.currentStrategy = 'idle';
          }
        }

        // Apply damage to player A
        if (aDmg > 0) {
          a.health = Math.max(0, (a.health ?? PLAYER_MAX_HEALTH) - aDmg);
          this.playerDamageEvents.push({
            playerId: a.id,
            damage: aDmg,
            attackerId: b.id,
            attackerName: b.name,
          });
          if (a.health <= 0 && !a.isDead) {
            this.handlePlayerDeath(a);
            b.questTracking.pvpKills++;
            b.score += SCORE_PVP_KILL;
            this.gameEvents.push({
              playerId: b.id,
              type: 'pvp_kill',
              value: b.questTracking.pvpKills,
            });
          }
        }

        // Apply damage to player B
        if (bDmg > 0) {
          b.health = Math.max(0, (b.health ?? PLAYER_MAX_HEALTH) - bDmg);
          this.playerDamageEvents.push({
            playerId: b.id,
            damage: bDmg,
            attackerId: a.id,
            attackerName: a.name,
          });
          if (b.health <= 0 && !b.isDead) {
            this.handlePlayerDeath(b);
            a.questTracking.pvpKills++;
            a.score += SCORE_PVP_KILL;
            this.gameEvents.push({
              playerId: a.id,
              type: 'pvp_kill',
              value: a.questTracking.pvpKills,
            });
          }
        }
      }
    }
  }

  private handlePlayerDeath(player: PlayerState): void {
    if (player.isDead) return; // Idempotency guard — prevent duplicate death handling
    player.isDead = true;
    player.animation = 'death';

    const phase = this.getEscalationPhase();
    const survivalTime = (this.tickCount - player.survivalStartTick) / TICK_RATE;

    this.playerDeathEvents.push({
      playerId: player.id,
      finalScore: Math.round(player.score),
      survivalTime: Math.round(survivalTime * 10) / 10,
      phase: phase.name,
    });

    // Instant respawn: reset all stats
    setTimeout(() => {
      player.health = PLAYER_MAX_HEALTH;
      player.maxHealth = PLAYER_MAX_HEALTH;
      player.isDead = false;
      player.animation = 'idle';
      player.energy = PLAYER_MAX_ENERGY;
      player.maxEnergy = PLAYER_MAX_ENERGY;
      player.energyLockoutTimer = 0;
      player.score = Math.floor(player.score * 0.5);
      player.survivalStartTick = this.tickCount;
      player.strategyHistory = [];
      player.currentStrategy = 'idle';
      // Partial reset: keep 50% of key quest tracking, reset the rest
      player.questTracking = {
        npcKills: Math.floor(player.questTracking.npcKills * 0.5),
        pvpKills: 0,
        damageDealt: Math.floor(player.questTracking.damageDealt * 0.5),
        counterPlays: 0,
        strategySwitches: 0,
        uniqueStrategiesUsed: new Set(['idle']),
        lastReportedPhase: 0,
        lastReportedScore: Math.floor(player.score),
      };
      // Respawn at random position
      player.position = {
        x: 10 + Math.random() * 80,
        y: 10 + Math.random() * 80,
      };
      player.targetPosition = null;
    }, 100); // tiny delay so death event reaches client first
  }

  private getEscalationPhase(): EscalationPhase {
    for (let i = ESCALATION_PHASES.length - 1; i >= 0; i--) {
      if (this.tickCount >= ESCALATION_PHASES[i].startTick) {
        return ESCALATION_PHASES[i];
      }
    }
    return ESCALATION_PHASES[0];
  }

  private getStrategyVarietyMultiplier(player: PlayerState): number {
    const cutoff = this.tickCount - SCORE_VARIETY_WINDOW_TICKS;
    const recent = player.strategyHistory.filter((h) => h.tick >= cutoff);
    const uniqueStrategies = new Set(recent.map((h) => h.strategy));
    const count = uniqueStrategies.size;
    if (count >= 3) return 2;
    if (count >= 2) return 1.5;
    return 1;
  }

  /** Get the current escalation phase (for external use, e.g. perception). */
  getEscalationPhasePublic(): EscalationPhase {
    return this.getEscalationPhase();
  }

  private tickPlayer(player: PlayerState, delta: number): void {
    if (player.isDead) return;

    if (!player.targetPosition) {
      player.animation = 'idle';
      return;
    }

    const target = player.targetPosition;
    const dist = distance(player.position, target);
    // AGI bonus: +3% move speed per AGI point
    const agiSpeedMult = 1 + player.stats.agi * 0.03;
    const step = MOVE_SPEED * delta * agiSpeedMult;

    if (dist <= step) {
      // Arrived at target
      player.position.x = target.x;
      player.position.y = target.y;
      player.targetPosition = null;
      player.animation = 'idle';
      return;
    }

    // Move toward target
    const dx = target.x - player.position.x;
    const dy = target.y - player.position.y;
    const ratio = step / dist;

    const newX = player.position.x + dx * ratio;
    const newY = player.position.y + dy * ratio;

    // Basic collision check with other players
    let blocked = false;
    for (const other of this.players.values()) {
      if (other.socketId === player.socketId) continue;
      if (distance({ x: newX, y: newY }, other.position) < COLLISION_RADIUS) {
        blocked = true;
        break;
      }
    }

    // Collision check with NPCs
    if (!blocked) {
      blocked = this.npcManager.checkCollision({ x: newX, y: newY });
    }

    if (!blocked) {
      player.position.x = newX;
      player.position.y = newY;
      player.direction = directionFromDelta(dx);
      player.animation = 'move';
    } else {
      // Stop at collision
      player.targetPosition = null;
      player.animation = 'idle';
    }
  }

  getSnapshot(): WorldSnapshot {
    const phase = this.getEscalationPhase();

    const players: CharacterState[] = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      spriteId: p.spriteId,
      position: { ...p.position },
      direction: p.direction,
      animation: p.animation,
      health: p.health,
      maxHealth: p.maxHealth,
      isDead: p.isDead,
      energy: Math.round(p.energy),
      maxEnergy: p.maxEnergy,
      score: Math.round(p.score),
    }));

    const leaderboard: LeaderboardEntry[] = Array.from(this.players.values())
      .map((p) => ({
        playerId: p.id,
        playerName: p.name,
        score: Math.round(p.score),
        npcKills: p.questTracking.npcKills,
        pvpKills: p.questTracking.pvpKills,
        isAlive: !p.isDead,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    return {
      tick: this.tickCount,
      timestamp: Date.now(),
      players,
      npcs: this.npcManager.getStates(),
      escalationPhase: phase.name,
      totalAgents: this.npcManager.totalCount,
      leaderboard,
    };
  }

  /** Return and clear player damage events for broadcasting. */
  getPlayerDamageEvents(): PlayerDamagePayload[] {
    const events = this.playerDamageEvents;
    this.playerDamageEvents = [];
    return events;
  }

  /** Return and clear player death events for broadcasting. */
  getPlayerDeathEvents(): PlayerDeathPayload[] {
    const events = this.playerDeathEvents;
    this.playerDeathEvents = [];
    return events;
  }

  /** Return and clear game events for quest tracking. */
  getGameEvents(): GameEventPayload[] {
    const events = this.gameEvents;
    this.gameEvents = [];
    return events;
  }

  get playerCount(): number {
    return this.players.size;
  }

  get isEmpty(): boolean {
    return this.players.size === 0;
  }

  hasPlayer(socketId: string): boolean {
    return this.players.has(socketId);
  }
}
