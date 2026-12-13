import { describe, expect, it } from 'vitest';
import {
  DAY_DURATION_OPTIONS,
  DEFAULT_DAY_DURATION,
  YARD_BOUNDS,
} from './config';
import {
  createInitialState,
  findSmartSnapStation,
  setDayDuration,
  stepGame,
} from './engine';
import type { InputSnapshot } from './types';

function emptyInput(): InputSnapshot {
  return {
    p1: { moveX: 0, moveY: 0, pickupPressed: false, actionPressed: false },
    p2: { moveX: 0, moveY: 0, pickupPressed: false, actionPressed: false },
    connectedGamepads: 0,
  };
}

describe('Crumb & Cup — Sprint 1 Engine', () => {
  it('initializes with default 8-minute day length and all yard stations', () => {
    const state = createInitialState();
    expect(state.settings.dayDurationSeconds).toBe(DEFAULT_DAY_DURATION);
    expect(DAY_DURATION_OPTIONS).toEqual([480, 600, 720]);
    expect(state.players).toHaveLength(2);
    expect(state.stations.length).toBeGreaterThanOrEqual(13);

    const kinds = new Set(state.stations.map((s) => s.kind));
    expect(kinds.has('grinder')).toBe(true);
    expect(kinds.has('espresso')).toBe(true);
    expect(kinds.has('frother')).toBe(true);
    expect(kinds.has('counter')).toBe(true);
    expect(kinds.has('dough_bench')).toBe(true);
    expect(kinds.has('stone_oven')).toBe(true);
    expect(kinds.has('display_case')).toBe(true);
    expect(kinds.has('picnic_table')).toBe(true);
    expect(kinds.has('planter')).toBe(true);
    expect(kinds.has('dog_bowl')).toBe(true);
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

    const p1Dist = Math.hypot(
      state.players[0].x - 400,
      state.players[0].y - 400,
    );
    const p2Dist = Math.hypot(
      state.players[1].x - 700,
      state.players[1].y - 400,
    );

    // Diagonal speed should match cardinal speed
    expect(p1Dist).toBeCloseTo(p2Dist, 2);
    expect(state.players[0].moving).toBe(true);
    expect(state.players[1].moving).toBe(true);
  });

  it('clamps players inside yard bounds', () => {
    const state = createInitialState();
    state.players[0].x = YARD_BOUNDS.minX;
    state.players[0].y = YARD_BOUNDS.minY;

    const input = emptyInput();
    input.p1.moveX = -1;
    input.p1.moveY = -1;

    stepGame(state, input, 0.05);

    expect(state.players[0].x).toBeGreaterThanOrEqual(
      YARD_BOUNDS.minX + state.players[0].radius,
    );
    expect(state.players[0].y).toBeGreaterThanOrEqual(
      YARD_BOUNDS.minY + state.players[0].radius,
    );
  });

  it('highlights nearest station with Smart Snap and supports pickup/drop handoff', () => {
    const state = createInitialState();
    const counter = state.stations.find((s) => s.id === 'counter');
    expect(counter).toBeDefined();
    expect(counter?.item?.kind).toBe('espresso_cup');

    // Position P1 right above the counter facing down
    state.players[0].x = counter!.x + counter!.w * 0.5;
    state.players[0].y = counter!.y - 24;
    state.players[0].facingX = 0;
    state.players[0].facingY = 1;

    const snap = findSmartSnapStation(state.players[0], state.stations);
    expect(snap?.id).toBe('counter');

    // P1 picks up espresso cup
    const pickupInput = emptyInput();
    pickupInput.p1.pickupPressed = true;
    stepGame(state, pickupInput, 0.016);

    expect(state.players[0].heldItem?.kind).toBe('espresso_cup');
    expect(counter?.item).toBeNull();
    expect(state.pendingSounds.some((s) => s.kind === 'pickup')).toBe(true);

    // P1 places it back on the counter
    const dropInput = emptyInput();
    dropInput.p1.pickupPressed = true;
    stepGame(state, dropInput, 0.016);

    expect(state.players[0].heldItem).toBeNull();
    expect(counter?.item?.kind).toBe('espresso_cup');
    expect(state.pendingSounds.some((s) => s.kind === 'drop')).toBe(true);
  });

  it('supports cozy actions on planter, dog bowl, and open/closed sign', () => {
    const state = createInitialState();
    const initialHearts = state.cozyHearts;
    const planter = state.stations.find((s) => s.id === 'planter')!;

    state.players[1].x = planter.x - 26;
    state.players[1].y = planter.y + planter.h * 0.5;
    state.players[1].facingX = 1;
    state.players[1].facingY = 0;

    const actionInput = emptyInput();
    actionInput.p2.actionPressed = true;
    stepGame(state, actionInput, 0.016);

    expect(planter.isActive).toBe(true);
    expect(state.cozyHearts).toBe(initialHearts + 1);

    // Flip Open/Closed sign
    const sign = state.stations.find((s) => s.id === 'open_sign')!;
    state.players[0].x = sign.x + sign.w * 0.5;
    state.players[0].y = sign.y + sign.h + 26;
    state.players[0].facingX = 0;
    state.players[0].facingY = -1;

    const flipInput = emptyInput();
    flipInput.p1.actionPressed = true;
    stepGame(state, flipInput, 0.016);

    expect(state.isOpen).toBe(false);
    expect(sign.isActive).toBe(false);
  });

  it('allows switching day duration between 8, 10, and 12 minutes', () => {
    const state = createInitialState();
    setDayDuration(state, 600);
    expect(state.settings.dayDurationSeconds).toBe(600);
    setDayDuration(state, 720);
    expect(state.settings.dayDurationSeconds).toBe(720);
  });

  it('lets both players walk freely through the unified cart aisle and exit into the yard', () => {
    const state = createInitialState();
    const startX = state.players[0].x;
    const input = emptyInput();
    input.p1.moveX = -1; // walk left out of the unified cart side entrance

    for (let i = 0; i < 40; i += 1) {
      stepGame(state, input, 0.04);
    }

    // Should have exited smoothly past the left edge of the cart (x < 296)
    expect(state.players[0].x).toBeLessThan(290);
    expect(state.players[0].x).toBeLessThan(startX - 180);
  });
});
