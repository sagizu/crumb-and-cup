import { describe, expect, it } from 'vitest';
import {
  COZY_BONUSES,
  CROISSANT_BATCH_SIZE,
  DAY_DURATION_OPTIONS,
  DAY_END_MINUTES,
  DAY_START_MINUTES,
  DEFAULT_DAY_DURATION,
  EXTRA_PICNIC_TABLE_BLUEPRINT,
  GARLAND_ON_MINUTES,
  MENU_PRICES,
  PROCESS_TIMES,
  WARM_PASTRY_DURATION,
  YARD_BOUNDS,
  formatClockTime,
  getDayPeriod,
} from './config';
import {
  buyUpgrade,
  buyYardProp,
  createInitialState,
  endDayNow,
  findSmartSnapStation,
  hasUpgrade,
  moveYardItem,
  serializeSaveState,
  setDayDuration,
  spawnCustomer,
  startNextDay,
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

describe('Crumb & Cup — Engine & Sprint 3 Full Day Loop', () => {
  it('initializes at 07:00 with default 8-minute day length and unified cart stations', () => {
    const state = createInitialState();
    expect(state.settings.dayDurationSeconds).toBe(DEFAULT_DAY_DURATION);
    expect(DAY_DURATION_OPTIONS).toEqual([480, 600, 720]);
    expect(state.dayTimeMinutes).toBe(DAY_START_MINUTES);
    expect(formatClockTime(state.dayTimeMinutes)).toBe('07:00');
    expect(state.garlandsOn).toBe(false);
    expect(state.dayEnded).toBe(false);
    expect(state.players).toHaveLength(2);
    expect(state.stations.length).toBeGreaterThanOrEqual(13);
  });

  it('moves both players smoothly, normalizes diagonals, and walks through the unified cart aisle', () => {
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

    // Walk left out of the unified cart aisle
    const state2 = createInitialState();
    const startX = state2.players[0].x;
    const walkLeft = emptyInput();
    walkLeft.p1.moveX = -1;
    for (let i = 0; i < 40; i += 1) {
      stepGame(state2, walkLeft, 0.04);
    }
    expect(state2.players[0].x).toBeLessThan(290);
    expect(state2.players[0].x).toBeLessThan(startX - 180);
    expect(state2.players[0].x).toBeGreaterThanOrEqual(
      YARD_BOUNDS.minX + state2.players[0].radius,
    );
  });

  it('crafts Espresso and Latte end-to-end (Grinder -> Espresso -> Frother)', () => {
    const state = createInitialState();
    const grinder = state.stations.find((s) => s.id === 'grinder')!;
    const espresso = state.stations.find((s) => s.id === 'espresso')!;
    const frother = state.stations.find((s) => s.id === 'frother')!;
    const p1 = state.players[0];

    faceStation(p1, grinder);
    const grindIn = emptyInput();
    grindIn.p1.actionPressed = true;
    stepGame(state, grindIn, 0.016);
    advanceTime(state, PROCESS_TIMES.grindBeans + 0.1);
    expect(grinder.item?.kind).toBe('ground_coffee');

    const pickGround = emptyInput();
    pickGround.p1.pickupPressed = true;
    stepGame(state, pickGround, 0.016);

    faceStation(p1, espresso);
    const loadEsp = emptyInput();
    loadEsp.p1.pickupPressed = true;
    stepGame(state, loadEsp, 0.016);
    advanceTime(state, PROCESS_TIMES.brewEspresso + 0.1);
    expect(espresso.item?.kind).toBe('espresso_cup');

    const pickEsp = emptyInput();
    pickEsp.p1.pickupPressed = true;
    stepGame(state, pickEsp, 0.016);

    faceStation(p1, frother);
    const frothIn = emptyInput();
    frothIn.p1.actionPressed = true;
    stepGame(state, frothIn, 0.016);
    advanceTime(state, PROCESS_TIMES.frothMilk + 0.1);
    expect(frother.item?.kind).toBe('steamed_milk');

    const combineIn = emptyInput();
    combineIn.p1.pickupPressed = true;
    stepGame(state, combineIn, 0.016);
    expect(p1.heldItem?.kind).toBe('latte_cup');
  });

  it('bakes Croissant x4 and Sourdough, stocks Display Case, and cools gently without burning', () => {
    const state = createInitialState();
    const bench = state.stations.find((s) => s.id === 'dough_bench')!;
    const oven = state.stations.find((s) => s.id === 'stone_oven')!;
    const display = state.stations.find((s) => s.id === 'display_case')!;
    display.displayStock = [];
    const p2 = state.players[1];

    faceStation(p2, bench);
    const shapeIn = emptyInput();
    shapeIn.p2.actionPressed = true;
    stepGame(state, shapeIn, 0.016);
    advanceTime(state, PROCESS_TIMES.shapeCroissantTray + 0.1);
    expect(bench.item?.kind).toBe('croissant_tray_raw');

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

    // Wait past 45s — cools gently, NEVER burns or disappears
    advanceTime(state, WARM_PASTRY_DURATION + 2);
    expect(display.displayStock).toHaveLength(CROISSANT_BATCH_SIZE);
    expect(display.displayStock[0].warm).toBe(false);
  });

  it('orders at the Serving Counter ONLY, lets dine-in guests carry their drink to a picnic table, and leaves an empty cup for the sink', () => {
    const state = createInitialState();
    state.isOpen = false;
    const counter = state.stations.find((s) => s.id === 'counter')!;
    counter.item = null;

    const guest = spawnCustomer(state, 'espresso_cup', 'table', false)!;
    expect(guest.phase).toBe('walking_to_counter');
    expect(guest.counterSlot).not.toBeNull();

    // Arrive at counter
    guest.x = guest.targetX;
    guest.y = guest.targetY;
    guest.phase = 'waiting_at_counter';

    // Zero-stress check: waiting 90s at counter never makes guest angry or leave
    advanceTime(state, 90);
    expect(state.customers).toHaveLength(1);
    expect(guest.phase).toBe('waiting_at_counter');

    // Serve at counter
    guest.waitTime = 5;
    const p1 = state.players[0];
    p1.heldItem = { kind: 'espresso_cup', warm: true };
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;

    const serveIn = emptyInput();
    serveIn.p1.pickupPressed = true;
    stepGame(state, serveIn, 0.016);

    // Guest now carries espresso in their own hands and walks to a picnic table!
    expect(state.coins).toBe(MENU_PRICES.espresso_cup + COZY_BONUSES.swiftTipCoins);
    expect(guest.phase).toBe('walking_to_table');
    expect(guest.carriedItem?.kind).toBe('espresso_cup');
    expect(guest.tableStationId).not.toBeNull();

    const assignedTable = state.stations.find((s) => s.id === guest.tableStationId)!;

    // Guest reaches table, sits down, enjoys, then leaves an empty_cup
    advanceTime(state, 4);
    expect(guest.phase).toBe('enjoying');
    expect(assignedTable.item?.kind).toBe('espresso_cup');

    advanceTime(state, COZY_BONUSES.tableEnjoyDurationSec + 0.5);
    expect(assignedTable.item?.kind).toBe('empty_cup');
    expect(guest.phase).toBe('leaving');

    // Player picks up empty cup from table and washes at Sink (2s)
    p1.x = assignedTable.x + assignedTable.w * 0.5;
    p1.y = assignedTable.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;
    const pickEmpty = emptyInput();
    pickEmpty.p1.pickupPressed = true;
    stepGame(state, pickEmpty, 0.016);
    expect(p1.heldItem?.kind).toBe('empty_cup');

    const sink = state.stations.find((s) => s.id === 'sink')!;
    faceStation(p1, sink);
    const washIn = emptyInput();
    washIn.p1.pickupPressed = true;
    stepGame(state, washIn, 0.016);
    expect(sink.isWashing).toBe(true);
    advanceTime(state, PROCESS_TIMES.washCup + 0.1);
    expect(sink.isWashing).toBe(false);
  });

  it('advances 07:00-19:00 day clock at configured speed, turns garlands on at 17:30, and pauses at 19:00', () => {
    const state = createInitialState({ dayDurationSeconds: 480, startHour: 17.4 });
    expect(state.garlandsOn).toBe(false);
    expect(getDayPeriod(state.dayTimeMinutes)).toBe('afternoon');

    // 480s = 8 min -> 1.5 in-game min/sec -> 6 min (17:24 -> 17:30) takes 4 real seconds
    advanceTime(state, 5);
    expect(state.dayTimeMinutes).toBeGreaterThanOrEqual(GARLAND_ON_MINUTES);
    expect(state.garlandsOn).toBe(true);
    expect(getDayPeriod(state.dayTimeMinutes)).toBe('sunset');

    // Advance to 19:00 (remaining ~88.5 in-game mins -> ~60s)
    advanceTime(state, 65);
    expect(state.dayTimeMinutes).toBe(DAY_END_MINUTES);
    expect(state.dayEnded).toBe(true);
    expect(state.isOpen).toBe(false);

    // Start Next Day resets clock cleanly to 07:00 and increments dayNumber
    startNextDay(state);
    expect(state.dayNumber).toBe(2);
    expect(state.dayTimeMinutes).toBe(DAY_START_MINUTES);
    expect(state.dayEnded).toBe(false);
    expect(state.garlandsOn).toBe(false);
    expect(state.isOpen).toBe(true);
  });

  it('supports dog companions (petting + water bowl drinking), plant watering, and early close via Open/Closed sign', () => {
    const state = createInitialState();
    state.isOpen = false;
    const guest = spawnCustomer(state, 'sourdough_loaf', 'takeaway', true)!;
    expect(state.dogs).toHaveLength(1);
    const dog = state.dogs[0];
    expect(dog.ownerId).toBe(guest.id);

    // Place guest & dog inside the yard and pet the dog for +1 Cozy Heart & dog_bark SFX
    guest.x = 500;
    guest.y = 520;
    guest.phase = 'waiting_at_counter';
    dog.x = 536;
    dog.y = 538;

    const heartsBefore = state.cozyHearts;
    state.players[0].x = dog.x + 20;
    state.players[0].y = dog.y;
    const petIn = emptyInput();
    petIn.p1.actionPressed = true;
    stepGame(state, petIn, 0.016);
    expect(dog.petted).toBe(true);
    expect(state.cozyHearts).toBe(heartsBefore + 1);
    expect(state.pendingSounds.some((s) => s.kind === 'dog_bark')).toBe(true);

    // Fill dog water bowl -> dog trots over and drinks for +1 bonus Cozy Heart!
    const bowl = state.stations.find((s) => s.id === 'dog_bowl')!;
    bowl.isActive = true;
    advanceTime(state, 3);
    expect(dog.drankWater).toBe(true);
    expect(state.cozyHearts).toBe(heartsBefore + 2);

    // Water planter for +1 Cozy Heart
    const planter = state.stations.find((s) => s.id === 'planter')!;
    state.players[1].x = planter.x - 26;
    state.players[1].y = planter.y + planter.h * 0.5;
    state.players[1].facingX = 1;
    state.players[1].facingY = 0;
    expect(findSmartSnapStation(state.players[1], state.stations)?.id).toBe('planter');
    const waterIn = emptyInput();
    waterIn.p2.actionPressed = true;
    stepGame(state, waterIn, 0.016);
    expect(planter.isActive).toBe(true);
    expect(state.cozyHearts).toBe(heartsBefore + 3);

    // Day duration switch & early close
    setDayDuration(state, 720);
    expect(state.settings.dayDurationSeconds).toBe(720);
    endDayNow(state);
    expect(state.dayEnded).toBe(true);
  });

  it('buys upgrades & yard props, moves furniture freely (blocking cart overlap), and round-trips save/load cleanly', () => {
    const state = createInitialState();
    state.coins = 300;
    state.dayNumber = 3;
    setDayDuration(state, 600);

    // 1. Purchase Bigger Oven + Extra Picnic Table + Linen Umbrellas
    expect(buyUpgrade(state, 'bigger_oven')).toBe(true);
    expect(buyUpgrade(state, 'bigger_oven')).toBe(false); // cannot buy twice
    expect(buyUpgrade(state, 'extra_table')).toBe(true);
    expect(buyUpgrade(state, 'umbrella_canopy')).toBe(true);
    expect(hasUpgrade(state, 'extra_table')).toBe(true);
    expect(state.stations.some((s) => s.id === 'table_4')).toBe(true);

    // 2. Purchase a Yard Prop (Terracotta Olive Tree)
    const prop = buyYardProp(state, 'olive_pot');
    expect(prop).not.toBeNull();
    expect(state.yardProps).toHaveLength(1);

    // 3. Move table_1 to a valid open yard spot, and reject placing it on top of the coffee cart
    expect(moveYardItem(state, 'table_1', 640, 220)).toBe(false); // overlaps cart!
    expect(moveYardItem(state, 'table_1', 270, 610)).toBe(true);
    const table1 = state.stations.find((s) => s.id === 'table_1')!;
    expect(table1.x + table1.w * 0.5).toBeCloseTo(270, 0);
    expect(table1.y + table1.h * 0.5).toBeCloseTo(610, 0);

    // 4. Serialize & re-hydrate into a brand-new state (simulating page reload from localStorage)
    const snapshot = serializeSaveState(state);
    const reloaded = createInitialState({ savedData: snapshot });

    expect(reloaded.dayNumber).toBe(3);
    expect(reloaded.coins).toBe(state.coins);
    expect(reloaded.settings.dayDurationSeconds).toBe(600);
    expect(reloaded.purchasedUpgrades).toEqual([
      'bigger_oven',
      'extra_table',
      'umbrella_canopy',
    ]);
    expect(reloaded.stations.some((s) => s.id === 'table_4')).toBe(true);
    expect(reloaded.yardProps).toHaveLength(1);
    expect(reloaded.yardProps[0].kind).toBe('olive_pot');

    const reloadedTable1 = reloaded.stations.find((s) => s.id === 'table_1')!;
    expect(reloadedTable1.x).toBe(table1.x);
    expect(reloadedTable1.y).toBe(table1.y);
  });

  it('guards against player soft-locks, narrow cart entrances, and tampered save positions', () => {
    const state = createInitialState();
    state.coins = 200;

    // Extra table blueprint must sit strictly inside YARD_BOUNDS
    expect(EXTRA_PICNIC_TABLE_BLUEPRINT.y + EXTRA_PICNIC_TABLE_BLUEPRINT.h).toBeLessThanOrEqual(
      YARD_BOUNDS.maxY,
    );

    // Reject placing table_1 on top of Player 1 standing in the yard
    state.players[0].x = 260;
    state.players[0].y = 620;
    expect(moveYardItem(state, 'table_1', 260, 620)).toBe(false);

    // Reject squeezing the right cart side entrance (cartNoGo extends to x=1024)
    expect(moveYardItem(state, 'planter', 1010, 260)).toBe(false);

    // Relocate extra_table automatically if another table occupies its default spot
    expect(
      moveYardItem(
        state,
        'table_2',
        EXTRA_PICNIC_TABLE_BLUEPRINT.x + EXTRA_PICNIC_TABLE_BLUEPRINT.w * 0.5,
        EXTRA_PICNIC_TABLE_BLUEPRINT.y + EXTRA_PICNIC_TABLE_BLUEPRINT.h * 0.5,
      ),
    ).toBe(true);
    expect(buyUpgrade(state, 'extra_table')).toBe(true);
    const table4 = state.stations.find((s) => s.id === 'table_4')!;
    expect(table4.x !== EXTRA_PICNIC_TABLE_BLUEPRINT.x || table4.y !== EXTRA_PICNIC_TABLE_BLUEPRINT.y).toBe(true);

    // Tampered save placing table_1 inside the coffee cart & an out-of-bounds prop is rejected safely
    const tampered = serializeSaveState(state);
    tampered.stationPositions.table_1 = { x: 500, y: 200 }; // inside cart!
    tampered.yardProps.push({
      id: 'prop_99',
      kind: 'olive_pot',
      label: 'Bad Prop',
      x: 500,
      y: 200,
      w: 56,
      h: 56,
    });
    const safeReload = createInitialState({ savedData: tampered });
    const safeTable1 = safeReload.stations.find((s) => s.id === 'table_1')!;
    expect(safeTable1.y).toBeGreaterThan(400); // stayed at safe default
    expect(safeReload.yardProps.some((p) => p.id === 'prop_99')).toBe(false);
  });
});
