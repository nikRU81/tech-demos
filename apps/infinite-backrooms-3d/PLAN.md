# PLAN — infinite-backrooms-3d

## Goal

Single-user first-person explorer of an infinite procedural corridor space titled «Коридоры 1986», with deterministic chunk streaming, three atmosphere presets, and phone plus desktop controls.

## Single-user MVP scope

**In**

- Seeded infinite maze of corridors, halls, columns, doorways, alcoves, and recursive door portals
- 5×5 chunk stream around the player, with distant chunks disposed
- Procedural canvas textures, fog, flickering fluorescents, flashlight, head-bob, minimap
- Three presets: «Жёлтый офис 1986», «Заброшенный бассейн», «Ночной архив»
- Touch sticks, WASD, pointer-lock or drag look, `F` flashlight, `E` interact
- Optional synthesized fluorescent hum and footsteps, muted by default
- Russian HUD with renderer name, FPS, sector coordinates, and distance walked

**Out**

- Multiplayer, accounts, saved worlds, backend
- External textures, models, or audio files
- Combat, inventory, or story missions

## Vertical-slice tasks

1. **World core** — `WorldSeed`, `ChunkCoord`, `Cell`, `ChunkPlan`, `PlayerPose`. Deterministic generator and collision solver in `src/world/`, with Bun tests.
2. **Chunk stream** — keep a 5×5 window, dispose chunks outside it, keep memory bounded.
3. **Look** — canvas textures, merged chunk meshes, fog, lights, flashlight, three presets.
4. **Controls** — desktop keyboard and mouse, phone dual-stick, HUD buttons.
5. **HUD and audio** — collapsible drawer for presets and seed, minimap, mute-by-default Web Audio.
6. **Verification** — `bun test`, `bun run build`, headless Chrome screenshots and walkthrough video.

## Stack

| Choice | Rationale |
|--------|-----------|
| Vite + React + TypeScript | Official scaffold, SPA, no server |
| Bun | Repo standard for install, test, and scripts |
| Tailwind CSS + shadcn/ui | HUD drawer and buttons without a custom kit |
| three | WebGL2 first-person scene |
| Canvas 2D | Procedural textures at startup |

## Data shape

The world is a pure function of seed, preset, and chunk coordinate. `ChunkPlan` owns cells, walls, lights, and interactables. The renderer builds meshes from that plan. Collision reads the same plan. React HUD reads a snapshot of player pose and never mutates the scene graph.

## Deferred

- Vercel project wiring after review
- Extra presets beyond the three named atmospheres
- Persistent visit history
