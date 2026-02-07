# Bubble Scout Skill
- name: bubble-scout
- version: 1.0.0
- author: demo@world-hack
- language: python

## Supported actions
- MOVE — target `{x,y}` (0-100). Max 30 units per plan.
- ATTACK — target `{x,y}`. Only if target within 15 units.
- IDLE — `{duration}` seconds (1-10).

## Required inputs
- `players` array with distance
- `npc.position`, `npc.id`
- `tick`, `mapId`

## Safety rules
- Skip ATTACK if `status.isDead` or `health.current <= 0`.
- Clamp coordinates to 0-100.
- At most 3 actions per plan; expiresAtTick = tick + 50 by default.

## Extensions used
- `extensions.emotion` (string) optional, values: `calm`, `alert`, `aggressive`.
