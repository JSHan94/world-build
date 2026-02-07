import { createServer } from 'http';
import { Server } from 'socket.io';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  JoinRoomPayload,
  MoveIntentPayload,
  NPCConfig,
  NPCClickPayload,
  NPCDamagePayload,
  PlayerStrategyPayload,
} from './types.js';
import { GameRoom } from './GameRoom.js';
import { SERVER_PORT, TICK_RATE, TICK_INTERVAL_MS, validateEnv } from './config.js';

// Validate environment variables on startup
validateEnv();

// ---------- Default NPC configs (per world map) ----------

const PROVIDER_URL = process.env.AGENT_PROVIDER_URL ?? 'http://localhost:8000/snapshot';

const DEFAULT_NPC_CONFIGS: NPCConfig[] = [
  {
    id: 'npc-villager-1',
    name: 'Mellow',
    spriteId: 'slime',
    spawnPosition: { x: 18, y: 25 },
    behavior: 'ai',
    moveSpeed: 8,
    fallbackBehavior: 'wander',
    maxHealth: 100,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3000,
  },
  {
    id: 'npc-sentinel-1',
    name: 'Sentinel',
    spriteId: 'slime',
    spawnPosition: { x: 20, y: 20 },
    behavior: 'ai',
    moveSpeed: 9,
    fallbackBehavior: 'patrol',
    maxHealth: 110,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2800,
  },
  {
    id: 'npc-merchant-1',
    name: 'Bell',
    spriteId: 'slime',
    spawnPosition: { x: 82, y: 28 },
    behavior: 'ai',
    fallbackBehavior: 'idle',
    maxHealth: 100,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3000,
  },
  {
    id: 'npc-scout-1',
    name: 'Scout',
    spriteId: 'slime',
    spawnPosition: { x: 82, y: 18 },
    behavior: 'ai',
    moveSpeed: 10,
    fallbackBehavior: 'wander',
    maxHealth: 95,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2600,
  },
  {
    id: 'npc-greeter-1',
    name: 'Howdy',
    spriteId: 'slime',
    spawnPosition: { x: 24, y: 62 },
    behavior: 'ai',
    moveSpeed: 7,
    fallbackBehavior: 'wander',
    maxHealth: 100,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3200,
  },
  {
    id: 'npc-wanderer-1',
    name: 'Ripple',
    spriteId: 'slime',
    spawnPosition: { x: 18, y: 78 },
    behavior: 'ai',
    moveSpeed: 6,
    fallbackBehavior: 'wander',
    maxHealth: 100,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3000,
  },
  {
    id: 'npc-bruiser-1',
    name: 'Bruiser',
    spriteId: 'slime',
    spawnPosition: { x: 65, y: 82 },
    behavior: 'ai',
    moveSpeed: 9,
    fallbackBehavior: 'wander',
    maxHealth: 120,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3000,
  },
  {
    id: 'npc-hermit-1',
    name: 'Hermit',
    spriteId: 'slime',
    spawnPosition: { x: 15, y: 80 },
    behavior: 'ai',
    moveSpeed: 6,
    fallbackBehavior: 'idle',
    maxHealth: 90,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3600,
  },
  {
    id: 'npc-herder-1',
    name: 'Wrangler',
    spriteId: 'slime',
    spawnPosition: { x: 82, y: 68 },
    behavior: 'ai',
    moveSpeed: 8,
    fallbackBehavior: 'patrol',
    maxHealth: 105,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3100,
  },
  {
    id: 'npc-prankster-1',
    name: 'Prankster',
    spriteId: 'slime',
    spawnPosition: { x: 72, y: 85 },
    behavior: 'ai',
    moveSpeed: 8,
    fallbackBehavior: 'wander',
    maxHealth: 100,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2900,
  },
  // --- 10 additional NPCs for Battle Royale density ---
  {
    id: 'npc-stalker-1',
    name: 'Stalker',
    spriteId: 'slime',
    spawnPosition: { x: 50, y: 15 },
    behavior: 'ai',
    moveSpeed: 10,
    fallbackBehavior: 'wander',
    maxHealth: 90,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2500,
  },
  {
    id: 'npc-guardian-1',
    name: 'Guardian',
    spriteId: 'slime',
    spawnPosition: { x: 50, y: 50 },
    behavior: 'ai',
    moveSpeed: 7,
    fallbackBehavior: 'patrol',
    maxHealth: 130,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3200,
  },
  {
    id: 'npc-rogue-1',
    name: 'Rogue',
    spriteId: 'slime',
    spawnPosition: { x: 35, y: 40 },
    behavior: 'ai',
    moveSpeed: 11,
    fallbackBehavior: 'wander',
    maxHealth: 85,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2400,
  },
  {
    id: 'npc-monk-1',
    name: 'Monk',
    spriteId: 'slime',
    spawnPosition: { x: 60, y: 40 },
    behavior: 'ai',
    moveSpeed: 6,
    fallbackBehavior: 'idle',
    maxHealth: 110,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3500,
  },
  {
    id: 'npc-raider-1',
    name: 'Raider',
    spriteId: 'slime',
    spawnPosition: { x: 40, y: 75 },
    behavior: 'ai',
    moveSpeed: 9,
    fallbackBehavior: 'wander',
    maxHealth: 100,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2700,
  },
  {
    id: 'npc-oracle-1',
    name: 'Oracle',
    spriteId: 'slime',
    spawnPosition: { x: 55, y: 70 },
    behavior: 'ai',
    moveSpeed: 5,
    fallbackBehavior: 'idle',
    maxHealth: 95,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3400,
  },
  {
    id: 'npc-berserker-1',
    name: 'Berserker',
    spriteId: 'slime',
    spawnPosition: { x: 30, y: 20 },
    behavior: 'ai',
    moveSpeed: 12,
    fallbackBehavior: 'wander',
    maxHealth: 80,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2300,
  },
  {
    id: 'npc-nomad-1',
    name: 'Nomad',
    spriteId: 'slime',
    spawnPosition: { x: 75, y: 50 },
    behavior: 'ai',
    moveSpeed: 8,
    fallbackBehavior: 'wander',
    maxHealth: 100,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3000,
  },
  {
    id: 'npc-phantom-1',
    name: 'Phantom',
    spriteId: 'slime',
    spawnPosition: { x: 25, y: 50 },
    behavior: 'ai',
    moveSpeed: 10,
    fallbackBehavior: 'wander',
    maxHealth: 90,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 2600,
  },
  {
    id: 'npc-titan-1',
    name: 'Titan',
    spriteId: 'slime',
    spawnPosition: { x: 50, y: 85 },
    behavior: 'ai',
    moveSpeed: 6,
    fallbackBehavior: 'patrol',
    maxHealth: 140,
    deathThreshold: 0,
    providerUrl: PROVIDER_URL,
    thinkIntervalMs: 3300,
  },
];

function getNPCConfigsForRoom(_worldMapId: string): NPCConfig[] {
  // Future: load NPC configs per world map from DB
  return DEFAULT_NPC_CONFIGS;
}

// ---------- Server setup ----------

const httpServer = createServer((req, res) => {
  // Provider auto-discovery endpoint
  if (req.method === 'GET' && req.url === '/config') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify({
      providerUrl: PROVIDER_URL,
      snapshotEndpoint: '/snapshot',
    }));
    return;
  }
  // Non-socket.io requests get 404
  if (!req.url?.startsWith('/socket.io')) {
    res.writeHead(404);
    res.end();
  }
});

const CORS_ORIGINS: (string | RegExp)[] = [
  'http://localhost:3000',
  'http://localhost:3001',
  /https:\/\/.*\.ngrok-free\.app$/,
  /https:\/\/.*\.ngrok\.io$/,
];

if (process.env.CORS_ORIGIN) {
  CORS_ORIGINS.push(process.env.CORS_ORIGIN);
}

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: CORS_ORIGINS,
    methods: ['GET', 'POST'],
  },
});

// ---------- Room management ----------

const rooms = new Map<string, GameRoom>();

const GLOBAL_ROOM_ID = 'global';

function getOrCreateRoom(_worldMapId: string): GameRoom {
  const roomId = `world:${GLOBAL_ROOM_ID}`;
  let room = rooms.get(roomId);
  if (!room) {
    const npcConfigs = getNPCConfigsForRoom(GLOBAL_ROOM_ID);
    room = new GameRoom(GLOBAL_ROOM_ID, npcConfigs);
    rooms.set(roomId, room);

    // Wire NPC dialogue events to Socket.io broadcast
    room.setBroadcaster((_event, payload) => {
      io.to(roomId).emit('npc:dialogue', payload);
    });

    room.start(); // Start snapshot dispatch loops
    console.log(`Room created: ${roomId}`);
  }
  return room;
}

// Track which room each socket is in
const socketRooms = new Map<string, string>();

// ---------- Connection handling ----------

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Ping/Pong handler for HUD latency display
  socket.on('ping', (cb: (ts: number) => void) => {
    if (typeof cb === 'function') cb(Date.now());
  });

  socket.on('room:join', (payload: JoinRoomPayload) => {
    // Leave previous room if any
    const prevRoomId = socketRooms.get(socket.id);
    if (prevRoomId) {
      const prevRoom = rooms.get(prevRoomId);
      if (prevRoom) {
        prevRoom.leave(socket.id);
        socket.leave(prevRoomId);
        // Clean up empty rooms
        if (prevRoom.isEmpty) {
          prevRoom.stop(); // Stop snapshot dispatch loops
          rooms.delete(prevRoomId);
          console.log(`Room destroyed: ${prevRoomId}`);
        }
      }
    }

    // Join new room
    const room = getOrCreateRoom(payload.worldMapId);
    room.join(socket, payload);
    socketRooms.set(socket.id, room.id);
  });

  socket.on('player:move', (payload: MoveIntentPayload) => {
    const roomId = socketRooms.get(socket.id);
    if (!roomId) { socket.emit('room:error', { message: 'Not in a room' }); return; }
    const room = rooms.get(roomId);
    if (!room) { socket.emit('room:error', { message: 'Room not found' }); return; }
    room.handleMove(socket.id, payload);
  });

  socket.on('npc:click', (payload: NPCClickPayload) => {
    const roomId = socketRooms.get(socket.id);
    if (!roomId) { socket.emit('room:error', { message: 'Not in a room' }); return; }
    const room = rooms.get(roomId);
    if (!room) { socket.emit('room:error', { message: 'Room not found' }); return; }
    room.handleNPCClick(socket.id, payload);
  });

  socket.on('npc:damage', (payload: NPCDamagePayload) => {
    const roomId = socketRooms.get(socket.id);
    if (!roomId) { socket.emit('room:error', { message: 'Not in a room' }); return; }
    const room = rooms.get(roomId);
    if (!room) { socket.emit('room:error', { message: 'Room not found' }); return; }
    room.handleNPCDamage(socket.id, payload);
  });

  socket.on('player:strategy', (payload: PlayerStrategyPayload) => {
    const roomId = socketRooms.get(socket.id);
    if (!roomId) { socket.emit('room:error', { message: 'Not in a room' }); return; }
    const room = rooms.get(roomId);
    if (!room) { socket.emit('room:error', { message: 'Room not found' }); return; }
    room.handleStrategy(socket.id, payload);
  });

  socket.on('room:leave', () => {
    handleDisconnect(socket.id);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    handleDisconnect(socket.id);
  });
});

function handleDisconnect(socketId: string): void {
  const roomId = socketRooms.get(socketId);
  if (!roomId) return;

  const room = rooms.get(roomId);
  if (room) {
    room.leave(socketId);
    if (room.isEmpty) {
      room.stop(); // Stop snapshot dispatch loops
      rooms.delete(roomId);
      console.log(`Room destroyed: ${roomId}`);
    }
  }
  socketRooms.delete(socketId);
}

// ---------- Game loop ----------

const tickDelta = 1 / TICK_RATE;

setInterval(() => {
  for (const room of rooms.values()) {
    room.tick(tickDelta);
    const snapshot = room.getSnapshot();
    io.to(room.id).emit('world:snapshot', snapshot);

    // Broadcast NPC-to-player damage events
    const damageEvents = room.getPlayerDamageEvents();
    for (const event of damageEvents) {
      io.to(room.id).emit('player:damaged', event);
    }

    // Broadcast player death events
    const deathEvents = room.getPlayerDeathEvents();
    for (const event of deathEvents) {
      io.to(room.id).emit('player:death', event);
    }

    // Broadcast game events for quest tracking (send to specific player)
    const gameEvents = room.getGameEvents();
    for (const event of gameEvents) {
      // Find the socket for this player
      const sockets = io.sockets.sockets;
      for (const [, s] of sockets) {
        if (s.rooms.has(room.id)) {
          // We need to match by player ID - emit to all in room, client filters
          s.emit('game:event', event);
        }
      }
    }
  }
}, TICK_INTERVAL_MS);

// ---------- Start ----------

httpServer.listen(SERVER_PORT, () => {
  console.log(`Game server running on port ${SERVER_PORT}`);
  console.log(`Tick rate: ${TICK_RATE} Hz (${TICK_INTERVAL_MS}ms)`);
});

// ---------- Graceful shutdown ----------

function shutdown(): void {
  console.log('Shutting down...');
  for (const room of rooms.values()) {
    room.stop();
  }
  rooms.clear();
  io.close(() => {
    httpServer.close(() => {
      console.log('Server shut down cleanly');
      process.exit(0);
    });
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
