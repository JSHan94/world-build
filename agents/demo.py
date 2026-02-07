"""
Hardcoded demo provider for testing NPC agent pipeline.

No AI API required. Returns deterministic action plans based on
game state for verifying the snapshot -> plan -> action flow.

Behaviors (priority order):
  1. Low health       -> flee to center
  2. Took damage      -> run away from attacker
  3. Player clicked   -> chase and greet clicker
  4. Players nearby   -> chase nearest player
  5. No players       -> wander in circle around spawn

Usage:
    uv run uvicorn demo:app --reload --port 8000
"""

import math
import random
import uuid
from typing import Any, Dict, List, Optional, Callable

import os

from dotenv import load_dotenv
from fastapi import FastAPI, Request, HTTPException

from models import Snapshot, AgentInput, AgentOutput, PlanOutput, PlanAction

load_dotenv()

app = FastAPI(title="Demo Provider (Hardcoded)")

# ---------- Auth middleware ----------

PROVIDER_AUTH_TOKEN = os.environ.get("PROVIDER_AUTH_TOKEN")


@app.middleware("http")
async def verify_auth_token(request: Request, call_next):
    """Verify Bearer token if PROVIDER_AUTH_TOKEN is configured."""
    if PROVIDER_AUTH_TOKEN and request.url.path not in ("/health", "/docs", "/openapi.json"):
        auth_header = request.headers.get("authorization", "")
        if not auth_header.startswith("Bearer ") or auth_header[7:] != PROVIDER_AUTH_TOKEN:
            raise HTTPException(status_code=401, detail="Invalid or missing auth token")
    return await call_next(request)

# ---------- Player pattern tracking for NPC adaptation ----------

# Maps npc_id -> { player_id -> list of recent strategies }
player_patterns: Dict[str, Dict[str, List[str]]] = {}
PATTERN_WINDOW = 10  # track last 10 strategies per player


def track_player_patterns(npc_id: str, snapshot: Snapshot) -> None:
    """Record nearby players' current strategies for this NPC."""
    if npc_id not in player_patterns:
        player_patterns[npc_id] = {}
    npc_patterns = player_patterns[npc_id]
    for player in snapshot.players:
        strat = getattr(player, "currentStrategy", "idle") or "idle"
        if player.id not in npc_patterns:
            npc_patterns[player.id] = []
        history = npc_patterns[player.id]
        history.append(strat)
        if len(history) > PATTERN_WINDOW:
            history.pop(0)


def get_dominant_strategy(npc_id: str) -> Optional[str]:
    """Return the dominant player strategy if >= 50% of recent observations."""
    npc_patterns = player_patterns.get(npc_id, {})
    all_strats: List[str] = []
    for history in npc_patterns.values():
        all_strats.extend(history[-PATTERN_WINDOW:])
    if len(all_strats) < 3:
        return None
    counts: Dict[str, int] = {}
    for s in all_strats:
        counts[s] = counts.get(s, 0) + 1
    dominant = max(counts, key=lambda k: counts[k])
    if counts[dominant] / len(all_strats) >= 0.5:
        return dominant
    return None


def adapt_strategy(base_strategy: str, npc_id: str, aggro_bias: float) -> str:
    """Adapt NPC strategy based on player patterns and escalation aggro bias.

    Counter logic:
      - Players mostly attack -> NPC goes aggressive (counter-attack for 20 dmg)
      - Players mostly runaway -> NPC goes stationary (no point chasing)
      - Players mostly idle -> NPC goes aggressive (punish with 25 dmg)

    aggro_bias (0-1) from escalation: probability of overriding to aggressive.
    """
    # Escalation aggro bias: random chance to go aggressive regardless
    if aggro_bias > 0 and random.random() < aggro_bias:
        aggressive_options = ["hunter", "avenger", "sentinel", "spinner"]
        return random.choice(aggressive_options)

    dominant = get_dominant_strategy(npc_id)
    if not dominant:
        return base_strategy

    # Counter the dominant player strategy
    if dominant == "attack":
        # Players attacking a lot -> be aggressive to counter-attack
        return random.choice(["hunter", "avenger", "sentinel"])
    elif dominant == "runaway":
        # Players running -> be stationary, save energy
        return random.choice(["camper", "patrol", "greeter"])
    elif dominant == "idle":
        # Players idle -> punish them aggressively
        return random.choice(["hunter", "spinner", "avenger"])

    return base_strategy


def clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, value))


def stable_seed(text: str) -> int:
    return sum(ord(ch) for ch in text)


def anchor_point(npc_id: str) -> Dict[str, float]:
    """Deterministic anchor per NPC, kept off the exact center."""
    seed = stable_seed(npc_id)
    angle = seed % 360
    radius = 32  # keep anchors away from map center
    cx, cy = 50, 50
    x = cx + math.cos(math.radians(angle)) * radius
    y = cy + math.sin(math.radians(angle)) * radius
    return {"x": round(clamp(x), 1), "y": round(clamp(y), 1)}


def rotate_around(point: Dict[str, float], angle_deg: float, radius: float) -> Dict[str, float]:
    rad = math.radians(angle_deg)
    return {
        "x": round(clamp(point["x"] + math.cos(rad) * radius), 1),
        "y": round(clamp(point["y"] + math.sin(rad) * radius), 1),
    }


def nearest_player(snapshot: Snapshot):
    if not snapshot.players:
        return None
    return min(snapshot.players, key=lambda p: p.distance)


def farthest_player(snapshot: Snapshot):
    if not snapshot.players:
        return None
    return max(snapshot.players, key=lambda p: p.distance)


def nearest_npc(snapshot: Snapshot):
    if not snapshot.npcs:
        return None
    return min(snapshot.npcs, key=lambda n: n.distance)


def make_plan(
    snapshot: Snapshot,
    actions: List[Dict[str, Any]],
    dialogue: str,
    strategy: Optional[str] = None,
    new_memory: Optional[str] = None,
) -> Dict[str, Any]:
    """Wrap actions into a full action plan response."""
    extensions: Dict[str, Any] = {"mode": "demo"}
    if strategy:
        extensions["strategy"] = strategy
    if new_memory:
        extensions["newMemory"] = new_memory
    return {
        "schemaVersion": 1,
        "npcId": snapshot.npc.id,
        "planId": str(uuid.uuid4()),
        "expiresAtTick": snapshot.tick + 50,
        "interruptible": True,
        "dialogue": dialogue,
        "actions": actions[:3],
        "extensions": extensions,
    }


def handle_emergencies(
    snapshot: Snapshot,
    damage_events: List[Any],
    click_events: List[Any],
    strategy: str,
) -> Optional[Dict[str, Any]]:
    aggressive_strategies = {"avenger", "hunter", "camper", "sentinel"}

    if snapshot.health.current < snapshot.health.max * 0.3 and not snapshot.status.isDead:
        home = anchor_point(snapshot.npc.id)
        return make_plan(snapshot, [
            {"type": "MOVE", "params": {"target": home}},
            {"type": "IDLE", "params": {"duration": 3}},
        ], "Ouch... need to retreat!", "panic")

    if damage_events:
        evt = damage_events[-1]
        attacker = next((p for p in snapshot.players if p.id == evt.playerId), None)
        if attacker and strategy in aggressive_strategies:
            tx = clamp(attacker.position.x)
            ty = clamp(attacker.position.y)
            return make_plan(snapshot, [
                {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
                {"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}},
            ], f"You hit me, {evt.playerName}! Retaliating!", strategy)
        if attacker:
            dx = snapshot.position.x - attacker.position.x
            dy = snapshot.position.y - attacker.position.y
            flee_x = clamp(snapshot.position.x + dx * 2)
            flee_y = clamp(snapshot.position.y + dy * 2)
            target = {"x": round(flee_x, 1), "y": round(flee_y, 1)}
        else:
            target = anchor_point(snapshot.npc.id)
        return make_plan(snapshot, [
            {"type": "MOVE", "params": {"target": target}},
        ], f"Took a hit from {evt.playerName}! Falling back!", strategy)

    if click_events:
        evt = click_events[-1]
        clicker = next((p for p in snapshot.players if p.id == evt.playerId), None)
        if clicker:
            tx = clamp(clicker.position.x)
            ty = clamp(clicker.position.y)
            return make_plan(snapshot, [
                {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
                {"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}},
            ], f"Hey {evt.playerName}! Coming over!", strategy)
        return make_plan(snapshot, [
            {"type": "IDLE", "params": {"duration": 2}},
        ], f"Where did {evt.playerName} go?", strategy)

    return None


def strategy_sentinel(snapshot: Snapshot) -> Dict[str, Any]:
    home = anchor_point(snapshot.npc.id)
    target_player = nearest_player(snapshot)
    if target_player:
        tx = clamp(target_player.position.x)
        ty = clamp(target_player.position.y)
        actions = [
            {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
        ]
        if target_player.distance < 12:
            actions.append({"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}})
            dialogue = f"Guard duty! {target_player.name}, keep your distance!"
        else:
            midpoint = {
                "x": round((tx + home["x"]) / 2, 1),
                "y": round((ty + home["y"]) / 2, 1),
            }
            actions[0]["params"]["target"] = midpoint
            dialogue = "Holding the post..."
        return make_plan(snapshot, actions, dialogue, "sentinel")

    angle = (snapshot.tick * 3 + stable_seed(snapshot.npc.id)) % 360
    patrol = rotate_around(home, angle, 10)
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": patrol}},
        {"type": "IDLE", "params": {"duration": 2}},
    ], "On patrol... all clear", "sentinel")


def strategy_hunter(snapshot: Snapshot) -> Dict[str, Any]:
    target_player = farthest_player(snapshot) or nearest_player(snapshot)
    if target_player:
        tx = clamp(target_player.position.x)
        ty = clamp(target_player.position.y)
        actions = [
            {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
        ]
        if target_player.distance < 18:
            actions.append({"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}})
        dialogue = f"Target spotted: {target_player.name}!"
        return make_plan(snapshot, actions, dialogue, "hunter")

    sweep_x = clamp((snapshot.tick * 3 + stable_seed(snapshot.npc.id)) % 100)
    sweep_y = clamp((snapshot.tick * 1.7 + stable_seed(snapshot.npc.id) * 0.5) % 100)
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": {"x": round(sweep_x, 1), "y": round(sweep_y, 1)}}},
    ], "Searching for targets...", "hunter")


def strategy_greeter(snapshot: Snapshot) -> Dict[str, Any]:
    target_player = nearest_player(snapshot)
    if target_player:
        tx = clamp(target_player.position.x)
        ty = clamp(target_player.position.y)
        actions = [
            {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
            {"type": "IDLE", "params": {"duration": 2}},
        ]
        dialogue = f"Hi {target_player.name}! Let's hang out!"
        return make_plan(snapshot, actions, dialogue, "greeter")

    home = anchor_point(snapshot.npc.id)
    angle = (snapshot.tick * 4) % 360
    wander = rotate_around(home, angle, 7)
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": wander}},
        {"type": "IDLE", "params": {"duration": 2}},
    ], "Anyone around?", "greeter")


def strategy_kite(snapshot: Snapshot) -> Dict[str, Any]:
    target_player = nearest_player(snapshot)
    if target_player:
        dx = snapshot.position.x - target_player.position.x
        dy = snapshot.position.y - target_player.position.y
        safe_x = clamp(snapshot.position.x + dx * 1.5)
        safe_y = clamp(snapshot.position.y + dy * 1.5)
        return make_plan(snapshot, [
            {"type": "MOVE", "params": {"target": {"x": round(safe_x, 1), "y": round(safe_y, 1)}}},
            {"type": "IDLE", "params": {"duration": 2}},
        ], "Back off, I'm nervous!", "kite")

    home = anchor_point(snapshot.npc.id)
    drift = {
        "x": round(clamp(home["x"] + math.sin(snapshot.tick / 18) * 12), 1),
        "y": round(clamp(home["y"] + math.cos(snapshot.tick / 20) * 10), 1),
    }
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": drift}},
        {"type": "IDLE", "params": {"duration": 3}},
    ], "Staying low and quiet...", "kite")


def strategy_patrol(snapshot: Snapshot) -> Dict[str, Any]:
    home = anchor_point(snapshot.npc.id)
    radius = 9
    phase = ((snapshot.tick // 25) + stable_seed(snapshot.npc.id)) % 4
    corners = [
        {"x": home["x"] - radius, "y": home["y"] - radius},
        {"x": home["x"] + radius, "y": home["y"] - radius},
        {"x": home["x"] + radius, "y": home["y"] + radius},
        {"x": home["x"] - radius, "y": home["y"] + radius},
    ]
    target = {
        "x": round(clamp(corners[phase]["x"]), 1),
        "y": round(clamp(corners[phase]["y"]), 1),
    }
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": target}},
        {"type": "IDLE", "params": {"duration": 1}},
    ], "Patrolling the route", "patrol")


def strategy_scout(snapshot: Snapshot) -> Dict[str, Any]:
    target_player = farthest_player(snapshot)
    if target_player:
        tx = clamp(target_player.position.x)
        ty = clamp(target_player.position.y)
        actions = [
            {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
        ]
        if target_player.distance < 14:
            actions.append({"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}})
        return make_plan(snapshot, actions, "Scout report: contact!", "scout")

    lane = stable_seed(snapshot.npc.id) % 3
    sweep = (snapshot.tick * 4 + lane * 20) % 100
    target = {
        "x": round(sweep, 1),
        "y": round(clamp((100 - sweep) * (0.5 + lane * 0.1)), 1),
    }
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": target}},
        {"type": "IDLE", "params": {"duration": 2}},
    ], "Mapping the area...", "scout")


def strategy_herder(snapshot: Snapshot) -> Dict[str, Any]:
    buddy = nearest_npc(snapshot)
    player = nearest_player(snapshot)
    if player and buddy:
        midpoint = {
            "x": round((player.position.x + buddy.position.x) / 2, 1),
            "y": round((player.position.y + buddy.position.y) / 2, 1),
        }
        return make_plan(snapshot, [
            {"type": "MOVE", "params": {"target": midpoint}},
        ], f"Keeping {buddy.name} and {player.name} together!", "herder")

    if buddy:
        bx = clamp(buddy.position.x)
        by = clamp(buddy.position.y)
        return make_plan(snapshot, [
            {"type": "MOVE", "params": {"target": {"x": bx, "y": by}}},
            {"type": "IDLE", "params": {"duration": 2}},
        ], f"Following {buddy.name}", "herder")

    home = anchor_point(snapshot.npc.id)
    drift = rotate_around(home, (snapshot.tick * 5) % 360, 6)
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": drift}},
    ], "Looking for the group...", "herder")


def strategy_camper(snapshot: Snapshot) -> Dict[str, Any]:
    home = anchor_point(snapshot.npc.id)
    player = nearest_player(snapshot)
    if player and player.distance < 12:
        tx = clamp(player.position.x)
        ty = clamp(player.position.y)
        return make_plan(snapshot, [
            {"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}},
        ], "Camp intruder detected!", "camper")

    camp = {
        "x": round(clamp(home["x"] + math.sin(snapshot.tick / 15) * 4), 1),
        "y": round(clamp(home["y"] + math.cos(snapshot.tick / 15) * 4), 1),
    }
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": camp}},
        {"type": "IDLE", "params": {"duration": 3}},
    ], "Watching the campfire...", "camper")


def strategy_spinner(snapshot: Snapshot) -> Dict[str, Any]:
    home = anchor_point(snapshot.npc.id)
    player = nearest_player(snapshot)
    angle = (snapshot.tick * 8 + stable_seed(snapshot.npc.id)) % 360
    spin_target = rotate_around(home, angle, 11)
    actions: List[Dict[str, Any]] = [
        {"type": "MOVE", "params": {"target": spin_target}},
    ]
    if player and player.distance < 9:
        tx = clamp(player.position.x)
        ty = clamp(player.position.y)
        actions.append({"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}})
        dialogue = "Spinning up! Come at me!"
    else:
        dialogue = "Spinning around~"
        actions.append({"type": "IDLE", "params": {"duration": 1}})
    return make_plan(snapshot, actions, dialogue, "spinner")


def strategy_wander(snapshot: Snapshot) -> Dict[str, Any]:
    angle = (snapshot.tick % 360) * math.pi / 180
    radius = 14
    cx, cy = snapshot.position.x, snapshot.position.y
    wx = clamp(cx + math.cos(angle) * radius)
    wy = clamp(cy + math.sin(angle) * radius)
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": {"x": round(wx, 1), "y": round(wy, 1)}}},
        {"type": "IDLE", "params": {"duration": 2}},
    ], "Just roaming around...", "wander")


def strategy_avenger(snapshot: Snapshot) -> Dict[str, Any]:
    damage_events = [e for e in snapshot.recentEvents if e.type == "damage_received"]
    if damage_events:
        evt = damage_events[-1]
        attacker = next((p for p in snapshot.players if p.id == evt.playerId), None)
        if attacker:
            tx = clamp(attacker.position.x)
            ty = clamp(attacker.position.y)
            return make_plan(snapshot, [
                {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
                {"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}},
            ], f"Payback time, {evt.playerName}!", "avenger")
    # fallback to hunter-like sweep
    target_player = nearest_player(snapshot)
    if target_player:
        tx = clamp(target_player.position.x)
        ty = clamp(target_player.position.y)
        return make_plan(snapshot, [
            {"type": "MOVE", "params": {"target": {"x": tx, "y": ty}}},
            {"type": "ATTACK", "params": {"target": {"x": tx, "y": ty}}},
        ], f"Stalking {target_player.name}...", "avenger")
    sweep_x = clamp((snapshot.tick * 2 + stable_seed(snapshot.npc.id)) % 100)
    sweep_y = clamp((snapshot.tick * 1.3 + stable_seed(snapshot.npc.id) * 0.7) % 100)
    return make_plan(snapshot, [
        {"type": "MOVE", "params": {"target": {"x": round(sweep_x, 1), "y": round(sweep_y, 1)}}},
        {"type": "IDLE", "params": {"duration": 1}},
    ], "On the hunt for threats...", "avenger")


STRATEGY_HANDLERS: Dict[str, Callable[[Snapshot], Dict[str, Any]]] = {
    "sentinel": strategy_sentinel,
    "hunter": strategy_hunter,
    "greeter": strategy_greeter,
    "kite": strategy_kite,
    "patrol": strategy_patrol,
    "scout": strategy_scout,
    "herder": strategy_herder,
    "camper": strategy_camper,
    "spinner": strategy_spinner,
    "wander": strategy_wander,
    "avenger": strategy_avenger,
}

STRATEGY_ROTATION = list(STRATEGY_HANDLERS.keys())

STRATEGY_OVERRIDES = {
    "npc-villager-1": "greeter",
    "npc-merchant-1": "patrol",
    "npc-wanderer-1": "wander",
    "npc-sentinel-1": "sentinel",
    "npc-scout-1": "scout",
    "npc-greeter-1": "greeter",
    "npc-bruiser-1": "avenger",
    "npc-hermit-1": "camper",
    "npc-herder-1": "herder",
    "npc-prankster-1": "spinner",
    # --- 10 additional NPCs ---
    "npc-stalker-1": "hunter",
    "npc-guardian-1": "sentinel",
    "npc-rogue-1": "kite",
    "npc-monk-1": "camper",
    "npc-raider-1": "avenger",
    "npc-oracle-1": "patrol",
    "npc-berserker-1": "spinner",
    "npc-nomad-1": "wander",
    "npc-phantom-1": "scout",
    "npc-titan-1": "hunter",
}


def choose_strategy(snapshot: Snapshot) -> str:
    if snapshot.extensions.get("strategy"):
        return str(snapshot.extensions["strategy"])
    if snapshot.npc.id in STRATEGY_OVERRIDES:
        return STRATEGY_OVERRIDES[snapshot.npc.id]
    seed = stable_seed(snapshot.npc.id)
    return STRATEGY_ROTATION[seed % len(STRATEGY_ROTATION)]


def check_memory_for_adaptation(snapshot: Snapshot) -> Optional[str]:
    """Check AgentInput memories for recent damage events to adapt behavior."""
    agent_input = snapshot.extensions.get("agentInput")
    if not agent_input or not isinstance(agent_input, dict):
        return None
    memories = agent_input.get("memories", [])
    # Look for recent damage memories (within last 50 ticks)
    for mem in memories:
        if isinstance(mem, dict) and mem.get("ticksAgo", 999) < 50:
            content = mem.get("content", "")
            if "damage" in content.lower() or "hit" in content.lower():
                return "avenger"  # Switch to avenger mode after recent damage
    return None


def build_plan(snapshot: Snapshot) -> Dict[str, Any]:
    """Build a deterministic action plan with varied strategies per NPC."""
    damage_events = [e for e in snapshot.recentEvents if e.type == "damage_received"]
    click_events = [e for e in snapshot.recentEvents if e.type == "player_click"]

    # Track what strategies nearby players are using
    track_player_patterns(snapshot.npc.id, snapshot)

    strategy = choose_strategy(snapshot)

    # Check memories for adaptation (AgentInput v2)
    memory_override = check_memory_for_adaptation(snapshot)
    if memory_override:
        strategy = memory_override

    # Adapt strategy based on player patterns and escalation
    aggro_bias = float(snapshot.extensions.get("aggroBias", 0))
    strategy = adapt_strategy(strategy, snapshot.npc.id, aggro_bias)

    # Generate newMemory for significant events
    new_memory: Optional[str] = None
    if damage_events:
        evt = damage_events[-1]
        new_memory = f"Took damage from {evt.playerName} at tick {evt.tick}"
    elif click_events:
        evt = click_events[-1]
        new_memory = f"Player {evt.playerName} interacted at tick {evt.tick}"

    urgent = handle_emergencies(snapshot, damage_events, click_events, strategy)
    if urgent:
        if new_memory:
            urgent["extensions"] = {**urgent.get("extensions", {}), "newMemory": new_memory}
        return urgent

    handler = STRATEGY_HANDLERS.get(strategy, strategy_wander)
    plan = handler(snapshot)
    if new_memory:
        plan["extensions"] = {**plan.get("extensions", {}), "newMemory": new_memory}
    return plan


@app.post("/snapshot")
async def handle_snapshot(snapshot: Snapshot):
    """Receive snapshot and return hardcoded action plan. No auth required."""
    if snapshot.schemaVersion != 1:
        return {"error": f"Unsupported schema version: {snapshot.schemaVersion}"}

    print(
        f"[demo] npc={snapshot.npc.id} tick={snapshot.tick} "
        f"players={len(snapshot.players)} events={len(snapshot.recentEvents)} "
        f"hp={snapshot.health.current}/{snapshot.health.max}"
    )

    plan = build_plan(snapshot)
    print(f"[demo] -> {plan['dialogue']}")
    return plan


@app.get("/health")
async def health():
    return {"status": "ok", "mode": "demo"}
