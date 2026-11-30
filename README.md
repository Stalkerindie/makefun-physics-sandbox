# Tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Stalkerindie/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Stalkerindie/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks is an original physics sandbox game for a desktop browser. Build towers, bridges and castles from balls, crates, planks, stone blocks, barrels and bombs, then watch the physics decide whether your structure stands. Grab parts and throw them, pin a beam in mid-air, tune gravity, slow time down, or set a bomb under the whole thing and enjoy the collapse.

The simulation is a rigid-body engine written from scratch for this game — oriented boxes and circles, sequential impulses with friction and restitution, sleeping bodies, breakable wood, mouse-spring dragging and radial explosions. No library, no assets, no network requests: every texture is drawn by the game's own canvas code and every sound is synthesized with WebAudio.

## What is in the game

- **A real build toolbar** — grab/throw, ball, crate, plank, stone, barrel, bomb, pin and erase tools, with a size slider, a gravity slider, pause and slow-motion.
- **Parts that behave** — bouncy rubber balls, breakable wood crates and planks that crack before they give, heavy stone and metal, and bombs with a lit fuse.
- **Scenes to start from** — Playground, Tower, Castle and Bridge, each one click away.
- **Three challenges with visible goals** — Sky Stack (cross the goal-height line), Demolition (knock all three gold star crates off the castle) and Cargo Drop (land three balls in the bin), each with live progress in the HUD and a completion banner.
- **Feel you can read** — impact dust, shadows that shrink with height, explosion shake, and thuds that scale with hit strength.
- **Deterministic screenshot scenes** — `?shot=cover|build|collapse|challenge` renders repeatable demolition, building, tower-collapse and cargo scenes and sets `window.__shotReady` when the frame is ready.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Any static server for `game/` also works.

## Controls

| Input | Does |
| --- | --- |
| Click with a part tool | Place the part (ghost preview shows where) |
| Grab tool + drag | Pick a part up and throw it |
| R | Rotate the part being placed |
| 1–9 | Switch tool |
| Space | Pause / resume |
| C | Clear all parts |
| Sliders | Part size and gravity |

## Layout

- `game/src/physics.js` — the rigid-body engine (collisions, impulses, sleeping, explosions)
- `game/src/bodies.js` — part factories and materials
- `game/src/render.js` — sky, ground, textured parts, particles, shadows, ruler
- `game/src/tools.js` — pointer tools (spawn ghost, grab spring, pin, erase)
- `game/src/challenges.js` — scenes and the three scored challenges
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/main.js` — game loop, HUD, input wiring, screenshot scenes
- `main.ts` — the make.fun entry program that hands in `game/`, `screenshots/` and the dossier
