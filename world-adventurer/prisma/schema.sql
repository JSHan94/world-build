-- =============================================
-- World Adventurer - Database Schema (PostgreSQL)
-- Generated from prisma/schema.prisma
-- =============================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================
-- 1. USERS
-- =============================================
CREATE TABLE IF NOT EXISTS users (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet         TEXT        NOT NULL UNIQUE,
  name           TEXT,
  avatar         TEXT,
  score          INTEGER     NOT NULL DEFAULT 0,
  verified       BOOLEAN     NOT NULL DEFAULT FALSE,
  nullifier_hash TEXT        UNIQUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- 2. STATS (1:1 with users)
-- =============================================
CREATE TABLE IF NOT EXISTS stats (
  user_id  UUID    PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  str      INTEGER NOT NULL DEFAULT 0,
  agi      INTEGER NOT NULL DEFAULT 0,
  "int"    INTEGER NOT NULL DEFAULT 0,
  luk      INTEGER NOT NULL DEFAULT 0
);

-- =============================================
-- 3. SHOP ITEMS
-- =============================================
CREATE TABLE IF NOT EXISTS shop_items (
  id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT    NOT NULL,
  description   TEXT    NOT NULL,
  category      TEXT    NOT NULL,
  stat          TEXT,
  "boostAmount" INTEGER NOT NULL DEFAULT 1,
  price         INTEGER NOT NULL,
  rarity        TEXT    NOT NULL DEFAULT 'common',
  icon_id       TEXT
);

-- =============================================
-- 4. USER INVENTORY (M:N users <-> shop_items)
-- =============================================
CREATE TABLE IF NOT EXISTS user_inventory (
  id       UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id  UUID    NOT NULL REFERENCES users(id),
  item_id  UUID    NOT NULL REFERENCES shop_items(id),
  quantity INTEGER NOT NULL DEFAULT 1,

  UNIQUE (user_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_user_inventory_user ON user_inventory(user_id);
CREATE INDEX IF NOT EXISTS idx_user_inventory_item ON user_inventory(item_id);

-- =============================================
-- 5. QUESTS
-- =============================================
CREATE TABLE IF NOT EXISTS quests (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT        NOT NULL,
  description TEXT        NOT NULL,
  type        TEXT        NOT NULL,
  objective   JSONB       NOT NULL,
  reward      INTEGER     NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- 6. USER QUESTS (M:N users <-> quests)
-- =============================================
CREATE TABLE IF NOT EXISTS user_quests (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id),
  quest_id   UUID        NOT NULL REFERENCES quests(id),
  progress   INTEGER     NOT NULL DEFAULT 0,
  completed  BOOLEAN     NOT NULL DEFAULT FALSE,
  claimed_at TIMESTAMPTZ,

  UNIQUE (user_id, quest_id)
);

CREATE INDEX IF NOT EXISTS idx_user_quests_user ON user_quests(user_id);
CREATE INDEX IF NOT EXISTS idx_user_quests_quest ON user_quests(quest_id);

-- =============================================
-- 7. WORLD MAPS
-- =============================================
CREATE TABLE IF NOT EXISTS world_maps (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT        NOT NULL,
  center_lat        DOUBLE PRECISION NOT NULL,
  center_lng        DOUBLE PRECISION NOT NULL,
  activation_radius INTEGER     NOT NULL DEFAULT 500,
  width_tiles       INTEGER     NOT NULL DEFAULT 24,
  height_tiles      INTEGER     NOT NULL DEFAULT 32,
  tile_config       JSONB       NOT NULL DEFAULT '{}',
  seed              INTEGER,
  biome             TEXT        NOT NULL DEFAULT 'grass',
  priority          INTEGER     NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- 8. NPC PROFILES (Agent AI)
-- =============================================
CREATE TABLE IF NOT EXISTS npc_profiles (
  id            TEXT        PRIMARY KEY,
  name          TEXT        NOT NULL,
  personality   TEXT        NOT NULL,
  traits        JSONB       NOT NULL DEFAULT '[]',
  background    TEXT,
  goals         JSONB       NOT NULL DEFAULT '[]',
  relationships JSONB       NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- 9. AGENT MEMORIES
-- =============================================
CREATE TABLE IF NOT EXISTS agent_memories (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  npc_id      TEXT        NOT NULL REFERENCES npc_profiles(id) ON DELETE CASCADE,
  content     TEXT        NOT NULL,
  memory_type TEXT        NOT NULL DEFAULT 'observation',
  importance  SMALLINT    NOT NULL DEFAULT 1,
  game_tick   BIGINT      NOT NULL,
  metadata    JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_memories_npc_created
  ON agent_memories(npc_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_memories_npc_importance
  ON agent_memories(npc_id, importance DESC);

-- =============================================
-- 10. AGENT PLANS
-- =============================================
CREATE TABLE IF NOT EXISTS agent_plans (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  npc_id       TEXT        NOT NULL REFERENCES npc_profiles(id) ON DELETE CASCADE,
  plan_text    TEXT        NOT NULL,
  actions      JSONB       NOT NULL,
  current_step INTEGER     NOT NULL DEFAULT 0,
  status       TEXT        NOT NULL DEFAULT 'active',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_agent_plans_npc_status
  ON agent_plans(npc_id, status);
