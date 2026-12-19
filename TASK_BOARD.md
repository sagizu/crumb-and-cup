# TASK_BOARD.md — Crumb & Cup Sprint Board

> Managed by `project-manager`. Status values: `TODO` | `IN_PROGRESS` | `REVIEW` | `DONE`.
> **Iron Rule:** No Sprint is marked `DONE` until `code-reviewer` approves, `qa-engineer` verifies live in-browser + unit tests, and GitHub Actions CI (plus any Deployment) is green after `git push`.

---

## Sprint 1 — Playable Cozy Sandbox (Milestone 1)
**Goal:** A warm, illustrated 2D yard for **Crumb & Cup** with 2 smooth local co-op players (Keyboard + Gamepad API), station collision/layout, and Pickup/Drop + Action interactions with Smart Highlight.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S1-1 | `project-manager` | Initialize repo, CI workflow, `AGENTS.md`, `.agents/agents/`, and `TASK_BOARD.md` | GitHub repo `crumb-and-cup` exists, `.github/workflows/ci.yml` committed, 7 agent files & board ready | DONE |
| S1-2 | `game-designer` | Define core types, Cozy palette, yard layout, station metadata, and `DAY_DURATION_OPTIONS` (`[480, 600, 720]`, default `480`) | `src/game/types.ts` and `src/game/config.ts` cover all Milestone 1 stations, 2 players, and balance constants | DONE |
| S1-3 | `game-developer` | Scaffold Vite+React+TS+Vitest app and build pure `engine.ts` + unified `input.ts` (Keyboard + Gamepad API) | 2 players move in 8 directions, collide cleanly with yard bounds/stations, interact (`E`/`Space`, `Enter`/`RShift`, `Q`, `/`/`RCtrl`, Gamepad A/X) with Smart Snap; unit tests pass | DONE |
| S1-4 | `ui-ux-artist` | Render soft 2D illustrated Crumb & Cup yard in `renderer.ts` + clean React shell & HUD/controls legend in `src/ui/` | Coffee cart, bakery corner, 3 picnic tables, potted plants, dog water bowl, warm shadows, Smart Highlight glow, and 2 distinct cozy characters rendered (zero grey boxes) | DONE |
| S1-5 | `audio-juice-designer` | Add gentle Web Audio feedback for sandbox interactions + ambient cozy particles (steam, leaves, sparkle) | Soft Web Audio tones on pickup/drop/action with mute toggle; gentle floating leaves & subtle steam particles | DONE |
| S1-6 | `code-reviewer` | Audit Sprint 1 code for strict TypeScript, 60 FPS loop hygiene, and logic/render separation | Zero `any`, zero DOM imports in `engine.ts`, clean review sign-off | DONE |
| S1-7 | `qa-engineer` | Run `typecheck`, `test`, `build`, test live in built-in browser with screenshot, push and verify CI green | Zero console errors, screenshot captured, GitHub Actions CI passes green | DONE |

---

## Sprint 1.5 — 3D Cozy Diorama & Unified Coffee Cart (Milestone 1.5)
**Goal:** Upgrade the visual layer to a warm, tactile **Three.js 3D Cozy Diorama** (3/4 isometric camera, soft real shadows, procedural `CanvasTexture` materials, cute 3D characters) and unify all stations into **one roomy central Coffee Cart & Bakery Caravan** with an airy, uncluttered HUD.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S1.5-1 | `project-manager` | Update `spec.md`, `AGENTS.md`, and `TASK_BOARD.md` with Sprint 1.5 scope & agent assignments | Docs updated and aligned on 3D Diorama + Unified Cart | DONE |
| S1.5-2 | `game-designer` | Redesign `INITIAL_STATIONS` & cart footprint in `config.ts` into one unified central coffee cart (coffee left, bakery+sink right, counter+display front, open side aisles) | Both players can walk freely inside and out of the cart without bottlenecks | DONE |
| S1.5-3 | `game-developer` | Keep `engine.ts` 100% pure (zero Three.js/DOM imports), adjust player spawns for unified cart, and update Vitest tests for aisle walkability & interactions | All unit tests pass and verify unified cart navigation & Smart Snap | DONE |
| S1.5-4 | `ui-ux-artist` | Replace `renderer.ts` with Three.js 3D Cozy Diorama (`PCFSoftShadowMap`, `ACESFilmicToneMapping`, procedural wood/grass/gravel/fabric textures, 3D cart, 3D trees, string lights, cute 3D characters, glowing Smart Highlight) and declutter `src/ui/App.tsx` (full-bleed viewport, controls moved to Help/Settings) | Warm 3D diorama renders at 60 FPS with zero plastic boxes and airy HUD | DONE |
| S1.5-5 | `code-reviewer` | Audit 60 FPS Three.js lifecycle (no per-frame geometry/material leaks, proper `dispose()`), strict TS, and pure `engine.ts` separation | Clean review sign-off | DONE |
| S1.5-6 | `qa-engineer` | Run `typecheck`, `test`, `build`, verify live 3D WebGL scene in built-in browser (0 console/WebGL errors + comparison screenshot), push and verify CI green | Live 3D screenshot verified, GitHub Actions CI passes green | DONE |

---

## Sprint 2 — Coffee & Bakery Core Loop (Milestone 2)
**Goal:** Full preparation of all 4 MVP menu items (Espresso, Latte/Hafuch, Croissant batch of 4, Sourdough loaf), warm pastry display case, and zero-stress customer orders with tips & Cozy Hearts.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S2-1 | `game-designer` | Finalize 4 MVP recipe timings, prices, warm-from-oven 45s window, and tip/heart formulas in `config.ts` | Balanced zero-stress parameters documented & exported | DONE |
| S2-2 | `game-developer` | Implement station state machines (grinder, espresso, frother, dough bench, stone oven, display case, sink) + customer AI & order serving | All 4 items craftable end-to-end; pastries cool gently instead of burning; customers order, eat, tip, and leave empty cups | DONE |
| S2-3 | `ui-ux-artist` | Render order bubbles, station progress arcs, warm pastry glow, carried items, and updated HUD (coins, hearts) | All recipes & states visually clear at a glance | DONE |
| S2-4 | `audio-juice-designer` | Add brewing hiss, milk froth, oven bell chime, soft serve pop, and coin chime + heart/steam bursts | Audio & particles trigger cleanly on recipe events | DONE |
| S2-5 | `code-reviewer` | Audit state machine edge cases, co-op handoff on counter, and performance | Clean review sign-off | DONE |
| S2-6 | `qa-engineer` | Unit-test full recipe & order loops, live browser E2E test + CI verification | All tests & CI green | DONE |

---

## Sprint 3 — Full Day Cycle (`07:00–19:00`), Counter Flow, Lighting & Dogs (Milestone 3)
**Goal:** Refine the 3D scene & gameplay (counter-only ordering with self-seating guests, wider camera framing, crystal-clear glass display, richer Leafy Corner greenery & carried items) and deliver the full `07:00–19:00` day cycle (`8/10/12` min persisted in `localStorage`), dynamic daylight-to-sunset lighting + automatic `17:30` glowing string lights, dog companions (petting + water bowl), plant watering, and full cozy Web Audio.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S3-1 | `game-designer` | Define 4 time-of-day customer waves (`07:00–11:00`, `11:00–15:00`, `15:00–17:30`, `17:30–19:00`), counter queue positions, and dog/plant Cozy Heart bonuses in `config.ts` & `types.ts` | Wave tables, dog names/colors, and counter queue slots exported cleanly | DONE |
| S3-2 | `game-developer` | Implement counter-only ordering (self-seating to picnic tables & takeaway walkout), live `07:00–19:00` day clock (`480/600/720s`), early close via Open/Closed sign, dog companions (follow, drink from bowl, pet for Cozy Hearts), and `localStorage` settings persistence | Pure `engine.ts` simulates full day, counter queue, dogs, and end-of-day cleanly with passing Vitest tests | DONE |
| S3-3 | `ui-ux-artist` | Pull 3D camera back 15–20% for full yard framing, compact top HUD (unobstructed "Crumb & Cup" sign), transparent glass display hood, upgraded dog water bowl & Leafy Corner plants/wildflowers, items visibly carried in player & customer hands, dynamic 07:00–19:00 sun/sky lighting, automatic 17:30 glowing garlands + point lights, 3D dogs, and live clock + End-of-Day card | Morning & 17:30+ sunset scenes both look warm, sharp, and unobstructed | DONE |
| S3-4 | `audio-juice-designer` | Add cute gentle dog bark SFX, 17:30 garland-on shimmer, day-end bell, and rising steam wisps above hot cups & warm pastries (all respecting Mute) | Audio & particles trigger cleanly with zero autoplay warnings | DONE |
| S3-5 | `code-reviewer` | Audit 60 FPS performance with garland lights/dogs/particles, clean Three.js disposal, and pure `engine.ts` separation | Clean review sign-off | DONE |
| S3-6 | `qa-engineer` | Run `typecheck`, `test`, `build`, verify live 3D app in browser (0 console/WebGL errors), capture Morning + Sunset (>17:30 garlands ON) screenshots, push and confirm CI green | Both screenshots verified, all tests & GitHub Actions CI green | DONE |

---

## Sprint 4 — End-of-Day, Upgrades, Yard Decor & Save (Milestone 4)
**Goal:** Relaxed timer-free end-of-day summary, upgrade & decor shop, free yard furniture placement mode, and automatic `localStorage` persistence.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S4-1 | `game-designer` | Balance upgrade catalog (faster grinder, bigger oven, extra picnic table, umbrellas, botanical corner, dog station, yard props) & prices | Upgrade & decor definitions in `config.ts` & `types.ts` | DONE |
| S4-2 | `game-developer` | Implement upgrade effects, yard decor move/place validation, and `localStorage` save/load (`save.ts`) | Progress, coins, day-length preference, upgrades, and yard layout persist across reloads; unit tests pass | DONE |
| S4-3 | `ui-ux-artist` | Build cozy End-of-Day summary card, Upgrade & Decor Shop modal, interactive 3D Yard Decor Mode (click/drag placement + 3D umbrellas/props/4th table) | Clear, warm paper-style React UI & live 3D upgrades/decor placement | DONE |
| S4-4 | `audio-juice-designer` | Add end-of-day celebration chime, purchase sound, and furniture placement thump/sparkles | Cozy polish complete | DONE |
| S4-5 | `code-reviewer` | Final architecture, 60 FPS, disposal, and persistence safety review | Clean review sign-off | DONE |
| S4-6 | `qa-engineer` | Full regression test (day cycle → summary → buy upgrade → move table → reload persistence), browser verification & CI green | All tests & CI green | DONE |

---

## Sprint 5 — Overcooked Clarity × Leafy Corner Cozy Overhaul (Milestone 5)
**Goal:** Elevate Crumb & Cup from working MVP to unmistakable, joyful 2-player playability: Hero merged **Espresso & Steam Bar**, unmistakable 3D station silhouettes, explicit **3-key controls + 3D-projected player-aware Action Prompts**, zero-guesswork Croissant vs. Sourdough control, polite counter departure (~75s, zero stress), Compost Bin, Smart Display Pickup, **Daily Cozy Special + Crumb & Cup Pairing Combos**, distinct station SFX + time-of-day ambient soundscape, Vite vendor chunking, and our new blind **`playtester`** agent gate.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S5-1 | `project-manager` | Add `.agents/agents/playtester.md`, update `AGENTS.md`, `spec.md`, and `TASK_BOARD.md` with the Overcooked × Leafy Corner vision & Sprint 5 assignments | 8th agent active and docs aligned | DONE |
| S5-2 | `game-designer` | Merge `frother` into `espresso`, add `compost` bin, define `politeLeaveSec: 75`, Daily Special (`+3` coins), and 2-player Pairing Combos (`+5` coins, `+2` hearts) in `config.ts` & `types.ts` | Clear zero-stress rules & constants exported | DONE |
| S5-3 | `game-developer` | Implement 3-action `input.ts` (`E/Q/F`, `Enter/// .`, Gamepad `A/X/Y` + active device tracking), merged Espresso & Steam Bar, explicit Dough Bench (`Q` Croissants / `F` Sourdough), Smart Display Pickup, Compost Bin, polite counter departure, Pairing Combos, and pure `getPlayerPrompt()` + `drainPendingSounds()` in `engine.ts` | Pure `engine.ts` + Vitest tests cover every new mechanic | DONE |
| S5-4 | `audio-juice-designer` | Upgrade `audio.ts` with `masterGain`, unmistakable station signatures (grinder burr, espresso pump+drip, rising milk steam hiss, dough pat, combo chime, polite goodbye, snap tick), and mute-aware time-of-day ambient bed (morning birdsong, breeze, twilight shimmer) | Distinct, cozy zero-autoplay-warning soundscape | DONE |
| S5-5 | `ui-ux-artist` | Rebuild unmistakable 3D station silhouettes (transparent glass bean hopper grinder, hero Italian Espresso & Steam Bar with pressure gauges & steam wand, split Croissant/Sourdough Dough Bench, Compost Bin), Combo & Polite Goodbye bubbles, `projectToScreen()` helper, floating P1/P2/Gamepad **Contextual Action Prompt cards**, and Daily Special HUD pill | Every station & key action is immediately obvious at first glance | DONE |
| S5-6 | `code-reviewer` | Add Vite vendor `manualChunks` (`three`, `react`), extract `src/ui/StationPrompts.tsx`, and audit 60 FPS, disposal, and pure engine boundaries | Zero >500KB chunk warnings; clean `PASS` sign-off | DONE |
| S5-7 | `playtester` | Blind live browser playtest (no reading `engine.ts`): verify station silhouettes, P1/P2 floating prompts, deterministic Croissant/Sourdough & Latte crafting, real customer serving, and file Friction & Fun Report | Zero P0/P1 usability or soft-lock blockers | DONE |
| S5-8 | `qa-engineer` | Run `typecheck`, `test`, `build`, convert any playtester notes into regression tests, verify live screenshots, push and confirm CI green | All tests, screenshots, and GitHub Actions CI green | DONE |

---

## Sprint 6 — Lively Parties, Obstacle-Free Yard Pathing, True Picnic Seating & Digital Order Board (Milestone 6)
**Goal:** Bring the café yard fully to life with obstacle-aware A* pathfinding around picnic tables/props, **Couples (2) & Families (3–4 with kids)** ordering matching multi-item orders, **true 4-seat picnic bench seating** (~30s relaxed stay for ~85% of guests), upgraded multi-item 3D counter bubbles, and a **Two-Tier Digital Order Board** shop upgrade (`50` coins) unlocking an Overcooked-style live Order Ticket Rail + 3D cart display + efficiency tip.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S6-1 | `project-manager` | Define Sprint 6 scope & Definition of Done in `TASK_BOARD.md` | Sprint 6 tracked cleanly | DONE |
| S6-2 | `game-designer` | Add `PartyKind` (`solo`/`couple`/`family`), `order_board` upgrade (`50` coins), realistic dine-in ratios (~85%), ~30s cozy table stay, 4-seat picnic bench coordinates, and party hospitality bonuses in `types.ts` & `config.ts` | Balanced zero-stress party & seating constants exported | DONE |
| S6-3 | `game-developer` | Implement pure 2D grid A* navigation (`src/game/pathfinding.ts`) around tables/cart/props (re-pathing on Decor Move), couple & family party spawning/following/seating, multi-item order fulfillment (up to 4 items), and `order_board` bonus in `engine.ts` | Zero table-clipping; couples/families order, sit together on benches, and pass unit tests | DONE |
| S6-4 | `ui-ux-artist` | Render party companions & shorter 3D kids, true seated bench poses + multi-cup tabletop placement, crisp 1–4 item 3D party order bubbles (`textures.ts`), 3D Digital Order Board screen on the cart, and top-left Overcooked-style `OrderTicketRail.tsx` with held-item P1/P2 matching highlights | Lively seated tables, clear party bubbles, and crisp Order Ticket Rail once purchased | DONE |
| S6-5 | `code-reviewer` | Audit pathfinding performance, GPU disposal for companion/child rigs & party bubble textures, and pure engine separation | Clean `PASS` sign-off at 60 FPS | DONE |
| S6-6 | `playtester` | Blind live browser playtest verifying guests walk around tables without clipping, couples & families sit together on benches, and purchasing the Digital Order Board unlocks the live Order Ticket Rail & 3D screen | Zero P0/P1 visual/UX issues | DONE |
| S6-7 | `qa-engineer` | Run `typecheck`, `test`, `build`, verify live screenshots, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 7 — Challenge, Economy Rebalance, Real Trays & Sink, Restock, Rush Hours & Busboy Helper (Milestone 7)
**Goal:** Transform Crumb & Cup into a genuinely engaging, replayable Cozy Co-op loop with meaningful operational logistics (limited dining trays + dirty tray washing at the Sink, pantry restock crate for beans/milk/flour, Morning & Afternoon Rush Hours, Day-over-Day escalation, Service Streaks, Bronze/Silver/Gold Daily Medal Goals, Cozy vs. Bustling difficulty switch, hireable autonomous 3D Busboy Helper, and accidental Mute-on-Enter bug fix).

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S7-1 | `project-manager` | Define Sprint 7 tasks & DoD in `TASK_BOARD.md` | Sprint 7 tracked cleanly | DONE |
| S7-2 | `game-designer` | Rebalance menu prices, bonuses, tiered Shop pricing (`140–480` coins), `extra_trays` & `busboy_helper` upgrades, Rush Hour windows, Daily Medal Goals, and `cozy`/`bustling` difficulty in `types.ts` & `config.ts` | Day 1 yields ~180–260 coins; multi-day progression feels rewarding | DONE |
| S7-3 | `game-developer` | Fix `Enter` focus/Mute bug in `input.ts`, implement dining trays (`cleanTrays`/`dirty_tray`/Sink washing), `supply_crate` + `supply_basket` restocking, Rush Hour & day scaling, service streaks, daily medals, and A* autonomous `BusboyState` helper in `engine.ts` | Pure `engine.ts` + Vitest suite cover all Sprint 7 mechanics with zero soft-locks | DONE |
| S7-4 | `ui-ux-artist` | Render 3D Wooden Supply Crate, 3D Dirty Serving Trays, hopper bean level visual, and adorable 3D Busboy Helper in `renderer.ts`; add HUD Tray Counter, Rush Badge, Daily Goal Medal tracker, Difficulty toggle in Settings, and blurred HUD buttons in `App.tsx` | Clear at-a-glance operational state with zero clutter | DONE |
| S7-5 | `code-reviewer` | Audit Busboy AI pathing, zero-soft-lock tray/restock rules, GPU disposal, and 60 FPS performance | Clean `PASS` sign-off | DONE |
| S7-6 | `playtester` | Blind live browser playtest verifying Mute bug fix, tray washing at Sink, Pantry Basket restock, Rush Hour pacing, and Busboy Helper clearing tables live | Zero P0/P1 blockers | DONE |
| S7-7 | `qa-engineer` | Run `typecheck`, `test`, `build`, verify live screenshots, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 8 — Active Craft, Cold & Matcha Bar, Brunch Board, VIP Critic, Spills & Snappy 3.5-Min Days (Milestone 8)
**Goal:** Deliver a major leap in moment-to-moment gameplay variety, tactile skill, and lively daily pacing (staying 100% realistic — no arcade Dash): **Barista & Chef Sweet Spot (`★ Perfect!`)**, **Cold & Matcha Bar (`🧊 Iced Latte`, `🍵 Iced Matcha`)**, **Brunch Cutting Board (`🥑 Avocado Toast` ×2 per Sourdough Loaf)**, **snappy 3.5-min default day (`3.5 / 5 / 8 min`)**, **Morning Cyclist Wave (`08:35`)**, **VIP Coffee Critic (`12:30`) with End-of-Day Review**, and **wipeable Coffee Spills**.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S8-1 | `project-manager` | Define Sprint 8 scope in `TASK_BOARD.md` & update day-length options in `AGENTS.md` | Sprint 8 tracked cleanly | DONE |
| S8-2 | `game-designer` | Expand menu to 7 items (`iced_latte`, `iced_matcha`, `avocado_toast`), add `cold_bar` & `prep_board` to cart layout, define Sweet Spot bonus (`+3c, +♥`), snappy `210/300/480s` day lengths, VIP Critic rewards, and Spill constants in `types.ts` & `config.ts` | Balanced 7-item menu & roomy cart layout exported | DONE |
| S8-3 | `game-developer` | Implement Sweet Spot early-pull mastery (`perfect: true`), `cold_bar` (Ice Cup, Iced Latte, Iced Matcha), `prep_board` (Sourdough → 2× Avocado Toast), Morning Cyclists (`08:35`), VIP Critic (`12:30` + review), and wipeable Spills in `engine.ts` + Vitest tests | Pure `engine.ts` + comprehensive Sprint 8 tests pass | DONE |
| S8-4 | `ui-ux-artist` | Render 3D Cold & Matcha Bar, 3D Brunch Cutting Board, 3D Iced Latte / Matcha / Avo Toast / Ice Cup items, golden Sweet Spot progress ring, 3D VIP Critic (beret + scarf), 3D Coffee Spills, and update Order Bubbles / Ticket Rail / Prompts / Critic Review card | Visually distinct stations, items, and live events at 60 FPS | DONE |
| S8-5 | `code-reviewer` | Audit Sprint 8 architecture, 60 FPS GPU disposal (spill meshes, new stations, Sweet Spot ring), and edge cases | Clean `PASS` sign-off | DONE |
| S8-6 | `playtester` | Blind live browser playtest verifying Cold Bar, Brunch Board, Sweet Spot pull, VIP Critic visit, Spill wiping, and snappy 3.5-min pacing | Zero P0/P1 blockers | DONE |
| S8-7 | `qa-engineer` | Run `typecheck`, `test`, `build`, verify live screenshots, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 9 — Phase 1: First-Person Split-Screen Local Co-op Vertical Slice (Milestone 9)
**Goal:** Bring players right inside the sunlit coffee cart in **2-Player First-Person Split-Screen POV**, tuned first-class for **2 Dual-Stick Gamepads** (plus P1 Mouse+Keyboard & Shared Keyboard with Guided Quick-Flip), with a live **1-click Camera Mode toggle (`POV Split` ↔ `Isometric`)** and **Split Layout toggle (`Left/Right` ↔ `Top/Bottom`)** — reusing 100% of our pure `engine.ts` simulation!

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S9-1 | `project-manager` | Define Sprint 9 Phase 1 Vertical Slice scope in `TASK_BOARD.md` | Sprint 9 tracked cleanly | DONE |
| S9-2 | `game-developer` | Add `cameraMode`, `splitLayout`, `yaw`/`pitch`/`quickTurnTargetYaw`, camera-relative FP movement, soft co-op aisle separation, pure 3D ray+cone targeting (`findFirstPersonTarget`), and dual-stick/mouse/quick-turn `input.ts` | Pure `engine.ts` + Vitest tests cover FP movement, look, quick-turn & 3D targeting | DONE |
| S9-3 | `ui-ux-artist` | Implement dual-camera `setViewport`/`setScissor` split-screen in `renderer.ts` (single shadow pass, `THREE.Layers` self-body culling, `clearDepth()` 1st-person hands + held item viewmodels, friendly customer eye/smile accents), per-viewport reticles, split prompts, shared order rail in POV, and HUD/Settings toggles | Smooth 60 FPS split-screen POV with crisp readability & zero visual clutter | DONE |
| S9-4 | `code-reviewer` | Audit dual-camera GPU budget, viewmodel disposal, pure `engine.ts` boundary, and control ergonomics | Clean `PASS` sign-off | DONE |
| S9-5 | `playtester` | Live browser playtest in First-Person Split-Screen (`1280×680`), testing P1/P2 split viewports, 180° flip, crafting, customer sightlines, Isometric toggle, and Top/Bottom split toggle | Zero console/WebGL errors & verified screenshots | DONE |
| S9-6 | `qa-engineer` | Run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 10 — Phase A: Standalone Desktop App + PBR/HDRI Lighting + `.glb` Asset Pipeline + Realistic Close-Up Hero Polish (Milestone 10)
**Goal:** Elevate Crumb & Cup into a standalone Windows Desktop App (`npm run desktop` / `Launch Crumb & Cup.bat` with isolated AppData profile & F11 fullscreen, signed Microsoft Edge `--app` runtime passing Windows WDAC!) and take a major realism leap in First-Person Split-Screen: **HDRI `RoomEnvironment` PBR reflections**, **procedural brushed-metal / veined marble / wood-bump / artisan brick-oven textures**, a production-ready **`GLTFLoader` `.glb` Asset Registry** (`public/models/manifest.json`), **articulated 5-finger First-Person barista hands**, **upgraded realistic Stone Brick Oven (with animated hinged glass door & glowing embers) & Dual-Group Espresso Machine (with live brewing stream)**, and **expressive human character silhouettes (neck, collar, nose, brows, specular eye catchlights)**.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S10-1 | `project-manager` | Define Sprint 10 Phase A scope in `TASK_BOARD.md` | Sprint 10 tracked cleanly | DONE |
| S10-2 | `game-developer` | Add `src/game/assets.ts` (`AssetRegistry` + `GLTFLoader`), `vite.config.ts` `base: './'`, standalone Desktop App launcher (`scripts/launch-desktop.mjs`, `Launch Crumb & Cup.bat`, `public/manifest.webmanifest`, `public/icon.svg`), and Desktop save bridge in `src/game/save.ts` | Standalone Desktop process runs cleanly with isolated AppData profile & zero 404 console spam | DONE |
| S10-3 | `ui-ux-artist` | Add `PMREMGenerator` + `RoomEnvironment` HDRI reflections, brushed metal / marble / wood-bump / brick-oven PBR textures (`textures.ts`), articulated 5-finger POV barista hands, upgraded Brick Stone Oven (hinged glass door + embers + thermometer + peel), upgraded Espresso Machine (grate, walnut portafilters, live brew stream), and realistic character facial/neck/collar detail | Noticeable leap in close-up realism at 60 FPS with leak-free GPU disposal | DONE |
| S10-4 | `code-reviewer` | Audit `assets.ts`, `renderer.ts` HDRI/PBR disposal, Desktop launcher path confinement & error handling, and 60 FPS hygiene | Clean `PASS` sign-off | DONE |
| S10-5 | `playtester` | Live playtest verifying close-up Brick Oven, Espresso Machine, articulated 5-finger POV hands, realistic smiling customers, HDRI reflections, and 0 console/WebGL/404 errors | Verified live screenshot with zero regressions | DONE |
| S10-6 | `qa-engineer` | Verify `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 11 — First-Person Tactile Barista Gameplay, Live Machine Animations, Spatial Alerts & Split-Screen Audio (Milestone 11)
**Goal:** Make First-Person Split-Screen feel genuinely *alive* and hands-on: **physical cup filling under espresso spouts + portafilter twist-lock**, **milk pitcher rising onto the steam wand with live rising steam audio pitch**, **Brick Stone Oven baking glow & hinged glass door**, **rhythmic avocado knife chopping & matcha whisking**, **distinct 5-finger First-Person hand gestures (serve reach / brew / chop / wipe)**, **face-to-face smiling customer nod on serve**, **directional "Behind Your Back" alerts per viewport**, and **gentle P1/P2 stereo panning + window acoustics**!

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S11-1 | `project-manager` | Define Sprint 11 scope & DoD in `TASK_BOARD.md` | Sprint 11 tracked cleanly | DONE |
| S11-2 | `game-developer` | Add `InteractGesture`, `BehindBackAlert`, `SoundEvent.playerId`, `CustomerState.serveNodTimer`, and pure `getBehindBackAlerts()` in `types.ts` & `engine.ts` + Vitest coverage | Pure `engine.ts` + tests cover directional alerts, gestures, and serve nod | DONE |
| S11-3 | `audio-juice-designer` | Upgrade `audio.ts` with player-anchored stereo panning (`-0.35/+0.35`), subtle pitch jitter, portafilter twist-lock clack, live progress-coupled rising steam pitch, and window-facing garden birdsong acoustics | Cozy, clear split-screen audio mix with zero harsh overlap | DONE |
| S11-4 | `ui-ux-artist` | Animate portafilter lock, rising espresso liquid inside cup under spouts, rising steam pitcher, baking oven tray + embers, rhythmic prep knife & matcha whisk, distinct 5-finger POV hand gestures, customer happy nod, and directional alert chips in `renderer.ts` + `SplitScreenHud.tsx` | Every station visibly comes alive up close at 60 FPS | DONE |
| S11-5 | `code-reviewer` | Audit audio node lifecycle/disposal, zero per-frame allocations in machine animations, and pure `engine.ts` boundary | Clean `PASS` sign-off | DONE |
| S11-6 | `playtester` | Live First-Person Split-Screen playtest verifying live espresso brew fill, steam pitcher rise, oven baking, hand gestures, directional behind-back alerts, and 0 console/WebGL errors | Verified live screenshot & smooth gameplay | DONE |
| S11-7 | `qa-engineer` | Run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 12 — Studio-Grade Realistic PBR Overhaul (Equipment, Counters, Products & Atmosphere)
**Goal:** Deliver a dramatic leap in close-up visual realism across the entire café in First-Person Split-Screen: **beveled `RoundedBoxGeometry` fluted-wood & Carrara marble counters**, **LatheGeometry + Physical glass/clearcoat sculpted 3D products** (porcelain cups with handles & rosetta latte art/crema, layered marbled iced drinks, flaky multi-lobe croissants, flour-dusted scored sourdough, detailed avocado toast), **La Marzocco-style Dual-Group Espresso Machine & Mazzer Grinder & 3D-brick Stone Oven**, **boutique café counter props** (syrup bottles, Edison pendant lights, chalkboard menu, tamper), and a **dynamic sunlit Mediterranean Sky Dome**!

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S12-1 | `project-manager` | Define Sprint 12 Realism Overhaul scope in `TASK_BOARD.md` | Sprint 12 tracked cleanly | DONE |
| S12-2 | `ui-ux-artist` | Add high-res PBR textures (fluted wood, veined marble, crema, latte art, sourdough crust, marbled iced drinks, chalkboard menu, sky dome) in `textures.ts`; build dedicated `src/game/itemMeshes.ts` with `LatheGeometry`/`TubeGeometry`/`ExtrudeGeometry`/`MeshPhysicalMaterial` sculpted products; upgrade cart, counters, hero appliances, props, and Sky Dome in `renderer.ts` | Unmistakable studio-grade close-up realism at 60 FPS with leak-free GPU disposal | DONE |
| S12-3 | `code-reviewer` | Audit `itemMeshes.ts` & `renderer.ts` GPU resource tracking/disposal, zero per-frame allocations, and 60 FPS performance | Clean `PASS` sign-off | DONE |
| S12-4 | `playtester` | Live First-Person Split-Screen playtest capturing close-ups of Espresso Machine, Grinder, Brick Oven, Fluted Marble Counter, and sculpted Products | Zero console/WebGL errors & verified high-realism screenshots | DONE |
| S12-5 | `qa-engineer` | Run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 13 — Leafy Corner Art Direction & Atmospheric Overhaul (Milestone 13)
**Goal:** Shift Crumb & Cup decisively away from bright arcade/Overcooked visuals into **Leafy Corner's grounded, serene simulation aesthetic** across BOTH **3/4 Isometric** and **First-Person Split-Screen**: deep directional sun-vs-shadow lighting, **GTAO Ambient Occlusion + soft UnrealBloom post-processing**, muted botanical **sage-plaster / dark slate-paver / warm honey-plank** architecture, **instanced 3D meadow grass + blue wildflowers**, **real sculpted botanical houseplants (Monstera, Fern, Snake Plant, Pothos) & tiered racks**, **proportional 4.8-head human characters with articulated legs/arms (zero ball-puppets!)**, realistic slender POV hands, and a **serene translucent dark-sage corner HUD**.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S13-1 | `project-manager` | Define Sprint 13 Leafy Corner overhaul scope & DoD in `TASK_BOARD.md` | Sprint 13 tracked cleanly | DONE |
| S13-2 | `ui-ux-artist` | Add Leafy Corner textures (`textures.ts`), `src/game/botanicals.ts` (instanced grass/wildflowers, Monstera/Fern/Snake/Pothos, tiered racks, layered trees), `src/game/characters.ts` (proportional articulated humanoids), and upgrade `renderer.ts` (GTAO + UnrealBloom + deep contrast lighting + practical Edison lights + slender POV hands) | Both Isometric and First-Person views unmistakably embody Leafy Corner's grounded cozy simulation look at 60 FPS | DONE |
| S13-3 | `ui-ux-artist` | Redesign `App.css` & order bubbles from thick-outline arcade cards into translucent dark-sage Leafy Corner glass pills & subtle cinema vignette | Serene, mature, minimal UI leaving ~90% of the world unobstructed | DONE |
| S13-4 | `code-reviewer` | Audit `botanicals.ts`, `characters.ts`, `EffectComposer`/GTAO/Bloom disposal, zero per-frame allocations, and pure `engine.ts` separation | Clean `PASS` sign-off | DONE |
| S13-5 | `playtester` | Live verification capturing BOTH **3/4 Isometric** AND **First-Person Split-Screen** screenshots at `1280×680` with 0 console/WebGL errors | Both views visually verified and compared against Leafy Corner reference | DONE |
| S13-6 | `qa-engineer` | Run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 14 — Comprehensive World & Micro-Detail Realism Audit (Milestone 14)
**Goal:** Inspect and polish EVERY single 3D item, station, prop, and botanical element in Crumb & Cup for close-up realism: true-scale **roasted coffee beans** (`InstancedMesh` + coffee-bean bed texture) inside the grinder hopper (no peach-sized balls!), **sculpted artisan sourdough boule** with caramelized crust, 3D split ear & open crumb (no flour lump!), **detailed dough bench, gooseneck brass sink, slatted supply crate, cedar compost bin, hinged A-frame chalkboard easel, slatted trestle picnic tables with ribbed umbrellas & centerpieces, detailed dogs & stoneware bowl, wrought-iron yard props, spoked caravan wheels**, and **alpha-tested painted botanical leaves (Monstera fenestrations, pinnate Ferns, variegated Snake Plant & Pothos), richer branching trees, and natural tufted wildflower meadow grass**.

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S14-1 | `project-manager` | Define Sprint 14 full-world realism audit in `TASK_BOARD.md` | Sprint 14 tracked cleanly | DONE |
| S14-2 | `ui-ux-artist` | Add coffee-bean, artisan sourdough crust+bump, woven rattan, and alpha-tested botanical leaf textures (`textures.ts`); sculpt realistic sourdough boule, rattan-proofed dough, and refined croissants/items (`itemMeshes.ts`) | Bread, croissants, coffee beans, and every café item look unmistakably authentic up close | DONE |
| S14-3 | `ui-ux-artist` | Upgrade grinder hopper beans, dough bench, gooseneck sink, compost caddy, slatted supply crate, trestle picnic tables + 8-ribbed umbrellas, A-frame open sign, stoneware dog bowl + detailed dogs, spoked cart wheels, and iron/oak yard props (`renderer.ts`); upgrade botanical leaf textures, richer branching trees & tufted wildflower meadow (`botanicals.ts`) | Every single prop in the cart and yard stands up to First-Person close-up inspection at 60 FPS | DONE |
| S14-4 | `code-reviewer` | Audit all new geometries, instanced meshes, alpha-tested leaf textures, GPU disposal, and 60 FPS hot-loop safety | Clean `PASS` sign-off | DONE |
| S14-5 | `playtester` | Live browser close-up verification of Grinder Beans, Sourdough Loaf/Display Case, Dough Bench/Sink, Picnic Tables/Yard, and Isometric Overview (0 console/WebGL errors) | Verified close-up + overview screenshots | DONE |
| S14-6 | `qa-engineer` | Run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 15 — Botanical Nursery Stand, Barista Craft Mastery & Dual-Controller Haptics (Milestone 15)
**Goal:** Take Crumb & Cup's co-op gameplay to the next level from Day 1: an interactive **Botanical Plant Nursery Stand (`nursery_stand`)** right beside the cart where players mist plants for a Lush bonus, wrap kraft-paper **Potted Monstera** & **Potted Boston Fern** (with Sweet-Spot timing!) and serve coffee+plant combo guests; **active Barista Caramel Syrup infusion** (`caramel_latte` using the glass syrup bottles!); a **live golden Sweet-Spot Timing Meter** directly inside POV & Isometric station prompts; **per-player Dual-Controller Haptic Rumble** (`Gamepad.vibrationActuator`) + stereo SFX; **2 new Shop upgrades** (`nursery_expansion`, `artisan_syrups`); and **compact responsive POV top HUD**!

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S15-1 | `project-manager` | Define Sprint 15 Nursery, Barista Craft & Haptics scope in `TASK_BOARD.md` | Sprint 15 tracked cleanly | DONE |
| S15-2 | `game-designer` & `game-developer` | Add `nursery_stand`, `potted_monstera`, `potted_fern`, `caramel_latte`, `nursery_expansion`, `artisan_syrups`, `hapticsEnabled`, live `sweetSpot` prompt data, per-player sound `playerId`, and full Vitest coverage in `types.ts`, `config.ts`, `save.ts`, `engine.ts`, `engine.test.ts` | Pure simulation & unit tests verify full Nursery, Caramel Latte, Sweet-Spot & Upgrade loops with zero soft-locks | DONE |
| S15-3 | `audio-juice-designer` & `game-developer` | Add per-player Gamepad Haptics (`triggerHaptic`) in `input.ts` and cozy procedural SFX (`syrup_pump`, `plant_wrap`, `mist_spray`, `sweet_spot`) in `audio.ts` | Distinct tactile feedback & stereo panning for P1 and P2 | DONE |
| S15-4 | `ui-ux-artist` | Sculpt kraft-wrapped 3D `potted_monstera`, `potted_fern`, and drizzled `caramel_latte` (`textures.ts`, `itemMeshes.ts`), build interactive 3D `nursery_stand` & counter syrup pumps (`renderer.ts`), add live golden Sweet-Spot bar & Haptics toggle + compact POV top bar (`SplitScreenHud.tsx`, `StationPrompts.tsx`, `OrderTicketRail.tsx`, `CustomerOrderBubbles.tsx`, `App.tsx`, `App.css`) | Nursery, Caramel Latte & Sweet-Spot meter look lush, readable and crisp in both POV and Isometric at 60 FPS | DONE |
| S15-5 | `code-reviewer` | Audit `engine.ts` purity, `itemMeshes.ts`/`renderer.ts` GPU disposal, `input.ts` safe haptics, and 60 FPS hot-loop hygiene | Clean `PASS` sign-off | DONE |
| S15-6 | `playtester` & `qa-engineer` | Live browser playtest in BOTH POV & Isometric (`0` errors, verified screenshots), run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests, screenshots, and CI green | DONE |

---

## Sprint 16 — Marathon Bug Fixes, 5★ Cozy Heart Reputation, Daily Weather & Full-Week Economy Balance (Milestone 16)
**Goal:** Resolve EVERY bug & economy bottleneck discovered by our 8-Day Co-op Marathon Bot & UX Critic, and deepen multi-day progression from Day 1 through Day 8+: **Busboy oldest-dirty-first + direct chaining + southern fence pathfinding**, **pinch-free `table_4` & prop spacing**, **player morning position reset**, **Espresso Sweet-Spot vs `F` separation**, **Spill prompt non-hijack**, **Firefox `/` preventDefault**, **2-step safe `open_sign` wrap-up + FP wall occlusion**, **full 10-item Couple & Family order variety + Daily Special weighting**, **Cozy Hearts 1★ → 5★ Café Reputation (tip & capacity progression)**, **Daily Weather themes (`sunny`, `breezy_market`, `cozy_drizzle`)**, **2 Tier-2 endgame upgrades (`espresso_mastery`, `garden_gazebo`)**, **duration-scaled Daily Medals**, and **Order Board VIP/SeatKind upgrade value in POV**!

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S16-1 | `project-manager` | Define Sprint 16 Marathon Fix & Full-Week Progression scope in `TASK_BOARD.md` | Sprint 16 tracked cleanly | DONE |
| S16-2 | `game-developer` & `game-designer` | Fix pathfinding southern fence, Busboy oldest-dirty-first + direct chaining, `table_4` & prop spacing, morning player reset, Espresso Sweet-Spot vs `F`, Spill prompt priority, Firefox `/` preventDefault, FP wall occlusion, safe `open_sign`, cold sourdough reheat, VIP review accuracy, Couple/Family menu diversity, 5★ Heart Reputation, Daily Weather, Tier-2 upgrades & balanced full-week economy (`pathfinding.ts`, `input.ts`, `types.ts`, `config.ts`, `engine.ts`) | All 12+ marathon/critic bugs fixed cleanly in pure TypeScript | DONE |
| S16-3 | `ui-ux-artist` | Add 5★ Reputation badge + Daily Weather pill + `OrderTicketRail` VIP/Dine-In badges + gated `order_board` match highlights (`App.tsx`, `OrderTicketRail.tsx`, `App.css`, `renderer.ts` drizzle lighting) | Clear, cozy visual feedback for Reputation & Weather in POV and Isometric | DONE |
| S16-4 | `qa-engineer` | Add Vitest regression tests (`engine.test.ts`), re-run the **8-Day Co-op Marathon Bot** confirming 0 bugs, balanced 5–7 day shop progression, full menu diversity & Busboy table fairness | Zero marathon bugs & green Vitest suite | DONE |
| S16-5 | `code-reviewer` | Full Sprint 16 code & architecture review (`PASS` sign-off) | Clean `PASS` sign-off | DONE |
| S16-6 | `qa-engineer` | Run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests and CI green | DONE |

---

## Sprint 17 — Full Living-Room 2-Controller Polish & 10-Hour Progressive Co-op Campaign (Milestone 17)
**Goal:** Deliver BOTH complete couch-co-op polish AND a true **10+ hour (~80–100+ day) cozy progression campaign** with zero boring grind:
- **Couch Co-op & Simulation Polish:** Pause simulation & lock input when modals are open, full **2-Controller UI Navigation** (Start/Pause, End-of-Day tabs/shop/buy/next-day, Settings, and **Gamepad Yard Decor Mode**!), exterior→interior FP wall occlusion, `OrderTicketRail` `"Walking…"` non-serve guard, shared Spill prompt/action parity, Busboy abort-chaining + multi-side table approach + **2-tray Rolling Cart upgrade**, Dog A* pathing to `dog_bowl`, 2-dog petting stability, accurate Croissant Sweet-Spot text, `prep_board` drop prompt, and FP Mouse-Look Middle-Click Action 2.
- **10-Hour Campaign Architecture:** **4 Seasons × 21 Days (84-Day Year + Festivals on Days 21/42/63/84)** with seasonal 3D lighting, **10-Rank Café Reputation (`1★ → 10★`, `0 → 19,500 ♥`)** with clean Tip Multiplier (`+0% → +50%`) & capacity (`6 → 10`), **Anti-Inflation Rebalanced Economy** (crisp skill bonuses + 15% Wholesale Restock ledger + 8% Staff Tip-Share — always profitable, zero bankruptcy!), **22 Multi-Tier Upgrades (Tiers 1–4, ~124,000c total with Prerequisites & Rank Gates)**, **Daily Co-op Contracts**, **Cozy Stamps**, **8 Named Regulars (Friendship Lv 1 → 5)**, **8 Placeable 3D Yard Props with Yard Charm Tip Bonus**, and **16px high-resolution A* yard navigation**!

| ID | Agent | Task | Definition of Done | Status |
| :--- | :--- | :--- | :--- | :--- |
| S17-1 | `project-manager` | Define Sprint 17 10-Hour Campaign & Couch Polish scope in `TASK_BOARD.md` | Sprint 17 tracked cleanly | DONE |
| S17-2 | `game-designer` & `game-developer` | Implement 4 Seasons + Festivals, 10-Rank Reputation, 22-item 4-Tier Upgrade Tree, Daily Co-op Contracts, 8 Named Regulars, rebalanced economy + wholesale ledger, 16px A* grid + perimeter prop spots, Busboy 2-tray Rolling Cart & abort-chaining, Dog A* pathing, FP exterior wall occlusion, Spill parity & `SaveDataV1` persistence (`types.ts`, `config.ts`, `save.ts`, `pathfinding.ts`, `engine.ts`) | Pure simulation & full Vitest coverage verify 10-hour pacing & zero bugs | DONE |
| S17-3 | `game-developer` & `ui-ux-artist` | Add modal pause/input lock, full 2-Controller UI & Decor Mode navigation (`input.ts`, `App.tsx`), Middle-Click Mouse Action 2 (`input.ts`, `SplitScreenHud.tsx`), `OrderTicketRail` `"Walking…"` state, seasonal 3D lighting & 4 new 3D Yard Props (`renderer.ts`), and 10-hour Campaign HUD/End-of-Day Ledger/Tiered Shop UI (`App.tsx`, `App.css`) | 2 couch players can play multi-day sessions 100% from controllers with lush seasonal visuals | DONE |
| S17-4 | `qa-engineer` | Add Vitest regression tests (`engine.test.ts`, 18/18 PASS) & run a **106-Day Full-Campaign Marathon Bot** confirming 0 critical/pathing/ledger/prompt bugs & exact ~10-hour 4-season upgrade pacing (Day 95 all 22 upgrades, Day 106 10★) | Zero critical bugs & verified 10-hour progression math | DONE |
| S17-5 | `code-reviewer` | Audit pure `engine.ts`, `renderer.ts` GPU disposal for 4 new 3D props, `input.ts` Gamepad UI nav & modal pause, and 60 FPS hot-loop safety | Clean `PASS` sign-off | DONE |
| S17-6 | `qa-engineer` | Run `typecheck`, `test`, `build`, push to GitHub, and confirm CI green | All tests and CI green | DONE |
