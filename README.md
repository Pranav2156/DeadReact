# DEADREACT — 3D Arena FPS

A fast-paced 3D browser first-person shooter inspired by `deadshot.io`, built with **pure React (`react` + `react-dom`)** and browser built-ins — **zero Three.js, Babylon.js, physics, or audio libraries**. Features a custom WebGL2 3D renderer, procedural Canvas textures, Web Audio procedural sound effects, single-player AI bots, room-code multiplayer, 6 multi-level arenas, and customizable mobile touch controls.

---

## Features

- **Pure React + Custom WebGL2 Engine**:
  - Perspective 3D world rendering, sky dome atmosphere, directional + hemisphere lighting, specular sheen, dynamic muzzle-flash point lights, stencil-guarded ground shadows, distance fog, and a depth-cleared first-person weapon viewmodel pass.
  - Procedural Canvas 2D textures (`floor`, `asphalt`, `brick`, `sandstone`, `wood`, `container`, `crate`, `metal`, `foliage`, `hazard`, `glass`).
  - Procedural Web Audio synthesizer for weapon shots, reloads, hitmarkers, headshots, footsteps, landings, jump pads, and pickups.
- **6 Distinct Multi-Level Maps**:
  1. **Bastion Yard** (`64×64m`) — Logistics port, enterable brick warehouse, open walk-through containers, cargo truck, gate booth, and dual catwalks.
  2. **Skyline Foundry** (`96×96m`) — 3-tier industrial smelting plant with molten furnace vat, control rooms, cooling silos, and gantry decks.
  3. **Desert Citadel** (`104×104m`) — Sandstone town houses, covered market bazaar stalls, palm oasis, battlements, and central skybridge.
  4. **Neon Docks** (`108×108m`) — Twilight asphalt harbor terminal, customs building, freight trucks, walk-through containers, and crane catwalks.
  5. **Alpine Outpost** (`104×104m`) — Snowy pine forest, enterable timber cabins, snow-cat trucks, and 4-ramp central helipad.
  6. **Overpass Apex** (`112×112m`) — Urban highway viaduct with road markings, stranded vehicles, roadside gas station, brick diner, and subway plaza.
- **Weapons & Movement**:
  - **4 Primaries + Sidearm**: `Vanguard AR`, `Longshot SR` (bolt-action sniper with full scope overlay), `Vector-9` SMG, `Breacher-12` 8-pellet shotgun, plus `P-900 Sidearm`.
  - **Crisp FPS Movement**: Slide (`Shift` / `C`), jump with coyote time & slide-hop momentum, walkable sloped ramps, and jump pads.
  - **Team Privacy & Stealth**: Enemy HP bars and overhead tags are hidden (`getHudSnapshot()` exposes overhead HP bars strictly for TDM teammates).
- **Single-Player Bots & Room-Code Multiplayer**:
  - **Solo Play**: Free-For-All (25 kills) or Team Deathmatch (35 kills) against 2–10 AI bots across 3 skill levels (`Chill`, `Tactical`, `Sweaty`) navigating via unobstructed waypoint graphs.
  - **Multiplayer via Room Codes**: Zero-dependency WebSocket room relay (`/ws`) built with Node's `node:crypto`, supporting 5-character room codes, host-authoritative snapshots with velocity dead-reckoning, optional bot backfill or PvP-only rooms, live ping display, and `BroadcastChannel` local multi-tab fallback.
- **Desktop & Customizable Mobile Touch Controls**:
  - **Desktop**: Raw mouse pointer-lock + keyboard, auto-fullscreen on play.
  - **Mobile**: Toggle via the **MOBILE** checkbox in the lobby or settings; includes a virtual 360° analog joystick, drag-to-look, **hold top-right of screen for hold-to-aim (ADS)**, optional auto-fire, and an interactive **HUD Layout Editor** to drag, reposition, hide/remove, or restore any button (saved in `localStorage`).

---

## Controls

### Desktop (Mouse & Keyboard)
| Input | Action |
| --- | --- |
| `W A S D` / Arrows | Move |
| `Mouse` | Aim (click arena to lock pointer) |
| `Left Click` | Shoot |
| `Right Click` / `E` / `V` | Aim Down Sights (ADS) / Sniper Scope |
| `Space` | Jump / Slide-hop |
| `Shift` / `C` | Slide / Crouch |
| `R` | Reload |
| `1` / `2` / `Q` / `Scroll` | Swap Primary / Sidearm |
| `Tab` | Scoreboard |
| `Esc` | Pause Menu |

### Mobile Touch
- **Left Joystick**: 360° analog movement.
- **Right Screen Drag**: Rotate camera aim (also works while holding **FIRE**).
- **Hold Top-Right Corner**: Hold finger anywhere in the top-right zone to enter Aim/ADS mode strictly while held (release to exit aim).
- **Custom Layout Editor**: Open `SETTINGS` (or Pause Menu) -> **CUSTOMIZE TOUCH BUTTON LAYOUT** to drag buttons anywhere on screen, remove unwanted buttons, or restore defaults.

---

## Project Structure

```text
├── index.html
├── package.json
├── vite.config.js               # Vite config (base: './' + dev/preview /ws relay hook)
├── server/
│   ├── roomRelay.js             # Zero-dependency RFC-6455 WebSocket room-code relay
│   └── standalone.js            # Production HTTP static (dist/) + /health + /ws server
├── src/
│   ├── App.jsx                  # App state machine, fullscreen, & multiplayer wiring
│   ├── main.jsx
│   ├── styles.css
│   ├── engine/
│   │   ├── audio.js             # Web Audio procedural sound synthesizer
│   │   ├── math.js              # vec3, mat4, projection & ray intersection primitives
│   │   ├── meshBuilder.js       # Procedural boxes, cylinders, spheres & ramp wedges
│   │   ├── textures.js          # Offscreen canvas procedural architectural textures
│   │   └── webgl.js             # Custom WebGL2 3D & viewmodel renderer
│   ├── game/
│   │   ├── bots.js              # Waypoint pathfinding & bot combat AI
│   │   ├── map.js               # Bastion map wrapper
│   │   ├── maps.js              # All 6 handcrafted 3D locations + waypoint graphs
│   │   ├── mobileLayout.js      # Default touch button positions & localStorage persistence
│   │   ├── physics.js           # Capsule/circle vs AABB/ramp movement & raycasting
│   │   ├── simulation.js        # Core FPS loop, hitscan, slide, TDM/FFA & net sync
│   │   └── weapons.js           # Weapon definitions & stats
│   ├── net/
│   │   └── multiplayer.js       # /ws WebSocket client + BroadcastChannel fallback
│   └── components/
│       ├── GameCanvas.jsx       # WebGL2 mount, pointer lock & keyboard/mouse bindings
│       ├── HUD.jsx              # Dynamic crosshair, sniper scope, radar, killfeed & scoreboard
│       ├── HudLayoutEditor.jsx  # Drag-to-move & remove/restore touch button editor
│       ├── MainMenu.jsx         # Lobby dock, 6-map preview, multiplayer code & settings
│       ├── MatchEndOverlay.jsx  # Post-match stats & leaderboard
│       ├── MobileControls.jsx   # Analog joystick, top-right hold-to-aim & action pads
│       └── PauseMenu.jsx        # In-match pause, weapon switch & sensitivity controls
└── tests/
    └── game.test.js             # Node built-in test runner suite
```

---

## Local Development

**Requirements**: Node.js `>= 20` (tested on Node `v26.13.0`).

```bash
# Install dependencies
npm install

# Start Vite dev server + WebSocket room relay (port 5173)
npm run dev

# Run automated unit tests (3D math, all 6 maps, physics, mobile, WebSocket relay)
npm test

# Build production bundle into dist/
npm run build

# Run production server (serves dist/, /health, and /ws on PORT or 8080)
npm start
```

---

## Deployment

### Render Web Service (Recommended for Online Multiplayer)
Deploying as a single **Node Web Service** on Render hosts both the static game and the `/ws` room-code relay together:
- **Runtime**: `Node`
- **Region**: Pick the region closest to your players (e.g., `Singapore (Southeast Asia)` for India/Asia)
- **Build Command**: `npm install --include=dev && npm run build`
- **Start Command**: `npm run start`
- **Health Check Path**: `/health`

### GitHub Pages (Single Player Only)
`vite.config.js` sets `base: './'`, so `dist/` deploys cleanly on GitHub Pages for single-player vs. bots (`BroadcastChannel` also connects tabs within the same browser). For cross-device multiplayer from GitHub Pages, deploy `server/standalone.js` separately and build with `VITE_WS_URL=wss://your-relay-host/ws npm run build`.
