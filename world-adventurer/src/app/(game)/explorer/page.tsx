'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { FloatingNav } from '@/components/FloatingNav';
import { ShopModal, QuestsModal, ProfileModal } from '@/components/modals';
import { GameInfo } from '@/components/GameInfo';
import { MinimapOverlay } from '@/components/MinimapOverlay';
import { PlayerPanel } from '@/components/PlayerPanel';
import { SpriteCharacter } from '@/components/SpriteCharacter';
import { OtherCharacters } from '@/components/OtherCharacters';
import { TileMapCanvas } from '@/components/TileMap';
import { StrategyPanel } from '@/components/StrategyPanel';
import { Leaderboard } from '@/components/Leaderboard';
import { HeartHealth } from '@/components/HeartHealth';
import { DamageNumberLayer, type DamageNumberEntry } from '@/components/DamageNumber';
import { PLAYER_CONFIG } from '@/config/sprites';
import { useCharacterMovement } from '@/hooks/useCharacterMovement';
import { useCameraFollow } from '@/hooks/useCameraFollow';
import { useWorldMap } from '@/hooks/useWorldMap';
import { useGameSocket } from '@/hooks/useGameSocket';
import { useRenderLoop } from '@/hooks/useRenderLoop';
import { useStrategy } from '@/hooks/useStrategy';
import { useGameData } from '@/contexts/GameDataContext';
import type { PlayerDamagePayload, PlayerDeathPayload } from '@/types/multiplayer';
import styles from './page.module.css';

const ATTACK_ANIM_DURATION_MS = 1500;
const MOVE_DURATION_MS = 800;

export default function ExplorerPage() {
  const [isNavVisible, setIsNavVisible] = useState(false);
  const [openModal, setOpenModal] = useState<'shop' | 'quests' | 'profile' | null>(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [playerAttacking, setPlayerAttacking] = useState(false);
  const [attackSeq, setAttackSeq] = useState(0);
  const attackTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Damage numbers floating in world space
  const [damageNumbers, setDamageNumbers] = useState<DamageNumberEntry[]>([]);
  const damageIdRef = useRef(0);

  // Player health (synced from server snapshots)
  const [playerHealth, setPlayerHealth] = useState(100);
  const [playerMaxHealth] = useState(100);

  // Energy system (synced from server snapshots)
  const [playerEnergy, setPlayerEnergy] = useState(100);
  const [playerMaxEnergy] = useState(100);
  const [energyLocked, setEnergyLocked] = useState(false);

  // Death overlay
  const [deathInfo, setDeathInfo] = useState<PlayerDeathPayload | null>(null);
  const [showRespawnOverlay, setShowRespawnOverlay] = useState(false);
  const [pendingRespawn, setPendingRespawn] = useState(false);
  const [spectating, setSpectating] = useState(false);

  // Play time tracking
  const [sessionStartTime] = useState(Date.now());
  const [currentTime, setCurrentTime] = useState(Date.now());

  /** Spawn a floating damage number at world-% coordinates */
  const addDamageNumber = useCallback((x: number, y: number, amount: number, isHeal?: boolean) => {
    const id = ++damageIdRef.current;
    setDamageNumbers((prev) => [...prev, { id, x, y, amount, isHeal }]);
    // Remove after animation completes (800ms CSS animation)
    setTimeout(() => {
      setDamageNumbers((prev) => prev.filter((d) => d.id !== id));
    }, 850);
  }, []);

  // User data for multiplayer identity
  const { user } = useGameData();

  // Dev mode: allow playing without Worldcoin auth
  const isDev = process.env.NODE_ENV === 'development';
  const effectiveUserId = user?.id ?? (isDev ? 'dev-player-1' : null);
  const effectiveName = user?.name ?? (isDev ? 'Dev Player' : 'Player');

  // World map based on GPS location
  const { tileConfig, loading: mapLoading } = useWorldMap();

  // Camera follow hook
  const { offset, centerOn, containerRef, viewportToWorld } = useCameraFollow({
    worldScale: 1.5, // World is 150% of viewport
  });

  // Character movement hook with arrival callback
  const handleArrival = useCallback((position: { x: number; y: number }) => {
    centerOn(position);
  }, [centerOn]);

  const { position, isMoving, direction, moveTo, characterRef } = useCharacterMovement({
    initialPosition: { x: 50, y: 50 },
    moveDuration: MOVE_DURATION_MS,
    onArrival: handleArrival,
  });

  // Single global room — all players join the same map
  const effectiveWorldMapId = 'global';

  // Keep position in ref for callbacks that shouldn't trigger re-renders
  const positionRef = useRef(position);
  positionRef.current = position;

  // Handle NPC attacking this player
  const handlePlayerDamaged = useCallback((payload: PlayerDamagePayload) => {
    setPlayerHealth((prev) => Math.max(0, prev - payload.damage));
    addDamageNumber(positionRef.current.x, positionRef.current.y, payload.damage);
  }, [addDamageNumber]);

  // Handle player death
  const handlePlayerDeath = useCallback((payload: PlayerDeathPayload) => {
    setDeathInfo(payload);
    setShowRespawnOverlay(true);
    setPendingRespawn(true);
    // Note: No auto-dismiss - wait for user confirmation
  }, []);

  // Handle spectating mode
  const handleSpectatingStart = useCallback(() => {
    setShowRespawnOverlay(false);
    setSpectating(true);
    // Keep pendingRespawn true to maintain death state
  }, []);

  // Handle respawn confirmation
  const handleRespawnConfirm = useCallback(() => {
    setShowRespawnOverlay(false);
    setDeathInfo(null);
    setPendingRespawn(false);
    setSpectating(false);
    setPlayerHealth(100);
    setPlayerEnergy(100);
  }, []);

  // Multiplayer: connect to game server and sync positions
  const { sendMove, sendNPCClick, sendNPCDamage, sendStrategy: sendStrategyToServer, snapshotBuffer, npcDialogues } =
    useGameSocket({
      userId: effectiveUserId,
      name: effectiveName,
      spriteId: 'player',
      worldMapId: effectiveWorldMapId,
      position,
      onPlayerDamaged: handlePlayerDamaged,
      onPlayerDeath: handlePlayerDeath,
    });

  // Render loop: interpolate other characters between server ticks
  const interpolatedCharacters = useRenderLoop(snapshotBuffer, effectiveUserId);

  // Sync player state from server snapshots
  useEffect(() => {
    if (pendingRespawn) return; // Block sync while dead — wait for user respawn confirmation
    const snapshot = snapshotBuffer.current;
    if (!snapshot || !effectiveUserId) return;

    // Find self in player list
    const selfPlayer = snapshot.players.find((p) => p.id === effectiveUserId);
    if (selfPlayer) {
      if (selfPlayer.health != null) setPlayerHealth(selfPlayer.health);
      if (selfPlayer.energy != null) setPlayerEnergy(selfPlayer.energy);
      setEnergyLocked((selfPlayer.energy ?? 100) <= 0);
    }

  }, [snapshotBuffer, effectiveUserId, pendingRespawn]);

  // Calculate game stats
  const agentCount = interpolatedCharacters.filter((c) => c.isNPC && !c.isDead).length;
  const totalAgents = snapshotBuffer.current?.totalAgents ?? 20;
  const playerCount = interpolatedCharacters.filter((c) => !c.isNPC).length + 1; // +1 for self
  const playTime = Math.floor((currentTime - sessionStartTime) / 1000); // seconds

  // Update current time every second for play time display
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Trigger player attack animation (shared between manual and auto-attack)
  const triggerAttackAnimation = useCallback(() => {
    setPlayerAttacking(true);
    setAttackSeq((s) => s + 1); // force SpriteCharacter remount to restart non-looping animation
    if (attackTimerRef.current) clearTimeout(attackTimerRef.current);
    attackTimerRef.current = setTimeout(() => {
      setPlayerAttacking(false);
      attackTimerRef.current = null;
    }, ATTACK_ANIM_DURATION_MS);
  }, []);

  // Handle auto-attack from strategy system
  const handleAutoAttack = useCallback((_npcId: string, npcPosition: { x: number; y: number }) => {
    triggerAttackAnimation();
    addDamageNumber(npcPosition.x, npcPosition.y, 10);
  }, [triggerAttackAnimation, addDamageNumber]);

  // Strategy system: auto-behavior when near NPCs
  const { strategy, setStrategy, isOnCooldown } = useStrategy({
    playerPosition: position,
    characters: interpolatedCharacters,
    sendNPCDamage,
    sendNPCClick,
    moveTo,
    sendMove,
    sendStrategy: sendStrategyToServer,
    onAutoAttack: handleAutoAttack,
    isDead: pendingRespawn,
  });

  // Execute interaction based on current strategy
  const executeInteraction = useCallback((targetId: string) => {
    if (strategy === 'attack') {
      // Play player attack animation
      triggerAttackAnimation();

      // Send damage to server → NPC receives damaged/death animation from server
      sendNPCClick(targetId);
      sendNPCDamage(targetId, 10);

      // Show floating damage number at NPC position
      const target = interpolatedCharacters.find((c) => c.id === targetId);
      if (target) {
        addDamageNumber(target.position.x, target.position.y, 10);
      }
    } else if (strategy === 'runaway') {
      // Find target character and flee in opposite direction
      const target = interpolatedCharacters.find((c) => c.id === targetId);
      if (target) {
        const dx = position.x - target.position.x;
        const dy = position.y - target.position.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const fleeDistance = 15;
        const fleeX = Math.max(0, Math.min(100, position.x + (dx / dist) * fleeDistance));
        const fleeY = Math.max(0, Math.min(100, position.y + (dy / dist) * fleeDistance));
        const fleePos = { x: fleeX, y: fleeY };
        moveTo(fleePos);
        sendMove(fleePos);
        centerOn(fleePos);
      }
    }
    // idle strategy: approach but do nothing
  }, [strategy, sendNPCClick, sendNPCDamage, interpolatedCharacters, position, moveTo, sendMove, centerOn, triggerAttackAnimation, addDamageNumber]);

  // Handle character click: 1st click = select, 2nd click on same = approach + interact
  const handleCharacterClick = useCallback((characterId: string) => {
    if (pendingRespawn && !spectating) return; // Block interaction while dead (unless spectating)
    if (pendingRespawn && spectating) {
      // During spectating, clicking character centers camera on them
      const target = interpolatedCharacters.find((c) => c.id === characterId);
      if (target) {
        centerOn(target.position);
      }
      return;
    }
    if (selectedCharacterId === characterId) {
      // Second click on selected character → approach and interact
      const target = interpolatedCharacters.find((c) => c.id === characterId);
      if (!target || target.isDead) return;

      // Move player toward target
      moveTo(target.position);
      sendMove(target.position);
      centerOn(target.position);

      // Execute interaction after arriving
      setTimeout(() => {
        executeInteraction(characterId);
      }, MOVE_DURATION_MS + 100);
    } else {
      // First click → select character
      setSelectedCharacterId(characterId);
    }
  }, [pendingRespawn, spectating, selectedCharacterId, interpolatedCharacters, moveTo, sendMove, centerOn, executeInteraction]);

  // Handle click on world content (move + deselect)
  const handleWorldClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const worldPos = viewportToWorld(clickX, clickY);

    if (pendingRespawn && spectating) {
      // During spectating, allow camera panning only
      centerOn(worldPos);
      return;
    }

    if (pendingRespawn) return; // Block movement while dead (not spectating)

    moveTo(worldPos);
    sendMove(worldPos);
    centerOn(worldPos);

    // Deselect on world click
    setSelectedCharacterId(null);
  }, [pendingRespawn, spectating, containerRef, viewportToWorld, moveTo, sendMove, centerOn]);

  const handleNavToggle = useCallback(() => {
    setIsNavVisible((prev) => !prev);
  }, []);

  // Handle navigation between explorer and modals
  const handleNavigation = useCallback((itemId: string) => {
    if (itemId === 'explorer') {
      setOpenModal(null); // Close any open modal
    } else {
      setOpenModal(itemId as 'shop' | 'quests' | 'profile');
    }
  }, []);

  const handleModalClose = useCallback(() => {
    setOpenModal(null);
  }, []);

  // Determine player animation: death > attack > move > idle
  const playerAnimation = pendingRespawn
    ? 'death'
    : (playerAttacking ? 'attack' : (isMoving ? 'move' : 'idle'));

  if (mapLoading) {
    return (
      <div className={styles.container}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: 'var(--text-gray)' }}>Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* World Container (Viewport) */}
      <div className={styles.worldContainer} ref={containerRef}>
        {/* World Content (Moves with camera) */}
        <div
          className={styles.worldContent}
          style={{
            transform: `translate(${offset.x}%, ${offset.y}%)`,
          }}
          onClick={handleWorldClick}
        >
          {/* Tile Map Background - Dynamic based on GPS location */}
          <TileMapCanvas config={tileConfig} />

          {/* Other characters (players + NPCs) - interpolated from game server */}
          <OtherCharacters
            characters={interpolatedCharacters}
            npcDialogues={npcDialogues}
            selectedId={selectedCharacterId}
            onCharacterClick={handleCharacterClick}
          />

          {/* Character - positioned in world space */}
          <div
            ref={characterRef}
            className={styles.character}
            style={{
              left: `${position.x}%`,
              top: `${position.y}%`,
            }}
          >
            <SpriteCharacter
              key={`player-${attackSeq}`}
              config={PLAYER_CONFIG}
              animation={playerAnimation}
              direction={direction}
              scale={5}
            />
            <HeartHealth current={playerHealth} max={playerMaxHealth} />
          </div>

          {/* Floating damage numbers */}
          <DamageNumberLayer numbers={damageNumbers} />
        </div>
      </div>

      {/* Strategy Panel - independent, bottom center */}
      <StrategyPanel
        strategy={strategy}
        onStrategyChange={setStrategy}
        isOnCooldown={isOnCooldown}
        energy={playerEnergy}
        maxEnergy={playerMaxEnergy}
        isLocked={energyLocked}
      />

      {/* Death Overlay */}
      {showRespawnOverlay && deathInfo && (
        <div className={styles.deathOverlay}>
          <div className={styles.deathContent}>
            <h2 className={styles.deathTitle}>YOU DIED</h2>
            <div className={styles.deathStats}>
              <span>Score: {deathInfo.finalScore}</span>
              <span>Survived: {Math.floor(deathInfo.survivalTime)}s</span>
              <span>Phase: {deathInfo.phase}</span>
            </div>
            <div className={styles.buttonGroup}>
              <button
                className={styles.spectatingButton}
                onClick={handleSpectatingStart}
              >
                Spectating
              </button>
              <button
                className={styles.respawnButton}
                onClick={handleRespawnConfirm}
              >
                Respawn
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Respawn Button - Shows during spectating */}
      {spectating && pendingRespawn && (
        <div className={styles.floatingRespawn}>
          <button
            className={styles.floatingRespawnButton}
            onClick={handleRespawnConfirm}
          >
            Respawn
          </button>
        </div>
      )}

      {/* Game Info - Top center floating over world */}
      <GameInfo
        agentCount={agentCount}
        totalAgents={totalAgents}
        playerCount={playerCount}
        playTime={playTime}
      />

      {/* Minimap - Top right circular over world */}
      <MinimapOverlay
        characters={interpolatedCharacters}
        playerPosition={position}
        playerId={effectiveUserId}
      />

      {/* Leaderboard - Below minimap, top right */}
      <Leaderboard
        entries={snapshotBuffer.current?.leaderboard ?? []}
        currentPlayerId={effectiveUserId}
      />

      {/* Player Panel - Bottom left with avatar and stats over world */}
      <PlayerPanel
        playerName={effectiveName}
        playerAvatar={PLAYER_CONFIG.src}
        health={playerHealth}
        maxHealth={playerMaxHealth}
        level={1}
        attackPower={10}
        defensePower={5}
      />

      {/* Floating Navigation - FAB menu, bottom right */}
      <FloatingNav
        isOpen={isNavVisible}
        onToggle={handleNavToggle}
        onNavigate={handleNavigation}
        currentPath={openModal || 'explorer'}
      />

      {/* Modals - Render conditionally based on openModal state */}
      <ShopModal isOpen={openModal === 'shop'} onClose={handleModalClose} />
      <QuestsModal isOpen={openModal === 'quests'} onClose={handleModalClose} />
      <ProfileModal isOpen={openModal === 'profile'} onClose={handleModalClose} />
    </div>
  );
}
