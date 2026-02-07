"""Shared Pydantic models for snapshot payload and action plan response."""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class Position(BaseModel):
    x: float
    y: float


class Player(BaseModel):
    id: str
    name: str
    position: Position
    distance: float
    currentStrategy: str = "idle"


class NpcInfo(BaseModel):
    id: str
    name: str
    position: Position
    distance: float


class NpcEvent(BaseModel):
    type: str
    tick: int
    playerName: str
    playerId: str
    details: Dict[str, Any] = Field(default_factory=dict)


class NpcIdentity(BaseModel):
    id: str
    name: str
    spriteId: str


class Health(BaseModel):
    current: float
    max: float
    deathThreshold: float


class Status(BaseModel):
    isDead: bool
    animation: str


class Snapshot(BaseModel):
    schemaVersion: int
    npc: NpcIdentity
    tick: int
    mapId: str
    perceptionRadius: float
    position: Position
    direction: str
    health: Health
    status: Status
    players: List[Player] = Field(default_factory=list)
    npcs: List[NpcInfo] = Field(default_factory=list)
    environment: Dict[str, Any] = Field(default_factory=dict)
    recentEvents: List[NpcEvent] = Field(default_factory=list)
    extensions: Dict[str, Any] = Field(default_factory=dict)


# ========== AgentInput/Output (v2 — aligned with server types.ts) ==========


class MemoryEntry(BaseModel):
    content: str
    type: str  # observation, reflection, plan
    importance: int
    ticksAgo: int


class AgentIdentity(BaseModel):
    id: str
    name: str
    personality: str = ""
    position: Position
    currentAnimation: str = "idle"


class NearbyPlayer(BaseModel):
    id: str
    name: str
    position: Position
    distance: float
    isApproaching: bool = False


class NearbyNPC(BaseModel):
    id: str
    name: str
    position: Position
    distance: float
    relationship: str = "stranger"


class Perception(BaseModel):
    nearbyPlayers: List[NearbyPlayer] = Field(default_factory=list)
    nearbyNPCs: List[NearbyNPC] = Field(default_factory=list)
    area: str = ""


class AgentInput(BaseModel):
    agent: AgentIdentity
    perception: Perception
    memories: List[MemoryEntry] = Field(default_factory=list)
    availableActions: List[str] = Field(default_factory=lambda: ["MOVE", "IDLE", "ATTACK"])
    health: Health
    recentEvents: List[NpcEvent] = Field(default_factory=list)
    extensions: Dict[str, Any] = Field(default_factory=dict)


class PlanAction(BaseModel):
    type: str  # MOVE, IDLE, ATTACK
    params: Dict[str, Any] = Field(default_factory=dict)


class PlanOutput(BaseModel):
    summary: str = ""
    actions: List[PlanAction] = Field(default_factory=list)


class AgentOutput(BaseModel):
    thought: str = ""
    situationImportance: int = 5  # 1-10
    plan: PlanOutput
    newMemory: Optional[str] = None
    tacticalMode: Optional[str] = None
    extensions: Dict[str, Any] = Field(default_factory=dict)
