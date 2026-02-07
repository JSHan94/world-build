# Agents — External NPC Providers

External AI providers that receive NPC snapshots from the game server and return action plans.

## Setup

```bash
# Install uv: https://docs.astral.sh/uv/
curl -Ls https://astral.sh/uv/install.sh | sh

cd agents
uv sync
```

## Two Modes

### 1. Demo Provider (hardcoded, no AI)

Deterministic behavior for testing the snapshot→plan→action pipeline:

```bash
uv run uvicorn demo:app --reload --port 8000
```

Behaviors (priority order):
- Low health → flee to center
- Took damage → run away from attacker
- Player clicked → chase and greet
- Players nearby → chase nearest
- No players → wander in circle

### 2. AI Provider (requires MODEL_ENDPOINT)

Delegates decision-making to an OpenAI-compatible chat completion API:

```bash
# OpenAI
MODEL_ENDPOINT=https://api.openai.com/v1/chat/completions \
MODEL_API_KEY=sk-... \
uv run uvicorn main:app --reload --port 8000

# Local Ollama (no API key needed)
MODEL_ENDPOINT=http://localhost:11434/v1/chat/completions \
MODEL_NAME=llama3.2 \
uv run uvicorn main:app --reload --port 8000
```

Falls back to simple chase-nearest-player heuristic when model is unavailable.

## API

### POST /snapshot

Receives game state snapshot, returns action plan.

**Request**: `SnapshotPayload` (see `models.py` or `server/src/agent/externalSchemas.ts`)

**Response**:
```json
{
  "schemaVersion": 1,
  "npcId": "npc-villager-1",
  "planId": "uuid",
  "expiresAtTick": 12345,
  "interruptible": true,
  "dialogue": "*blub~* 안녕!",
  "actions": [
    { "type": "MOVE", "params": { "target": { "x": 50, "y": 40 } } },
    { "type": "ATTACK", "params": { "target": { "x": 50, "y": 40 } } }
  ],
  "extensions": {}
}
```

### GET /health

Returns provider status.

## Files

- `demo.py` — Hardcoded demo provider (no AI dependency)
- `main.py` — AI-powered provider (OpenAI-compatible endpoint)
- `models.py` — Shared Pydantic models for snapshot/plan payloads
- `skill.md` — Declares supported NPC actions and constraints
- `pyproject.toml` — Python dependencies (managed by uv)
