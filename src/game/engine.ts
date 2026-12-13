import {
  DEFAULT_DAY_DURATION,
  INITIAL_STATIONS,
  ITEM_LABELS,
  PALETTE,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SMART_SNAP_LOOKAHEAD,
  SMART_SNAP_RANGE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  YARD_BOUNDS,
} from './config';
import type {
  DayDurationSeconds,
  GameSettings,
  GameState,
  HeldItem,
  InputSnapshot,
  ParticleKind,
  PlayerInputFrame,
  PlayerState,
  Rect,
  SoundEventKind,
  StationState,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function distancePointToRect(px: number, py: number, rect: Rect): number {
  const nearestX = clamp(px, rect.x, rect.x + rect.w);
  const nearestY = clamp(py, rect.y, rect.y + rect.h);
  return Math.hypot(px - nearestX, py - nearestY);
}

function resolveCircleRectCollision(
  player: PlayerState,
  rect: Rect,
): void {
  const nearestX = clamp(player.x, rect.x, rect.x + rect.w);
  const nearestY = clamp(player.y, rect.y, rect.y + rect.h);
  const dx = player.x - nearestX;
  const dy = player.y - nearestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= player.radius * player.radius) {
    return;
  }

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const overlap = player.radius - dist;
    player.x += (dx / dist) * overlap;
    player.y += (dy / dist) * overlap;
    return;
  }

  // Fallback if center is inside rect: push out along nearest edge
  const leftDist = Math.abs(player.x - rect.x);
  const rightDist = Math.abs(rect.x + rect.w - player.x);
  const topDist = Math.abs(player.y - rect.y);
  const bottomDist = Math.abs(rect.y + rect.h - player.y);
  const minDist = Math.min(leftDist, rightDist, topDist, bottomDist);

  if (minDist === leftDist) player.x = rect.x - player.radius;
  else if (minDist === rightDist) player.x = rect.x + rect.w + player.radius;
  else if (minDist === topDist) player.y = rect.y - player.radius;
  else player.y = rect.y + rect.h + player.radius;
}

function resolvePlayerSeparation(p1: PlayerState, p2: PlayerState): void {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const minDist = p1.radius + p2.radius - 4; // gentle cozy shoulder room
  const dist = Math.hypot(dx, dy);

  if (dist > 0.001 && dist < minDist) {
    const push = (minDist - dist) * 0.5;
    const nx = dx / dist;
    const ny = dy / dist;
    p1.x -= nx * push;
    p1.y -= ny * push;
    p2.x += nx * push;
    p2.y += ny * push;
  }
}

function spawnParticle(
  state: GameState,
  kind: ParticleKind,
  x: number,
  y: number,
  vx: number,
  vy: number,
  maxLife: number,
  size: number,
  color: string,
): void {
  if (state.particles.length >= 90) {
    state.particles.shift();
  }
  state.particles.push({
    id: state.nextParticleId++,
    kind,
    x,
    y,
    vx,
    vy,
    life: maxLife,
    maxLife,
    size,
    rotation: ((state.nextParticleId * 37) % 360) * (Math.PI / 180),
    spin: kind === 'leaf' ? 0.9 : 0.25,
    color,
  });
}

function emitSound(state: GameState, kind: SoundEventKind): void {
  state.pendingSounds.push({ kind });
}

function getStationCenter(station: StationState): { x: number; y: number } {
  return {
    x: station.x + station.w * 0.5,
    y: station.y + station.h * 0.5,
  };
}

export function findSmartSnapStation(
  player: PlayerState,
  stations: readonly StationState[],
): StationState | null {
  const lookX = player.x + player.facingX * SMART_SNAP_LOOKAHEAD;
  const lookY = player.y + player.facingY * SMART_SNAP_LOOKAHEAD;

  let best: StationState | null = null;
  let bestScore = Infinity;

  for (const station of stations) {
    const bodyDist = distancePointToRect(player.x, player.y, station);
    if (bodyDist > SMART_SNAP_RANGE) {
      continue;
    }
    const lookDist = distancePointToRect(lookX, lookY, station);
    const score = lookDist * 0.72 + bodyDist * 0.28;
    if (score < bestScore) {
      bestScore = score;
      best = station;
    }
  }

  return best;
}

function getStationGeneratedItem(station: StationState): HeldItem | null {
  switch (station.kind) {
    case 'grinder':
      return { kind: 'coffee_beans' };
    case 'espresso':
      return { kind: 'espresso_cup', warm: true };
    case 'frother':
      return { kind: 'latte_cup', warm: true };
    case 'display_case':
      return { kind: 'croissant', warm: true };
    case 'stone_oven':
      return { kind: 'sourdough_loaf', warm: true };
    default:
      return null;
  }
}

function stationAcceptsDrop(station: StationState): boolean {
  return (
    station.kind === 'counter' ||
    station.kind === 'picnic_table' ||
    station.kind === 'display_case' ||
    station.kind === 'dough_bench' ||
    station.kind === 'sink'
  );
}

function handlePickupOrDrop(
  state: GameState,
  player: PlayerState,
  station: StationState,
): void {
  const center = getStationCenter(station);
  player.interactBounce = 1;

  // Special cozy case: dropping an empty cup in the sink washes it cleanly
  if (station.kind === 'sink' && player.heldItem?.kind === 'empty_cup') {
    player.heldItem = null;
    station.actionPulse = 1;
    emitSound(state, 'water');
    state.statusHint = `${player.name} washed a cup at the sink`;
    for (let i = 0; i < 5; i += 1) {
      spawnParticle(
        state,
        'droplet',
        center.x + (i - 2) * 8,
        center.y - 6,
        (i - 2) * 14,
        -38 - (i % 2) * 14,
        0.75,
        5,
        PALETTE.water,
      );
    }
    return;
  }

  // Case 1: Empty hands -> pick up station item or sample item from generator
  if (!player.heldItem) {
    if (station.item) {
      player.heldItem = station.item;
      station.item = null;
      station.actionPulse = 0.7;
      emitSound(state, 'pickup');
      state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
      return;
    }

    const generated = getStationGeneratedItem(station);
    if (generated) {
      player.heldItem = generated;
      station.actionPulse = 0.9;
      emitSound(state, 'pickup');
      state.statusHint = `${player.name} took ${ITEM_LABELS[generated.kind]} from ${station.label}`;
      spawnParticle(state, 'sparkle', center.x, center.y - 14, 0, -24, 0.7, 7, PALETTE.gold);
      return;
    }
    return;
  }

  // Case 2: Holding an item -> place or swap on stations that accept drops
  if (stationAcceptsDrop(station)) {
    const previousStationItem = station.item;
    station.item = player.heldItem;
    player.heldItem = previousStationItem;
    station.actionPulse = 0.7;
    emitSound(state, 'drop');
    state.statusHint = previousStationItem
      ? `${player.name} swapped items at ${station.label}`
      : `${player.name} placed ${ITEM_LABELS[station.item.kind]} on ${station.label}`;
    return;
  }

  // Fallback on non-drop station while holding item
  station.actionPulse = 0.4;
  emitSound(state, 'action');
  state.statusHint = `Try placing ${ITEM_LABELS[player.heldItem.kind]} on a counter or picnic table`;
}

function handleStationAction(
  state: GameState,
  player: PlayerState,
  station: StationState,
): void {
  const center = getStationCenter(station);
  player.interactBounce = 1;
  station.actionPulse = 1;

  switch (station.kind) {
    case 'planter': {
      const firstWater = !station.isActive;
      station.isActive = true;
      if (firstWater) {
        state.cozyHearts += 1;
      }
      emitSound(state, 'water');
      state.statusHint = firstWater
        ? `${player.name} watered the yard herbs! (+1 Cozy Heart)`
        : `${player.name} misted the herbs gently`;
      for (let i = 0; i < 4; i += 1) {
        spawnParticle(
          state,
          'droplet',
          center.x + (i - 1.5) * 12,
          center.y - 12,
          (i - 1.5) * 10,
          -34,
          0.8,
          5,
          PALETTE.water,
        );
      }
      spawnParticle(state, 'heart', center.x, center.y - 22, 0, -28, 1.3, 10, PALETTE.heart);
      break;
    }

    case 'dog_bowl': {
      const firstFill = !station.isActive;
      station.isActive = true;
      if (firstFill) {
        state.cozyHearts += 1;
      }
      emitSound(state, 'water');
      state.statusHint = firstFill
        ? `${player.name} filled the dog water bowl! (+1 Cozy Heart)`
        : `${player.name} topped up the dog water bowl`;
      for (let i = 0; i < 3; i += 1) {
        spawnParticle(
          state,
          'droplet',
          center.x + (i - 1) * 10,
          center.y - 8,
          (i - 1) * 12,
          -30,
          0.7,
          5,
          PALETTE.water,
        );
      }
      spawnParticle(state, 'heart', center.x, center.y - 18, 0, -26, 1.3, 10, PALETTE.heart);
      break;
    }

    case 'open_sign': {
      state.isOpen = !state.isOpen;
      station.isActive = state.isOpen;
      emitSound(state, 'sign_flip');
      state.statusHint = state.isOpen
        ? 'Sign flipped to OPEN — welcome to Crumb & Cup!'
        : 'Sign flipped to CLOSED — cozy winding down';
      spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -22, 0.8, 7, PALETTE.gold);
      break;
    }

    case 'espresso':
    case 'frother': {
      emitSound(state, 'chime');
      state.statusHint = `${player.name} warmed up the ${station.label}`;
      for (let i = 0; i < 3; i += 1) {
        spawnParticle(
          state,
          'steam',
          center.x + (i - 1) * 12,
          center.y - 14,
          (i - 1) * 6,
          -32 - i * 4,
          1.2,
          9,
          PALETTE.cream,
        );
      }
      break;
    }

    case 'stone_oven': {
      emitSound(state, 'chime');
      state.statusHint = `${player.name} checked the warm Stone Oven`;
      spawnParticle(state, 'sparkle', center.x, center.y - 18, 0, -24, 0.9, 8, PALETTE.gold);
      break;
    }

    default: {
      emitSound(state, 'action');
      state.statusHint = `${player.name} tidied up the ${station.label}`;
      spawnParticle(state, 'sparkle', center.x, center.y - 12, 0, -20, 0.7, 6, PALETTE.gold);
      break;
    }
  }
}

export function createInitialState(
  overrides?: Partial<GameSettings>,
): GameState {
  const settings: GameSettings = {
    dayDurationSeconds: overrides?.dayDurationSeconds ?? DEFAULT_DAY_DURATION,
    muted: overrides?.muted ?? false,
  };

  const stations: StationState[] = INITIAL_STATIONS.map((bp) => ({
    id: bp.id,
    kind: bp.kind,
    label: bp.label,
    x: bp.x,
    y: bp.y,
    w: bp.w,
    h: bp.h,
    solid: bp.solid,
    item: null,
    actionPulse: 0,
    isActive: bp.defaultActive ?? false,
  }));

  // Seed cozy starter items for Sprint 1 sandbox exploration
  const byId = new Map(stations.map((s) => [s.id, s]));
  const counter = byId.get('counter');
  if (counter) counter.item = { kind: 'espresso_cup', warm: true };
  const displayCase = byId.get('display_case');
  if (displayCase) displayCase.item = { kind: 'croissant', warm: true };
  const table2 = byId.get('table_2');
  if (table2) table2.item = { kind: 'empty_cup' };

  const players: [PlayerState, PlayerState] = [
    {
      id: 1,
      name: 'Bari',
      x: 280,
      y: 234,
      radius: PLAYER_RADIUS,
      facingX: 0,
      facingY: 1,
      moving: false,
      walkCycle: 0,
      heldItem: null,
      highlightedStationId: null,
      interactBounce: 0,
      apronColor: PALETTE.terracotta,
      accentColor: PALETTE.terracottaDark,
    },
    {
      id: 2,
      name: 'Milo',
      x: 860,
      y: 234,
      radius: PLAYER_RADIUS,
      facingX: 0,
      facingY: 1,
      moving: false,
      walkCycle: 0,
      heldItem: null,
      highlightedStationId: null,
      interactBounce: 0,
      apronColor: PALETTE.sageTeal,
      accentColor: PALETTE.sageTealDark,
    },
  ];

  const state: GameState = {
    timeElapsed: 0,
    dayNumber: 1,
    coins: 0,
    cozyHearts: 3,
    isOpen: true,
    settings,
    players,
    stations,
    particles: [],
    nextParticleId: 1,
    statusHint: 'Welcome to Crumb & Cup! Walk near any station to try Pickup or Action.',
    pendingSounds: [],
  };

  // Seed a few gentle drifting leaves
  for (let i = 0; i < 6; i += 1) {
    spawnParticle(
      state,
      'leaf',
      140 + i * 200,
      110 + (i % 3) * 190,
      14 + (i % 3) * 4,
      8 + (i % 2) * 5,
      8 + i,
      12,
      i % 2 === 0 ? PALETTE.leafLight : PALETTE.leafDark,
    );
  }

  for (const player of state.players) {
    const snap = findSmartSnapStation(player, state.stations);
    player.highlightedStationId = snap?.id ?? null;
  }

  return state;
}

export function setDayDuration(
  state: GameState,
  duration: DayDurationSeconds,
): void {
  state.settings.dayDurationSeconds = duration;
}

export function setMuted(state: GameState, muted: boolean): void {
  state.settings.muted = muted;
}

function stepPlayerMovement(
  player: PlayerState,
  input: PlayerInputFrame,
  stations: readonly StationState[],
  dt: number,
): void {
  let mx = input.moveX;
  let my = input.moveY;
  const mag = Math.hypot(mx, my);

  if (mag > 0.01) {
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    player.x += mx * PLAYER_SPEED * dt;
    player.y += my * PLAYER_SPEED * dt;
    player.facingX = mx / Math.max(mag, 1);
    player.facingY = my / Math.max(mag, 1);
    // Normalize facing vector cleanly
    const fMag = Math.hypot(player.facingX, player.facingY);
    if (fMag > 0.001) {
      player.facingX /= fMag;
      player.facingY /= fMag;
    }
    player.moving = true;
    player.walkCycle += dt * 10;
  } else {
    player.moving = false;
  }

  // Clamp to yard bounds
  player.x = clamp(player.x, YARD_BOUNDS.minX + player.radius, YARD_BOUNDS.maxX - player.radius);
  player.y = clamp(player.y, YARD_BOUNDS.minY + player.radius, YARD_BOUNDS.maxY - player.radius);

  // Resolve station collisions
  for (const station of stations) {
    if (station.solid) {
      resolveCircleRectCollision(player, station);
    }
  }

  // Re-clamp inside yard bounds after push-out
  player.x = clamp(player.x, YARD_BOUNDS.minX + player.radius, YARD_BOUNDS.maxX - player.radius);
  player.y = clamp(player.y, YARD_BOUNDS.minY + player.radius, YARD_BOUNDS.maxY - player.radius);

  if (player.interactBounce > 0) {
    player.interactBounce = Math.max(0, player.interactBounce - dt * 5);
  }
}

export function stepGame(
  state: GameState,
  input: InputSnapshot,
  rawDt: number,
): void {
  const dt = clamp(rawDt, 0, 0.05);
  const prevSecondBucket = Math.floor(state.timeElapsed * 2);
  state.timeElapsed += dt;
  const currSecondBucket = Math.floor(state.timeElapsed * 2);
  state.pendingSounds.length = 0;

  // 1. Move both players
  stepPlayerMovement(state.players[0], input.p1, state.stations, dt);
  stepPlayerMovement(state.players[1], input.p2, state.stations, dt);
  resolvePlayerSeparation(state.players[0], state.players[1]);

  // Re-verify station collisions after player separation
  for (const player of state.players) {
    for (const station of state.stations) {
      if (station.solid) {
        resolveCircleRectCollision(player, station);
      }
    }
    player.x = clamp(player.x, YARD_BOUNDS.minX + player.radius, YARD_BOUNDS.maxX - player.radius);
    player.y = clamp(player.y, YARD_BOUNDS.minY + player.radius, YARD_BOUNDS.maxY - player.radius);
  }

  // 2. Smart Snap highlight & interactions
  const inputs: [PlayerInputFrame, PlayerInputFrame] = [input.p1, input.p2];
  for (let i = 0; i < 2; i += 1) {
    const player = state.players[i];
    const pInput = inputs[i];
    const snapped = findSmartSnapStation(player, state.stations);
    player.highlightedStationId = snapped?.id ?? null;

    if (snapped && pInput.pickupPressed) {
      handlePickupOrDrop(state, player, snapped);
    }
    if (snapped && pInput.actionPressed) {
      handleStationAction(state, player, snapped);
    }
  }

  // 3. Decay station pulses
  for (const station of state.stations) {
    if (station.actionPulse > 0) {
      station.actionPulse = Math.max(0, station.actionPulse - dt * 2.5);
    }
  }

  // 4. Ambient cozy particles (every 0.5s tick)
  if (currSecondBucket > prevSecondBucket) {
    const espresso = state.stations.find((s) => s.id === 'espresso');
    if (espresso) {
      spawnParticle(
        state,
        'steam',
        espresso.x + espresso.w * 0.55,
        espresso.y + 8,
        ((currSecondBucket % 3) - 1) * 5,
        -22,
        1.5,
        8,
        PALETTE.cream,
      );
    }
    const oven = state.stations.find((s) => s.id === 'stone_oven');
    if (oven && currSecondBucket % 2 === 0) {
      spawnParticle(
        state,
        'steam',
        oven.x + oven.w * 0.5,
        oven.y + 4,
        4,
        -18,
        1.8,
        10,
        PALETTE.creamWarm,
      );
    }
    // Keep gentle breeze leaves drifting across the yard
    const leafCount = state.particles.filter((p) => p.kind === 'leaf').length;
    if (leafCount < 6) {
      spawnParticle(
        state,
        'leaf',
        -10,
        80 + ((currSecondBucket * 137) % (WORLD_HEIGHT - 160)),
        18 + (currSecondBucket % 10),
        6 + (currSecondBucket % 5),
        14,
        7,
        currSecondBucket % 2 === 0 ? PALETTE.leafLight : PALETTE.leafDark,
      );
    }
  }

  // 5. Update particles
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0 || p.x > WORLD_WIDTH + 30 || p.y > WORLD_HEIGHT + 30) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'leaf') {
      p.y += Math.sin(state.timeElapsed * 2.2 + p.id) * 10 * dt;
    }
    p.rotation += p.spin * dt;
  }
}
