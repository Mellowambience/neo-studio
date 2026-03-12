# Architecture Overview

## Goals
- Local-first and offline-friendly
- Single-player first; multiplayer later
- Original retro RPGs with hybrid visuals (HD-2D vibe)
- Agent DM that adapts to player actions and optional emotions

## Core Layers
- Engine: deterministic 2D tile renderer, scene system, turn-based combat
- Studio: map/sprite/dialog editors, publish pipeline
- Hub: local rooms + optional online lobby
- Agent DM: narrative orchestration and encounter tuning

## Data
- JSON schemas for maps, creatures, items, dialogs, quests
- IndexedDB for offline storage
- CRDT sync (later phase)
