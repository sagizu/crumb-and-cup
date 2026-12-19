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
  SWEET_SPOT,
  WARM_PASTRY_DURATION,
  YARD_BOUNDS,
  formatClockTime,
  getDailyGoalTargets,
  getDailySpecialForDay,
  getDayPeriod,
  getEffectiveSpawnInterval,
  getPicnicTableSeats,
  getRegularFriendshipLevel,
  getReputationForHearts,
  getSeasonForDay,
  getWeatherForDay,
  isFestivalDayNumber,
  isRushHourTime,
} from './config';
import {
  buyUpgrade,
  buyYardProp,
  createInitialState,
  endDayNow,
  findFirstPersonTarget,
  findSmartSnapStation,
  getActiveOrderTickets,
  getBehindBackAlerts,
  getPlayerPrompt,
  getUpgradeLockReason,
  getYardCharmTipBonus,
  hasUpgrade,
  moveYardItem,
  serializeSaveState,
  setCameraMode,
  setDayDuration,
  setDifficulty,
  setHapticsEnabled,
  setSplitLayout,
  spawnCustomer,
  spawnSpill,
  startNextDay,
  stepGame,
} from './engine';
import { findYardPath } from './pathfinding';
import { sanitizeSettings } from './save';
import type { GameState, InputSnapshot, PlayerState, StationState } from './types';

function emptyInput(): InputSnapshot {
  return {
    p1: {
      moveX: 0,
      moveY: 0,
      pickupPressed: false,
      actionPressed: false,
      secondaryActionPressed: false,
    },
    p2: {
      moveX: 0,
      moveY: 0,
      pickupPressed: false,
      actionPressed: false,
      secondaryActionPressed: false,
    },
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

describe('Crumb & Cup — Engine & Sprint 5 Overcooked × Leafy Corner', () => {
  it('initializes at 07:00 with merged Espresso & Steam Bar, Compost Bin, and Daily Special', () => {
    const state = createInitialState();
    expect(state.settings.dayDurationSeconds).toBe(DEFAULT_DAY_DURATION);
    expect(DAY_DURATION_OPTIONS).toEqual([210, 300, 480]);
    expect(state.dayTimeMinutes).toBe(DAY_START_MINUTES);
    expect(formatClockTime(state.dayTimeMinutes)).toBe('07:00');
    expect(state.garlandsOn).toBe(false);
    expect(state.dailySpecial).toBe('croissant');
    expect(state.stations.some((s) => s.id === 'espresso')).toBe(true);
    expect(state.stations.some((s) => s.id === 'cold_bar')).toBe(true);
    expect(state.stations.some((s) => s.id === 'prep_board')).toBe(true);
    expect(state.stations.some((s) => s.id === 'compost')).toBe(true);
    expect(state.stations.some((s) => s.id === 'frother')).toBe(false);
  });

  it('crafts Espresso and steams directly into a Latte on the merged Espresso & Steam Bar', () => {
    const state = createInitialState();
    const grinder = state.stations.find((s) => s.id === 'grinder')!;
    const espresso = state.stations.find((s) => s.id === 'espresso')!;
    const p1 = state.players[0];

    // 1. Grind beans (Q)
    faceStation(p1, grinder);
    const grindIn = emptyInput();
    grindIn.p1.actionPressed = true;
    stepGame(state, grindIn, 0.016);
    advanceTime(state, PROCESS_TIMES.grindBeans + 0.1);
    expect(grinder.item?.kind).toBe('ground_coffee');

    // 2. Pick up ground coffee & brew Espresso on merged Espresso & Steam Bar
    const pickGround = emptyInput();
    pickGround.p1.pickupPressed = true;
    stepGame(state, pickGround, 0.016);

    faceStation(p1, espresso);
    // Contextual prompt should explicitly say Brew Espresso!
    stepGame(state, emptyInput(), 0.016);
    const brewPrompt = getPlayerPrompt(state, 0);
    expect(brewPrompt?.actions.some((a) => a.label.includes('Brew Espresso'))).toBe(true);

    const loadEsp = emptyInput();
    loadEsp.p1.pickupPressed = true;
    stepGame(state, loadEsp, 0.016);
    advanceTime(state, PROCESS_TIMES.brewEspresso + 0.1);
    expect(espresso.item?.kind).toBe('espresso_cup');

    // 3. Press Action 2 (F) right at the Espresso & Steam Bar to steam milk directly into a Latte!
    const readyPrompt = getPlayerPrompt(state, 0);
    expect(readyPrompt?.actions.some((a) => a.slot === 'action2' && a.label.includes('Latte'))).toBe(
      true,
    );

    const steamIn = emptyInput();
    steamIn.p1.secondaryActionPressed = true;
    stepGame(state, steamIn, 0.016);
    advanceTime(state, PROCESS_TIMES.steamMilk + 0.1);
    expect(espresso.item?.kind).toBe('latte_cup');

    const pickLatte = emptyInput();
    pickLatte.p1.pickupPressed = true;
    stepGame(state, pickLatte, 0.016);
    expect(p1.heldItem?.kind).toBe('latte_cup');
  });

  it('gives 100% deterministic Dough Bench controls (Q = Croissants x4, F = Sourdough) and Compost Bin hand-clear', () => {
    const state = createInitialState();
    const bench = state.stations.find((s) => s.id === 'dough_bench')!;
    const oven = state.stations.find((s) => s.id === 'stone_oven')!;
    const display = state.stations.find((s) => s.id === 'display_case')!;
    const compost = state.stations.find((s) => s.id === 'compost')!;
    display.displayStock = [];
    const p2 = state.players[1];

    // Check explicit contextual prompt at Dough Bench
    faceStation(p2, bench);
    stepGame(state, emptyInput(), 0.016);
    const benchPrompt = getPlayerPrompt(state, 1);
    expect(benchPrompt?.actions.some((a) => a.slot === 'action1' && a.label.includes('Croissants'))).toBe(true);
    expect(benchPrompt?.actions.some((a) => a.slot === 'action2' && a.label.includes('Sourdough'))).toBe(true);

    // Action 1 (Q / /) -> Croissant Tray (raw)
    const shapeCroissant = emptyInput();
    shapeCroissant.p2.actionPressed = true;
    stepGame(state, shapeCroissant, 0.016);
    advanceTime(state, PROCESS_TIMES.shapeCroissantTray + 0.1);
    expect(bench.item?.kind).toBe('croissant_tray_raw');

    // Bake in Stone Oven -> Stock Display -> Cool gently after 45s (NEVER burns!)
    const pickTray = emptyInput();
    pickTray.p2.pickupPressed = true;
    stepGame(state, pickTray, 0.016);

    faceStation(p2, oven);
    const bakeIn = emptyInput();
    bakeIn.p2.pickupPressed = true;
    stepGame(state, bakeIn, 0.016);
    advanceTime(state, PROCESS_TIMES.bakeCroissants + 0.1);
    expect(oven.item?.kind).toBe('croissant_tray_baked');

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

    advanceTime(state, WARM_PASTRY_DURATION + 2);
    expect(display.displayStock).toHaveLength(CROISSANT_BATCH_SIZE);
    expect(display.displayStock[0].warm).toBe(false);

    // Action 2 (F / .) on Dough Bench -> Sourdough Dough deterministically!
    faceStation(p2, bench);
    const kneadSourdough = emptyInput();
    kneadSourdough.p2.secondaryActionPressed = true;
    stepGame(state, kneadSourdough, 0.016);
    advanceTime(state, PROCESS_TIMES.kneadSourdough + 0.1);
    expect(bench.item?.kind).toBe('sourdough_dough');

    // Pick up dough and compost it cleanly at Compost Bin
    const pickDough = emptyInput();
    pickDough.p2.pickupPressed = true;
    stepGame(state, pickDough, 0.016);
    expect(p2.heldItem?.kind).toBe('sourdough_dough');

    faceStation(p2, compost);
    const dropCompost = emptyInput();
    dropCompost.p2.pickupPressed = true;
    stepGame(state, dropCompost, 0.016);
    expect(p2.heldItem).toBeNull();
    expect(state.pendingSounds.some((s) => s.kind === 'compost')).toBe(true);
  });

  it('prevents stuck counter guests with polite zero-stress departure after 75s and supports 2-player Crumb & Cup Combos', () => {
    const state = createInitialState();
    state.isOpen = false;
    const counter = state.stations.find((s) => s.id === 'counter')!;
    counter.item = null;

    // 1. Polite zero-stress departure after 75s frees counterSlot with zero coin/heart penalty
    const patientGuest = spawnCustomer(state, 'espresso_cup', 'table', false, null)!;
    patientGuest.x = patientGuest.targetX;
    patientGuest.y = patientGuest.targetY;
    patientGuest.phase = 'waiting_at_counter';
    const heartsBefore = state.cozyHearts;

    advanceTime(state, COZY_BONUSES.politeLeaveSec + 0.5);
    expect(patientGuest.politeDeparted).toBe(true);
    expect(patientGuest.counterSlot).toBeNull();
    expect(patientGuest.phase).toBe('leaving');
    expect(state.cozyHearts).toBe(heartsBefore); // zero penalty!

    // 2. Two-player Crumb & Cup Pairing Combo (Latte + Croissant)
    const comboGuest = spawnCustomer(state, 'latte_cup', 'table', false, 'croissant')!;
    comboGuest.x = comboGuest.targetX;
    comboGuest.y = comboGuest.targetY;
    comboGuest.phase = 'waiting_at_counter';

    // P1 delivers Latte (1/2)
    const p1 = state.players[0];
    p1.heldItem = { kind: 'latte_cup', warm: true };
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;
    const serve1 = emptyInput();
    serve1.p1.pickupPressed = true;
    stepGame(state, serve1, 0.016);
    expect(comboGuest.orderDone).toBe(true);
    expect(comboGuest.order2Done).toBe(false);
    expect(comboGuest.phase).toBe('waiting_at_counter');

    // P2 delivers Warm Croissant (2/2 -> Crumb & Cup Combo! +Daily Special +Warm +Swift +Combo!)
    const p2 = state.players[1];
    p2.heldItem = { kind: 'croissant', warm: true, warmTimer: 40 };
    p2.x = counter.x + counter.w * 0.5 + 30;
    p2.y = counter.y - 24;
    p2.facingX = 0;
    p2.facingY = 1;
    const serve2 = emptyInput();
    serve2.p2.pickupPressed = true;
    stepGame(state, serve2, 0.016);

    expect(comboGuest.order2Done).toBe(true);
    expect(comboGuest.phase).toBe('walking_to_table');
    expect(state.servedCount).toBe(1);
    expect(state.pendingSounds.some((s) => s.kind === 'combo')).toBe(true);
    expect(state.coins).toBe(
      MENU_PRICES.latte_cup +
        MENU_PRICES.croissant +
        COZY_BONUSES.dailySpecialCoins +
        COZY_BONUSES.warmPastryTipCoins +
        COZY_BONUSES.swiftTipCoins +
        COZY_BONUSES.comboTipCoins,
    );
  });

  it('advances 07:00-19:00 day clock, turns garlands on at 17:30, pauses at 19:00, and rotates Daily Special on Day 2', () => {
    const state = createInitialState({ dayDurationSeconds: 480, startHour: 17.4 });
    expect(state.garlandsOn).toBe(false);
    expect(getDayPeriod(state.dayTimeMinutes)).toBe('afternoon');

    advanceTime(state, 5);
    expect(state.dayTimeMinutes).toBeGreaterThanOrEqual(GARLAND_ON_MINUTES);
    expect(state.garlandsOn).toBe(true);

    advanceTime(state, 65);
    expect(state.dayTimeMinutes).toBe(DAY_END_MINUTES);
    expect(state.dayEnded).toBe(true);

    startNextDay(state);
    expect(state.dayNumber).toBe(2);
    expect(state.dailySpecial).toBe('iced_latte');
    expect(state.dayTimeMinutes).toBe(DAY_START_MINUTES);
    expect(state.garlandsOn).toBe(false);
  });

  it('supports dogs (petting & water bowl), plant watering, upgrades, decor safety, and save/load round-trip', () => {
    const state = createInitialState();
    state.isOpen = false;
    state.coins = 7000;
    state.dayNumber = 3;
    setDayDuration(state, 300);

    const guest = spawnCustomer(state, 'sourdough_loaf', 'takeaway', true, null)!;
    const dog = state.dogs[0];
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

    // Upgrades & Decor safety
    expect(EXTRA_PICNIC_TABLE_BLUEPRINT.y + EXTRA_PICNIC_TABLE_BLUEPRINT.h).toBeLessThanOrEqual(
      YARD_BOUNDS.maxY,
    );
    expect(buyUpgrade(state, 'bigger_oven')).toBe(true);
    expect(buyUpgrade(state, 'extra_table')).toBe(true);
    expect(buyUpgrade(state, 'umbrella_canopy')).toBe(true);
    expect(hasUpgrade(state, 'extra_table')).toBe(true);
    expect(buyYardProp(state, 'olive_pot')).not.toBeNull();

    // Soft-lock guard & cart entrance guard
    state.players[0].x = 260;
    state.players[0].y = 620;
    expect(moveYardItem(state, 'table_1', 260, 620)).toBe(false);
    expect(moveYardItem(state, 'table_1', 640, 220)).toBe(false);
    expect(moveYardItem(state, 'planter', 1010, 260)).toBe(false);

    // Valid move & save/load round-trip
    state.players[0].x = 478;
    state.players[0].y = 256;
    expect(moveYardItem(state, 'table_1', 270, 610)).toBe(true);
    const table1 = state.stations.find((s) => s.id === 'table_1')!;
    const snapshot = serializeSaveState(state);
    const reloaded = createInitialState({ savedData: snapshot });
    expect(reloaded.dayNumber).toBe(3);
    expect(reloaded.settings.dayDurationSeconds).toBe(300);
    expect(reloaded.stations.find((s) => s.id === 'table_1')!.x).toBe(table1.x);
    expect(reloaded.stations.some((s) => s.id === 'table_4')).toBe(true);

    // Planter smart snap & early close
    const planter = state.stations.find((s) => s.id === 'planter')!;
    state.players[1].x = planter.x - 26;
    state.players[1].y = planter.y + planter.h * 0.5;
    state.players[1].facingX = 1;
    state.players[1].facingY = 0;
    expect(findSmartSnapStation(state.players[1], state.stations)?.id).toBe('planter');
    endDayNow(state);
    expect(state.dayEnded).toBe(true);
  });

  it('keeps concurrent steam wand prompts/actions consistent, suppresses occupied table Take prompts, and extends combo grace time', () => {
    const state = createInitialState();
    state.isOpen = false;
    const espresso = state.stations.find((s) => s.id === 'espresso')!;
    const counter = state.stations.find((s) => s.id === 'counter')!;
    const table1 = state.stations.find((s) => s.id === 'table_1')!;
    const p1 = state.players[0];

    // 1. Concurrent brew deck busy + ready side steam wand
    espresso.progress = 0.4;
    espresso.processDuration = 3.0;
    espresso.processingOutput = 'espresso_cup';
    espresso.steamReady = true;
    p1.x = espresso.x + espresso.w * 0.5;
    p1.y = espresso.y + espresso.h + 18;
    p1.facingX = 0;
    p1.facingY = -1;
    p1.heldItem = { kind: 'espresso_cup', warm: true };
    stepGame(state, emptyInput(), 0.016);

    const pourPrompt = getPlayerPrompt(state, 0);
    expect(pourPrompt?.actions.some((a) => a.slot === 'pickup' && a.label.includes('Latte'))).toBe(true);

    const pressPour = emptyInput();
    pressPour.p1.pickupPressed = true;
    stepGame(state, pressPour, 0.016);
    expect(state.players[0].heldItem?.kind).toBe('latte_cup');
    expect(espresso.steamReady).toBe(false);

    // Also allow taking ready steamed milk with empty hands while main deck is busy
    espresso.steamReady = true;
    p1.heldItem = null;
    stepGame(state, emptyInput(), 0.016);
    const takeMilkPrompt = getPlayerPrompt(state, 0);
    expect(takeMilkPrompt?.actions.some((a) => a.slot === 'pickup' && a.label.includes('Steamed Milk'))).toBe(true);
    const pressTake = emptyInput();
    pressTake.p1.pickupPressed = true;
    stepGame(state, pressTake, 0.016);
    expect(state.players[0].heldItem?.kind).toBe('steamed_milk');

    // 2. Occupied picnic table must NOT show an invalid [E] Take prompt
    table1.item = { kind: 'latte_cup', warm: true };
    const seatedGuest = spawnCustomer(state, 'latte_cup', 'table', false, null)!;
    seatedGuest.phase = 'enjoying';
    seatedGuest.enjoyTimer = 5;
    seatedGuest.tableStationId = table1.id;
    p1.heldItem = null;
    p1.x = table1.x + table1.w * 0.5;
    p1.y = table1.y + table1.h + 18;
    p1.facingX = 0;
    p1.facingY = -1;
    stepGame(state, emptyInput(), 0.016);
    expect(getPlayerPrompt(state, 0)).toBeNull();

    // 3. Partial combo delivery (1/2) gives a generous co-op grace window
    counter.item = null;
    const comboGuest = spawnCustomer(state, 'espresso_cup', 'takeaway', false, 'croissant')!;
    comboGuest.x = comboGuest.targetX;
    comboGuest.y = comboGuest.targetY;
    comboGuest.phase = 'waiting_at_counter';
    comboGuest.waitTime = COZY_BONUSES.politeLeaveSec - 2; // 73s elapsed!

    p1.heldItem = { kind: 'espresso_cup', warm: true };
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;
    const deliver1 = emptyInput();
    deliver1.p1.pickupPressed = true;
    stepGame(state, deliver1, 0.016);
    expect(comboGuest.orderDone).toBe(true);
    expect(comboGuest.waitTime).toBeLessThanOrEqual(comboGuest.maxWaitTime - 39);
  });

  it('routes guests around picnic tables via A*, serves Couple & Family parties onto 4 bench seats, and unlocks Digital Order Board', () => {
    const state = createInitialState();
    state.isOpen = false;
    state.coins = 420;

    // 1. Unlock Digital Order Board upgrade (380 coins)
    expect(buyUpgrade(state, 'order_board')).toBe(true);
    expect(hasUpgrade(state, 'order_board')).toBe(true);
    expect(state.coins).toBe(40);

    // 2. Obstacle-free A* pathfinding routes AROUND picnic tables (never cutting straight through table interiors!)
    const table2 = state.stations.find((s) => s.id === 'table_2')!;
    const path = findYardPath(
      state,
      table2.x - 45,
      table2.y + table2.h * 0.5,
      table2.x + table2.w + 45,
      table2.y + table2.h * 0.5,
    );
    expect(path.length).toBeGreaterThan(1);
    for (const pt of path) {
      const insideTable =
        pt.x > table2.x + 2 &&
        pt.x < table2.x + table2.w - 2 &&
        pt.y > table2.y + 2 &&
        pt.y < table2.y + table2.h - 2;
      expect(insideTable).toBe(false);
    }

    // 3. Family party (4 people: 2 adults + 2 kids) with 4 items & live Digital Order Board ticket
    const counter = state.stations.find((s) => s.id === 'counter')!;
    counter.item = null;
    const family = spawnCustomer(
      state,
      'latte_cup',
      'table',
      false,
      null,
      'family',
      ['latte_cup', 'espresso_cup', 'croissant', 'croissant'],
    )!;
    expect(family.partyKind).toBe('family');
    expect(family.companions.length).toBe(3); // 1 second adult + 2 kids!
    expect(family.companions.filter((c) => c.isChild).length).toBe(2);
    expect(family.orderItems.length).toBe(4);
    expect(family.maxWaitTime).toBe(
      COZY_BONUSES.politeLeaveSec + 3 * COZY_BONUSES.extraItemPatienceSec,
    );

    // Arrive at counter & verify Digital Order Ticket Rail snapshot
    family.x = family.targetX;
    family.y = family.targetY;
    family.path = [];
    family.phase = 'waiting_at_counter';
    const tickets = getActiveOrderTickets(state);
    expect(tickets.length).toBe(1);
    expect(tickets[0].partyKind).toBe('family');
    expect(tickets[0].items.length).toBe(4);

    // Deliver all 4 items across P1 & P2
    const p1 = state.players[0];
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;
    const coinsBefore = state.coins;
    const heartsBefore = state.cozyHearts;
    const toServe: ('latte_cup' | 'espresso_cup' | 'croissant')[] = [
      'latte_cup',
      'espresso_cup',
      'croissant',
      'croissant',
    ];
    for (const itemKind of toServe) {
      p1.heldItem = { kind: itemKind, warm: true, warmTimer: 40 };
      const serveIn = emptyInput();
      serveIn.p1.pickupPressed = true;
      stepGame(state, serveIn, 0.016);
    }

    expect(family.phase).toBe('walking_to_table');
    expect(family.tableStationId).not.toBeNull();
    expect(family.tableItems.length).toBe(4);
    // Earned Family Feast (+8) + Order Board (+1) + Swift (+3) + 2x Warm Oven + 2x Daily Special (Day 1 = croissant)
    expect(state.cozyHearts).toBeGreaterThanOrEqual(
      heartsBefore + COZY_BONUSES.familyBonusHearts,
    );
    expect(state.coins).toBe(
      coinsBefore +
        MENU_PRICES.latte_cup +
        MENU_PRICES.espresso_cup +
        MENU_PRICES.croissant * 2 +
        (getDailySpecialForDay(1) === 'croissant' ? COZY_BONUSES.dailySpecialCoins * 2 : 0) +
        COZY_BONUSES.warmPastryTipCoins * 2 +
        COZY_BONUSES.swiftTipCoins +
        COZY_BONUSES.familyTipCoins +
        COZY_BONUSES.orderBoardTipCoins,
    );

    // Advance until family walks around tables and sits on all 4 wooden bench seats
    advanceTime(state, 10);
    expect(family.phase).toBe('enjoying');
    const assignedTable = state.stations.find((s) => s.id === family.tableStationId)!;
    const seats = getPicnicTableSeats(assignedTable);
    expect(Math.hypot(family.x - seats[0].x, family.y - seats[0].y)).toBeLessThan(2);
    for (const comp of family.companions) {
      const expectedSeat = seats[comp.seatIndex];
      expect(Math.hypot(comp.x - expectedSeat.x, comp.y - expectedSeat.y)).toBeLessThan(2);
    }
    expect(family.enjoyTimer).toBeGreaterThan(15);
  });

  it('enforces dining tray loop + Sink washing, Pantry Crate restocking, Rush Hours, Daily Medals, and autonomous Busboy Helper', () => {
    const state = createInitialState({ startHour: 9 }); // 09:00 = Morning Coffee Rush!
    state.isOpen = false;
    expect(state.isRushHour).toBe(true);
    expect(isRushHourTime(9 * 60)).toBe(true);

    // Difficulty switch speeds up spawn cadence in Bustling mode
    const cozyGap = getEffectiveSpawnInterval(9 * 60, 1, 'cozy');
    setDifficulty(state, 'bustling');
    const bustlingGap = getEffectiveSpawnInterval(9 * 60, 1, 'bustling');
    expect(bustlingGap).toBeLessThan(cozyGap);
    setDifficulty(state, 'cozy');

    // 1. Pantry Crate restocking loop for empty Grinder beans
    const grinder = state.stations.find((s) => s.id === 'grinder')!;
    const crate = state.stations.find((s) => s.id === 'supply_crate')!;
    grinder.stock = 0;
    const p1 = state.players[0];
    p1.x = grinder.x + grinder.w * 0.5;
    p1.y = grinder.y + grinder.h + 18;
    p1.facingX = 0;
    p1.facingY = -1;
    const tryGrind = emptyInput();
    tryGrind.p1.actionPressed = true;
    stepGame(state, tryGrind, 0.016);
    expect(grinder.processDuration).toBe(0); // Blocked while empty!

    // Pick up Pantry Basket at Supply Crate and refill Grinder
    p1.x = crate.x + crate.w + 18;
    p1.y = crate.y + crate.h * 0.5;
    p1.facingX = -1;
    p1.facingY = 0;
    const grabBasket = emptyInput();
    grabBasket.p1.pickupPressed = true;
    stepGame(state, grabBasket, 0.016);
    expect(state.players[0].heldItem?.kind).toBe('supply_basket');

    p1.x = grinder.x + grinder.w * 0.5;
    p1.y = grinder.y + grinder.h + 18;
    p1.facingX = 0;
    p1.facingY = -1;
    const refillIn = emptyInput();
    refillIn.p1.pickupPressed = true;
    stepGame(state, refillIn, 0.016);
    expect(grinder.stock).toBe(grinder.maxStock);
    expect(state.players[0].heldItem).toBeNull();

    // 2. Dining Trays + Zero Soft-Lock Fallback when 0 trays remain
    const counter = state.stations.find((s) => s.id === 'counter')!;
    counter.item = null;
    state.cleanTrays = 0;
    const fallbackGuest = spawnCustomer(state, 'espresso_cup', 'table', false, null)!;
    fallbackGuest.x = fallbackGuest.targetX;
    fallbackGuest.y = fallbackGuest.targetY;
    fallbackGuest.path = [];
    fallbackGuest.phase = 'waiting_at_counter';
    p1.heldItem = { kind: 'espresso_cup', warm: true };
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;
    const serveNoTray = emptyInput();
    serveNoTray.p1.pickupPressed = true;
    stepGame(state, serveNoTray, 0.016);
    expect(fallbackGuest.phase).toBe('leaving'); // Clean Eco Take-Away fallback — zero soft-lock!

    // 3. Daily Goal Bronze Medal award
    const goals = getDailyGoalTargets(1, 'cozy');
    state.dailyServed = goals.bronze - 1;
    state.cleanTrays = 4;
    const bronzeGuest = spawnCustomer(state, 'espresso_cup', 'takeaway', false, null)!;
    bronzeGuest.x = bronzeGuest.targetX;
    bronzeGuest.y = bronzeGuest.targetY;
    bronzeGuest.path = [];
    bronzeGuest.phase = 'waiting_at_counter';
    p1.heldItem = { kind: 'espresso_cup', warm: true };
    const serveBronze = emptyInput();
    serveBronze.p1.pickupPressed = true;
    stepGame(state, serveBronze, 0.016);
    expect(state.dailyMedal).toBe('bronze');

    // 4. Protect Dirty Trays from accidental composting right beside the Wash Sink!
    const compost = state.stations.find((s) => s.id === 'compost')!;
    p1.heldItem = { kind: 'dirty_tray' };
    p1.x = compost.x + compost.w * 0.5;
    p1.y = compost.y + compost.h + 16;
    p1.facingX = 0;
    p1.facingY = -1;
    const tryCompostTray = emptyInput();
    tryCompostTray.p1.pickupPressed = true;
    stepGame(state, tryCompostTray, 0.016);
    expect(state.players[0].heldItem?.kind).toBe('dirty_tray');
    p1.heldItem = null;

    // 5. Hire Autonomous 3D Busboy Helper ("Nadav") -> clears dirty_tray off table_1 -> washes at Sink -> restores cleanTrays!
    state.coins = 3600;
    expect(buyUpgrade(state, 'busboy_helper')).toBe(true);
    expect(state.busboy).not.toBeNull();
    const table1 = state.stations.find((s) => s.id === 'table_1')!;
    table1.item = { kind: 'dirty_tray' };
    state.cleanTrays = 3;

    advanceTime(state, 24);
    expect(table1.item).toBeNull();
    expect(state.cleanTrays).toBe(4);
  });

  it('supports Cold & Matcha Bar, Brunch Cutting Board (x2 Avocado Toast), Sweet Spot Perfect bonus, VIP Critic & Spills', () => {
    const state = createInitialState({ startHour: 12.48 }); // Just before 12:30 VIP Critic!
    const coldBar = state.stations.find((s) => s.id === 'cold_bar')!;
    const prepBoard = state.stations.find((s) => s.id === 'prep_board')!;
    const counter = state.stations.find((s) => s.id === 'counter')!;
    counter.item = null;
    const p1 = state.players[0];

    // 1. Cold & Matcha Bar: whisk Iced Matcha (F) + pull early inside Sweet Spot (68%–96%) for ★ Perfect!
    p1.x = coldBar.x + coldBar.w * 0.5;
    p1.y = coldBar.y - 22;
    p1.facingX = 0;
    p1.facingY = 1;
    const whiskIn = emptyInput();
    whiskIn.p1.secondaryActionPressed = true;
    stepGame(state, whiskIn, 0.016);
    expect(coldBar.processingOutput).toBe('iced_matcha');

    // Advance into the golden Sweet Spot window
    const sweetTime = PROCESS_TIMES.whiskMatcha * ((SWEET_SPOT.min + SWEET_SPOT.max) * 0.5);
    advanceTime(state, sweetTime);
    expect(coldBar.progress).toBeGreaterThanOrEqual(SWEET_SPOT.min);
    expect(coldBar.progress).toBeLessThanOrEqual(SWEET_SPOT.max);

    const sweetPrompt = getPlayerPrompt(state, 0);
    expect(sweetPrompt?.actions.some((a) => a.label.includes('Perfect'))).toBe(true);

    // Pull Perfect early!
    const pullPerfect = emptyInput();
    pullPerfect.p1.pickupPressed = true;
    stepGame(state, pullPerfect, 0.016);
    expect(coldBar.item?.kind).toBe('iced_matcha');
    expect(coldBar.item?.perfect).toBe(true);

    // Pick up ★ Perfect Iced Matcha
    const takeMatcha = emptyInput();
    takeMatcha.p1.pickupPressed = true;
    stepGame(state, takeMatcha, 0.016);
    expect(p1.heldItem?.kind).toBe('iced_matcha');
    expect(p1.heldItem?.perfect).toBe(true);

    // 2. Cold & Matcha Bar: Iced Latte by pouring Espresso over ice
    p1.heldItem = { kind: 'espresso_cup', warm: true };
    const pourIced = emptyInput();
    pourIced.p1.pickupPressed = true;
    stepGame(state, pourIced, 0.016);
    advanceTime(state, PROCESS_TIMES.icedLatte + 0.1);
    expect(coldBar.item?.kind).toBe('iced_latte');
    coldBar.item = null;

    // 3. Brunch Cutting Board: Sourdough Loaf -> 2x Avocado Toast via extraSlices!
    p1.x = prepBoard.x + prepBoard.w * 0.5;
    p1.y = prepBoard.y - 22;
    p1.facingX = 0;
    p1.facingY = 1;
    p1.heldItem = { kind: 'sourdough_loaf', warm: true };
    const startSlice = emptyInput();
    startSlice.p1.actionPressed = true;
    stepGame(state, startSlice, 0.016);
    advanceTime(state, PROCESS_TIMES.sliceAvoToast + 0.1);
    expect(prepBoard.item?.kind).toBe('avocado_toast');
    expect(prepBoard.extraSlices).toBe(1);

    // First pickup yields toast #1 while toast #2 stays on the board!
    const takeToast1 = emptyInput();
    takeToast1.p1.pickupPressed = true;
    stepGame(state, takeToast1, 0.016);
    expect(p1.heldItem?.kind).toBe('avocado_toast');
    expect(prepBoard.item?.kind).toBe('avocado_toast');
    expect(prepBoard.extraSlices).toBe(0);

    // 4. VIP Coffee Critic arrives at 12:30 -> serve full tasting order for +25c, +4♥ & 5-star review!
    advanceTime(state, 5);
    const vip = state.customers.find((c) => c.isVip);
    expect(vip).toBeDefined();
    expect(state.vipVisitedToday).toBe(true);
    vip!.x = vip!.targetX;
    vip!.y = vip!.targetY;
    vip!.path = [];
    vip!.phase = 'waiting_at_counter';

    const coinsBeforeVip = state.coins;
    const heartsBeforeVip = state.cozyHearts;
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;
    for (const entry of vip!.orderItems) {
      p1.heldItem = { kind: entry.item, perfect: true };
      const serveVip = emptyInput();
      serveVip.p1.pickupPressed = true;
      stepGame(state, serveVip, 0.016);
    }
    expect(state.criticReview).not.toBeNull();
    expect(state.cozyHearts).toBeGreaterThanOrEqual(
      heartsBeforeVip + COZY_BONUSES.vipBonusHearts,
    );
    expect(state.coins).toBeGreaterThanOrEqual(
      coinsBeforeVip + COZY_BONUSES.vipTipCoins + SWEET_SPOT.bonusCoins * 2,
    );

    // 5. Coffee Spill: slows player slightly when walking through & wipes cleanly with Action 1 (+3c, +1♥)
    state.spills.push({ id: 99, x: 540, y: 500, radius: 34 });
    p1.heldItem = null;
    p1.x = 540;
    p1.y = 500;
    stepGame(state, emptyInput(), 0.016);
    expect(p1.highlightedSpillId).toBe(99);
    const spillPrompt = getPlayerPrompt(state, 0);
    expect(spillPrompt?.title).toContain('Spill');

    const coinsBeforeSpill = state.coins;
    const heartsBeforeSpill = state.cozyHearts;
    const wipeIn = emptyInput();
    wipeIn.p1.actionPressed = true;
    stepGame(state, wipeIn, 0.016);
    expect(state.spills.length).toBe(0);
    expect(state.coins).toBe(coinsBeforeSpill + COZY_BONUSES.spillCleanCoins);
    expect(state.cozyHearts).toBe(heartsBeforeSpill + 1);

    // 6. Stone Oven & Display Case preserve ★ Perfect flag from Sweet Spot dough + startNextDay cleanup + legacy save migration
    const oven = state.stations.find((s) => s.id === 'stone_oven')!;
    const display = state.stations.find((s) => s.id === 'display_case')!;
    display.displayStock = [];
    oven.item = null;
    p1.heldItem = { kind: 'croissant_tray_raw', perfect: true };
    faceStation(p1, oven);
    const loadPerfectTray = emptyInput();
    loadPerfectTray.p1.pickupPressed = true;
    stepGame(state, loadPerfectTray, 0.016);
    advanceTime(state, PROCESS_TIMES.bakeCroissants + 0.1);
    const bakedTray = state.stations.find((s) => s.id === 'stone_oven')!.item;
    expect(bakedTray?.kind).toBe('croissant_tray_baked');
    expect(bakedTray?.perfect).toBe(true);

    const pickPerfectBaked = emptyInput();
    pickPerfectBaked.p1.pickupPressed = true;
    stepGame(state, pickPerfectBaked, 0.016);
    p1.x = display.x + display.w * 0.5;
    p1.y = display.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;
    const stockPerfect = emptyInput();
    stockPerfect.p1.pickupPressed = true;
    stepGame(state, stockPerfect, 0.016);
    expect(display.displayStock[0]?.perfect).toBe(true);

    // startNextDay resets all daily event flags & spills cleanly
    state.spills.push({ id: 100, x: 520, y: 258, radius: 34 });
    state.cyclistWaveTriggered = true;
    startNextDay(state);
    expect(state.spills.length).toBe(0);
    expect(state.vipVisitedToday).toBe(false);
    expect(state.cyclistWaveTriggered).toBe(false);
    expect(state.criticReview).toBeNull();

    // Legacy 600s / 720s save settings migrate cleanly to 300s / 480s
    expect(sanitizeSettings({ dayDurationSeconds: 600 }).dayDurationSeconds).toBe(300);
    expect(sanitizeSettings({ dayDurationSeconds: 720 }).dayDurationSeconds).toBe(480);
  });

  it('supports First-Person Split-Screen camera-relative movement, dual-stick look, smooth 180° quick-turn, and 3D ray targeting', () => {
    const state = createInitialState({ cameraMode: 'first_person', splitLayout: 'vertical' });
    state.isOpen = false;
    const p1 = state.players[0];
    const counter = state.stations.find((s) => s.id === 'counter')!;
    const espresso = state.stations.find((s) => s.id === 'espresso')!;

    // Default First-Person spawn faces South (+Z, yaw = 0) straight toward the Serving Counter
    expect(state.settings.cameraMode).toBe('first_person');
    expect(state.settings.splitLayout).toBe('vertical');
    expect(p1.yaw).toBe(0);
    expect(findFirstPersonTarget(p1, state.stations)?.id).toBe(counter.id);

    // Camera-relative forward (moveY = -1) while facing South (yaw = 0) advances +Y toward the counter
    const startY = p1.y;
    const walkFwd = emptyInput();
    walkFwd.p1.moveY = -1;
    stepGame(state, walkFwd, 0.05);
    expect(p1.y).toBeGreaterThan(startY);

    // Smooth 180° Quick-Turn flips P1 around to face North (-Z, yaw = PI) toward the Espresso & Steam Bar!
    p1.x = espresso.x + espresso.w * 0.5;
    p1.y = 256;
    p1.yaw = 0;
    const flipIn = emptyInput();
    flipIn.p1.quickTurnPressed = true;
    stepGame(state, flipIn, 0.05);
    advanceTime(state, 0.35);
    expect(Math.abs(p1.yaw - Math.PI)).toBeLessThan(0.05);
    expect(p1.facingY).toBeLessThan(-0.95);
    expect(findFirstPersonTarget(p1, state.stations)?.id).toBe(espresso.id);

    // Right-stick look turns yaw and clamps pitch safely
    const lookIn = emptyInput();
    lookIn.p1.lookX = 1;
    lookIn.p1.lookY = -1;
    stepGame(state, lookIn, 0.05);
    expect(p1.yaw).toBeLessThan(Math.PI);
    expect(p1.pitch).toBeGreaterThan(-0.16);

    // Mode & layout toggles persist cleanly across save/load
    setSplitLayout(state, 'horizontal');
    setCameraMode(state, 'isometric');
    const saved = serializeSaveState(state);
    const reloaded = createInitialState({ savedData: saved });
    expect(reloaded.settings.cameraMode).toBe('isometric');
    expect(reloaded.settings.splitLayout).toBe('horizontal');
  });

  it('produces directional Behind-Your-Back spatial alerts, distinct hand gestures, customer serve nod, and stereo playerId sound tags', () => {
    const state = createInitialState({ cameraMode: 'first_person' });
    state.isOpen = false;
    const p1 = state.players[0];
    const oven = state.stations.find((s) => s.id === 'stone_oven')!;
    const counter = state.stations.find((s) => s.id === 'counter')!;

    // 1. P1 faces South (+Z, yaw=0) at counter while Stone Oven directly behind has a ready baked tray -> 'behind' alert!
    p1.x = oven.x + oven.w * 0.5;
    p1.y = 256;
    p1.yaw = 0;
    p1.facingX = 0;
    p1.facingY = 1;
    oven.item = { kind: 'croissant_tray_baked', warm: true };

    const alertsFacingSouth = getBehindBackAlerts(state, 0);
    expect(alertsFacingSouth.some((a) => a.id === 'ready-stone_oven' && a.direction === 'behind')).toBe(
      true,
    );

    // Turning 180° to face North toward the oven clears the off-screen oven alert!
    p1.yaw = Math.PI;
    p1.facingX = 0;
    p1.facingY = -1;
    const alertsFacingNorth = getBehindBackAlerts(state, 0);
    expect(alertsFacingNorth.some((a) => a.id === 'ready-stone_oven')).toBe(false);

    // 2. Face-to-face serving sets P1 gesture='serve', customer serveNodTimer > 0, and tags serve sound with playerId=1!
    const guest = spawnCustomer(state, 'espresso_cup', 'takeaway', false, null)!;
    guest.x = guest.targetX;
    guest.y = guest.targetY;
    guest.path = [];
    guest.phase = 'waiting_at_counter';
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.yaw = 0;
    p1.facingX = 0;
    p1.facingY = 1;
    p1.heldItem = { kind: 'espresso_cup', warm: true };

    const serveIn = emptyInput();
    serveIn.p1.pickupPressed = true;
    stepGame(state, serveIn, 0.016);

    expect(p1.interactGesture).toBe('serve');
    expect(guest.serveNodTimer).toBeGreaterThan(0.5);
    expect(state.pendingSounds.some((s) => s.kind === 'serve' && s.playerId === 1)).toBe(true);
  });

  it('supports the full Day-1 Botanical Nursery Stand loop (Mist -> Wrap Monstera/Fern -> Sweet Spot -> Serve -> Upgrade & Pantry Restock)', () => {
    const state = createInitialState({ cameraMode: 'isometric' });
    state.isOpen = false;
    const nursery = state.stations.find((s) => s.id === 'nursery_stand')!;
    const counter = state.stations.find((s) => s.id === 'counter')!;
    const p2 = state.players[1];

    expect(nursery).toBeDefined();
    expect(nursery.stock).toBe(4);
    expect(nursery.maxStock).toBe(4);

    // Position P2 right beside the Botanical Nursery Stand
    p2.x = nursery.x - 24;
    p2.y = nursery.y + nursery.h * 0.5;
    p2.facingX = 1;
    p2.facingY = 0;
    stepGame(state, emptyInput(), 0.016);

    const idlePrompt = getPlayerPrompt(state, 1);
    expect(idlePrompt?.actions.some((a) => a.slot === 'pickup' && a.label.includes('Mist'))).toBe(true);
    expect(idlePrompt?.actions.some((a) => a.slot === 'action1' && a.label.includes('Monstera'))).toBe(true);
    expect(idlePrompt?.actions.some((a) => a.slot === 'action2' && a.label.includes('Boston Fern'))).toBe(true);

    // 1. Mist plants for Lush bonus (+1 Cozy Heart!)
    const heartsBefore = state.cozyHearts;
    const mistIn = emptyInput();
    mistIn.p2.pickupPressed = true;
    stepGame(state, mistIn, 0.016);
    expect(nursery.isActive).toBe(true);
    expect(state.cozyHearts).toBe(heartsBefore + 1);
    expect(state.pendingSounds.some((s) => s.kind === 'mist_spray' && s.playerId === 2)).toBe(true);

    // 2. Wrap Potted Monstera (Action 1) -> live prompt exposes progress + Sweet Spot window!
    const wrapIn = emptyInput();
    wrapIn.p2.actionPressed = true;
    stepGame(state, wrapIn, 0.016);
    expect(nursery.stock).toBe(3);
    expect(nursery.processingOutput).toBe('potted_monstera');
    expect(state.pendingSounds.some((s) => s.kind === 'plant_wrap' && s.playerId === 2)).toBe(true);

    advanceTime(state, PROCESS_TIMES.wrapPlant * 0.8);
    const sweetPrompt = getPlayerPrompt(state, 1);
    expect(sweetPrompt?.progress).toBeGreaterThanOrEqual(SWEET_SPOT.min);
    expect(sweetPrompt?.sweetSpot?.active).toBe(true);

    // Pull in Sweet Spot -> Lush Misted + ★ Perfect Potted Monstera!
    const pullIn = emptyInput();
    pullIn.p2.actionPressed = true;
    stepGame(state, pullIn, 0.016);
    expect(nursery.item?.kind).toBe('potted_monstera');
    expect(nursery.item?.warm).toBe(true);
    expect(nursery.item?.perfect).toBe(true);
    expect(state.pendingSounds.some((s) => s.kind === 'sweet_spot' && s.playerId === 2)).toBe(true);

    // Pick up wrapped Monstera & serve customer with nursery_expansion upgrade!
    state.coins = 1700;
    expect(buyUpgrade(state, 'nursery_expansion')).toBe(true);
    expect(nursery.maxStock).toBe(8);
    expect(nursery.stock).toBe(7);

    const pickIn = emptyInput();
    pickIn.p2.pickupPressed = true;
    stepGame(state, pickIn, 0.016);
    expect(p2.heldItem?.kind).toBe('potted_monstera');

    const guest = spawnCustomer(state, 'potted_monstera', 'takeaway', false, null)!;
    guest.x = guest.targetX;
    guest.y = guest.targetY;
    guest.path = [];
    guest.phase = 'waiting_at_counter';
    const coinsBefore = state.coins;
    p2.x = counter.x + counter.w * 0.5;
    p2.y = counter.y - 24;
    p2.facingX = 0;
    p2.facingY = 1;

    const serveIn = emptyInput();
    serveIn.p2.pickupPressed = true;
    stepGame(state, serveIn, 0.016);
    expect(p2.heldItem).toBeNull();
    // Base (18) + Lush Misted (2) + Gold Ribbon (4) + Perfect (3) + Swift (2) = 29 (+ optional Special)
    expect(state.coins - coinsBefore).toBeGreaterThanOrEqual(
      MENU_PRICES.potted_monstera +
        COZY_BONUSES.mistedPlantTipCoins +
        COZY_BONUSES.nurseryUpgradeTipCoins +
        SWEET_SPOT.bonusCoins,
    );

    // 3. Pantry Basket restocks Nursery Stand back to full 8/8!
    p2.x = nursery.x - 24;
    p2.y = nursery.y + nursery.h * 0.5;
    p2.facingX = 1;
    p2.facingY = 0;
    p2.heldItem = { kind: 'supply_basket' };
    const refillIn = emptyInput();
    refillIn.p2.pickupPressed = true;
    stepGame(state, refillIn, 0.016);
    expect(nursery.stock).toBe(8);
    expect(p2.heldItem).toBeNull();
  });

  it('infuses Latte into Caramel Latte at the Serving Counter preserving ★ Perfect, pays Artisan Syrup bonus, and persists hapticsEnabled', () => {
    const state = createInitialState({ cameraMode: 'first_person' });
    state.isOpen = false;
    state.coins = 950;
    expect(buyUpgrade(state, 'artisan_syrups')).toBe(true);

    const counter = state.stations.find((s) => s.id === 'counter')!;
    const p1 = state.players[0];
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.yaw = 0;
    p1.facingX = 0;
    p1.facingY = 1;
    p1.heldItem = { kind: 'latte_cup', warm: true, perfect: true };
    stepGame(state, emptyInput(), 0.016);

    const prompt = getPlayerPrompt(state, 0);
    expect(prompt?.actions.some((a) => a.slot === 'action2' && a.label.includes('Caramel Syrup'))).toBe(true);

    // Pump Caramel Syrup (Action 2) -> transforms into ★ Perfect Caramel Latte!
    const pumpIn = emptyInput();
    pumpIn.p1.secondaryActionPressed = true;
    stepGame(state, pumpIn, 0.016);
    expect(p1.heldItem?.kind).toBe('caramel_latte');
    expect(p1.heldItem?.perfect).toBe(true);
    expect(state.pendingSounds.some((s) => s.kind === 'syrup_pump' && s.playerId === 1)).toBe(true);

    // Serve Caramel Latte -> earns base (13) + Artisan Syrup (3) + Perfect (3) + Swift (2)
    const guest = spawnCustomer(state, 'caramel_latte', 'takeaway', false, null)!;
    guest.x = guest.targetX;
    guest.y = guest.targetY;
    guest.path = [];
    guest.phase = 'waiting_at_counter';
    const coinsBefore = state.coins;
    const serveIn = emptyInput();
    serveIn.p1.pickupPressed = true;
    stepGame(state, serveIn, 0.016);
    expect(state.coins - coinsBefore).toBeGreaterThanOrEqual(
      MENU_PRICES.caramel_latte + COZY_BONUSES.artisanSyrupTipCoins + SWEET_SPOT.bonusCoins,
    );

    // Haptics setting persists cleanly across save/load
    expect(state.settings.hapticsEnabled).toBe(true);
    setHapticsEnabled(state, false);
    const saved = serializeSaveState(state);
    const reloaded = createInitialState({ savedData: saved });
    expect(reloaded.settings.hapticsEnabled).toBe(false);
  });

  it('fixes Sprint 16 marathon bugs: oldest-dirty Busboy fairness + southern fence bounds, pinch-free table_4, morning player reset, safe open_sign & cold sourdough non-reheat', () => {
    const state = createInitialState({ cameraMode: 'isometric' });
    state.isOpen = false;
    state.coins = 7000;
    expect(buyUpgrade(state, 'extra_table')).toBe(true);
    expect(buyUpgrade(state, 'busboy_helper')).toBe(true);

    // 1. table_4 has >= 48px clearance from table_2, table_3, and YARD_BOUNDS.maxY (zero 40px player pinch!)
    const t2 = state.stations.find((s) => s.id === 'table_2')!;
    const t3 = state.stations.find((s) => s.id === 'table_3')!;
    const t4 = state.stations.find((s) => s.id === 'table_4')!;
    expect(t4.x - (t2.x + t2.w)).toBeGreaterThanOrEqual(48);
    expect(t3.x - (t4.x + t4.w)).toBeGreaterThanOrEqual(48);
    expect(YARD_BOUNDS.maxY - (t4.y + t4.h)).toBeGreaterThanOrEqual(48);

    // 2. Busboy prioritizes oldest dirty table (table_4 dirtySince=10 before table_1 dirtySince=40) and NEVER crosses southern fence!
    const t1 = state.stations.find((s) => s.id === 'table_1')!;
    t1.item = { kind: 'dirty_tray' };
    t1.dirtySince = 40;
    t4.item = { kind: 'dirty_tray' };
    t4.dirtySince = 10;
    state.cleanTrays = 2;

    stepGame(state, emptyInput(), 0.05);
    expect(state.busboy?.targetTableId).toBe('table_4');

    let maxBusboyY = 0;
    for (let s = 0; s < 35 * 20; s += 1) {
      stepGame(state, emptyInput(), 0.05);
      if (state.busboy && state.busboy.y > maxBusboyY) {
        maxBusboyY = state.busboy.y;
      }
    }
    expect(t4.item).toBeNull();
    expect(t1.item).toBeNull();
    expect(state.cleanTrays).toBe(4);
    expect(maxBusboyY).toBeLessThanOrEqual(YARD_BOUNDS.maxY + 2);

    // 3. Safe 2-step open_sign: pressing Action 2 while OPEN flips to CLOSED without ending the day!
    state.isOpen = true;
    const sign = state.stations.find((s) => s.id === 'open_sign')!;
    const p1 = state.players[0];
    p1.x = sign.x + sign.w + 18;
    p1.y = sign.y + sign.h * 0.5;
    p1.facingX = -1;
    p1.facingY = 0;
    const secIn = emptyInput();
    secIn.p1.secondaryActionPressed = true;
    stepGame(state, secIn, 0.016);
    expect(state.isOpen).toBe(false);
    expect(state.dayEnded).toBe(false);

    // Pressing Action 2 again while CLOSED wraps up the day cleanly!
    stepGame(state, secIn, 0.016);
    expect(state.dayEnded).toBe(true);

    // 4. startNextDay() resets players back behind the cart counter & rotates Daily Weather!
    startNextDay(state);
    expect(state.players[0].x).toBe(478);
    expect(state.players[0].y).toBe(256);
    expect(state.players[1].x).toBe(796);
    expect(state.players[1].y).toBe(256);
    expect(state.weather).toBe(getWeatherForDay(state.dayNumber));

    // 5. Cold sourdough sliced on prep_board stays cool (never magically reheats into double Warm Oven toasts!)
    const prep = state.stations.find((s) => s.id === 'prep_board')!;
    p1.x = prep.x + prep.w * 0.5;
    p1.y = prep.y - 20;
    p1.facingX = 0;
    p1.facingY = 1;
    p1.heldItem = { kind: 'sourdough_loaf', warm: false };
    const sliceIn = emptyInput();
    sliceIn.p1.actionPressed = true;
    stepGame(state, sliceIn, 0.016);
    advanceTime(state, PROCESS_TIMES.sliceAvoToast + 0.2);
    expect(prep.item?.kind).toBe('avocado_toast');
    expect(prep.item?.warm).toBe(false);
  });

  it('rewards Cozy Hearts with 1★->10★ Café Reputation tips & capacity, respects Espresso Sweet-Spot vs F, and diversifies Couple/Family menus', () => {
    const state = createInitialState({ cameraMode: 'first_person' });
    state.isOpen = false;
    expect(getReputationForHearts(0).stars).toBe(1);
    expect(getReputationForHearts(260).stars).toBe(2);
    expect(getReputationForHearts(2700).stars).toBe(5);
    expect(getReputationForHearts(19500).stars).toBe(10);
    expect(getReputationForHearts(19500).maxCustomers).toBe(10);
    expect(getDailyGoalTargets(1, 'cozy', 480).gold).toBeGreaterThan(
      getDailyGoalTargets(1, 'cozy', 210).gold,
    );

    // Espresso Sweet Spot must NOT hijack F when pumping Caramel Syrup!
    const espresso = state.stations.find((s) => s.id === 'espresso')!;
    const p1 = state.players[0];
    p1.x = espresso.x + espresso.w * 0.5;
    p1.y = espresso.y + espresso.h + 18;
    p1.yaw = Math.PI;
    p1.facingX = 0;
    p1.facingY = -1;
    espresso.progress = 0.8;
    espresso.processDuration = 3.0;
    espresso.processingOutput = 'espresso_cup';
    p1.heldItem = { kind: 'latte_cup', warm: true };

    const pumpF = emptyInput();
    pumpF.p1.secondaryActionPressed = true;
    stepGame(state, pumpF, 0.016);
    expect(p1.heldItem?.kind).toBe('caramel_latte');
    expect(espresso.processingOutput).toBe('espresso_cup'); // Brew deck stayed intact!

    // Meanwhile Q (Action 1) MUST pull the Espresso Sweet Spot into ★ Perfect even while side wand is idle!
    p1.heldItem = null;
    const pullQ = emptyInput();
    pullQ.p1.actionPressed = true;
    stepGame(state, pullQ, 0.016);
    expect(espresso.item?.kind).toBe('espresso_cup');
    expect(espresso.item?.perfect).toBe(true);

    // Couple & Family spawns now cover diverse drinks, brunch & nursery plants across the menu!
    const orderedKinds = new Set<string>();
    for (let k = 0; k < 18; k += 1) {
      state.customers = [];
      const c = spawnCustomer(state);
      if (c) {
        for (const entry of c.orderItems) {
          orderedKinds.add(entry.item);
        }
      }
    }
    expect(orderedKinds.size).toBeGreaterThanOrEqual(8);
  });

  it('runs 10-hour Sprint 17 campaign systems: 4 Seasons & Festival Day 21, Winter 16:30 lights, Tier prerequisite/star locks, Daily Contracts, Regular Friendship, Wholesale/Staff ledger & Yard Charm', () => {
    // 1. 4-Season Calendar & Festival Day 21
    expect(getSeasonForDay(1)).toBe('spring');
    expect(getSeasonForDay(22)).toBe('summer');
    expect(getSeasonForDay(43)).toBe('autumn');
    expect(getSeasonForDay(64)).toBe('winter');
    expect(isFestivalDayNumber(21)).toBe(true);
    expect(isFestivalDayNumber(20)).toBe(false);

    // 2. Winter triggers garlands early at 16:30!
    const winterState = createInitialState({ startHour: 16.45 });
    winterState.dayNumber = 64;
    winterState.season = 'winter';
    winterState.garlandsOn = false;
    winterState.isOpen = false;
    advanceTime(winterState, 4);
    expect(winterState.garlandsOn).toBe(true);

    // 3. Tier 3/4 Prerequisite & Reputation Star Locks
    const state = createInitialState({ cameraMode: 'isometric' });
    state.isOpen = false;
    state.coins = 50000;
    expect(getUpgradeLockReason(state, 'roastery_drum')).toContain('Requires');
    expect(buyUpgrade(state, 'roastery_drum')).toBe(false);

    // Unlock prerequisites & 4★ Reputation -> Roastery unlocks cleanly!
    expect(buyUpgrade(state, 'faster_grinder')).toBe(true);
    expect(buyUpgrade(state, 'espresso_mastery')).toBe(true);
    expect(getUpgradeLockReason(state, 'roastery_drum')).toBe('Requires 4★ Café');
    state.cozyHearts = 1500; // 4★!
    expect(getUpgradeLockReason(state, 'roastery_drum')).toBeNull();
    expect(buyUpgrade(state, 'roastery_drum')).toBe(true);

    // 4. Prestige Yard Props build Yard Charm Tip Bonus (+1c per 4 Charm, capped at +5c)
    expect(getYardCharmTipBonus(state)).toBe(0);
    expect(buyYardProp(state, 'koi_pond')).not.toBeNull(); // +12 Charm -> +3c
    expect(getYardCharmTipBonus(state)).toBe(3);
    expect(buyYardProp(state, 'tea_pergola')).not.toBeNull(); // +8 Charm (total 20 -> +5c cap!)
    expect(getYardCharmTipBonus(state)).toBe(5);

    // 5. Daily Contract + Regular Friendship Lv 1 -> Lv 2 + Wholesale/Staff End-of-Day Ledger + Save Round-Trip
    state.dailyContract = {
      kind: 'hot_drinks',
      title: 'Pour 2 Hot Coffees',
      target: 2,
      progress: 0,
      rewardCoins: 30,
      rewardStamps: 1,
      completed: false,
    };
    state.isFestivalDay = true;
    state.regulars['Noa'] = 2; // Next serve reaches 3 -> Regular Lv 2!
    expect(getRegularFriendshipLevel(2)).toBe(1);
    expect(getRegularFriendshipLevel(3)).toBe(2);

    const counter = state.stations.find((s) => s.id === 'counter')!;
    const p1 = state.players[0];
    p1.x = counter.x + counter.w * 0.5;
    p1.y = counter.y - 24;
    p1.facingX = 0;
    p1.facingY = 1;

    for (let s = 0; s < 2; s += 1) {
      const g = spawnCustomer(state, 'espresso_cup', 'takeaway', false, null)!;
      g.name = 'Noa';
      g.x = g.targetX;
      g.y = g.targetY;
      g.path = [];
      g.phase = 'waiting_at_counter';
      p1.heldItem = { kind: 'espresso_cup', warm: true };
      const serveIn = emptyInput();
      serveIn.p1.pickupPressed = true;
      stepGame(state, serveIn, 0.016);
    }
    expect(state.dailyContract.completed).toBe(true);
    expect(state.cozyStamps).toBeGreaterThanOrEqual(1);
    expect(state.regulars['Noa']).toBe(4);
    expect(getRegularFriendshipLevel(state.regulars['Noa'])).toBe(2);

    // End of day deducts transparent 15% wholesale share & awards +2 Festival Stamps (never goes negative!)
    const coinsBeforeClose = state.coins;
    const stampsBeforeClose = state.cozyStamps;
    endDayNow(state);
    expect(state.dailyWholesaleCost).toBeGreaterThan(0);
    expect(state.coins).toBe(coinsBeforeClose - state.dailyWholesaleCost - state.dailyStaffShare);
    expect(state.cozyStamps).toBe(stampsBeforeClose + 2);

    // Save/Load preserves cozyStamps & regulars cleanly!
    const saved = serializeSaveState(state);
    const reloaded = createInitialState({ savedData: saved });
    expect(reloaded.cozyStamps).toBe(state.cozyStamps);
    expect(reloaded.regulars['Noa']).toBe(4);
  });

  it('verifies Sprint 17 Couch Co-op & AI fixes: bidirectional FP wall occlusion, arrivedAtCounter, Spill parity, 2-tray Busboy Cart, Croissant Sweet-Spot text & prep_board drop prompt', () => {
    // 1. Bidirectional FP wall occlusion: exterior player facing south toward cart back wall CANNOT grab interior grinder!
    const fpState = createInitialState({ cameraMode: 'first_person' });
    fpState.isOpen = false;
    const grinder = fpState.stations.find((s) => s.id === 'grinder')!;
    const p1 = fpState.players[0];
    p1.x = grinder.x + grinder.w * 0.5;
    p1.y = 110; // Outside north of the cart wall (CART_BOUNDS.y = 148)!
    p1.yaw = 0;
    p1.facingX = 0;
    p1.facingY = 1;
    stepGame(fpState, emptyInput(), 0.016);
    expect(p1.highlightedStationId).not.toBe('grinder');

    // 2. OrderTicketSnapshot exposes arrivedAtCounter = false while walking and true at counter!
    const walker = spawnCustomer(fpState, 'espresso_cup', 'takeaway', false, null)!;
    expect(getActiveOrderTickets(fpState)[0]?.arrivedAtCounter).toBe(false);
    walker.phase = 'waiting_at_counter';
    expect(getActiveOrderTickets(fpState)[0]?.arrivedAtCounter).toBe(true);

    // 3. Croissant Sweet-Spot subtitle displays +1c/croissant & prep_board shows Place prompt for held items
    const isoState = createInitialState({ cameraMode: 'isometric' });
    isoState.isOpen = false;
    const bench = isoState.stations.find((s) => s.id === 'dough_bench')!;
    bench.processDuration = 2.6;
    bench.progress = 0.8;
    bench.processingOutput = 'croissant_tray_raw';
    const ip1 = isoState.players[0];
    ip1.x = bench.x + bench.w * 0.5;
    ip1.y = bench.y + bench.h + 18;
    ip1.facingX = 0;
    ip1.facingY = -1;
    stepGame(isoState, emptyInput(), 0.016);
    expect(getPlayerPrompt(isoState, 0)?.subtitle).toContain('+1c/croissant');

    const prep = isoState.stations.find((s) => s.id === 'prep_board')!;
    ip1.x = prep.x + prep.w * 0.5;
    ip1.y = prep.y - 18;
    ip1.facingX = 0;
    ip1.facingY = 1;
    ip1.heldItem = { kind: 'espresso_cup', warm: true };
    stepGame(isoState, emptyInput(), 0.016);
    expect(getPlayerPrompt(isoState, 0)?.actions.some((a) => a.label.includes('Place Espresso'))).toBe(true);

    // 4. Shared Spill parity: standing near counter holding a cup keeps Counter prompt AND does not hijack Q into wiping spill!
    const counter = isoState.stations.find((s) => s.id === 'counter')!;
    ip1.x = counter.x + counter.w * 0.5;
    ip1.y = counter.y - 24;
    ip1.facingX = 0;
    ip1.facingY = 1;
    ip1.heldItem = { kind: 'espresso_cup', warm: true };
    spawnSpill(isoState, { x: ip1.x, y: ip1.y });
    stepGame(isoState, emptyInput(), 0.016);
    expect(getPlayerPrompt(isoState, 0)?.stationId).toBe('counter');
    const qPress = emptyInput();
    qPress.p1.actionPressed = true;
    stepGame(isoState, qPress, 0.016);
    expect(isoState.spills.length).toBe(1); // Counter had focus -> spill was NOT stealth-wiped!

    // 5. Busboy 2-Tray Rolling Cart (busboy_cart): scoops 2 dirty tables in one trip & restores 2 clean trays!
    isoState.coins = 20000;
    isoState.cozyHearts = 1500; // 4★
    expect(buyUpgrade(isoState, 'busboy_helper')).toBe(true);
    expect(buyUpgrade(isoState, 'busboy_cart')).toBe(true);
    const t1 = isoState.stations.find((s) => s.id === 'table_1')!;
    const t2 = isoState.stations.find((s) => s.id === 'table_2')!;
    t1.item = { kind: 'dirty_tray' };
    t1.dirtySince = 10;
    t2.item = { kind: 'dirty_tray' };
    t2.dirtySince = 20;
    isoState.cleanTrays = 2;

    let sawDoubleCarry = false;
    for (let step = 0; step < 30 * 20; step += 1) {
      stepGame(isoState, emptyInput(), 0.05);
      if ((isoState.busboy?.heldTrayCount ?? 0) >= 2) {
        sawDoubleCarry = true;
      }
    }
    expect(sawDoubleCarry).toBe(true);
    expect(t1.item).toBeNull();
    expect(t2.item).toBeNull();
    expect(isoState.cleanTrays).toBe(4);
  });
});
