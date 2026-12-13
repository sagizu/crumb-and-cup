import { describe, expect, it } from 'vitest';
import {
  COZY_BONUSES,
  CROISSANT_BATCH_SIZE,
  DAY_DURATION_OPTIONS,
  DEFAULT_DAY_DURATION,
  MENU_PRICES,
  PROCESS_TIMES,
  WARM_PASTRY_DURATION,
  YARD_BOUNDS,
} from './config';
import {
  createInitialState,
  findSmartSnapStation,
  setDayDuration,
  spawnCustomer,
  stepGame,
} from './engine';
import type { GameState, InputSnapshot, PlayerState, StationState } from './types';

function emptyInput(): InputSnapshot {
  return {
    p1: { moveX: 0, moveY: 0, pickupPressed: false, actionPressed: false },
    p2: { moveX: 0, moveY: 0, pickupPressed: false, actionPressed: false },
    connectedGamepads: 0,
  };
}

function advanceTime(state: GameState, seconds: number): void {
  const step = 0.05;
  const ticks = Math.ceil(seconds / step);
  for (let i = 0; i < ticks; i += 1) {
    stepGame(state, emptyInput(), step);
  }
}

function faceStation(player: PlayerState, station: StationState): void {
  player.x = station.x + station.w * 0.5;
  player.y = station.y + station.h + 26;
  player.facingX = 0;
  player.facingY = -1;
}

describe('Crumb & Cup — Engine & Sprint 2 Core Loop', () => {
  it('initializes with default 8-minute day length and unified cart stations', () => {
    const state = createInitialState();
    expect(state.settings.dayDurationSeconds).toBe(DEFAULT_DAY_DURATION);
    expect(DAY_DURATION_OPTIONS).toEqual([480, 600, 720]);
    expect(state.players).toHaveLength(2);
    expect(state.stations.length).toBeGreaterThanOrEqual(13);
  });

  it('moves both players smoothly and normalizes diagonal movement', () => {
    const state = createInitialState();
    state.players[0].x = 400;
    state.players[0].y = 400;
    state.players[1].x = 700;
    state.players[1].y = 400;

    const input = emptyInput();
    input.p1.moveX = 1;
    input.p1.moveY = 1;
    input.p2.moveX = -1;
    input.p2.moveY = 0;

    stepGame(state, input, 0.05);

    const p1Dist = Math.hypot(state.players[0].x - 400, state.players[0].y - 400);
    const p2Dist = Math.hypot(state.players[1].x - 700, state.players[1].y - 400);
    expect(p1Dist).toBeCloseTo(p2Dist, 2);
  });

  it('clamps players inside yard bounds and lets them walk through the unified cart aisle', () => {
    const state = createInitialState();
    const startX = state.players[0].x;
    const input = emptyInput();
    input.p1.moveX = -1;

    for (let i = 0; i < 40; i += 1) {
      stepGame(state, input, 0.04);
    }

    expect(state.players[0].x).toBeLessThan(290);
    expect(state.players[0].x).toBeLessThan(startX - 180);
    expect(state.players[0].x).toBeGreaterThanOrEqual(
      YARD_BOUNDS.minX + state.players[0].radius,
    );
  });

  it('crafts Espresso and Latte end-to-end (Grinder -> Espresso -> Frother + Counter co-op)', () => {
    const state = createInitialState();
    const grinder = state.stations.find((s) => s.id === 'grinder')!;
    const espresso = state.stations.find((s) => s.id === 'espresso')!;
    const frother = state.stations.find((s) => s.id === 'frother')!;
    const p1 = state.players[0];

    // 1. Grind coffee beans
    faceStation(p1, grinder);
    const grindIn = emptyInput();
    grindIn.p1.actionPressed = true;
    stepGame(state, grindIn, 0.016);
    expect(state.pendingSounds.some((s) => s.kind === 'grind')).toBe(true);

    advanceTime(state, PROCESS_TIMES.grindBeans + 0.1);
    expect(grinder.item?.kind).toBe('ground_coffee');

    // 2. Pick up ground coffee & brew espresso (3s)
    const pickGround = emptyInput();
    pickGround.p1.pickupPressed = true;
    stepGame(state, pickGround, 0.016);
    expect(p1.heldItem?.kind).toBe('ground_coffee');

    faceStation(p1, espresso);
    const loadEsp = emptyInput();
    loadEsp.p1.pickupPressed = true;
    stepGame(state, loadEsp, 0.016);
    expect(p1.heldItem).toBeNull();
    expect(state.pendingSounds.some((s) => s.kind === 'brew')).toBe(true);

    advanceTime(state, PROCESS_TIMES.brewEspresso + 0.1);
    expect(espresso.item?.kind).toBe('espresso_cup');

    // 3. Pick up espresso, froth milk (3s), and combine into Latte!
    const pickEsp = emptyInput();
    pickEsp.p1.pickupPressed = true;
    stepGame(state, pickEsp, 0.016);
    expect(p1.heldItem?.kind).toBe('espresso_cup');

    faceStation(p1, frother);
    const frothIn = emptyInput();
    frothIn.p1.actionPressed = true;
    stepGame(state, frothIn, 0.016);
    expect(state.pendingSounds.some((s) => s.kind === 'froth')).toBe(true);

    advanceTime(state, PROCESS_TIMES.frothMilk + 0.1);
    expect(frother.item?.kind).toBe('steamed_milk');

    const combineIn = emptyInput();
    combineIn.p1.pickupPressed = true;
    stepGame(state, combineIn, 0.016);
    expect(p1.heldItem?.kind).toBe('latte_cup');
    expect(frother.item).toBeNull();
  });

  it('bakes a batch of 4 Croissants and Sourdough, stocks Display Case, and cools gently without EVER burning', () => {
    const state = createInitialState();
    const bench = state.stations.find((s) => s.id === 'dough_bench')!;
    const oven = state.stations.find((s) => s.id === 'stone_oven')!;
    const display = state.stations.find((s) => s.id === 'display_case')!;
    display.displayStock = []; // start empty to verify exact count
    const p2 = state.players[1];

    // 1. Shape Croissant Tray (Action on Dough Bench)
    faceStation(p2, bench);
    const shapeIn = emptyInput();
    shapeIn.p2.actionPressed = true;
    stepGame(state, shapeIn, 0.016);
    advanceTime(state, PROCESS_TIMES.shapeCroissantTray + 0.1);
    expect(bench.item?.kind).toBe('croissant_tray_raw');

    // 2. Pick up tray & slide into Stone Oven (10s)
    const pickTray = emptyInput();
    pickTray.p2.pickupPressed = true;
    stepGame(state, pickTray, 0.016);

    faceStation(p2, oven);
    const bakeIn = emptyInput();
    bakeIn.p2.pickupPressed = true;
    stepGame(state, bakeIn, 0.016);

    advanceTime(state, PROCESS_TIMES.bakeCroissants + 0.1);
    expect(oven.item?.kind).toBe('croissant_tray_baked');
    expect(oven.item?.warm).toBe(true);

    // 3. Stock Display Case (+4 warm croissants)
    const takeBaked = emptyInput();
    takeBaked.p2.pickupPressed = true;
    stepGame(state, takeBaked, 0.016);

    p2.x = display.x + display.w * 0.5;
    p2.y = display.y - 24;
    p2.facingX = 0;
    p2.facingY = 1;
    const stockIn = emptyInput();
    stockIn.p2.pickupPressed = true;
    stepGame(state, stockIn, 0.016);

    expect(display.displayStock).toHaveLength(CROISSANT_BATCH_SIZE);
    expect(display.displayStock[0].warm).toBe(true);

    // 4. Wait past 45s — croissants cool gently and NEVER burn or disappear!
    advanceTime(state, WARM_PASTRY_DURATION + 2);
    expect(display.displayStock).toHaveLength(CROISSANT_BATCH_SIZE);
    expect(display.displayStock[0].kind).toBe('croissant');
    expect(display.displayStock[0].warm).toBe(false);
  });

  it('serves customers with zero stress, grants warm/swift bonuses, leaves empty cup, and washes at Sink', () => {
    const state = createInitialState();
    state.isOpen = false; // prevent random extra spawns during deterministic test
    const customer = spawnCustomer(state, 'espresso_cup')!;
    expect(customer).not.toBeNull();

    // Move customer directly into waiting state
    customer.x = customer.targetX;
    customer.y = customer.targetY;
    customer.phase = 'waiting_order';

    // Wait 120 seconds — ZERO-STRESS rule: customer NEVER leaves angry!
    advanceTime(state, 120);
    expect(state.customers).toHaveLength(1);
    expect(customer.phase).toBe('waiting_order');

    // Reset waitTime to verify swift bonus as well
    customer.waitTime = 5;
    const table = state.stations.find((s) => s.id === customer.targetStationId)!;
    const p1 = state.players[0];
    p1.heldItem = { kind: 'espresso_cup', warm: true };

    p1.x = table.x + table.w * 0.5;
    p1.y = table.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;

    const serveIn = emptyInput();
    serveIn.p1.pickupPressed = true;
    stepGame(state, serveIn, 0.016);

    expect(state.coins).toBe(MENU_PRICES.espresso_cup + COZY_BONUSES.swiftTipCoins);
    expect(state.servedCount).toBe(1);
    expect(customer.phase).toBe('enjoying');

    // After customer finishes enjoying coffee, an empty_cup remains on the table
    advanceTime(state, COZY_BONUSES.tableEnjoyDurationSec + 0.5);
    expect(table.item?.kind).toBe('empty_cup');
    expect(customer.phase).toBe('leaving');

    // Pick up empty cup and wash at Sink (2s)
    const pickEmpty = emptyInput();
    pickEmpty.p1.pickupPressed = true;
    stepGame(state, pickEmpty, 0.016);
    expect(p1.heldItem?.kind).toBe('empty_cup');

    const sink = state.stations.find((s) => s.id === 'sink')!;
    faceStation(p1, sink);
    const washIn = emptyInput();
    washIn.p1.pickupPressed = true;
    stepGame(state, washIn, 0.016);
    expect(p1.heldItem).toBeNull();
    expect(sink.isWashing).toBe(true);

    advanceTime(state, PROCESS_TIMES.washCup + 0.1);
    expect(sink.isWashing).toBe(false);
    expect(sink.item).toBeNull();
  });

  it('supports cozy yard actions (planter, dog bowl, open sign) and day duration toggle', () => {
    const state = createInitialState();
    const initialHearts = state.cozyHearts;
    const planter = state.stations.find((s) => s.id === 'planter')!;

    state.players[1].x = planter.x - 26;
    state.players[1].y = planter.y + planter.h * 0.5;
    state.players[1].facingX = 1;
    state.players[1].facingY = 0;

    expect(findSmartSnapStation(state.players[1], state.stations)?.id).toBe('planter');

    const actionInput = emptyInput();
    actionInput.p2.actionPressed = true;
    stepGame(state, actionInput, 0.016);
    expect(planter.isActive).toBe(true);
    expect(state.cozyHearts).toBe(initialHearts + 1);

    setDayDuration(state, 720);
    expect(state.settings.dayDurationSeconds).toBe(720);
  });

  it('bakes a Sourdough Loaf and awards warm-from-oven + swift bonus when served to takeaway guest', () => {
    const state = createInitialState();
    state.isOpen = false;
    const bench = state.stations.find((s) => s.id === 'dough_bench')!;
    const oven = state.stations.find((s) => s.id === 'stone_oven')!;
    const counter = state.stations.find((s) => s.id === 'counter')!;
    counter.item = null;
    const p2 = state.players[1];

    // Knead sourdough dough via Pickup on empty Dough Bench
    faceStation(p2, bench);
    const kneadIn = emptyInput();
    kneadIn.p2.pickupPressed = true;
    stepGame(state, kneadIn, 0.016);
    advanceTime(state, PROCESS_TIMES.kneadSourdough + 0.1);
    expect(bench.item?.kind).toBe('sourdough_dough');

    // Pick up & bake in Stone Oven (12s)
    const pickDough = emptyInput();
    pickDough.p2.pickupPressed = true;
    stepGame(state, pickDough, 0.016);

    faceStation(p2, oven);
    const bakeIn = emptyInput();
    bakeIn.p2.pickupPressed = true;
    stepGame(state, bakeIn, 0.016);
    advanceTime(state, PROCESS_TIMES.bakeSourdough + 0.1);
    expect(oven.item?.kind).toBe('sourdough_loaf');
    expect(oven.item?.warm).toBe(true);

    const takeLoaf = emptyInput();
    takeLoaf.p2.pickupPressed = true;
    stepGame(state, takeLoaf, 0.016);

    // Spawn takeaway guest ordering sourdough_loaf
    const guest = spawnCustomer(state, 'sourdough_loaf')!;
    guest.x = guest.targetX;
    guest.y = guest.targetY;
    guest.phase = 'waiting_order';

    const heartsBefore = state.cozyHearts;
    p2.x = counter.x + counter.w * 0.5;
    p2.y = counter.y - 24;
    p2.facingX = 0;
    p2.facingY = 1;
    const serveIn = emptyInput();
    serveIn.p2.pickupPressed = true;
    stepGame(state, serveIn, 0.016);

    expect(state.coins).toBe(
      MENU_PRICES.sourdough_loaf +
        COZY_BONUSES.swiftTipCoins +
        COZY_BONUSES.warmPastryTipCoins,
    );
    expect(state.cozyHearts).toBe(heartsBefore + 2);
    expect(guest.phase).toBe('leaving');
  });
});
