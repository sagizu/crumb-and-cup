# AGENTS.md — Crumb & Cup Project Rules

Welcome to **Crumb & Cup**, a 3D Cozy Local Co-op coffee cart & bakery game for 2 players on the same computer — combining **Overcooked's tactile, readable 2-player kitchen choreography** with **Leafy Corner's warm, sunlit, zero-stress garden serenity**.
All agents working on this repository MUST follow these rules alongside [spec.md](./spec.md) and [TASK_BOARD.md](./TASK_BOARD.md).

---

## 1. Non-Negotiable Cozy Principles
- **Zero Stress:** Customers NEVER have rage meters and NEVER leave angry. Faster service or "fresh from the oven" pastries grant bonus tips and Cozy Hearts, while a slow pace always stays warm and rewarding.
- **No Burned Pastries:** Pastries left in the oven too long never burn into trash — they simply cool down on the counter/display and lose the "fresh from the oven" bonus.
- **Day Cycle (`07:00–19:00`) with Configurable Day Length:** Settings include a day-length toggle of **3.5 / 5 / 8 minutes** (`DAY_DURATION_OPTIONS = [210, 300, 480]`), defaulting to **3.5 minutes** (`210` seconds) for punchy Overcooked × PlateUp pacing. An Open/Closed sign allows closing early, and end-of-day shopping/decorating has zero timer.
- **3D Cozy Diorama Aesthetic (Leafy Corner / Overcooked vibe, No Pixel Art, No Flat Plastic Boxes):** Stylized 3D rendering with Three.js (`PCFSoftShadowMap`, `ACESFilmicToneMapping`, warm `DirectionalLight` + soft `HemisphereLight`), 3/4 isometric camera angle, subtle procedural `CanvasTexture` materials (wood grain, soft dappled grass, warm gravel, striped fabric awning, terracotta), and one unified central coffee cart & bakery caravan.
- **Effortless 2-Player Local Co-op with Live Contextual Prompts:** Simultaneous support for shared keyboard (`WASD` + `E`/`Space` Pickup + `Q` Action 1 + `F` Action 2 for P1; `Arrows` + `Enter`/`Right Shift` Pickup + `/`/`Right Ctrl` Action 1 + `.`/`Numpad0` Action 2 for P2) and 2 controllers via the browser `Gamepad API` (`A`/`X`/`Y`), paired with **Smart Snap** and crisp floating **Contextual Action Prompts** showing each player's exact keys and valid actions right above the targeted station.
- **Zero-Stress Polite Patience:** Customers NEVER have rage meters and NEVER leave angry. To prevent permanently clogged counter queues, unserved guests wait generously (~75s) and then wave goodbye politely with zero penalty, freeing their slot.

---

## 2. Architecture & Separation of Concerns
- **Stack:** `Vite + React + TypeScript + Three.js (3D WebGL) + Vitest`.
- **Directory Layout:**
  - `src/game/` — All game data, simulation, input, 3D Three.js rendering, and Web Audio:
    - `src/game/types.ts` — Shared TypeScript interfaces & types.
    - `src/game/config.ts` — Balance tables, unified cart & yard layout constants, `DAY_DURATION_OPTIONS`, recipes, palette.
    - `src/game/engine.ts` — Pure game simulation & state transitions (ZERO DOM/Three.js imports so it is 100% unit-testable).
    - `src/game/input.ts` — Unified Keyboard + Gamepad API input manager.
    - `src/game/renderer.ts` — Three.js 3D Cozy Diorama renderer, procedural `CanvasTexture` materials, soft shadows, dynamic lighting (07:00–19:00), 3D particles & Smart Highlight.
    - `src/game/audio.ts` — Gentle Web Audio API synthesized SFX with mute toggle.
  - `src/ui/` — Clean React components for HUD, Settings modal (including 8/10/12 min day-length switch), End-of-Day summary, Upgrade Shop, and Yard Decor mode.
- **Performance Target:** Smooth 60 FPS, fixed/clamped `dt` step, no per-frame allocations in hot loops where avoidable, clean `requestAnimationFrame` lifecycle.

---

## 3. Sprint-Based Multi-Agent Workflow
- The project is executed as a sequence of defined **Sprints** (`Sprint 1` through `Sprint 4`, mapped to the Milestones in `spec.md`).
- At the start of every Sprint, **`project-manager`** defines each agent's exact tasks, ownership, and Definition of Done in `TASK_BOARD.md`.
- Every agent stays within its domain and updates task statuses (`TODO` → `IN_PROGRESS` → `REVIEW` → `DONE`) as work progresses.
- Before closing any Sprint:
  1. **`code-reviewer`** audits TypeScript strictness, 60 FPS performance, and clean separation between `src/game/` and `src/ui/`.
  2. **`playtester`** plays a blind live session in the browser (without reading `engine.ts` first) to verify visual readability, contextual prompts, full recipe/serve flow, and zero soft-locks.
  3. **`qa-engineer`** runs `npm run typecheck`, `npm run test`, `npm run build`, adds regression tests for any playtester findings, and verifies the live running app + green GitHub Actions CI after `git push`.

---

## 4. Iron Rule After Every `git push`
After **every** `git push` to GitHub, it is **MANDATORY** to verify:
1. All local checks pass (`npm run typecheck`, `npm run test`, `npm run build`).
2. The **GitHub Actions CI workflow** (`.github/workflows/ci.yml`) for the pushed commit finishes **green (success)**.
3. Any configured **Deployment** (e.g., GitHub Pages or Vercel) finishes **successfully with zero errors**.

**No task or Sprint may be marked `DONE` until CI and Deployment checks are confirmed green.**
