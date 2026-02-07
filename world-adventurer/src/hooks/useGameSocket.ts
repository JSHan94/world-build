'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  SnapshotBuffer,
  WorldSnapshot,
  NPCDialoguePayload,
  PlayerDamagePayload,
  PlayerDeathPayload,
  GameEventPayload,
  PlayerStrategy,
  PlayerStats,
  Position,
} from '@/types/multiplayer';

const GAME_SERVER_URL = process.env.NEXT_PUBLIC_GAME_SERVER_URL ?? 'http://localhost:3001';

interface UseGameSocketOptions {
  /** Current user ID (null if not authenticated) */
  userId: string | null | undefined;
  /** Display name */
  name: string;
  /** Sprite to use */
  spriteId: string;
  /** Current world map ID (null for default map) */
  worldMapId: string | null | undefined;
  /** Current character position */
  position: Position;
  /** Player stats from items */
  stats?: PlayerStats;
  /** Called when this player takes damage from an NPC */
  onPlayerDamaged?: (payload: PlayerDamagePayload) => void;
  /** Called when this player dies */
  onPlayerDeath?: (payload: PlayerDeathPayload) => void;
  /** Called when a game event occurs (for quest tracking) */
  onGameEvent?: (payload: GameEventPayload) => void;
}

interface UseGameSocketReturn {
  /** Send movement intent to game server */
  sendMove: (position: Position) => void;
  /** Send NPC click event */
  sendNPCClick: (npcId: string) => void;
  /** Send NPC damage event */
  sendNPCDamage: (npcId: string, amount: number) => void;
  /** Send strategy change to game server */
  sendStrategy: (strategy: PlayerStrategy) => void;
  /** Snapshot buffer for interpolation (prev + current) */
  snapshotBuffer: SnapshotBuffer;
  /** Whether socket is connected */
  connected: boolean;
  /** Number of players in current room */
  playerCount: number;
  /** Active NPC dialogue/thought bubbles */
  npcDialogues: Map<string, NPCDialoguePayload>;
  /** Network latency in milliseconds */
  ping: number;
}

export function useGameSocket({
  userId,
  name,
  spriteId,
  worldMapId,
  position,
  stats,
  onPlayerDamaged,
  onPlayerDeath,
  onGameEvent,
}: UseGameSocketOptions): UseGameSocketReturn {
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const [connected, setConnected] = useState(false);
  const [playerCount, setPlayerCount] = useState(0);
  const [snapshotBuffer, setSnapshotBuffer] = useState<SnapshotBuffer>({
    prev: null,
    current: null,
  });
  const [npcDialogues, setNpcDialogues] = useState<Map<string, NPCDialoguePayload>>(new Map());
  const [ping, setPing] = useState(0);

  // Keep latest position in ref (don't reconnect on position changes)
  const positionRef = useRef(position);
  positionRef.current = position;

  // Keep damage callback in ref so socket listener always has latest
  const onPlayerDamagedRef = useRef(onPlayerDamaged);
  onPlayerDamagedRef.current = onPlayerDamaged;

  // Keep death callback in ref
  const onPlayerDeathRef = useRef(onPlayerDeath);
  onPlayerDeathRef.current = onPlayerDeath;

  // Keep game event callback in ref
  const onGameEventRef = useRef(onGameEvent);
  onGameEventRef.current = onGameEvent;

  // Keep stats in ref
  const statsRef = useRef(stats);
  statsRef.current = stats;

  // Track current room to detect worldMap changes
  const currentRoomRef = useRef<string | null>(null);


  // Connect socket on mount
  useEffect(() => {
    if (!userId) return;

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(GAME_SERVER_URL, {
      transports: ['websocket'],
      autoConnect: true,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      console.log('[GameSocket] Connected');

      // Auto-join room if we have a worldMapId
      if (worldMapId) {
        joinRoom(socket, worldMapId);
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setPlayerCount(0);
      currentRoomRef.current = null;
      console.log('[GameSocket] Disconnected');
    });

    socket.on('room:joined', (data) => {
      currentRoomRef.current = data.roomId;
      setPlayerCount(data.playerCount);
      console.log(`[GameSocket] Joined room ${data.roomId} (${data.playerCount} players)`);
    });

    socket.on('world:snapshot', (snapshot: WorldSnapshot) => {
      setSnapshotBuffer((prev) => ({
        prev: prev.current,
        current: snapshot,
      }));
    });

    socket.on('npc:dialogue', (payload: NPCDialoguePayload) => {
      setNpcDialogues((prev) => {
        const next = new Map(prev);
        next.set(payload.npcId, payload);
        return next;
      });

      // Auto-clear after 5 seconds
      const tick = payload.tick;
      setTimeout(() => {
        setNpcDialogues((prev) => {
          const current = prev.get(payload.npcId);
          if (current?.tick === tick) {
            const next = new Map(prev);
            next.delete(payload.npcId);
            return next;
          }
          return prev;
        });
      }, 5000);
    });

    socket.on('player:damaged', (payload: PlayerDamagePayload) => {
      if (payload.playerId === userId) {
        onPlayerDamagedRef.current?.(payload);
      }
    });

    socket.on('player:death', (payload: PlayerDeathPayload) => {
      if (payload.playerId === userId) {
        onPlayerDeathRef.current?.(payload);
      }
    });

    socket.on('game:event', (payload: GameEventPayload) => {
      onGameEventRef.current?.(payload);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      currentRoomRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Ping measurement - send ping every 3 seconds
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;

    const sendPing = () => {
      const sent = Date.now();
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      socket.emit('ping', (serverTs: number) => {
        setPing(Date.now() - sent);
      });
    };

    // Send initial ping
    sendPing();

    // Send ping every 3 seconds
    const interval = setInterval(sendPing, 3000);

    return () => clearInterval(interval);
  }, [connected]);

  // Helper to join a room
  function joinRoom(
    socket: Socket<ServerToClientEvents, ClientToServerEvents>,
    mapId: string,
  ): void {
    if (!userId) return;
    socket.emit('room:join', {
      userId,
      name,
      spriteId,
      worldMapId: mapId,
      position: positionRef.current,
      stats: statsRef.current,
    });
  }

  // Handle worldMapId changes (switch rooms)
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket?.connected || !userId || !worldMapId) return;

    const expectedRoomId = `world:${worldMapId}`;
    if (currentRoomRef.current === expectedRoomId) return;

    // Leave old room and join new one
    if (currentRoomRef.current) {
      socket.emit('room:leave');
    }

    // Reset snapshot buffer on room change
    setSnapshotBuffer({ prev: null, current: null });

    joinRoom(socket, worldMapId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldMapId, userId, connected]);

  // Send movement intent
  const sendMove = useCallback((pos: Position) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('player:move', { position: pos });
  }, []);

  // Send NPC click event
  const sendNPCClick = useCallback((npcId: string) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('npc:click', { npcId });
  }, []);

  // Send NPC damage event
  const sendNPCDamage = useCallback((npcId: string, amount: number) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('npc:damage', { npcId, amount });
  }, []);

  // Send strategy change
  const sendStrategy = useCallback((strategy: PlayerStrategy) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('player:strategy', { strategy });
  }, []);

  return {
    sendMove,
    sendNPCClick,
    sendNPCDamage,
    sendStrategy,
    snapshotBuffer,
    connected,
    playerCount,
    npcDialogues,
    ping,
  };
}
