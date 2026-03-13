# Neo Studio (Local-First Retro RPG Studio)

Local-first, web-based RPG studio and play platform. Single-player first, scales to multiplayer later.

## Quick Start
1. Set your Gemini keys as a user environment variable:
   - PowerShell:
     [Environment]::SetEnvironmentVariable("GEMINI_API_KEYS","key1,key2,key3","User")
2. Open this folder in your editor.
3. Run the dev server:
   - `node src/dev.js`
   - Open `http://localhost:5173`

## Structure
- src/agents: Agent DM and key rotation
- src/engine: Game engine core
- src/studio: Editor UI shell
- src/shared: Shared utils and schemas
- docs: Specs and plans

## Surprise Feature
Emotion-to-music layer that adapts soundtrack density and harmony without changing the core theme.

## Beta Additions
- Full map editor (beta) at `/editor/`
- Rhythm timing judgments (Perfect/Good/Okay/Miss)
- PWA offline install + local autosave

## Third-Party
See `THIRD_PARTY_NOTICES.md`.

## Policy
- No proprietary IP. Original assets, story, systems only.
- Local-first. Optional online sync later.
