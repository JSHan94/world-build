"""
AI-powered external provider for World Hack NPC agents.

Receives snapshot POST from game server, delegates decision-making
to an external AI model endpoint (OpenAI-compatible chat completion API),
and returns the action plan in the HTTP response.

Requires MODEL_ENDPOINT to be set (e.g. OpenAI, Anthropic, local Ollama).

Usage:
    MODEL_ENDPOINT=https://api.openai.com/v1/chat/completions \
    MODEL_API_KEY=sk-... \
    uv run uvicorn main:app --reload --port 8000
"""

import json
import os
import uuid
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request

from models import Snapshot, AgentInput, AgentOutput, PlanOutput, PlanAction

load_dotenv()

MODEL_ENDPOINT = os.environ.get("MODEL_ENDPOINT")
MODEL_API_KEY = os.environ.get("MODEL_API_KEY")
MODEL_NAME = os.environ.get("MODEL_NAME", "gpt-4o-mini")
PROVIDER_AUTH_TOKEN = os.environ.get("PROVIDER_AUTH_TOKEN")

app = FastAPI(title="AI Agent Provider")


@app.middleware("http")
async def verify_auth_token(request: Request, call_next):
    """Verify Bearer token if PROVIDER_AUTH_TOKEN is configured."""
    if PROVIDER_AUTH_TOKEN and request.url.path not in ("/health", "/docs", "/openapi.json"):
        auth_header = request.headers.get("authorization", "")
        if not auth_header.startswith("Bearer ") or auth_header[7:] != PROVIDER_AUTH_TOKEN:
            raise HTTPException(status_code=401, detail="Invalid or missing auth token")
    return await call_next(request)


def clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, value))


SYSTEM_PROMPT = """\
You are an NPC agent in a 2D game world (coordinates 0-100).
You receive a JSON snapshot of the game state and must respond with a JSON action plan.

Available action types:
- MOVE: Move to target. params: { "target": { "x": 0-100, "y": 0-100 } }
- ATTACK: Attack at target. params: { "target": { "x": 0-100, "y": 0-100 } }
- IDLE: Stay still. params: { "duration": 1-60 (seconds) }

Response format (JSON only, no markdown):
{
  "actions": [{ "type": "MOVE|ATTACK|IDLE", "params": {...} }],
  "dialogue": "Short in-character speech bubble text (Korean preferred)"
}

Rules:
- Max 3 actions per plan
- Coordinates must be 0-100
- React to nearby players and recent events
- Stay in character as the NPC
"""


async def call_model(snapshot: Snapshot) -> Optional[Dict[str, Any]]:
    """Send snapshot to AI model and parse response."""
    if not MODEL_ENDPOINT:
        return None

    # Build context with AgentInput memories if available
    agent_input = snapshot.extensions.get("agentInput")
    user_content = snapshot.model_dump_json()
    if agent_input and isinstance(agent_input, dict):
        memories = agent_input.get("memories", [])
        if memories:
            memory_text = "\n".join(
                f"- [{m.get('type','?')}] (ticksAgo={m.get('ticksAgo','?')}): {m.get('content','')}"
                for m in memories
            )
            user_content += f"\n\nNPC Memories:\n{memory_text}"

    payload = {
        "model": MODEL_NAME,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ],
        "temperature": 0.7,
        "response_format": {"type": "json_object"},
    }

    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if MODEL_API_KEY:
        headers["Authorization"] = f"Bearer {MODEL_API_KEY}"

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(MODEL_ENDPOINT, json=payload, headers=headers)

    if resp.status_code >= 300:
        print(f"[ai-provider] Model error {resp.status_code}: {resp.text[:200]}")
        return None

    try:
        data = resp.json()
        # Handle OpenAI-compatible chat completion format
        if "choices" in data:
            content = data["choices"][0]["message"]["content"]
            return json.loads(content)
        # Direct JSON response (e.g. custom endpoints)
        return data
    except Exception as exc:
        print(f"[ai-provider] Failed to parse model response: {exc}")
        return None


def build_fallback_plan(snapshot: Snapshot) -> Dict[str, Any]:
    """Simple fallback when MODEL_ENDPOINT is unavailable."""
    actions: List[Dict[str, Any]] = []
    dialogue = "*blub*"

    if snapshot.players:
        nearest = min(snapshot.players, key=lambda p: p.distance)
        tx = clamp(nearest.position.x)
        ty = clamp(nearest.position.y)
        actions.append({"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}})
        dialogue = f"*blub~* {nearest.name}..."
    else:
        actions.append({"type": "IDLE", "params": {"duration": 3}})

    return {"actions": actions, "dialogue": dialogue}


def wrap_plan(snapshot: Snapshot, raw: Dict[str, Any]) -> Dict[str, Any]:
    """Wrap raw model output into full action plan format."""
    actions = raw.get("actions") or [{"type": "IDLE", "params": {"duration": 2}}]
    return {
        "schemaVersion": 1,
        "npcId": snapshot.npc.id,
        "planId": str(uuid.uuid4()),
        "expiresAtTick": snapshot.tick + 50,
        "interruptible": True,
        "dialogue": raw.get("dialogue", "*blub*"),
        "actions": actions[:3],
        "extensions": {"source": "ai" if MODEL_ENDPOINT else "fallback"},
    }


@app.post("/snapshot")
async def handle_snapshot(snapshot: Snapshot):
    """Receive snapshot, delegate to AI model, return action plan."""
    if snapshot.schemaVersion != 1:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported schema version: {snapshot.schemaVersion}",
        )

    print(
        f"[ai-provider] npc={snapshot.npc.id} tick={snapshot.tick} "
        f"players={len(snapshot.players)}"
    )

    raw = await call_model(snapshot)
    if not raw:
        print("[ai-provider] Model unavailable, using fallback")
        raw = build_fallback_plan(snapshot)

    plan = wrap_plan(snapshot, raw)
    print(f"[ai-provider] -> {plan['dialogue']}")
    return plan


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "mode": "ai",
        "model_configured": bool(MODEL_ENDPOINT),
    }
