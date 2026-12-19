import {
  CART_BOUNDS,
  CHILD_APPEARANCES,
  COUNTER_QUEUE_SLOTS,
  COZY_BONUSES,
  CRITIC_REVIEWS,
  CROISSANT_BATCH_SIZE,
  CUSTOMER_APPEARANCES,
  CUSTOMER_PACING,
  CYCLIST_WAVE_MINUTES,
  DAY_END_MINUTES,
  DAY_START_MINUTES,
  DAY_TOTAL_MINUTES,
  DAY_WAVES,
  DAY_WEATHER_META,
  DEFAULT_DAY_DURATION,
  DISPLAY_CASE_CAPACITY,
  DOG_APPEARANCES,
  DOG_PET_RANGE,
  EXTRA_PICNIC_TABLE_BLUEPRINT,
  GARLAND_ON_MINUTES,
  INITIAL_STATIONS,
  ITEM_LABELS,
  MENU_PRICES,
  MOVABLE_STATION_KINDS,
  PALETTE,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PROCESS_TIMES,
  SEASON_META,
  SMART_SNAP_LOOKAHEAD,
  SMART_SNAP_RANGE,
  SPILL_SPOTS,
  STATION_STOCK_CAPS,
  SWEET_SPOT,
  TRAY_CAPACITY,
  UPGRADE_CATALOG,
  VIP_CRITIC_MINUTES,
  VIP_CRITIC_PROFILES,
  WARM_PASTRY_DURATION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  YARD_BOUNDS,
  YARD_PROP_CATALOG,
  createDailyContractForDay,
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
  findYardPath,
  getBenchApproachPoint,
  resolveActorObstacles,
} from './pathfinding';
import type {
  AlertDirection,
  BehindBackAlert,
  BusboyState,
  CameraMode,
  CustomerState,
  DailyContractKind,
  DayDurationSeconds,
  DayMedal,
  DogState,
  GameDifficulty,
  GameSettings,
  GameState,
  HeldItem,
  InitialStateOptions,
  InputSnapshot,
  ItemKind,
  MenuItemKind,
  OrderEntry,
  ParticleKind,
  PartyCompanion,
  PartyKind,
  PlayerId,
  PlayerInputFrame,
  PlayerState,
  PlayerStationPrompt,
  PromptAction,
  Rect,
  SaveDataV1,
  SoundEvent,
  SoundEventKind,
  SpillState,
  SplitLayout,
  StationState,
  UpgradeId,
  Vec2,
  YardProp,
  YardPropKind,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const BUSBOY_HOME: Vec2 = { x: 1004, y: 248 };
const BUSBOY_SINK_SPOT: Vec2 = { x: 886, y: 234 };
const BUSBOY_SPEED = 178;
const BUSBOY_WASH_SEC = 1.9;

function createBusboy(): BusboyState {
  return {
    name: 'Nadav',
    x: BUSBOY_HOME.x,
    y: BUSBOY_HOME.y,
    targetX: BUSBOY_HOME.x,
    targetY: BUSBOY_HOME.y,
    facingX: -1,
    facingY: 0,
    walkCycle: 0,
    phase: 'idle',
    targetTableId: null,
    heldItem: null,
    heldTrayCount: 0,
    washTimer: 0,
    path: [],
  };
}

function getStockCapForStation(state: GameState, kind: StationState['kind']): number {
  if (kind === 'grinder') {
    return hasUpgrade(state, 'faster_grinder')
      ? STATION_STOCK_CAPS.grinderUpgraded
      : STATION_STOCK_CAPS.grinderBase;
  }
  if (kind === 'espresso') {
    return hasUpgrade(state, 'faster_grinder')
      ? STATION_STOCK_CAPS.espressoMilkUpgraded
      : STATION_STOCK_CAPS.espressoMilkBase;
  }
  if (kind === 'dough_bench') {
    return hasUpgrade(state, 'bigger_oven')
      ? STATION_STOCK_CAPS.doughFlourUpgraded
      : STATION_STOCK_CAPS.doughFlourBase;
  }
  if (kind === 'cold_bar') {
    return hasUpgrade(state, 'faster_grinder')
      ? STATION_STOCK_CAPS.coldBarUpgraded
      : STATION_STOCK_CAPS.coldBarBase;
  }
  if (kind === 'nursery_stand') {
    if (hasUpgrade(state, 'rare_conservatory')) {
      return STATION_STOCK_CAPS.nurseryConservatory;
    }
    return hasUpgrade(state, 'nursery_expansion')
      ? STATION_STOCK_CAPS.nurseryUpgraded
      : STATION_STOCK_CAPS.nurseryBase;
  }
  return 0;
}

/** Returns null if the upgrade is unlocked & ready to buy, or a concise human-readable prerequisite reason */
export function getUpgradeLockReason(state: GameState, upgradeId: UpgradeId): string | null {
  const def = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!def) return 'Unavailable';
  if (def.requires && !hasUpgrade(state, def.requires)) {
    const reqDef = UPGRADE_CATALOG.find((u) => u.id === def.requires);
    return `Requires ${reqDef?.name ?? def.requires}`;
  }
  if (def.minStars) {
    const rep = getReputationForHearts(state.cozyHearts);
    if (rep.stars < def.minStars) {
      return `Requires ${def.minStars}★ Café`;
    }
  }
  return null;
}

/** Calculates seated-party Yard Charm tip bonus (+1c per 4 Charm points, capped cleanly at +5c) */
export function getYardCharmTipBonus(state: GameState): number {
  let charm = 0;
  for (const prop of state.yardProps) {
    const def = YARD_PROP_CATALOG.find((p) => p.kind === prop.kind);
    if (def) charm += def.charm;
  }
  return Math.min(5, Math.floor(charm / 4));
}

function advanceDailyContract(
  state: GameState,
  kind: DailyContractKind,
  amount = 1,
): void {
  const c = state.dailyContract;
  if (!c || c.completed || c.kind !== kind) return;
  c.progress = Math.min(c.target, c.progress + amount);
  if (c.progress >= c.target) {
    c.completed = true;
    state.coins += c.rewardCoins;
    state.dailyCoins += c.rewardCoins;
    state.cozyStamps += c.rewardStamps;
    emitSound(state, 'celebration');
    state.statusHint = `📜 Contract Complete: ${c.title}! (+${c.rewardCoins}c, +${c.rewardStamps} 🎫)`;
  }
}

function syncStationStockCapacities(state: GameState, refillAll = false): void {
  for (const station of state.stations) {
    const cap = getStockCapForStation(state, station.kind);
    if (cap > 0) {
      const prevMax = station.maxStock;
      station.maxStock = cap;
      if (refillAll) {
        station.stock = cap;
      } else if (cap > prevMax) {
        station.stock = Math.min(cap, station.stock + (cap - prevMax));
      } else {
        station.stock = Math.min(cap, station.stock);
      }
    }
  }
  const trayCap = hasUpgrade(state, 'extra_trays')
    ? TRAY_CAPACITY.upgraded
    : TRAY_CAPACITY.base;
  const prevTrays = state.maxTrays;
  state.maxTrays = trayCap;
  if (refillAll) {
    state.cleanTrays = trayCap;
  } else if (trayCap > prevTrays) {
    state.cleanTrays = Math.min(trayCap, state.cleanTrays + (trayCap - prevTrays));
  }
}

const MEDAL_RANK: Record<DayMedal, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

function checkAndAwardDailyMedal(state: GameState): string | null {
  const targets = getDailyGoalTargets(
    state.dayNumber,
    state.settings.difficulty,
    state.settings.dayDurationSeconds,
  );
  let targetMedal: DayMedal = 'none';
  if (state.dailyServed >= targets.gold) targetMedal = 'gold';
  else if (state.dailyServed >= targets.silver) targetMedal = 'silver';
  else if (state.dailyServed >= targets.bronze) targetMedal = 'bronze';

  if (MEDAL_RANK[targetMedal] <= MEDAL_RANK[state.dailyMedal]) {
    return null;
  }

  let reward = 0;
  const order: Exclude<DayMedal, 'none'>[] = ['bronze', 'silver', 'gold'];
  for (const tier of order) {
    if (
      MEDAL_RANK[tier] > MEDAL_RANK[state.dailyMedal] &&
      MEDAL_RANK[tier] <= MEDAL_RANK[targetMedal]
    ) {
      reward += targets.rewards[tier];
    }
  }

  state.dailyMedal = targetMedal;
  state.coins += reward;
  state.dailyCoins += reward;
  if (targetMedal === 'gold') {
    state.cozyStamps += 1;
  }
  emitSound(state, 'celebration');
  const icon = targetMedal === 'gold' ? '🥇' : targetMedal === 'silver' ? '🥈' : '🥉';
  const label = targetMedal.charAt(0).toUpperCase() + targetMedal.slice(1);
  return `${icon} ${label} Goal Reached! +${reward} coins`;
}

export function hasUpgrade(state: GameState, id: UpgradeId): boolean {
  return state.purchasedUpgrades.includes(id);
}

function rectsOverlap(a: Rect, b: Rect, pad = 0): boolean {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

function isMenuItem(kind: ItemKind): kind is MenuItemKind {
  return (
    kind === 'espresso_cup' ||
    kind === 'latte_cup' ||
    kind === 'caramel_latte' ||
    kind === 'iced_latte' ||
    kind === 'iced_matcha' ||
    kind === 'croissant' ||
    kind === 'sourdough_loaf' ||
    kind === 'avocado_toast' ||
    kind === 'potted_monstera' ||
    kind === 'potted_fern'
  );
}

function isPlantItem(kind: ItemKind): boolean {
  return kind === 'potted_monstera' || kind === 'potted_fern';
}

function isPastryItem(kind: ItemKind): boolean {
  return (
    kind === 'croissant' ||
    kind === 'sourdough_loaf' ||
    kind === 'croissant_tray_baked' ||
    kind === 'avocado_toast'
  );
}

function isSweetSpotEligibleStation(station: StationState): boolean {
  return (
    station.kind === 'espresso' ||
    station.kind === 'cold_bar' ||
    station.kind === 'dough_bench' ||
    station.kind === 'prep_board' ||
    station.kind === 'nursery_stand'
  );
}

export function isStationInSweetSpot(station: StationState): boolean {
  if (!isStationBusy(station) || !station.processingOutput) return false;
  return (
    isSweetSpotEligibleStation(station) &&
    station.progress >= SWEET_SPOT.min &&
    station.progress <= SWEET_SPOT.max
  );
}

function pullSweetSpotPerfect(
  state: GameState,
  player: PlayerState,
  station: StationState,
): boolean {
  if (!isStationInSweetSpot(station) || !station.processingOutput) return false;
  const output = station.processingOutput;
  const center = getStationCenter(station);
  const isBaked = isPastryItem(output);
  const isPlant = isPlantItem(output);
  const wasWarm = Boolean(station.processingWarm);
  station.progress = 0;
  station.processDuration = 0;
  station.processingOutput = null;
  station.processingPerfect = false;
  station.processingWarm = false;
  station.isWashing = false;
  station.actionPulse = 1;

  station.item = {
    kind: output,
    warm:
      isPlant
        ? Boolean(station.isActive)
        : output === 'avocado_toast'
          ? wasWarm
          : isBaked ||
            output === 'espresso_cup' ||
            output === 'latte_cup' ||
            output === 'caramel_latte' ||
            output === 'steamed_milk',
    warmTimer: isBaked && (output !== 'avocado_toast' || wasWarm) ? WARM_PASTRY_DURATION : undefined,
    perfect: true,
  };
  if (station.kind === 'prep_board' && output === 'avocado_toast') {
    station.extraSlices = 1; // 2 slices total per loaf!
  }

  const sweetText =
    output === 'croissant_tray_raw'
      ? `+${SWEET_SPOT.batchBonusCoins}c/croissant`
      : `+${SWEET_SPOT.bonusCoins}c`;
  emitSound(state, 'sweet_spot', player.id);
  state.statusHint = `★ Artisan Perfect ${ITEM_LABELS[output]} by ${player.name}! (${sweetText} when served!)`;
  for (let i = 0; i < 4; i += 1) {
    spawnParticle(
      state,
      'sparkle',
      center.x + (i - 1.5) * 14,
      center.y - 16,
      (i - 1.5) * 14,
      -28,
      0.95,
      8.5,
      PALETTE.gold,
    );
  }
  return true;
}

function isHotDrink(item: HeldItem | null): boolean {
  return Boolean(
    item &&
      item.warm &&
      (item.kind === 'espresso_cup' ||
        item.kind === 'latte_cup' ||
        item.kind === 'caramel_latte'),
  );
}

function distancePointToRect(px: number, py: number, rect: Rect): number {
  const nearestX = clamp(px, rect.x, rect.x + rect.w);
  const nearestY = clamp(py, rect.y, rect.y + rect.h);
  return Math.hypot(px - nearestX, py - nearestY);
}

function resolveCircleRectCollision(player: PlayerState, rect: Rect): void {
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

function resolvePlayerSeparation(
  p1: PlayerState,
  p2: PlayerState,
  firstPerson = false,
): void {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  // In First-Person inside the cart aisle, keep separation ultra-soft so co-op partners never wedge each other!
  const minDist = firstPerson
    ? p1.radius + p2.radius - 14
    : p1.radius + p2.radius - 4;
  const dist = Math.hypot(dx, dy);

  if (dist > 0.001 && dist < minDist) {
    const push = (minDist - dist) * (firstPerson ? 0.25 : 0.5);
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

function emitSound(
  state: GameState,
  kind: SoundEventKind,
  playerId?: PlayerId,
): void {
  state.pendingSounds.push(playerId ? { kind, playerId } : { kind });
}

export function drainPendingSounds(state: GameState): SoundEvent[] {
  if (state.pendingSounds.length === 0) return [];
  const copy = state.pendingSounds.slice();
  state.pendingSounds.length = 0;
  return copy;
}

function getStationCenter(station: StationState): { x: number; y: number } {
  return {
    x: station.x + station.w * 0.5,
    y: station.y + station.h * 0.5,
  };
}

function isStationBusy(station: StationState): boolean {
  return station.processDuration > 0 && station.progress < 1;
}

function isSteamWandBusy(station: StationState): boolean {
  return station.steamDuration > 0 && station.steamProgress < 1;
}

function startStationProcess(
  station: StationState,
  duration: number,
  output: ItemKind | null,
  isWashing = false,
  preservePerfect = false,
  preserveWarm = false,
): void {
  station.progress = 0;
  station.processDuration = duration;
  station.processingOutput = output;
  station.processingPerfect = preservePerfect;
  station.processingWarm = preserveWarm;
  station.isWashing = isWashing;
  station.actionPulse = 1;
}

function startSteamWand(station: StationState, duration: number): void {
  station.steamProgress = 0;
  station.steamDuration = duration;
  station.steamReady = false;
  station.actionPulse = 0.85;
}

function tickWarmth(item: HeldItem | null, dt: number): void {
  if (!item || !item.warm || item.warmTimer === undefined) return;
  if (!isPastryItem(item.kind)) return;
  item.warmTimer = Math.max(0, item.warmTimer - dt);
  if (item.warmTimer <= 0) {
    // Pastries gently cool down — NEVER burn into trash!
    item.warm = false;
  }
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

function rayIntersectExpandedRect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  rect: Rect,
  pad: number,
  maxDist: number,
): number | null {
  const minX = rect.x - pad;
  const maxX = rect.x + rect.w + pad;
  const minY = rect.y - pad;
  const maxY = rect.y + rect.h + pad;

  let tMin = 0;
  let tMax = maxDist;

  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-6) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin <= maxDist ? tMin : null;
}

function isInteriorCartStation(station: StationState): boolean {
  return (
    station.x >= CART_BOUNDS.x - 10 &&
    station.x + station.w <= CART_BOUNDS.x + CART_BOUNDS.w + 10 &&
    station.y >= CART_BOUNDS.y - 10 &&
    station.y + station.h <= CART_BOUNDS.y + CART_BOUNDS.h + 10
  );
}

/**
 * Pure First-Person targeting: casts the player's horizontal gaze ray against padded station AABBs
 * (reticle magnetism so players never pixel-hunt!) with caravan wall occlusion & close-range cone fallback.
 */
export function findFirstPersonTarget(
  player: PlayerState,
  stations: readonly StationState[],
): StationState | null {
  const FP_REACH = 128; // ~3.2m cozy barista reach
  const fMag = Math.hypot(player.facingX, player.facingY);
  const dx = fMag > 0.001 ? player.facingX / fMag : Math.sin(player.yaw);
  const dy = fMag > 0.001 ? player.facingY / fMag : Math.cos(player.yaw);
  const playerInsideCart =
    player.x > CART_BOUNDS.x + 12 &&
    player.x < CART_BOUNDS.x + CART_BOUNDS.w - 12 &&
    player.y > CART_BOUNDS.y + 8 &&
    player.y < CART_BOUNDS.y + CART_BOUNDS.h - 8;

  // 1. Direct magnetic ray hit along reticle direction
  let bestRayStation: StationState | null = null;
  let bestRayDist = Infinity;
  for (const station of stations) {
    // Prevent reaching across caravan walls in BOTH directions (interior <-> exterior)!
    const isInterior = isInteriorCartStation(station);
    if (playerInsideCart !== isInterior) continue;
    const bodyDist = distancePointToRect(player.x, player.y, station);
    if (bodyDist > FP_REACH) continue;
    const hitT = rayIntersectExpandedRect(
      player.x,
      player.y,
      dx,
      dy,
      station,
      12,
      FP_REACH,
    );
    if (hitT !== null) {
      // Slightly prefer stations the player is physically close to
      const score = hitT * 0.65 + bodyDist * 0.35;
      if (score < bestRayDist) {
        bestRayDist = score;
        bestRayStation = station;
      }
    }
  }
  if (bestRayStation) return bestRayStation;

  // 2. Generous magnetic gaze cone fallback within close barista reach
  let bestConeStation: StationState | null = null;
  let bestConeScore = Infinity;
  for (const station of stations) {
    const isInterior = isInteriorCartStation(station);
    if (playerInsideCart !== isInterior) continue;
    const bodyDist = distancePointToRect(player.x, player.y, station);
    if (bodyDist > 88) continue;
    const cx = clamp(player.x, station.x, station.x + station.w);
    const cy = clamp(player.y, station.y, station.y + station.h);
    const toX = cx - player.x;
    const toY = cy - player.y;
    const d = Math.hypot(toX, toY);
    const dot = d > 0.001 ? (toX * dx + toY * dy) / d : 1;
    if (dot < 0.42) continue;
    const score = bodyDist - dot * 32;
    if (score < bestConeScore) {
      bestConeScore = score;
      bestConeStation = station;
    }
  }

  return bestConeStation;
}

function findNearestDog(player: PlayerState, dogs: readonly DogState[]): DogState | null {
  // Keep sticky focus on the currently highlighted dog while it remains in petting range (prevents 2-dog race swaps!)
  if (player.highlightedDogId !== null) {
    const current = dogs.find((d) => d.id === player.highlightedDogId);
    if (current && Math.hypot(current.x - player.x, current.y - player.y) < DOG_PET_RANGE) {
      return current;
    }
  }
  let best: DogState | null = null;
  let bestDist = DOG_PET_RANGE;
  for (const dog of dogs) {
    const d = Math.hypot(dog.x - player.x, dog.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = dog;
    }
  }
  return best;
}

function petDog(state: GameState, player: PlayerState, dog: DogState): void {
  player.interactBounce = 1;
  player.interactGesture = 'pickup';
  dog.petBounce = 1;
  const firstPet = !dog.petted;
  dog.petted = true;
  const heartBonus = hasUpgrade(state, 'deluxe_dog_station') ? 2 : 1;
  if (firstPet) {
    state.cozyHearts += heartBonus;
    state.dailyHearts += heartBonus;
    advanceDailyContract(state, 'cozy_care', 1);
  }
  emitSound(state, 'dog_bark');
  state.statusHint = firstPet
    ? `${player.name} petted ${dog.name}! (+${heartBonus} Cozy Heart${heartBonus > 1 ? 's' : ''})`
    : `${dog.name} wags happily at ${player.name}!`;
  for (let i = 0; i < 2; i += 1) {
    spawnParticle(
      state,
      'heart',
      dog.x + (i - 0.5) * 14,
      dog.y - 16,
      (i - 0.5) * 10,
      -30,
      1.3,
      10,
      PALETTE.heart,
    );
  }
}

function findFreePicnicTable(state: GameState): StationState | null {
  const claimedTableIds = new Set(
    state.customers
      .filter(
        (c) =>
          c.tableStationId !== null &&
          (c.phase === 'walking_to_table' || c.phase === 'enjoying'),
      )
      .map((c) => c.tableStationId as string),
  );

  for (const station of state.stations) {
    if (
      station.kind === 'picnic_table' &&
      station.item === null &&
      !claimedTableIds.has(station.id)
    ) {
      return station;
    }
  }
  return null;
}

function syncLegacyOrderFields(customer: CustomerState): void {
  const first = customer.orderItems[0];
  const second = customer.orderItems[1] ?? null;
  if (first) {
    customer.order = first.item;
    customer.orderDone = first.done;
  }
  customer.order2 = second ? second.item : null;
  customer.order2Done = second ? second.done : false;
}

function customerNeedsItem(customer: CustomerState, itemKind: MenuItemKind): boolean {
  return customer.orderItems.some((entry) => !entry.done && entry.item === itemKind);
}

/**
 * Find the best waiting party at the front Serving Counter who needs `itemKind`
 * (preferring partially fulfilled parties first, then longest-waiting).
 */
function findMatchingCounterCustomer(
  state: GameState,
  itemKind: MenuItemKind,
): CustomerState | null {
  let best: CustomerState | null = null;
  let bestProgress = -1;
  for (const customer of state.customers) {
    if (
      customer.phase === 'waiting_at_counter' &&
      customerNeedsItem(customer, itemKind)
    ) {
      const doneCount = customer.orderItems.filter((e) => e.done).length;
      if (
        !best ||
        doneCount > bestProgress ||
        (doneCount === bestProgress && customer.waitTime > best.waitTime)
      ) {
        best = customer;
        bestProgress = doneCount;
      }
    }
  }
  return best;
}

function assignRouteToTarget(
  state: GameState,
  actor: { x: number; y: number; targetX: number; targetY: number; path: Vec2[] },
  goalX: number,
  goalY: number,
  ignoreStationId?: string | null,
): void {
  actor.targetX = goalX;
  actor.targetY = goalY;
  actor.path = findYardPath(state, actor.x, actor.y, goalX, goalY, ignoreStationId);
}

function assignRouteToBenchSeat(
  state: GameState,
  actor: { x: number; y: number; targetX: number; targetY: number; path: Vec2[] },
  seatX: number,
  seatY: number,
  seatFacingY: number,
): void {
  const approach = getBenchApproachPoint(seatX, seatY, seatFacingY);
  const path = findYardPath(state, actor.x, actor.y, approach.x, approach.y);
  path.push({ x: seatX, y: seatY });
  actor.targetX = seatX;
  actor.targetY = seatY;
  actor.path = path;
}

function assignRouteLeavingBench(
  state: GameState,
  actor: { x: number; y: number; targetX: number; targetY: number; path: Vec2[] },
  seatFacingY: number,
  exitX: number,
  exitY: number,
): void {
  const stepOff = getBenchApproachPoint(actor.x, actor.y, seatFacingY);
  const path = findYardPath(state, stepOff.x, stepOff.y, exitX, exitY);
  actor.targetX = exitX;
  actor.targetY = exitY;
  actor.path = [stepOff, ...path];
}

function followWaypointPath(
  actor: {
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    facingX: number;
    facingY: number;
    walkCycle: number;
    path: Vec2[];
  },
  speed: number,
  dt: number,
): boolean {
  let remainingMove = speed * dt;

  while (remainingMove > 0) {
    const waypoint = actor.path.length > 0 ? actor.path[0] : { x: actor.targetX, y: actor.targetY };
    const dx = waypoint.x - actor.x;
    const dy = waypoint.y - actor.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= 5) {
      actor.x = waypoint.x;
      actor.y = waypoint.y;
      if (actor.path.length > 0) {
        actor.path.shift();
      }
      if (actor.path.length === 0) {
        const finalDist = Math.hypot(actor.targetX - actor.x, actor.targetY - actor.y);
        if (finalDist <= 6) {
          actor.x = actor.targetX;
          actor.y = actor.targetY;
          return true;
        }
      }
      continue;
    }

    const step = Math.min(dist, remainingMove);
    actor.facingX = dx / dist;
    actor.facingY = dy / dist;
    actor.x += actor.facingX * step;
    actor.y += actor.facingY * step;
    actor.walkCycle += (step / Math.max(1, speed)) * 8.5;
    remainingMove -= step;
    if (step < dist) break;
  }

  return (
    actor.path.length === 0 &&
    Math.hypot(actor.targetX - actor.x, actor.targetY - actor.y) <= 6
  );
}

function repathMovingParties(state: GameState): void {
  for (const c of state.customers) {
    if (c.phase === 'walking_to_counter' || c.phase === 'leaving') {
      assignRouteToTarget(state, c, c.targetX, c.targetY);
      for (const comp of c.companions) {
        assignRouteToTarget(state, comp, comp.targetX, comp.targetY);
      }
    } else if (c.phase === 'walking_to_table' && c.tableStationId) {
      const table = state.stations.find((s) => s.id === c.tableStationId);
      if (table) {
        const seats = getPicnicTableSeats(table);
        const s0 = seats[c.seatIndex % 4];
        assignRouteToBenchSeat(state, c, s0.x, s0.y, s0.facingY);
        for (const comp of c.companions) {
          const cs = seats[comp.seatIndex % 4];
          assignRouteToBenchSeat(state, comp, cs.x, cs.y, cs.facingY);
        }
      }
    } else if (c.phase === 'enjoying' && c.tableStationId) {
      const table = state.stations.find((s) => s.id === c.tableStationId);
      if (table) {
        const seats = getPicnicTableSeats(table);
        const s0 = seats[c.seatIndex % 4];
        c.x = s0.x;
        c.y = s0.y;
        c.targetX = s0.x;
        c.targetY = s0.y;
        c.facingX = s0.facingX;
        c.facingY = s0.facingY;
        for (const comp of c.companions) {
          const cs = seats[comp.seatIndex % 4];
          comp.x = cs.x;
          comp.y = cs.y;
          comp.targetX = cs.x;
          comp.targetY = cs.y;
          comp.facingX = cs.facingX;
          comp.facingY = cs.facingY;
          comp.path = [];
        }
      }
    }
  }

  // Also keep Busboy Helper pathing cleanly around any newly moved tables/props!
  const b = state.busboy;
  if (b) {
    if (b.phase === 'walking_to_table' && b.targetTableId) {
      const table = state.stations.find((s) => s.id === b.targetTableId);
      if (table) {
        const approach = pickBestTableApproach(state, table);
        assignRouteToTarget(state, b, approach.x, approach.y);
      }
    } else if (b.phase === 'carrying_to_sink') {
      const rampPath = findYardPath(state, b.x, b.y, BUSBOY_HOME.x, BUSBOY_HOME.y);
      rampPath.push({ x: BUSBOY_SINK_SPOT.x, y: BUSBOY_SINK_SPOT.y });
      b.path = rampPath;
    } else if (b.phase === 'returning_home') {
      assignRouteToTarget(state, b, BUSBOY_HOME.x, BUSBOY_HOME.y);
    }
  }
}

/**
 * Picks the smartest pastry index from `display_case` (matching a waiting counter guest first, preferring warm).
 */
function pickSmartDisplayIndex(
  state: GameState,
  stock: readonly HeldItem[],
  forcedKind?: MenuItemKind,
): number {
  if (stock.length === 0) return -1;

  if (forcedKind) {
    let bestIdx = -1;
    for (let i = 0; i < stock.length; i += 1) {
      if (stock[i].kind !== forcedKind) continue;
      if (bestIdx === -1 || (stock[i].warm && !stock[bestIdx].warm)) {
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  // Prefer warmest pastry matching a waiting counter guest
  let bestMatchIdx = -1;
  for (let i = 0; i < stock.length; i += 1) {
    const item = stock[i];
    if (!isMenuItem(item.kind)) continue;
    if (findMatchingCounterCustomer(state, item.kind)) {
      if (bestMatchIdx === -1 || (item.warm && !stock[bestMatchIdx].warm)) {
        bestMatchIdx = i;
      }
    }
  }
  if (bestMatchIdx !== -1) return bestMatchIdx;

  // Fallback: warmest available pastry
  let warmestIdx = 0;
  for (let i = 1; i < stock.length; i += 1) {
    if (stock[i].warm && !stock[warmestIdx].warm) {
      warmestIdx = i;
    }
  }
  return warmestIdx;
}

function serveCounterCustomer(
  state: GameState,
  player: PlayerState,
  counterStation: StationState,
  customer: CustomerState,
  deliveredItem: HeldItem,
): void {
  const itemKind = deliveredItem.kind as MenuItemKind;
  const basePrice = MENU_PRICES[itemKind];
  player.interactGesture = 'serve';
  customer.serveNodTimer = 0.85;
  let tip = 0;
  let heartsEarned = 0;
  const bonusTags: string[] = [];

  if (itemKind === state.dailySpecial) {
    tip += COZY_BONUSES.dailySpecialCoins;
    bonusTags.push(`Special +${COZY_BONUSES.dailySpecialCoins}`);
  }

  if (
    deliveredItem.warm &&
    (itemKind === 'croissant' ||
      itemKind === 'sourdough_loaf' ||
      itemKind === 'avocado_toast')
  ) {
    tip += COZY_BONUSES.warmPastryTipCoins;
    heartsEarned += 1;
    bonusTags.push(`Warm Oven +${COZY_BONUSES.warmPastryTipCoins}`);
  }

  if (deliveredItem.warm && isPlantItem(itemKind)) {
    tip += COZY_BONUSES.mistedPlantTipCoins;
    heartsEarned += 1;
    bonusTags.push(`Lush Misted +${COZY_BONUSES.mistedPlantTipCoins}`);
  }

  if (isPlantItem(itemKind) && hasUpgrade(state, 'nursery_expansion')) {
    tip += COZY_BONUSES.nurseryUpgradeTipCoins;
    bonusTags.push(`Gold Ribbon +${COZY_BONUSES.nurseryUpgradeTipCoins}`);
  }
  if (isPlantItem(itemKind) && hasUpgrade(state, 'rare_conservatory')) {
    tip += COZY_BONUSES.conservatoryTipCoins;
    bonusTags.push(`Conservatory +${COZY_BONUSES.conservatoryTipCoins}`);
  }
  if (isPlantItem(itemKind) && hasUpgrade(state, 'greenhouse_wing')) {
    tip += COZY_BONUSES.greenhouseTipCoins;
    heartsEarned += 2;
    bonusTags.push(`Glasshouse +${COZY_BONUSES.greenhouseTipCoins}`);
  }

  if (itemKind === 'caramel_latte' && hasUpgrade(state, 'artisan_syrups')) {
    tip += COZY_BONUSES.artisanSyrupTipCoins;
    heartsEarned += 1;
    bonusTags.push(`Artisan Syrup +${COZY_BONUSES.artisanSyrupTipCoins}`);
  }

  if (
    hasUpgrade(state, 'espresso_mastery') &&
    (itemKind === 'espresso_cup' ||
      itemKind === 'latte_cup' ||
      itemKind === 'caramel_latte')
  ) {
    tip += COZY_BONUSES.espressoMasteryTipCoins;
    bonusTags.push(`Dual-Boiler +${COZY_BONUSES.espressoMasteryTipCoins}`);
  }
  if (
    hasUpgrade(state, 'roastery_drum') &&
    (itemKind === 'espresso_cup' ||
      itemKind === 'latte_cup' ||
      itemKind === 'caramel_latte')
  ) {
    tip += COZY_BONUSES.roasteryTipCoins;
    bonusTags.push(`Roastery +${COZY_BONUSES.roasteryTipCoins}`);
  }
  if (
    hasUpgrade(state, 'cold_brew_tower') &&
    (itemKind === 'iced_latte' || itemKind === 'iced_matcha')
  ) {
    tip += COZY_BONUSES.coldBrewTipCoins;
    bonusTags.push(`Cold Tower +${COZY_BONUSES.coldBrewTipCoins}`);
  }
  if (
    hasUpgrade(state, 'steam_deck_oven') &&
    (itemKind === 'croissant' ||
      itemKind === 'sourdough_loaf' ||
      itemKind === 'avocado_toast')
  ) {
    tip += COZY_BONUSES.deckOvenTipCoins;
    bonusTags.push(`Deck Oven +${COZY_BONUSES.deckOvenTipCoins}`);
  }
  if (
    hasUpgrade(state, 'master_barista_bar') &&
    (itemKind === 'espresso_cup' ||
      itemKind === 'latte_cup' ||
      itemKind === 'caramel_latte' ||
      itemKind === 'iced_latte' ||
      itemKind === 'iced_matcha')
  ) {
    tip += 3;
    bonusTags.push('Master Bar +3');
  }

  const weatherMeta = DAY_WEATHER_META[state.weather];
  if (weatherMeta.favoredItems.includes(itemKind)) {
    tip += COZY_BONUSES.weatherMatchTipCoins;
    bonusTags.push(`${weatherMeta.icon} ${weatherMeta.shortTag} +${COZY_BONUSES.weatherMatchTipCoins}`);
  }

  if (deliveredItem.perfect) {
    const perfectCoins =
      itemKind === 'croissant' ? SWEET_SPOT.batchBonusCoins : SWEET_SPOT.bonusCoins;
    tip += perfectCoins;
    heartsEarned += SWEET_SPOT.bonusHearts;
    bonusTags.push(`★ Perfect +${perfectCoins}`);
    advanceDailyContract(state, 'perfect_crafts', 1);
  }
  if (isPlantItem(itemKind)) {
    advanceDailyContract(state, 'nursery_sales', 1);
  } else if (
    itemKind === 'espresso_cup' ||
    itemKind === 'latte_cup' ||
    itemKind === 'caramel_latte'
  ) {
    advanceDailyContract(state, 'hot_drinks', 1);
  } else if (
    itemKind === 'croissant' ||
    itemKind === 'sourdough_loaf' ||
    itemKind === 'avocado_toast'
  ) {
    advanceDailyContract(state, 'bakery_treats', 1);
  }

  // Mark the first matching undelivered slot of this party's order
  const entry = customer.orderItems.find((e) => !e.done && e.item === itemKind);
  if (entry) {
    entry.done = true;
  }
  syncLegacyOrderFields(customer);

  player.heldItem = null;
  counterStation.actionPulse = 1;

  // Hand the delivered item visibly to the leader or one of their companions + store for table spread
  customer.tableItems.push(deliveredItem);
  if (!customer.carriedItem) {
    customer.carriedItem = deliveredItem;
  } else {
    const emptyHandedComp = customer.companions.find((comp) => !comp.carriedItem);
    if (emptyHandedComp) {
      emptyHandedComp.carriedItem = deliveredItem;
    } else {
      customer.carriedItem = deliveredItem;
    }
  }

  const doneCount = customer.orderItems.filter((e) => e.done).length;
  const totalCount = customer.orderItems.length;
  const fullyServed = doneCount >= totalCount;

  if (!fullyServed) {
    // Partial delivery on a Combo / Couple / Family order!
    state.coins += basePrice + tip;
    state.dailyCoins += basePrice + tip;
    state.cozyHearts += heartsEarned;
    state.dailyHearts += heartsEarned;
    // Generous co-op grace window so both players have plenty of time for remaining party items
    customer.waitTime = Math.min(
      customer.waitTime,
      Math.max(0, customer.maxWaitTime - 45),
    );
    emitSound(state, 'serve');
    emitSound(state, 'coins');
    const remainingLabels = customer.orderItems
      .filter((e) => !e.done)
      .map((e) => ITEM_LABELS[e.item]);
    state.statusHint = `${doneCount}/${totalCount} for ${customer.partyLabel}! Still waiting for ${remainingLabels.join(', ')}`;
    spawnParticle(state, 'sparkle', customer.x, customer.y - 16, 0, -24, 0.85, 8, PALETTE.gold);
    return;
  }

  // Full order complete!
  const isSoloCombo = customer.partyKind === 'solo' && totalCount >= 2;
  const isCelebrationOrder = isSoloCombo || customer.partyKind !== 'solo';

  if (customer.waitTime <= COZY_BONUSES.swiftServiceWindowSec) {
    tip += COZY_BONUSES.swiftTipCoins;
    heartsEarned += 1;
    bonusTags.push(`Swift +${COZY_BONUSES.swiftTipCoins}`);
  }

  if (customer.isVip) {
    tip += COZY_BONUSES.vipTipCoins;
    heartsEarned += COZY_BONUSES.vipBonusHearts;
    bonusTags.push(`⭐ VIP Critic +${COZY_BONUSES.vipTipCoins}`);
    const tastedLabels = customer.orderItems.map((e) => ITEM_LABELS[e.item]);
    state.criticReview =
      tastedLabels.length >= 2
        ? `"★★★★★ — Unforgettable ${tastedLabels[0]} paired with ${tastedLabels[1]} in a sunlit botanical oasis!"`
        : CRITIC_REVIEWS[(state.dayNumber - 1) % CRITIC_REVIEWS.length];
  } else if (isSoloCombo) {
    tip += COZY_BONUSES.comboTipCoins;
    heartsEarned += COZY_BONUSES.comboBonusHearts;
    bonusTags.push(`Crumb & Cup Combo +${COZY_BONUSES.comboTipCoins}`);
  } else if (customer.partyKind === 'couple') {
    tip += COZY_BONUSES.coupleTipCoins;
    heartsEarned += COZY_BONUSES.coupleBonusHearts;
    bonusTags.push(`Couple Treat +${COZY_BONUSES.coupleTipCoins}`);
  } else if (customer.partyKind === 'family') {
    tip += COZY_BONUSES.familyTipCoins;
    heartsEarned += COZY_BONUSES.familyBonusHearts;
    bonusTags.push(`Family Feast +${COZY_BONUSES.familyTipCoins}`);
  }

  if (hasUpgrade(state, 'order_board')) {
    tip += COZY_BONUSES.orderBoardTipCoins;
    bonusTags.push(`Order Board +${COZY_BONUSES.orderBoardTipCoins}`);
  }

  // Café Reputation (1★ → 10★ driven by Cozy Hearts!) applies a clean Tip Multiplier!
  const reputation = getReputationForHearts(state.cozyHearts);
  if (reputation.tipMultiplier > 0) {
    const repBonus = Math.max(
      reputation.tipBonus,
      Math.round((basePrice + tip) * reputation.tipMultiplier),
    );
    tip += repBonus;
    bonusTags.push(`${reputation.stars}★ +${repBonus}`);
  }

  // Named Regular Friendship Lv 1 → Lv 5 progression!
  let regularLevelUpToast: string | null = null;
  if (!customer.isVip) {
    const prevServes = state.regulars[customer.name] ?? 0;
    const prevLv = getRegularFriendshipLevel(prevServes);
    const nextServes = prevServes + 1;
    state.regulars[customer.name] = nextServes;
    const nextLv = getRegularFriendshipLevel(nextServes);
    if (prevLv > 1) {
      tip += prevLv - 1;
      bonusTags.push(`Regular Lv${prevLv} +${prevLv - 1}`);
    }
    if (nextLv > prevLv) {
      tip += 15;
      heartsEarned += 3;
      regularLevelUpToast = `💛 ${customer.name} reached Regular Lv ${nextLv}! (+15c, +3 ♥)`;
    }
  }

  // Seasonal Festival Day bonus (Day 21, 42, 63, 84...)!
  if (state.isFestivalDay) {
    const festBonus = Math.max(4, Math.round(basePrice * 0.4));
    tip += festBonus;
    heartsEarned += 1;
    bonusTags.push(`🎉 Festival +${festBonus}`);
  }

  // Service Streak reward (3+ consecutive parties = +1, 6+ = +2; Bustling Rush = +1!)
  state.serviceStreak += 1;
  if (state.serviceStreak >= 6) {
    tip += 2;
    bonusTags.push(`Streak ×${state.serviceStreak} +2`);
  } else if (state.serviceStreak >= 3) {
    tip += 1;
    bonusTags.push(`Streak ×${state.serviceStreak} +1`);
  }
  if (state.isRushHour && state.settings.difficulty === 'bustling') {
    tip += 1;
    bonusTags.push('Rush +1');
  }

  // Dine-in seating requires a Clean Serving Tray (zero soft-lock: if 0 trays left, politely serves Eco Take-Away!)
  const candidateTable =
    customer.seatKind === 'table' ? findFreePicnicTable(state) : null;
  const usedCleanTray = Boolean(candidateTable && state.cleanTrays > 0);
  const freeTable = usedCleanTray ? candidateTable : null;
  const outOfTraysFallback = Boolean(candidateTable && state.cleanTrays <= 0);

  if (usedCleanTray) {
    state.cleanTrays = Math.max(0, state.cleanTrays - 1);
  }
  if (freeTable && hasUpgrade(state, 'umbrella_canopy')) {
    tip += 1;
    bonusTags.push('Shade +1');
  }
  if (freeTable && hasUpgrade(state, 'garden_gazebo')) {
    tip += COZY_BONUSES.gardenGazeboTipCoins;
    heartsEarned += 1;
    bonusTags.push(`Pavilion +${COZY_BONUSES.gardenGazeboTipCoins}`);
  }
  if (freeTable && hasUpgrade(state, 'patio_heaters')) {
    tip += COZY_BONUSES.patioHeatersTipCoins;
    heartsEarned += 1;
    bonusTags.push(`Heaters +${COZY_BONUSES.patioHeatersTipCoins}`);
  }
  if (freeTable && hasUpgrade(state, 'grand_pavilion')) {
    tip += COZY_BONUSES.grandPavilionTipCoins;
    heartsEarned += 2;
    bonusTags.push(`Grand Oasis +${COZY_BONUSES.grandPavilionTipCoins}`);
  }
  if (freeTable) {
    const charmBonus = getYardCharmTipBonus(state);
    if (charmBonus > 0) {
      tip += charmBonus;
      bonusTags.push(`Yard Charm +${charmBonus}`);
    }
  }

  const totalCoins = basePrice + tip;
  state.coins += totalCoins;
  state.dailyCoins += totalCoins;
  state.cozyHearts += heartsEarned;
  state.dailyHearts += heartsEarned;
  state.servedCount += 1;
  state.dailyServed += 1;

  const medalToast = checkAndAwardDailyMedal(state);

  // Release counter slot and route the entire party around yard obstacles!
  customer.counterSlot = null;
  customer.servedHappy = true;

  if (freeTable) {
    customer.tableStationId = freeTable.id;
    customer.phase = 'walking_to_table';
    const seats = getPicnicTableSeats(freeTable);
    const leaderSeat = seats[customer.seatIndex % 4];
    assignRouteToBenchSeat(
      state,
      customer,
      leaderSeat.x,
      leaderSeat.y,
      leaderSeat.facingY,
    );
    for (const comp of customer.companions) {
      const seat = seats[comp.seatIndex % 4];
      assignRouteToBenchSeat(state, comp, seat.x, seat.y, seat.facingY);
    }
  } else {
    customer.tableStationId = null;
    customer.phase = 'leaving';
    assignRouteToTarget(
      state,
      customer,
      CUSTOMER_PACING.spawnX,
      CUSTOMER_PACING.spawnY,
    );
    for (let idx = 0; idx < customer.companions.length; idx += 1) {
      const comp = customer.companions[idx];
      assignRouteToTarget(
        state,
        comp,
        CUSTOMER_PACING.spawnX + (idx - 0.5) * 32,
        CUSTOMER_PACING.spawnY + 14,
      );
    }
  }

  emitSound(state, customer.isVip ? 'celebration' : isCelebrationOrder ? 'combo' : 'serve');
  emitSound(state, 'coins');

  const bonusSuffix = bonusTags.length > 0 ? ` (${bonusTags.join(', ')})` : '';
  if (medalToast) {
    state.statusHint = medalToast;
  } else if (regularLevelUpToast) {
    state.statusHint = regularLevelUpToast;
  } else if (customer.isVip) {
    state.statusHint = `⭐ ${customer.name} LOVED your tasting! +${totalCoins} coins${bonusSuffix}`;
  } else if (outOfTraysFallback) {
    state.statusHint = `No clean trays left — served ${customer.partyLabel} Eco Take-Away (+${totalCoins}c). Wash dirty trays at the Sink!`;
  } else {
    state.statusHint =
      customer.partyKind === 'family'
        ? `Family Feast served to ${customer.partyLabel}! +${totalCoins} coins${bonusSuffix}`
        : customer.partyKind === 'couple'
          ? `Served ${customer.partyLabel}! +${totalCoins} coins${bonusSuffix}`
          : isSoloCombo
            ? `Crumb & Cup Combo for ${customer.name}! +${totalCoins} coins${bonusSuffix}`
            : `Served ${ITEM_LABELS[itemKind]} to ${customer.name}! +${totalCoins} coins${bonusSuffix}`;
  }

  const cx = customer.x;
  const cy = customer.y;
  for (let i = 0; i < Math.max(1, heartsEarned); i += 1) {
    spawnParticle(
      state,
      'heart',
      cx + (i - 0.5) * 18,
      cy - 18,
      (i - 0.5) * 12,
      -34,
      1.4,
      10,
      PALETTE.heart,
    );
  }
  for (let i = 0; i < (isCelebrationOrder ? 6 : 4); i += 1) {
    spawnParticle(
      state,
      'sparkle',
      cx + (i - 2) * 14,
      cy - 10,
      (i - 2) * 16,
      -26 - (i % 2) * 10,
      0.95,
      8,
      PALETTE.gold,
    );
  }
}

function tryCombineLatte(a: HeldItem, b: HeldItem): HeldItem | null {
  if (
    (a.kind === 'espresso_cup' && b.kind === 'steamed_milk') ||
    (a.kind === 'steamed_milk' && b.kind === 'espresso_cup')
  ) {
    return { kind: 'latte_cup', warm: true, perfect: Boolean(a.perfect || b.perfect) };
  }
  if (
    (a.kind === 'espresso_cup' && b.kind === 'ice_cup') ||
    (a.kind === 'ice_cup' && b.kind === 'espresso_cup')
  ) {
    return { kind: 'iced_latte', warm: false, perfect: Boolean(a.perfect || b.perfect) };
  }
  return null;
}

function handlePickupOrDrop(
  state: GameState,
  player: PlayerState,
  station: StationState,
): void {
  const center = getStationCenter(station);
  player.interactBounce = 1;
  player.interactGesture =
    station.kind === 'espresso' || station.kind === 'cold_bar'
      ? 'brew'
      : 'pickup';

  // Independent side steam wand on the merged Espresso & Steam Bar remains usable even while the main brew deck is busy!
  if (station.kind === 'espresso' && station.steamReady) {
    if (player.heldItem?.kind === 'espresso_cup') {
      player.heldItem = {
        kind: 'latte_cup',
        warm: true,
        perfect: Boolean(player.heldItem.perfect),
      };
      station.steamReady = false;
      station.actionPulse = 1;
      emitSound(state, 'chime');
      state.statusHint = `${player.name} poured steamed milk into a velvety Latte!`;
      spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
      return;
    }
    if (!player.heldItem && !station.item && isStationBusy(station)) {
      player.heldItem = { kind: 'steamed_milk', warm: true };
      station.steamReady = false;
      station.actionPulse = 0.7;
      emitSound(state, 'pickup');
      state.statusHint = `${player.name} picked up Steamed Milk`;
      return;
    }
  }

  // Pantry Basket refills are always allowed immediately on Grinder / Espresso Bar / Dough Bench / Cold Bar / Nursery Stand (even while busy!)
  if (
    player.heldItem?.kind === 'supply_basket' &&
    station.maxStock > 0 &&
    (station.kind === 'grinder' ||
      station.kind === 'espresso' ||
      station.kind === 'dough_bench' ||
      station.kind === 'cold_bar' ||
      station.kind === 'nursery_stand')
  ) {
    station.stock = station.maxStock;
    if (station.kind === 'nursery_stand') {
      // Auto-mist irrigation keeps Rare Conservatory permanently Lush; base Nursery starts fresh un-misted!
      station.isActive = hasUpgrade(state, 'rare_conservatory');
    }
    player.heldItem = null;
    station.actionPulse = 1;
    emitSound(state, 'chime', player.id);
    const stockName =
      station.kind === 'grinder'
        ? 'Coffee Beans'
        : station.kind === 'espresso'
          ? 'fresh Milk'
          : station.kind === 'cold_bar'
            ? 'Ice & Matcha'
            : station.kind === 'nursery_stand'
              ? 'Nursery Plants'
              : 'Flour & Butter';
    state.statusHint = `${player.name} refilled ${stockName} (${station.stock}/${station.maxStock})!`;
    spawnParticle(state, 'sparkle', center.x, center.y - 14, 0, -22, 0.8, 7, PALETTE.gold);
    return;
  }

  // Active Barista & Chef Sweet Spot pull! (Pressing Pickup inside 68%–96% finishes early with ★ Perfect!)
  if (isStationInSweetSpot(station)) {
    pullSweetSpotPerfect(state, player, station);
    return;
  }

  if (isStationBusy(station)) {
    state.statusHint = `${station.label} is working...`;
    return;
  }

  // 1. ALL customers order & receive at the Serving Counter!
  if (
    player.heldItem &&
    isMenuItem(player.heldItem.kind) &&
    station.kind === 'counter'
  ) {
    const waiting = findMatchingCounterCustomer(state, player.heldItem.kind);
    if (waiting) {
      serveCounterCustomer(state, player, station, waiting, player.heldItem);
      return;
    }
  }

  switch (station.kind) {
    case 'supply_crate': {
      if (!player.heldItem) {
        player.heldItem = { kind: 'supply_basket' };
        station.actionPulse = 0.8;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} grabbed a Pantry Basket — refill Grinder, Espresso, Cold Bar, Dough Bench, or Nursery!`;
      } else if (player.heldItem.kind === 'supply_basket') {
        player.heldItem = null;
        station.actionPulse = 0.6;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} returned the Pantry Basket`;
      }
      return;
    }

    case 'nursery_stand': {
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.actionPulse = 0.75;
        emitSound(state, 'pickup', player.id);
        state.statusHint = `${player.name} picked up a wrapped ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (!player.heldItem && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Nursery shelf is sold out! Grab a Pantry Basket at the Pantry Crate to restock plants.';
          return;
        }
        const firstMist = !station.isActive;
        station.isActive = true;
        station.actionPulse = 1;
        if (firstMist) {
          state.cozyHearts += 1;
          state.dailyHearts += 1;
          advanceDailyContract(state, 'cozy_care', 1);
        }
        emitSound(state, 'mist_spray', player.id);
        state.statusHint = firstMist
          ? `${player.name} misted the Nursery plants! Wrapped plants earn Lush +${COZY_BONUSES.mistedPlantTipCoins}c & +♥!`
          : `${player.name} gently misted the Nursery leaves — use Action 1/2 to wrap a plant!`;
        for (let i = 0; i < 4; i += 1) {
          spawnParticle(
            state,
            'droplet',
            center.x + (i - 1.5) * 12,
            center.y - 12,
            (i - 1.5) * 10,
            -32,
            0.8,
            5,
            PALETTE.water,
          );
        }
        if (firstMist) {
          spawnParticle(state, 'heart', center.x, center.y - 20, 0, -28, 1.3, 10, PALETTE.heart);
        }
      }
      return;
    }

    case 'grinder': {
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.dirtySince = undefined;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (!player.heldItem && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Bean Hopper is empty! Grab a Pantry Basket at the Pantry Crate to refill.';
          return;
        }
        if (station.maxStock > 0) station.stock -= 1;
        const grindDur = hasUpgrade(state, 'roastery_drum')
          ? PROCESS_TIMES.grindBeans * 0.45
          : hasUpgrade(state, 'faster_grinder')
            ? PROCESS_TIMES.grindBeans * 0.6
            : PROCESS_TIMES.grindBeans;
        startStationProcess(station, grindDur, 'ground_coffee');
        emitSound(state, 'grind');
        state.statusHint = `${player.name} is grinding fresh coffee beans...`;
        return;
      }
      return;
    }

    case 'espresso': {
      // Combine steamed_milk/ice_cup + espresso_cup right on the machine
      if (player.heldItem && station.item) {
        const latte = tryCombineLatte(player.heldItem, station.item);
        if (latte) {
          player.heldItem = latte;
          station.item = null;
          station.actionPulse = 1;
          emitSound(state, 'chime');
          state.statusHint =
            latte.kind === 'iced_latte'
              ? `${player.name} poured a chilled Iced Latte!`
              : `${player.name} poured a velvety Latte!`;
          spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
          return;
        }
      }
      // Instant pour if player holds espresso_cup and the built-in steam wand already has steamed milk ready!
      if (player.heldItem?.kind === 'espresso_cup' && station.steamReady) {
        player.heldItem = {
          kind: 'latte_cup',
          warm: true,
          perfect: Boolean(player.heldItem.perfect),
        };
        station.steamReady = false;
        station.actionPulse = 1;
        emitSound(state, 'chime');
        state.statusHint = `${player.name} poured steamed milk into a velvety Latte!`;
        spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
        return;
      }
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.dirtySince = undefined;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (player.heldItem?.kind === 'ground_coffee' && !station.item) {
        player.heldItem = null;
        const brewDur = hasUpgrade(state, 'master_barista_bar')
          ? 1.8
          : hasUpgrade(state, 'faster_grinder')
            ? PROCESS_TIMES.brewEspresso * 0.8
            : PROCESS_TIMES.brewEspresso;
        startStationProcess(station, brewDur, 'espresso_cup');
        emitSound(state, 'brew');
        state.statusHint = `${player.name} started brewing Espresso (${brewDur.toFixed(1)}s)...`;
        return;
      }
      if (!player.heldItem && station.steamReady) {
        player.heldItem = { kind: 'steamed_milk', warm: true };
        station.steamReady = false;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up Steamed Milk`;
        return;
      }
      state.statusHint = 'Bring Ground Coffee from the Grinder, or press Action 2 to Steam Milk';
      return;
    }

    case 'dough_bench': {
      // Pickup is strictly Pick Up / Place Down (Q = Croissants, F = Sourdough — ZERO guesswork!)
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.dirtySince = undefined;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (player.heldItem && !station.item) {
        station.item = player.heldItem;
        player.heldItem = null;
        station.actionPulse = 0.6;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} set ${ITEM_LABELS[station.item.kind]} on Dough Bench`;
        return;
      }
      return;
    }

    case 'stone_oven': {
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.actionPulse = 0.8;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} pulled ${ITEM_LABELS[player.heldItem.kind]} from the Stone Oven`;
        return;
      }
      if (!station.item && player.heldItem?.kind === 'croissant_tray_raw') {
        const wasPerfect = Boolean(player.heldItem.perfect);
        player.heldItem = null;
        const bakeDur = hasUpgrade(state, 'steam_deck_oven')
          ? 5.5
          : hasUpgrade(state, 'bigger_oven')
            ? 7.0
            : PROCESS_TIMES.bakeCroissants;
        startStationProcess(station, bakeDur, 'croissant_tray_baked', false, wasPerfect);
        emitSound(state, 'drop');
        state.statusHint = `${player.name} slid a Croissant Tray into the Stone Oven (${bakeDur}s)...`;
        return;
      }
      if (!station.item && player.heldItem?.kind === 'sourdough_dough') {
        const wasPerfect = Boolean(player.heldItem.perfect);
        player.heldItem = null;
        const bakeDur = hasUpgrade(state, 'steam_deck_oven')
          ? 6.5
          : hasUpgrade(state, 'bigger_oven')
            ? 8.5
            : PROCESS_TIMES.bakeSourdough;
        startStationProcess(station, bakeDur, 'sourdough_loaf', false, wasPerfect);
        emitSound(state, 'drop');
        state.statusHint = `${player.name} slid Sourdough Dough into the Stone Oven (${bakeDur}s)...`;
        return;
      }
      return;
    }

    case 'display_case': {
      const displayCap = hasUpgrade(state, 'steam_deck_oven')
        ? 16
        : hasUpgrade(state, 'bigger_oven')
          ? 12
          : DISPLAY_CASE_CAPACITY;
      const batchSize = hasUpgrade(state, 'steam_deck_oven')
        ? 8
        : hasUpgrade(state, 'bigger_oven')
          ? 6
          : CROISSANT_BATCH_SIZE;

      if (player.heldItem?.kind === 'croissant_tray_baked') {
        const space = displayCap - station.displayStock.length;
        if (space <= 0) {
          state.statusHint = 'Pastry Display is full of delicious bakes!';
          return;
        }
        const toAdd = Math.min(batchSize, space);
        const warmTimer = player.heldItem.warmTimer ?? WARM_PASTRY_DURATION;
        const isWarm = player.heldItem.warm ?? true;
        const isPerfect = Boolean(player.heldItem.perfect);
        for (let i = 0; i < toAdd; i += 1) {
          station.displayStock.push({
            kind: 'croissant',
            warm: isWarm,
            warmTimer,
            perfect: isPerfect,
          });
        }
        player.heldItem = null;
        station.actionPulse = 1;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} stocked ${toAdd} ${isWarm ? 'warm ' : ''}Croissants in the Pastry Display!`;
        spawnParticle(state, 'sparkle', center.x, center.y - 14, 0, -22, 0.8, 7, PALETTE.gold);
        return;
      }

      if (
        player.heldItem &&
        (player.heldItem.kind === 'croissant' ||
          player.heldItem.kind === 'sourdough_loaf' ||
          player.heldItem.kind === 'avocado_toast')
      ) {
        if (station.displayStock.length >= displayCap) {
          state.statusHint = 'Pastry Display is full!';
          return;
        }
        station.displayStock.push(player.heldItem);
        player.heldItem = null;
        station.actionPulse = 0.8;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} placed a pastry in the Pastry Display`;
        return;
      }

      // Smart Display Pickup: grabs warmest pastry matching a waiting customer first!
      if (!player.heldItem && station.displayStock.length > 0) {
        const idx = pickSmartDisplayIndex(state, station.displayStock);
        const [pastry] = station.displayStock.splice(idx, 1);
        player.heldItem = pastry;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        const warmText = pastry.warm ? 'Warm ' : '';
        state.statusHint = `${player.name} took a ${warmText}${ITEM_LABELS[pastry.kind]}`;
        return;
      }
      return;
    }

    case 'cold_bar': {
      // Combine espresso_cup + chilled ice -> Iced Latte (1.7s with Sweet Spot!)
      if (player.heldItem?.kind === 'espresso_cup' && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of Ice & Matcha! Grab a Pantry Basket at the Pantry Crate.';
          return;
        }
        const wasPerfect = Boolean(player.heldItem.perfect);
        if (station.maxStock > 0) station.stock -= 1;
        player.heldItem = null;
        const icedDur = hasUpgrade(state, 'cold_brew_tower')
          ? Number((PROCESS_TIMES.icedLatte * 0.65).toFixed(2))
          : PROCESS_TIMES.icedLatte;
        startStationProcess(station, icedDur, 'iced_latte', false, wasPerfect);
        emitSound(state, 'water');
        state.statusHint = `${player.name} is pouring an Iced Latte over chilled cubes (${icedDur}s)...`;
        return;
      }
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.dirtySince = undefined;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      return;
    }

    case 'prep_board': {
      // Place a baked Sourdough Loaf to slice & mash Avocado Toast (×2 per loaf!)
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        if (station.extraSlices > 0 && station.item.kind === 'avocado_toast') {
          station.extraSlices -= 1;
          station.item = {
            kind: 'avocado_toast',
            warm: station.item.warm,
            warmTimer: station.item.warmTimer,
            perfect: station.item.perfect,
          };
        } else {
          station.item = null;
        }
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (player.heldItem?.kind === 'sourdough_loaf' && !station.item) {
        station.item = player.heldItem;
        player.heldItem = null;
        station.actionPulse = 0.7;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} placed Sourdough Loaf on Brunch Board — press Action 1 to slice & top Avocado Toast (×2)!`;
        return;
      }
      if (player.heldItem && !station.item) {
        station.item = player.heldItem;
        player.heldItem = null;
        station.actionPulse = 0.6;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} set ${ITEM_LABELS[station.item.kind]} on Brunch Board`;
        return;
      }
      return;
    }

    case 'sink': {
      if (
        player.heldItem?.kind === 'dirty_tray' ||
        player.heldItem?.kind === 'empty_cup'
      ) {
        const wasTray = player.heldItem.kind === 'dirty_tray';
        player.heldItem = null;
        startStationProcess(station, PROCESS_TIMES.washCup, null, true);
        emitSound(state, 'wash');
        state.statusHint = wasTray
          ? `${player.name} is washing a Dirty Tray (${PROCESS_TIMES.washCup}s)...`
          : `${player.name} is washing a cup (${PROCESS_TIMES.washCup}s)...`;
        for (let i = 0; i < 4; i += 1) {
          spawnParticle(
            state,
            'droplet',
            center.x + (i - 1.5) * 8,
            center.y - 6,
            (i - 1.5) * 14,
            -36,
            0.7,
            5,
            PALETTE.water,
          );
        }
        return;
      }
      return;
    }

    case 'compost': {
      if (player.heldItem?.kind === 'dirty_tray') {
        state.statusHint = 'Wooden trays belong in the Wash Sink, not Compost!';
        return;
      }
      if (player.heldItem) {
        const label = ITEM_LABELS[player.heldItem.kind];
        player.heldItem = null;
        station.actionPulse = 0.9;
        emitSound(state, 'compost');
        state.statusHint = `${player.name} composted ${label} — hands free!`;
        spawnParticle(state, 'leaf', center.x, center.y - 12, 8, -22, 0.8, 7, PALETTE.leafLight);
      }
      return;
    }

    case 'counter':
    case 'picnic_table': {
      if (station.kind === 'counter' && player.heldItem && station.item) {
        const latte = tryCombineLatte(player.heldItem, station.item);
        if (latte) {
          player.heldItem = latte;
          station.item = null;
          station.actionPulse = 1;
          emitSound(state, 'chime');
          state.statusHint =
            latte.kind === 'iced_latte'
              ? `${player.name} combined Espresso + Ice Cup into an Iced Latte!`
              : `${player.name} combined Espresso + Steamed Milk into a Latte!`;
          spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
          return;
        }
      }

      if (station.kind === 'picnic_table') {
        const tableGuest = state.customers.find(
          (c) =>
            c.tableStationId === station.id &&
            (c.phase === 'enjoying' || c.phase === 'walking_to_table'),
        );
        if (tableGuest) {
          state.statusHint =
            tableGuest.phase === 'enjoying'
              ? `${tableGuest.name} is happily enjoying their treat`
              : `${tableGuest.name} is heading to sit at this table`;
          return;
        }
      }

      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.dirtySince = undefined;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }

      if (player.heldItem && !station.item) {
        station.item = player.heldItem;
        player.heldItem = null;
        station.actionPulse = 0.7;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} placed ${ITEM_LABELS[station.item.kind]} on ${station.label}`;
        return;
      }

      if (player.heldItem && station.item) {
        const swapped = station.item;
        station.item = player.heldItem;
        player.heldItem = swapped;
        station.actionPulse = 0.7;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} swapped items at ${station.label}`;
        return;
      }
      return;
    }

    default:
      return;
  }
}

function handlePrimaryAction(
  state: GameState,
  player: PlayerState,
  station: StationState,
): void {
  const center = getStationCenter(station);
  player.interactBounce = 1;
  player.interactGesture =
    station.kind === 'prep_board' || station.kind === 'dough_bench'
      ? 'chop'
      : station.kind === 'espresso' || station.kind === 'cold_bar' || station.kind === 'grinder'
        ? 'brew'
        : 'pickup';

  // Pantry Basket refills are always allowed immediately on Grinder / Espresso Bar / Dough Bench / Cold Bar / Nursery Stand (even while busy!)
  if (
    player.heldItem?.kind === 'supply_basket' &&
    station.maxStock > 0 &&
    (station.kind === 'grinder' ||
      station.kind === 'espresso' ||
      station.kind === 'dough_bench' ||
      station.kind === 'cold_bar' ||
      station.kind === 'nursery_stand')
  ) {
    station.stock = station.maxStock;
    if (station.kind === 'nursery_stand') {
      // Auto-mist irrigation keeps Rare Conservatory permanently Lush; base Nursery starts fresh un-misted!
      station.isActive = hasUpgrade(state, 'rare_conservatory');
    }
    player.heldItem = null;
    station.actionPulse = 1;
    emitSound(state, 'chime', player.id);
    const stockName =
      station.kind === 'grinder'
        ? 'Coffee Beans'
        : station.kind === 'espresso'
          ? 'fresh Milk'
          : station.kind === 'cold_bar'
            ? 'Ice & Matcha'
            : station.kind === 'nursery_stand'
              ? 'Nursery Plants'
              : 'Flour & Butter';
    state.statusHint = `${player.name} refilled ${stockName} (${station.stock}/${station.maxStock})!`;
    spawnParticle(state, 'sparkle', center.x, center.y - 14, 0, -22, 0.8, 7, PALETTE.gold);
    return;
  }

  // Active Barista & Chef Sweet Spot pull! (Pressing Action 1 inside 68%–96% finishes early with ★ Perfect!)
  if (isStationInSweetSpot(station)) {
    pullSweetSpotPerfect(state, player, station);
    return;
  }

  if (isStationBusy(station)) {
    state.statusHint = `${station.label} is working...`;
    return;
  }

  switch (station.kind) {
    case 'grinder': {
      if (!station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Bean Hopper is empty! Grab a Pantry Basket at the Pantry Crate to refill.';
          break;
        }
        if (station.maxStock > 0) station.stock -= 1;
        const grindDur = hasUpgrade(state, 'roastery_drum')
          ? PROCESS_TIMES.grindBeans * 0.45
          : hasUpgrade(state, 'faster_grinder')
            ? PROCESS_TIMES.grindBeans * 0.6
            : PROCESS_TIMES.grindBeans;
        startStationProcess(station, grindDur, 'ground_coffee');
        emitSound(state, 'grind');
        state.statusHint = `${player.name} is grinding fresh coffee beans...`;
      }
      break;
    }

    case 'espresso': {
      // Action 1 on Espresso Bar: load ground_coffee & brew Espresso!
      if (player.heldItem?.kind === 'ground_coffee' && !station.item) {
        player.heldItem = null;
        const brewDur = hasUpgrade(state, 'master_barista_bar')
          ? 1.8
          : hasUpgrade(state, 'faster_grinder')
            ? PROCESS_TIMES.brewEspresso * 0.8
            : PROCESS_TIMES.brewEspresso;
        startStationProcess(station, brewDur, 'espresso_cup');
        emitSound(state, 'brew');
        state.statusHint = `${player.name} started brewing Espresso (${brewDur.toFixed(1)}s)...`;
      }
      break;
    }

    case 'dough_bench': {
      // Action 1 (Q / /) ALWAYS shapes Croissant Tray (x4 or x6) — 100% deterministic!
      if (!station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of Flour & Butter! Grab a Pantry Basket at the Pantry Crate to refill.';
          break;
        }
        if (station.maxStock > 0) station.stock -= 1;
        startStationProcess(
          station,
          PROCESS_TIMES.shapeCroissantTray,
          'croissant_tray_raw',
        );
        emitSound(state, 'dough_pat');
        const batch = hasUpgrade(state, 'steam_deck_oven')
          ? 8
          : hasUpgrade(state, 'bigger_oven')
            ? 6
            : CROISSANT_BATCH_SIZE;
        state.statusHint = `${player.name} is shaping a Croissant Tray (×${batch})...`;
      }
      break;
    }

    case 'display_case': {
      // Action 1 (Q / /) takes a Croissant directly if hands are empty
      if (!player.heldItem && station.displayStock.length > 0) {
        const idx = pickSmartDisplayIndex(state, station.displayStock, 'croissant');
        if (idx !== -1) {
          const [pastry] = station.displayStock.splice(idx, 1);
          player.heldItem = pastry;
          station.actionPulse = 0.7;
          emitSound(state, 'pickup');
          state.statusHint = `${player.name} took a ${pastry.warm ? 'Warm ' : ''}Croissant`;
        }
      }
      break;
    }

    case 'cold_bar': {
      // Action 1 (Q / /) grabs a Chilled Ice Cup (or pours held Espresso over ice!)
      if (player.heldItem?.kind === 'espresso_cup' && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of Ice & Matcha! Grab a Pantry Basket at the Pantry Crate.';
          break;
        }
        const wasPerfect = Boolean(player.heldItem.perfect);
        if (station.maxStock > 0) station.stock -= 1;
        player.heldItem = null;
        const icedDur = hasUpgrade(state, 'cold_brew_tower')
          ? Number((PROCESS_TIMES.icedLatte * 0.65).toFixed(2))
          : PROCESS_TIMES.icedLatte;
        startStationProcess(station, icedDur, 'iced_latte', false, wasPerfect);
        emitSound(state, 'water');
        state.statusHint = `${player.name} is pouring an Iced Latte (${icedDur}s)...`;
      } else if (!player.heldItem && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of Ice & Matcha! Grab a Pantry Basket at the Pantry Crate.';
          break;
        }
        if (station.maxStock > 0) station.stock -= 1;
        player.heldItem = { kind: 'ice_cup' };
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} scooped a Chilled Ice Cup!`;
      }
      break;
    }

    case 'prep_board': {
      // Action 1 (Q / /) slices a Sourdough Loaf into 2 Artisan Avocado Toasts (preserving warm freshness & ★ Perfect!)
      if (station.item?.kind === 'sourdough_loaf') {
        const wasPerfect = Boolean(station.item.perfect);
        const wasWarm = Boolean(station.item.warm);
        station.item = null;
        startStationProcess(
          station,
          PROCESS_TIMES.sliceAvoToast,
          'avocado_toast',
          false,
          wasPerfect,
          wasWarm,
        );
        emitSound(state, 'dough_pat');
        state.statusHint = `${player.name} is slicing sourdough & mashing avocado (×2 toasts)...`;
      } else if (!station.item && player.heldItem?.kind === 'sourdough_loaf') {
        const wasPerfect = Boolean(player.heldItem.perfect);
        const wasWarm = Boolean(player.heldItem.warm);
        player.heldItem = null;
        startStationProcess(
          station,
          PROCESS_TIMES.sliceAvoToast,
          'avocado_toast',
          false,
          wasPerfect,
          wasWarm,
        );
        emitSound(state, 'dough_pat');
        state.statusHint = `${player.name} is slicing sourdough & mashing avocado (×2 toasts)...`;
      }
      break;
    }

    case 'compost': {
      if (player.heldItem?.kind === 'dirty_tray') {
        state.statusHint = 'Wooden trays belong in the Wash Sink, not Compost!';
        break;
      }
      if (player.heldItem) {
        const label = ITEM_LABELS[player.heldItem.kind];
        player.heldItem = null;
        station.actionPulse = 0.9;
        emitSound(state, 'compost');
        state.statusHint = `${player.name} composted ${label} — hands free!`;
        spawnParticle(state, 'leaf', center.x, center.y - 12, 8, -22, 0.8, 7, PALETTE.leafLight);
      }
      break;
    }

    case 'nursery_stand': {
      // Action 1 (Q / / / X) wraps a Potted Monstera in kraft paper & twine!
      if (!station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Nursery shelf is sold out! Grab a Pantry Basket at the Pantry Crate to restock.';
          break;
        }
        if (station.maxStock > 0) station.stock -= 1;
        startStationProcess(station, PROCESS_TIMES.wrapPlant, 'potted_monstera');
        emitSound(state, 'plant_wrap', player.id);
        state.statusHint = `${player.name} is wrapping a Potted Monstera in kraft paper (${PROCESS_TIMES.wrapPlant}s)...`;
      }
      break;
    }

    case 'planter': {
      const firstWater = !station.isActive;
      station.isActive = true;
      station.actionPulse = 1;
      const heartBonus = hasUpgrade(state, 'greenhouse_wing')
        ? 3
        : hasUpgrade(state, 'lush_planters')
          ? 2
          : 1;
      if (firstWater) {
        state.cozyHearts += heartBonus;
        state.dailyHearts += heartBonus;
        advanceDailyContract(state, 'cozy_care', 1);
      }
      emitSound(state, 'water');
      state.statusHint = firstWater
        ? `${player.name} watered the yard herbs! (+${heartBonus} Cozy Heart${heartBonus > 1 ? 's' : ''})`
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
      station.actionPulse = 1;
      if (firstFill) {
        state.cozyHearts += 1;
        state.dailyHearts += 1;
        advanceDailyContract(state, 'cozy_care', 1);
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
      station.actionPulse = 1;
      emitSound(state, 'sign_flip');
      state.statusHint = state.isOpen
        ? 'Sign flipped to OPEN — welcome to Crumb & Cup!'
        : 'Sign flipped to CLOSED — press Action 2 to wrap up Day early';
      spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -22, 0.8, 7, PALETTE.gold);
      break;
    }

    default:
      break;
  }
}

function handleSecondaryAction(
  state: GameState,
  player: PlayerState,
  station: StationState,
): void {
  const center = getStationCenter(station);
  player.interactBounce = 1;
  player.interactGesture =
    station.kind === 'dough_bench'
      ? 'chop'
      : station.kind === 'espresso' || station.kind === 'cold_bar'
        ? 'brew'
        : 'pickup';

  // On Espresso Bar, F (Action 2) is dedicated to Caramel Syrup & Side Steam Wand — never hijacked by Sweet Spot!
  if (isStationInSweetSpot(station) && station.kind !== 'espresso') {
    pullSweetSpotPerfect(state, player, station);
    return;
  }

  switch (station.kind) {
    case 'cold_bar': {
      // Action 2 (F / .) whisks ceremonial green Iced Matcha over ice!
      if (!isStationBusy(station) && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of Ice & Matcha! Grab a Pantry Basket at the Pantry Crate.';
          break;
        }
        if (station.maxStock > 0) station.stock -= 1;
        const matchaDur = hasUpgrade(state, 'cold_brew_tower')
          ? Number((PROCESS_TIMES.whiskMatcha * 0.65).toFixed(2))
          : PROCESS_TIMES.whiskMatcha;
        startStationProcess(station, matchaDur, 'iced_matcha');
        emitSound(state, 'froth');
        state.statusHint = `${player.name} is whisking ceremonial Iced Matcha (${matchaDur}s)...`;
      }
      break;
    }

    case 'espresso': {
      // Caramel Syrup Pump if holding or resting a finished Latte on the Espresso Bar!
      if (player.heldItem?.kind === 'latte_cup') {
        player.heldItem = {
          kind: 'caramel_latte',
          warm: true,
          perfect: Boolean(player.heldItem.perfect),
        };
        station.actionPulse = 1;
        emitSound(state, 'syrup_pump', player.id);
        state.statusHint = `${player.name} pumped golden Caramel Syrup into a Caramel Latte!`;
        spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.85, 8, PALETTE.gold);
        return;
      }
      if (station.item?.kind === 'latte_cup' && !isStationBusy(station)) {
        station.item = {
          kind: 'caramel_latte',
          warm: true,
          perfect: Boolean(station.item.perfect),
        };
        station.actionPulse = 1;
        emitSound(state, 'syrup_pump', player.id);
        state.statusHint = `${player.name} drizzled Caramel Syrup onto the Latte!`;
        spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.85, 8, PALETTE.gold);
        return;
      }

      // Built-in Chrome Steam Wand (F / . / Y)!
      // Case A: Steamed milk already ready & player holds espresso_cup -> instant Latte!
      if (player.heldItem?.kind === 'espresso_cup' && station.steamReady) {
        player.heldItem = {
          kind: 'latte_cup',
          warm: true,
          perfect: Boolean(player.heldItem.perfect),
        };
        station.steamReady = false;
        station.actionPulse = 1;
        emitSound(state, 'chime');
        state.statusHint = `${player.name} poured a velvety Latte!`;
        spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
        return;
      }

      // Case B: Espresso cup is sitting on the machine -> steam directly into a Latte!
      if (station.item?.kind === 'espresso_cup' && !isStationBusy(station)) {
        const wasPerfect = Boolean(station.item.perfect);
        if (station.steamReady) {
          station.item = { kind: 'latte_cup', warm: true, perfect: wasPerfect };
          station.steamReady = false;
          station.actionPulse = 1;
          emitSound(state, 'chime');
          state.statusHint = `${player.name} steamed the Espresso into a velvety Latte!`;
          spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
          return;
        }
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of fresh Milk! Grab a Pantry Basket at the Pantry Crate to refill.';
          return;
        }
        if (station.maxStock > 0) station.stock -= 1;
        station.item = null;
        const steamDur = hasUpgrade(state, 'espresso_mastery')
          ? PROCESS_TIMES.steamMilk * 0.7
          : PROCESS_TIMES.steamMilk;
        startStationProcess(station, steamDur, 'latte_cup', false, wasPerfect);
        emitSound(state, 'froth');
        state.statusHint = `${player.name} is steaming milk into a Latte (${steamDur.toFixed(1)}s)...`;
        return;
      }

      // Case C: Player is holding an espresso_cup & machine brew deck is free -> steam straight into a Latte!
      if (player.heldItem?.kind === 'espresso_cup' && !station.item && !isStationBusy(station)) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of fresh Milk! Grab a Pantry Basket at the Pantry Crate to refill.';
          return;
        }
        const wasPerfect = Boolean(player.heldItem.perfect);
        if (station.maxStock > 0) station.stock -= 1;
        player.heldItem = null;
        const steamDur = hasUpgrade(state, 'espresso_mastery')
          ? PROCESS_TIMES.steamMilk * 0.7
          : PROCESS_TIMES.steamMilk;
        startStationProcess(station, steamDur, 'latte_cup', false, wasPerfect);
        emitSound(state, 'froth');
        state.statusHint = `${player.name} is steaming milk into a Latte (${steamDur.toFixed(1)}s)...`;
        return;
      }

      // Case D: Side steam wand pitcher independent steaming (for co-op prep!)
      if (!isSteamWandBusy(station)) {
        if (station.steamReady && !player.heldItem) {
          player.heldItem = { kind: 'steamed_milk', warm: true };
          station.steamReady = false;
          station.actionPulse = 0.7;
          emitSound(state, 'pickup');
          state.statusHint = `${player.name} picked up Steamed Milk pitcher`;
          return;
        }
        if (!station.steamReady) {
          if (station.maxStock > 0 && station.stock <= 0) {
            state.statusHint = 'Out of fresh Milk! Grab a Pantry Basket at the Pantry Crate to refill.';
            return;
          }
          if (station.maxStock > 0) station.stock -= 1;
          const steamDur = hasUpgrade(state, 'espresso_mastery')
            ? PROCESS_TIMES.steamMilk * 0.7
            : PROCESS_TIMES.steamMilk;
          startSteamWand(station, steamDur);
          emitSound(state, 'froth');
          state.statusHint = `${player.name} is steaming milk on the side wand (${steamDur.toFixed(1)}s)...`;
        }
      }
      break;
    }

    case 'dough_bench': {
      // Action 2 (F / .) ALWAYS kneads Sourdough Dough — 100% deterministic!
      if (!isStationBusy(station) && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Out of Flour & Butter! Grab a Pantry Basket at the Pantry Crate to refill.';
          break;
        }
        if (station.maxStock > 0) station.stock -= 1;
        startStationProcess(
          station,
          PROCESS_TIMES.kneadSourdough,
          'sourdough_dough',
        );
        emitSound(state, 'dough_pat');
        state.statusHint = `${player.name} is kneading a Sourdough Loaf...`;
      }
      break;
    }

    case 'display_case': {
      // Action 2 (F / .) takes a Sourdough Loaf directly if hands are empty
      if (!player.heldItem && station.displayStock.length > 0) {
        const idx = pickSmartDisplayIndex(state, station.displayStock, 'sourdough_loaf');
        if (idx !== -1) {
          const [pastry] = station.displayStock.splice(idx, 1);
          player.heldItem = pastry;
          station.actionPulse = 0.7;
          emitSound(state, 'pickup');
          state.statusHint = `${player.name} took a ${pastry.warm ? 'Warm ' : ''}Sourdough Loaf`;
        }
      }
      break;
    }

    case 'counter': {
      // Pump house-made Caramel Syrup from the counter glass bottles into a Latte!
      if (player.heldItem?.kind === 'latte_cup') {
        player.heldItem = {
          kind: 'caramel_latte',
          warm: true,
          perfect: Boolean(player.heldItem.perfect),
        };
        station.actionPulse = 1;
        emitSound(state, 'syrup_pump', player.id);
        state.statusHint = `${player.name} pumped golden Caramel Syrup into a Caramel Latte!`;
        spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.85, 8, PALETTE.gold);
      } else if (station.item?.kind === 'latte_cup') {
        station.item = {
          kind: 'caramel_latte',
          warm: true,
          perfect: Boolean(station.item.perfect),
        };
        station.actionPulse = 1;
        emitSound(state, 'syrup_pump', player.id);
        state.statusHint = `${player.name} drizzled Caramel Syrup onto the Latte!`;
        spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.85, 8, PALETTE.gold);
      }
      break;
    }

    case 'nursery_stand': {
      // Action 2 (F / . / Y) wraps a Potted Boston Fern in kraft paper & twine!
      if (!isStationBusy(station) && !station.item) {
        if (station.maxStock > 0 && station.stock <= 0) {
          state.statusHint = 'Nursery shelf is sold out! Grab a Pantry Basket at the Pantry Crate to restock.';
          break;
        }
        if (station.maxStock > 0) station.stock -= 1;
        startStationProcess(station, PROCESS_TIMES.wrapPlant, 'potted_fern');
        emitSound(state, 'plant_wrap', player.id);
        state.statusHint = `${player.name} is wrapping a Potted Boston Fern in kraft paper (${PROCESS_TIMES.wrapPlant}s)...`;
      }
      break;
    }

    case 'open_sign': {
      // Safe 2-step day wrap-up: flip to CLOSED first so players never accidentally end a busy morning in 1 tap!
      if (state.isOpen) {
        state.isOpen = false;
        station.isActive = false;
        station.actionPulse = 1;
        emitSound(state, 'sign_flip');
        state.statusHint = 'Sign flipped to CLOSED — press Action 2 again to wrap up the day!';
      } else {
        endDayNow(state);
      }
      break;
    }

    default:
      break;
  }
}

function shouldPrioritizeSpill(
  player: PlayerState,
  snapped: StationState | null,
  nearSpill: SpillState | null,
): boolean {
  if (!nearSpill) return false;
  const stationNeedsFocus = Boolean(
    snapped && (isStationBusy(snapped) || (player.heldItem && snapped.kind === 'counter')),
  );
  return !stationNeedsFocus;
}

/**
 * Pure data-driven contextual action prompts for Player 1 or Player 2.
 * Mirrors the exact capabilities of handlePickupOrDrop / handlePrimaryAction / handleSecondaryAction.
 */
export function getPlayerPrompt(
  state: GameState,
  playerIndex: 0 | 1,
): PlayerStationPrompt | null {
  if (state.dayEnded || state.decorMode) return null;
  const player = state.players[playerIndex];

  // Check dog petting prompt if near a dog and not targeting an active station
  const snapped = player.highlightedStationId
    ? state.stations.find((s) => s.id === player.highlightedStationId) ?? null
    : null;
  const nearDog =
    player.highlightedDogId !== null
      ? state.dogs.find((d) => d.id === player.highlightedDogId) ?? null
      : null;
  const nearSpill =
    player.highlightedSpillId !== null
      ? state.spills.find((sp) => sp.id === player.highlightedSpillId) ?? null
      : null;

  if (nearSpill && shouldPrioritizeSpill(player, snapped, nearSpill)) {
    return {
      playerId: player.id,
      inputMode: player.inputMode,
      stationId: null,
      dogId: null,
      title: '💧 Coffee Spill',
      subtitle: 'Step carefully — wipe to earn a clean bonus!',
      worldX: nearSpill.x,
      worldY: nearSpill.y,
      actions: [
        {
          slot: 'action1',
          label: `Wipe Spill (+${COZY_BONUSES.spillCleanCoins}c, +♥)`,
          tone: 'cozy',
        },
      ],
    };
  }

  if (nearDog && (!snapped || snapped.kind === 'picnic_table')) {
    return {
      playerId: player.id,
      inputMode: player.inputMode,
      stationId: null,
      dogId: nearDog.id,
      title: `🐾 ${nearDog.name}`,
      worldX: nearDog.x,
      worldY: nearDog.y,
      actions: [
        {
          slot: 'action1',
          label: nearDog.petted ? `Pet ${nearDog.name}` : `Pet ${nearDog.name} (+♥)`,
          tone: 'cozy',
        },
      ],
    };
  }

  if (!snapped) return null;

  const actions: PromptAction[] = [];
  let subtitle: string | undefined;
  const held = player.heldItem;
  const center = getStationCenter(snapped);

  if (isStationBusy(snapped)) {
    const pct = Math.round(snapped.progress * 100);
    if (isStationInSweetSpot(snapped)) {
      const isBatch =
        snapped.processingOutput === 'croissant_tray_raw' ||
        snapped.processingOutput === 'croissant_tray_baked';
      subtitle = isBatch
        ? `★ SWEET SPOT NOW! Pull for +${SWEET_SPOT.batchBonusCoins}c/croissant!`
        : `★ SWEET SPOT NOW! Pull for +${SWEET_SPOT.bonusCoins}c!`;
      actions.push({ slot: 'action1', label: '★ Pull Perfect!', tone: 'serve' });
    } else {
      subtitle = snapped.isWashing ? `Washing… ${pct}%` : `Working… ${pct}%`;
    }
  }

  switch (snapped.kind) {
    case 'supply_crate': {
      if (!held) {
        actions.push({ slot: 'pickup', label: 'Take Pantry Basket', tone: 'primary' });
        subtitle = 'Refills Coffee, Milk, Ice, Flour & Nursery';
      } else if (held.kind === 'supply_basket') {
        actions.push({ slot: 'pickup', label: 'Return Basket' });
      }
      break;
    }

    case 'nursery_stand': {
      if (held?.kind === 'supply_basket') {
        actions.push({ slot: 'pickup', label: 'Restock Nursery Plants', tone: 'cozy' });
        if (snapped.maxStock > 0) {
          subtitle = `Plants: ${snapped.stock}/${snapped.maxStock}`;
        }
        break;
      }
      if (!isStationBusy(snapped)) {
        if (!held && snapped.item) {
          actions.push({
            slot: 'pickup',
            label: `Take ${snapped.item.warm ? 'Lush ' : ''}${ITEM_LABELS[snapped.item.kind]}`,
            tone: 'primary',
          });
        } else if (!snapped.item) {
          if (snapped.maxStock > 0 && snapped.stock <= 0) {
            subtitle = 'Sold out — bring Pantry Basket';
          } else {
            if (!held && !snapped.isActive) {
              actions.push({ slot: 'pickup', label: '💧 Mist Plants (+♥ & Lush)', tone: 'cozy' });
            }
            actions.push({ slot: 'action1', label: '🪴 Wrap Monstera', tone: 'primary' });
            actions.push({ slot: 'action2', label: '🌿 Wrap Boston Fern', tone: 'cozy' });
            if (snapped.maxStock > 0) {
              subtitle = snapped.isActive
                ? `Lush Misted · Plants: ${snapped.stock}/${snapped.maxStock}`
                : `Plants: ${snapped.stock}/${snapped.maxStock}`;
            }
          }
        }
      }
      break;
    }

    case 'grinder': {
      if (held?.kind === 'supply_basket') {
        actions.push({ slot: 'pickup', label: 'Refill Coffee Beans', tone: 'cozy' });
      }
      if (!isStationBusy(snapped)) {
        if (!held && snapped.item) {
          actions.push({ slot: 'pickup', label: 'Take Ground Coffee', tone: 'primary' });
        } else if (!held && !snapped.item) {
          if (snapped.maxStock > 0 && snapped.stock <= 0) {
            subtitle = 'Empty — bring Pantry Basket';
          } else {
            actions.push({ slot: 'action1', label: 'Grind Beans', tone: 'primary' });
            if (snapped.maxStock > 0) {
              subtitle = `Beans: ${snapped.stock}/${snapped.maxStock}`;
            }
          }
        }
      }
      break;
    }

    case 'espresso': {
      if (held?.kind === 'supply_basket') {
        actions.push({ slot: 'pickup', label: 'Refill Fresh Milk', tone: 'cozy' });
      } else if (held?.kind === 'espresso_cup' && snapped.steamReady) {
        // Side steam wand can pour directly into a held espresso even while the main brew deck is busy
        actions.push({ slot: 'pickup', label: 'Pour Milk → Latte', tone: 'cozy' });
      } else if (!isStationBusy(snapped)) {
        const combined = held && snapped.item ? tryCombineLatte(held, snapped.item) : null;
        if (combined) {
          actions.push({
            slot: 'pickup',
            label: combined.kind === 'iced_latte' ? 'Pour → Iced Latte' : 'Pour → Latte',
            tone: 'cozy',
          });
        } else if (held?.kind === 'ground_coffee' && !snapped.item) {
          actions.push({ slot: 'pickup', label: 'Brew Espresso', tone: 'primary' });
        } else if (held?.kind === 'espresso_cup' && !snapped.item) {
          if (snapped.maxStock > 0 && snapped.stock <= 0) {
            subtitle = 'Out of Milk — bring Pantry Basket';
          } else {
            actions.push({ slot: 'action2', label: 'Steam Milk → Latte', tone: 'cozy' });
          }
        } else if (!held && snapped.item) {
          actions.push({
            slot: 'pickup',
            label: `Take ${ITEM_LABELS[snapped.item.kind]}`,
            tone: 'primary',
          });
          if (snapped.item.kind === 'espresso_cup') {
            if (snapped.maxStock > 0 && snapped.stock <= 0 && !snapped.steamReady) {
              subtitle = 'Out of Milk — bring Pantry Basket';
            } else {
              actions.push({ slot: 'action2', label: 'Steam → Latte', tone: 'cozy' });
            }
          } else if (snapped.item.kind === 'latte_cup') {
            actions.push({ slot: 'action2', label: '🍮 Pump Caramel Syrup', tone: 'cozy' });
          }
        }
      }

      if (held?.kind === 'latte_cup' && !actions.some((a) => a.slot === 'action2')) {
        actions.push({ slot: 'action2', label: '🍮 Pump Caramel Syrup', tone: 'cozy' });
      }

      // Independent side steam wand prompt
      if (isSteamWandBusy(snapped)) {
        subtitle = `Steaming milk… ${Math.round(snapped.steamProgress * 100)}%`;
      } else if (snapped.steamReady && !held && !snapped.item) {
        actions.push({ slot: 'pickup', label: 'Take Steamed Milk', tone: 'cozy' });
      } else if (
        !snapped.steamReady &&
        !actions.some((a) => a.slot === 'action2') &&
        !isSteamWandBusy(snapped)
      ) {
        if (snapped.maxStock > 0 && snapped.stock <= 0) {
          if (held?.kind !== 'supply_basket') {
            subtitle = subtitle ?? 'Out of Milk — bring Pantry Basket';
          }
        } else {
          actions.push({ slot: 'action2', label: 'Steam Milk', tone: 'cozy' });
          if (!subtitle && snapped.maxStock > 0) {
            subtitle = `Milk: ${snapped.stock}/${snapped.maxStock}`;
          }
        }
      }
      break;
    }

    case 'dough_bench': {
      if (held?.kind === 'supply_basket') {
        actions.push({ slot: 'pickup', label: 'Refill Flour & Butter', tone: 'cozy' });
      }
      if (!isStationBusy(snapped)) {
        if (!held && snapped.item) {
          actions.push({
            slot: 'pickup',
            label: `Take ${ITEM_LABELS[snapped.item.kind]}`,
            tone: 'primary',
          });
        } else if (!snapped.item) {
          if (snapped.maxStock > 0 && snapped.stock <= 0) {
            subtitle = 'Out of Flour — bring Pantry Basket';
          } else {
            const batch = hasUpgrade(state, 'steam_deck_oven')
              ? 8
              : hasUpgrade(state, 'bigger_oven')
                ? 6
                : CROISSANT_BATCH_SIZE;
            actions.push({ slot: 'action1', label: `🥐 Croissants ×${batch}`, tone: 'primary' });
            actions.push({ slot: 'action2', label: '🍞 Sourdough Loaf', tone: 'cozy' });
            if (snapped.maxStock > 0) {
              subtitle = `Flour: ${snapped.stock}/${snapped.maxStock}`;
            }
          }
          if (held && held.kind !== 'supply_basket') {
            actions.push({ slot: 'pickup', label: `Place ${ITEM_LABELS[held.kind]}` });
          }
        }
      }
      break;
    }

    case 'stone_oven': {
      if (!isStationBusy(snapped)) {
        if (!held && snapped.item) {
          actions.push({
            slot: 'pickup',
            label: `Take ${ITEM_LABELS[snapped.item.kind]}`,
            tone: 'primary',
          });
        } else if (!snapped.item && held?.kind === 'croissant_tray_raw') {
          actions.push({ slot: 'pickup', label: 'Bake Croissants', tone: 'primary' });
        } else if (!snapped.item && held?.kind === 'sourdough_dough') {
          actions.push({ slot: 'pickup', label: 'Bake Sourdough', tone: 'primary' });
        } else if (!snapped.item && !held) {
          subtitle = 'Bring dough from Dough Bench';
        }
      }
      break;
    }

    case 'display_case': {
      const displayCap = hasUpgrade(state, 'steam_deck_oven')
        ? 16
        : hasUpgrade(state, 'bigger_oven')
          ? 12
          : DISPLAY_CASE_CAPACITY;
      if (held?.kind === 'croissant_tray_baked') {
        if (snapped.displayStock.length >= displayCap) {
          subtitle = `Display Full (${snapped.displayStock.length}/${displayCap})`;
        } else {
          actions.push({ slot: 'pickup', label: 'Stock Croissants', tone: 'primary' });
        }
      } else if (
        held &&
        (held.kind === 'croissant' ||
          held.kind === 'sourdough_loaf' ||
          held.kind === 'avocado_toast')
      ) {
        if (snapped.displayStock.length >= displayCap) {
          subtitle = `Display Full (${snapped.displayStock.length}/${displayCap})`;
        } else {
          actions.push({ slot: 'pickup', label: `Stock ${ITEM_LABELS[held.kind]}`, tone: 'primary' });
        }
      } else if (!held && snapped.displayStock.length > 0) {
        const smartIdx = pickSmartDisplayIndex(state, snapped.displayStock);
        const smartItem = snapped.displayStock[smartIdx];
        const hasCroissant = snapped.displayStock.some((s) => s.kind === 'croissant');
        const hasSourdough = snapped.displayStock.some((s) => s.kind === 'sourdough_loaf');
        actions.push({
          slot: 'pickup',
          label: `Take ${smartItem.warm ? 'Warm ' : ''}${ITEM_LABELS[smartItem.kind]}`,
          tone: 'primary',
        });
        if (hasCroissant && hasSourdough) {
          actions.push({ slot: 'action1', label: '🥐 Croissant' });
          actions.push({ slot: 'action2', label: '🍞 Sourdough' });
        }
      } else if (snapped.displayStock.length === 0) {
        subtitle = 'Empty — stock baked pastries';
      }
      break;
    }

    case 'counter': {
      const canPumpCaramel =
        held?.kind === 'latte_cup' || (!held && snapped.item?.kind === 'latte_cup');
      if (held && isMenuItem(held.kind)) {
        const match = findMatchingCounterCustomer(state, held.kind);
        if (match) {
          actions.push({
            slot: 'pickup',
            label: `Serve ${match.name}!`,
            tone: 'serve',
          });
          if (canPumpCaramel) {
            actions.push({ slot: 'action2', label: '🍮 Pump Caramel Syrup', tone: 'cozy' });
          }
          break;
        }
      }
      const combined = held && snapped.item ? tryCombineLatte(held, snapped.item) : null;
      if (combined) {
        actions.push({
          slot: 'pickup',
          label: combined.kind === 'iced_latte' ? 'Combine → Iced Latte!' : 'Combine → Latte!',
          tone: 'cozy',
        });
      } else if (!held && snapped.item) {
        actions.push({ slot: 'pickup', label: `Take ${ITEM_LABELS[snapped.item.kind]}`, tone: 'primary' });
      } else if (held && !snapped.item) {
        actions.push({ slot: 'pickup', label: `Place ${ITEM_LABELS[held.kind]}` });
      } else if (held && snapped.item) {
        actions.push({ slot: 'pickup', label: 'Swap Items' });
      }
      if (canPumpCaramel) {
        actions.push({ slot: 'action2', label: '🍮 Pump Caramel Syrup', tone: 'cozy' });
      }
      break;
    }

    case 'cold_bar': {
      if (held?.kind === 'supply_basket') {
        actions.push({ slot: 'pickup', label: 'Refill Ice & Matcha', tone: 'cozy' });
      }
      if (!isStationBusy(snapped)) {
        if (!held && snapped.item) {
          actions.push({
            slot: 'pickup',
            label: `Take ${ITEM_LABELS[snapped.item.kind]}`,
            tone: 'primary',
          });
        } else if (!snapped.item) {
          if (snapped.maxStock > 0 && snapped.stock <= 0) {
            if (held?.kind !== 'supply_basket') {
              subtitle = 'Empty — bring Pantry Basket';
            }
          } else if (held?.kind === 'espresso_cup') {
            actions.push({ slot: 'pickup', label: '🧊 Pour Iced Latte', tone: 'primary' });
            actions.push({ slot: 'action2', label: '🍵 Whisk Iced Matcha', tone: 'cozy' });
          } else if (!held) {
            actions.push({ slot: 'action1', label: '🧊 Chilled Ice Cup', tone: 'primary' });
            actions.push({ slot: 'action2', label: '🍵 Whisk Iced Matcha', tone: 'cozy' });
            if (snapped.maxStock > 0) {
              subtitle = `Ice & Matcha: ${snapped.stock}/${snapped.maxStock}`;
            }
          } else if (held.kind !== 'supply_basket') {
            actions.push({ slot: 'action2', label: '🍵 Whisk Iced Matcha', tone: 'cozy' });
          }
        }
      }
      break;
    }

    case 'prep_board': {
      if (!isStationBusy(snapped)) {
        if (!held && snapped.item) {
          const sliceNote =
            snapped.item.kind === 'avocado_toast' && snapped.extraSlices > 0
              ? ` (${snapped.extraSlices + 1} left)`
              : '';
          actions.push({
            slot: 'pickup',
            label: `Take ${ITEM_LABELS[snapped.item.kind]}${sliceNote}`,
            tone: 'primary',
          });
          if (snapped.item.kind === 'sourdough_loaf') {
            actions.push({ slot: 'action1', label: '🥑 Slice Avo Toast (×2)', tone: 'cozy' });
          }
        } else if (held && snapped.item?.kind === 'sourdough_loaf') {
          actions.push({ slot: 'action1', label: '🥑 Slice Avo Toast (×2)', tone: 'cozy' });
        } else if (held?.kind === 'sourdough_loaf' && !snapped.item) {
          actions.push({ slot: 'pickup', label: 'Place Sourdough Loaf', tone: 'primary' });
          actions.push({ slot: 'action1', label: '🥑 Slice Avo Toast (×2)', tone: 'cozy' });
        } else if (held && !snapped.item) {
          actions.push({ slot: 'pickup', label: `Place ${ITEM_LABELS[held.kind]}` });
        } else if (!snapped.item && !held) {
          subtitle = 'Bring Sourdough Loaf → 2× Avo Toast';
        }
      }
      break;
    }

    case 'sink': {
      if (!isStationBusy(snapped)) {
        if (held?.kind === 'dirty_tray') {
          actions.push({ slot: 'pickup', label: 'Wash Dirty Tray', tone: 'primary' });
        } else if (held?.kind === 'empty_cup') {
          actions.push({ slot: 'pickup', label: 'Wash Cup', tone: 'primary' });
        } else {
          subtitle = `Clean Trays: ${state.cleanTrays}/${state.maxTrays} · Clear tables to wash`;
        }
      }
      break;
    }

    case 'compost': {
      if (held?.kind === 'dirty_tray') {
        subtitle = 'Wash wooden trays at the Wash Sink!';
      } else if (held) {
        actions.push({ slot: 'pickup', label: `Compost ${ITEM_LABELS[held.kind]}`, tone: 'cozy' });
      } else {
        subtitle = 'Drop unwanted items here';
      }
      break;
    }

    case 'planter': {
      actions.push({
        slot: 'action1',
        label: snapped.isActive ? 'Mist Herbs' : 'Water Herbs (+♥)',
        tone: 'cozy',
      });
      break;
    }

    case 'dog_bowl': {
      actions.push({
        slot: 'action1',
        label: snapped.isActive ? 'Top Up Water' : 'Fill Dog Bowl (+♥)',
        tone: 'cozy',
      });
      break;
    }

    case 'open_sign': {
      actions.push({
        slot: 'action1',
        label: state.isOpen ? 'Flip to Closed' : 'Reopen Café',
      });
      actions.push({
        slot: 'action2',
        label: state.isOpen ? 'Close Sign First' : 'Wrap Up Day',
        tone: 'cozy',
      });
      break;
    }

    case 'picnic_table': {
      const tableGuest = state.customers.find(
        (c) =>
          c.tableStationId === snapped.id &&
          (c.phase === 'enjoying' || c.phase === 'walking_to_table'),
      );
      if (tableGuest) {
        break;
      }
      if (!held && snapped.item?.kind === 'dirty_tray') {
        actions.push({ slot: 'pickup', label: 'Clear Dirty Tray', tone: 'primary' });
      } else if (!held && snapped.item?.kind === 'empty_cup') {
        actions.push({ slot: 'pickup', label: 'Clear Empty Cup', tone: 'primary' });
      } else if (!held && snapped.item) {
        actions.push({ slot: 'pickup', label: `Take ${ITEM_LABELS[snapped.item.kind]}` });
      }
      break;
    }
  }

  if (actions.length === 0 && !subtitle) {
    return null;
  }

  const busy = isStationBusy(snapped);
  const showSweetSpot = busy && Boolean(snapped.processingOutput) && isSweetSpotEligibleStation(snapped);

  return {
    playerId: player.id,
    inputMode: player.inputMode,
    stationId: snapped.id,
    dogId: null,
    title: snapped.label,
    subtitle,
    progress: busy ? snapped.progress : undefined,
    sweetSpot: showSweetSpot
      ? {
          min: SWEET_SPOT.min,
          max: SWEET_SPOT.max,
          active: isStationInSweetSpot(snapped),
        }
      : undefined,
    worldX: center.x,
    worldY: center.y,
    actions,
  };
}

const PLAYER_PAN_SOUNDS = new Set<SoundEventKind>([
  'pickup',
  'drop',
  'action',
  'water',
  'wash',
  'grind',
  'brew',
  'froth',
  'dough_pat',
  'serve',
  'combo',
  'chime',
  'compost',
  'snap_tick',
  'sign_flip',
  'dog_bark',
  'syrup_pump',
  'plant_wrap',
  'mist_spray',
  'sweet_spot',
]);

function classifyRelativeDirection(
  player: PlayerState,
  targetX: number,
  targetY: number,
): AlertDirection | null {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return null;
  const nx = dx / dist;
  const ny = dy / dist;

  const fwdX = Math.sin(player.yaw);
  const fwdY = Math.cos(player.yaw);
  const rightX = -Math.cos(player.yaw);
  const rightY = Math.sin(player.yaw);

  const forwardDot = nx * fwdX + ny * fwdY;
  // Already cleanly inside the player's forward sightline -> no off-screen alert needed!
  if (forwardDot >= 0.42) return null;
  if (forwardDot <= -0.35) return 'behind';
  const rightDot = nx * rightX + ny * rightY;
  return rightDot < 0 ? 'left' : 'right';
}

/**
 * Pure First-Person spatial awareness helper: returns up to 2 concise directional alerts
 * for ready appliances, active Sweet Spots, or a waiting VIP Critic outside this player's FOV!
 */
export function getBehindBackAlerts(
  state: GameState,
  playerIndex: 0 | 1,
): BehindBackAlert[] {
  const player = state.players[playerIndex];
  const candidates: (BehindBackAlert & { priority: number })[] = [];

  for (const station of state.stations) {
    const cx = station.x + station.w * 0.5;
    const cy = station.y + station.h * 0.5;

    if (isStationInSweetSpot(station)) {
      const dir = classifyRelativeDirection(player, cx, cy);
      if (dir) {
        candidates.push({
          id: `sweet-${station.id}`,
          icon: '★',
          label: `${station.label} Sweet Spot!`,
          direction: dir,
          urgent: true,
          priority: 1,
        });
      }
      continue;
    }

    if (station.kind === 'stone_oven' && station.item) {
      const dir = classifyRelativeDirection(player, cx, cy);
      if (dir) {
        candidates.push({
          id: `ready-${station.id}`,
          icon: '🔔',
          label: 'Oven Ready!',
          direction: dir,
          urgent: true,
          priority: 2,
        });
      }
    } else if (
      station.kind === 'espresso' &&
      (station.item || station.steamReady)
    ) {
      const dir = classifyRelativeDirection(player, cx, cy);
      if (dir) {
        candidates.push({
          id: `ready-${station.id}`,
          icon: '☕',
          label: station.item
            ? `${ITEM_LABELS[station.item.kind]} Ready`
            : 'Steamed Milk Ready',
          direction: dir,
          priority: 4,
        });
      }
    } else if (
      (station.kind === 'cold_bar' ||
        station.kind === 'prep_board' ||
        station.kind === 'nursery_stand') &&
      station.item
    ) {
      const dir = classifyRelativeDirection(player, cx, cy);
      if (dir) {
        candidates.push({
          id: `ready-${station.id}`,
          icon:
            station.kind === 'cold_bar'
              ? '🧊'
              : station.kind === 'nursery_stand'
                ? '🪴'
                : '🥑',
          label: `${ITEM_LABELS[station.item.kind]} Ready`,
          direction: dir,
          priority: 5,
        });
      }
    }
  }

  for (const c of state.customers) {
    if (c.isVip && c.phase === 'waiting_at_counter') {
      const dir = classifyRelativeDirection(player, c.x, c.y);
      if (dir) {
        candidates.push({
          id: `vip-${c.id}`,
          icon: '⭐',
          label: `${c.name} at Window!`,
          direction: dir,
          urgent: true,
          priority: 3,
        });
      }
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  return candidates.slice(0, 2).map(({ priority: _p, ...alert }) => alert);
}

export interface OrderTicketSnapshot {
  customerId: number;
  ticketNumber: number;
  partyKind: PartyKind;
  partyLabel: string;
  seatKind: 'table' | 'takeaway';
  arrivedAtCounter: boolean;
  isVip?: boolean;
  items: readonly OrderEntry[];
  patienceRatio: number; // 1.0 -> 0.0 relaxed indicator
}

export function getActiveOrderTickets(state: GameState): OrderTicketSnapshot[] {
  const tickets: OrderTicketSnapshot[] = [];
  for (const c of state.customers) {
    if (c.phase !== 'waiting_at_counter' && c.phase !== 'walking_to_counter') {
      continue;
    }
    tickets.push({
      customerId: c.id,
      ticketNumber: c.ticketNumber,
      partyKind: c.partyKind,
      partyLabel: c.partyLabel,
      seatKind: c.seatKind,
      arrivedAtCounter: c.phase === 'waiting_at_counter',
      isVip: Boolean(c.isVip),
      items: c.orderItems.map((e) => ({ ...e })),
      patienceRatio: clamp(1 - c.waitTime / Math.max(1, c.maxWaitTime), 0, 1),
    });
  }
  tickets.sort((a, b) => a.ticketNumber - b.ticketNumber);
  return tickets;
}

export function endDayNow(state: GameState): void {
  if (state.dayEnded) return;
  state.dayEnded = true;
  state.isOpen = false;
  const sign = state.stations.find((s) => s.kind === 'open_sign');
  if (sign) sign.isActive = false;

  // Transparent End-of-Day Restock & Staff Tip-Share (proportional to today's revenue — never goes negative!)
  const rawWholesale = Math.round(state.dailyCoins * COZY_BONUSES.wholesaleShareRate);
  const rawStaff = state.busboy
    ? Math.round(state.dailyCoins * COZY_BONUSES.staffShareRate)
    : 0;
  const maxDeductible = Math.min(state.coins, state.dailyCoins);
  const wholesale = Math.min(rawWholesale, maxDeductible);
  const staffShare = Math.min(rawStaff, Math.max(0, maxDeductible - wholesale));
  state.dailyWholesaleCost = wholesale;
  state.dailyStaffShare = staffShare;
  state.coins = Math.max(0, state.coins - wholesale - staffShare);

  if (state.isFestivalDay && state.dailyServed > 0) {
    state.cozyStamps += 2;
  }

  emitSound(state, 'celebration');
  state.statusHint = `Day ${state.dayNumber} wrapped up! Browse upgrades or decorate the yard with zero timer.`;
}

export function startNextDay(state: GameState): void {
  state.dayNumber += 1;
  state.season = getSeasonForDay(state.dayNumber);
  state.isFestivalDay = isFestivalDayNumber(state.dayNumber);
  state.dailySpecial = getDailySpecialForDay(state.dayNumber);
  state.weather = getWeatherForDay(state.dayNumber);
  state.dailyContract = createDailyContractForDay(state.dayNumber);
  state.dayTimeMinutes = DAY_START_MINUTES;
  state.dayEnded = false;
  state.decorMode = false;
  state.selectedDecorId = null;
  state.garlandsOn = false;
  state.isOpen = true;
  state.dailyCoins = 0;
  state.dailyWholesaleCost = 0;
  state.dailyStaffShare = 0;
  state.dailyHearts = 0;
  state.dailyServed = 0;
  state.serviceStreak = 0;
  state.dailyMedal = 'none';
  state.isRushHour = false;
  state.cyclistWaveTriggered = false;
  state.vipVisitedToday = false;
  state.criticReview = null;
  state.spills = [];
  state.customers = [];
  state.dogs = [];
  state.nextTicketNumber = 1;
  state.customerSpawnTimer = CUSTOMER_PACING.firstSpawnDelaySec;
  if (hasUpgrade(state, 'busboy_helper')) {
    state.busboy = createBusboy();
  }

  for (const station of state.stations) {
    station.progress = 0;
    station.processDuration = 0;
    station.processingOutput = null;
    station.processingPerfect = false;
    station.processingWarm = false;
    station.steamProgress = 0;
    station.steamDuration = 0;
    station.steamReady = false;
    station.isWashing = false;
    station.extraSlices = 0;
    station.dirtySince = undefined;
    station.item = null;
    if (station.kind === 'planter' || station.kind === 'dog_bowl') {
      station.isActive = false;
    }
    if (station.kind === 'nursery_stand') {
      // Rare Conservatory auto-mists every morning!
      station.isActive = hasUpgrade(state, 'rare_conservatory');
    }
    if (station.kind === 'open_sign') {
      station.isActive = true;
    }
    if (station.kind === 'display_case') {
      station.displayStock = [
        { kind: 'croissant', warm: true, warmTimer: WARM_PASTRY_DURATION },
        { kind: 'croissant', warm: true, warmTimer: WARM_PASTRY_DURATION },
      ];
    }
  }
  syncStationStockCapacities(state, true);

  const counter = state.stations.find((s) => s.id === 'counter');
  if (counter) counter.item = { kind: 'espresso_cup', warm: true };

  // Reset both players neatly behind the Espresso Bar & Bakery Counter each morning!
  const startSpots: readonly [number, number][] = [
    [478, 256],
    [796, 256],
  ];
  for (let i = 0; i < 2; i += 1) {
    const p = state.players[i];
    p.x = startSpots[i][0];
    p.y = startSpots[i][1];
    p.facingX = 0;
    p.facingY = 1;
    p.yaw = 0;
    p.pitch = -0.16;
    p.quickTurnTargetYaw = null;
    p.moving = false;
    p.heldItem = null;
  }
  const weatherMeta = DAY_WEATHER_META[state.weather];
  const seasonMeta = SEASON_META[state.season];
  state.statusHint = state.isFestivalDay
    ? `🎉 ${seasonMeta.festivalName} (Day ${state.dayNumber})! +40% Festival Bonus & +2 Cozy Stamps!`
    : `Good morning! ${seasonMeta.icon} ${seasonMeta.label} · Day ${state.dayNumber} · ${weatherMeta.icon} ${weatherMeta.label} · Special: ${ITEM_LABELS[state.dailySpecial]} (+${COZY_BONUSES.dailySpecialCoins}c)`;
}

function stepStationProcesses(state: GameState, dt: number): void {
  for (const station of state.stations) {
    tickWarmth(station.item, dt);
    for (const pastry of station.displayStock) {
      tickWarmth(pastry, dt);
    }

    if (station.actionPulse > 0) {
      station.actionPulse = Math.max(0, station.actionPulse - dt * 2.5);
    }

    // Independent side Steam Wand on Espresso & Steam Bar
    if (station.steamDuration > 0) {
      station.steamProgress = Math.min(1, station.steamProgress + dt / station.steamDuration);
      if (station.steamProgress >= 1) {
        const center = getStationCenter(station);
        station.steamProgress = 0;
        station.steamDuration = 0;
        station.steamReady = true;
        station.actionPulse = 0.9;
        emitSound(state, 'chime');
        state.statusHint = 'Steamed Milk is ready on the Espresso Bar!';
        spawnParticle(state, 'sparkle', center.x + 28, center.y - 14, 0, -20, 0.7, 7, PALETTE.gold);
      }
    }

    if (station.processDuration <= 0) continue;

    station.progress = Math.min(1, station.progress + dt / station.processDuration);

    if (station.progress >= 1) {
      const center = getStationCenter(station);
      const output = station.processingOutput;
      const wasPerfect = Boolean(station.processingPerfect);
      const wasWarm = Boolean(station.processingWarm);
      const wasWashing = station.isWashing;

      station.progress = 0;
      station.processDuration = 0;
      station.processingOutput = null;
      station.processingPerfect = false;
      station.processingWarm = false;
      station.isWashing = false;
      station.actionPulse = 1;

      if (wasWashing) {
        if (state.cleanTrays < state.maxTrays) {
          state.cleanTrays += 1;
        }
        emitSound(state, 'chime');
        state.statusHint = `Sparkling clean! Clean Trays: ${state.cleanTrays}/${state.maxTrays}`;
        spawnParticle(state, 'sparkle', center.x, center.y - 14, 0, -22, 0.7, 7, PALETTE.water);
      } else if (output) {
        const isBaked = isPastryItem(output);
        const isPlant = isPlantItem(output);
        station.item = {
          kind: output,
          warm: isPlant
            ? Boolean(station.isActive)
            : output === 'avocado_toast'
              ? wasWarm
              : isBaked ||
                output === 'espresso_cup' ||
                output === 'latte_cup' ||
                output === 'caramel_latte' ||
                output === 'steamed_milk',
          warmTimer:
            isBaked && (output !== 'avocado_toast' || wasWarm)
              ? WARM_PASTRY_DURATION
              : undefined,
          perfect: wasPerfect || undefined,
        };
        if (station.kind === 'prep_board' && output === 'avocado_toast') {
          station.extraSlices = 1; // 2 Avocado Toast slices from 1 loaf!
        }

        if (station.kind === 'stone_oven') {
          emitSound(state, 'oven_bell');
          state.statusHint = `Ding! ${ITEM_LABELS[output]} is fresh out of the Stone Oven!`;
          for (let i = 0; i < 3; i += 1) {
            spawnParticle(
              state,
              'sparkle',
              center.x + (i - 1) * 14,
              center.y - 16,
              (i - 1) * 10,
              -24,
              0.9,
              8,
              PALETTE.gold,
            );
          }
        } else {
          emitSound(state, 'chime');
          state.statusHint = `${ITEM_LABELS[output]} is ready at ${station.label}`;
          spawnParticle(state, 'sparkle', center.x, center.y - 14, 0, -20, 0.7, 7, PALETTE.gold);
        }
      }
    }
  }
}

const DRINK_MENU: readonly MenuItemKind[] = [
  'espresso_cup',
  'latte_cup',
  'caramel_latte',
  'iced_latte',
  'iced_matcha',
];
const FOOD_AND_NURSERY_MENU: readonly MenuItemKind[] = [
  'croissant',
  'avocado_toast',
  'sourdough_loaf',
  'potted_monstera',
  'potted_fern',
];

function buildPartyOrderItems(
  id: number,
  partyKind: PartyKind,
  primaryOrder: MenuItemKind,
  wavePool: readonly MenuItemKind[],
  forcedOrder2?: MenuItemKind | null,
  forcedOrderItems?: readonly MenuItemKind[],
): OrderEntry[] {
  if (forcedOrderItems && forcedOrderItems.length > 0) {
    return forcedOrderItems.slice(0, 4).map((item) => ({ item, done: false }));
  }

  const pickDistinct = (pool: readonly MenuItemKind[], seed: number, avoid: MenuItemKind): MenuItemKind => {
    const first = pool[seed % pool.length];
    if (first !== avoid) return first;
    return pool[(seed + 1) % pool.length];
  };

  if (partyKind === 'solo') {
    const items: OrderEntry[] = [{ item: primaryOrder, done: false }];
    if (forcedOrder2 !== undefined) {
      if (forcedOrder2) items.push({ item: forcedOrder2, done: false });
    } else if (id % 4 === 0) {
      const pairing = DRINK_MENU.includes(primaryOrder)
        ? FOOD_AND_NURSERY_MENU[id % FOOD_AND_NURSERY_MENU.length]
        : DRINK_MENU[id % DRINK_MENU.length];
      items.push({ item: pairing, done: false });
    }
    return items;
  }

  if (partyKind === 'couple') {
    const secondItem: MenuItemKind =
      forcedOrder2 ??
      (DRINK_MENU.includes(primaryOrder)
        ? pickDistinct(wavePool, id + 2, primaryOrder)
        : DRINK_MENU[(id + 1) % DRINK_MENU.length]);
    const items: OrderEntry[] = [
      { item: primaryOrder, done: false },
      { item: secondItem, done: false },
    ];
    // Every other couple adds a varied shared bakery or botanical nursery treat!
    if (id % 2 === 0) {
      const treat = pickDistinct(FOOD_AND_NURSERY_MENU, id + 3, primaryOrder);
      items.push({ item: treat, done: false });
    }
    return items;
  }

  // Family (3–4 people): diverse 2 adult drinks across full menu + bakery/brunch/nursery treats!
  const drink1: MenuItemKind = DRINK_MENU.includes(primaryOrder)
    ? primaryOrder
    : DRINK_MENU[(id * 3) % DRINK_MENU.length];
  const drink2: MenuItemKind = pickDistinct(DRINK_MENU, id + 2, drink1);
  const treat1: MenuItemKind = FOOD_AND_NURSERY_MENU.includes(primaryOrder)
    ? primaryOrder
    : FOOD_AND_NURSERY_MENU[(id + 1) % FOOD_AND_NURSERY_MENU.length];
  const items: OrderEntry[] = [
    { item: drink1, done: false },
    { item: drink2, done: false },
    { item: treat1, done: false },
  ];
  if (id % 2 === 0) {
    const treat2 = pickDistinct(FOOD_AND_NURSERY_MENU, id + 4, treat1);
    items.push({ item: treat2, done: false });
  }
  return items;
}

export function spawnCustomer(
  state: GameState,
  forcedOrder?: MenuItemKind,
  forcedSeatKind?: 'table' | 'takeaway',
  forcedHasDog?: boolean,
  forcedOrder2?: MenuItemKind | null,
  forcedPartyKind?: PartyKind,
  forcedOrderItems?: readonly MenuItemKind[],
): CustomerState | null {
  const maxCustomers = Math.max(
    CUSTOMER_PACING.maxActiveCustomers,
    getReputationForHearts(state.cozyHearts).maxCustomers,
  );
  if (state.customers.length >= maxCustomers) {
    return null;
  }

  const usedSlots = new Set(
    state.customers
      .filter((c) => c.counterSlot !== null)
      .map((c) => c.counterSlot as number),
  );
  let openSlot: number | null = null;
  for (let i = 0; i < COUNTER_QUEUE_SLOTS.length; i += 1) {
    if (!usedSlots.has(i)) {
      openSlot = i;
      break;
    }
  }
  if (openSlot === null) {
    return null;
  }

  const id = state.nextCustomerId++;
  const ticketNumber = state.nextTicketNumber++;
  const appearance = CUSTOMER_APPEARANCES[(id - 1) % CUSTOMER_APPEARANCES.length];
  const wave = DAY_WAVES[getDayPeriod(state.dayTimeMinutes)];
  const weatherFavored = DAY_WEATHER_META[state.weather].favoredItems;
  // ~30% Daily Special boost + weather craving weighting so every day feels strategically distinct!
  let primaryOrder: MenuItemKind;
  if (forcedOrder) {
    primaryOrder = forcedOrder;
  } else if (id % 3 === 0) {
    primaryOrder = state.dailySpecial;
  } else if (weatherFavored.length > 0 && id % 4 === 1) {
    primaryOrder = weatherFavored[id % weatherFavored.length];
  } else {
    primaryOrder = wave.menuPool[(id - 1) % wave.menuPool.length];
  }

  // Natural solo / couple / family mix (respecting legacy unit tests when explicit solo args are passed)
  let partyKind: PartyKind;
  if (forcedPartyKind) {
    partyKind = forcedPartyKind;
  } else if (forcedOrder2 !== undefined || forcedOrder !== undefined) {
    partyKind = 'solo';
  } else {
    const mod = id % 3;
    partyKind = mod === 1 ? 'solo' : mod === 2 ? 'couple' : 'family';
  }

  const orderItems = buildPartyOrderItems(
    id,
    partyKind,
    primaryOrder,
    wave.menuPool,
    forcedOrder2,
    forcedOrderItems,
  );

  // Couples & families almost always dine in on picnic tables so the yard stays cozy & bustling!
  const wantsTakeaway =
    forcedSeatKind !== undefined
      ? forcedSeatKind === 'takeaway'
      : partyKind === 'family'
        ? false
        : partyKind === 'couple'
          ? false
          : orderItems.length >= 2
            ? false
            : isPlantItem(primaryOrder)
              ? ((id * 31) % 100) < 75
              : primaryOrder === 'sourdough_loaf'
                ? ((id * 29) % 100) < 45
                : ((id * 37) % 100) / 100 < wave.takeawayChance;

  const hasDog =
    forcedHasDog !== undefined
      ? forcedHasDog
      : partyKind === 'family'
        ? ((id * 41) % 100) < 62
        : ((id * 53 + 17) % 100) / 100 < wave.dogChance;

  const slotPos = COUNTER_QUEUE_SLOTS[openSlot];
  const startX = CUSTOMER_PACING.spawnX + ((id % 3) - 1) * 44;
  const startY = CUSTOMER_PACING.spawnY;

  // Build partner / family companions!
  const companions: PartyCompanion[] = [];
  let partyLabel: string = appearance.name;

  if (partyKind === 'couple') {
    const partnerLook =
      CUSTOMER_APPEARANCES[(id + 2) % CUSTOMER_APPEARANCES.length];
    partyLabel = `${appearance.name} & ${partnerLook.name}`;
    const compX = startX + 28;
    const compY = startY + 12;
    const queueX = slotPos.x + (openSlot === 2 ? -24 : 26);
    const queueY = slotPos.y + 26;
    const comp: PartyCompanion = {
      id: id * 10 + 1,
      name: partnerLook.name,
      isChild: false,
      x: compX,
      y: compY,
      targetX: queueX,
      targetY: queueY,
      facingX: 0,
      facingY: -1,
      walkCycle: 0.6,
      outfitColor: partnerLook.outfit,
      hairColor: partnerLook.hair,
      skinColor: partnerLook.skin,
      seatIndex: 1,
      carriedItem: null,
      path: [],
    };
    assignRouteToTarget(state, comp, queueX, queueY);
    companions.push(comp);
  } else if (partyKind === 'family') {
    const partnerLook =
      CUSTOMER_APPEARANCES[(id + 3) % CUSTOMER_APPEARANCES.length];
    partyLabel = `${appearance.name}'s Family`;
    const kidCount = orderItems.length >= 4 ? 2 : 1;

    // Companion 1: Second parent
    const parentQueueX = slotPos.x + (openSlot === 2 ? -24 : 26);
    const parentQueueY = slotPos.y + 24;
    const parentComp: PartyCompanion = {
      id: id * 10 + 1,
      name: partnerLook.name,
      isChild: false,
      x: startX + 28,
      y: startY + 10,
      targetX: parentQueueX,
      targetY: parentQueueY,
      facingX: 0,
      facingY: -1,
      walkCycle: 0.5,
      outfitColor: partnerLook.outfit,
      hairColor: partnerLook.hair,
      skinColor: partnerLook.skin,
      seatIndex: 1,
      carriedItem: null,
      path: [],
    };
    assignRouteToTarget(state, parentComp, parentQueueX, parentQueueY);
    companions.push(parentComp);

    // Companion 2 (& optional 3): Adorable kids!
    for (let k = 0; k < kidCount; k += 1) {
      const childLook =
        CHILD_APPEARANCES[(id + k) % CHILD_APPEARANCES.length];
      const kidQueueX = slotPos.x + (k === 0 ? -18 : 18);
      const kidQueueY = slotPos.y + 40;
      const kidComp: PartyCompanion = {
        id: id * 10 + 2 + k,
        name: childLook.name,
        isChild: true,
        x: startX + (k === 0 ? -24 : 46),
        y: startY + 24,
        targetX: kidQueueX,
        targetY: kidQueueY,
        facingX: 0,
        facingY: -1,
        walkCycle: 1.1 + k * 0.7,
        outfitColor: childLook.outfit,
        hairColor: childLook.hair,
        skinColor: childLook.skin,
        seatIndex: 2 + k,
        carriedItem: null,
        path: [],
      };
      assignRouteToTarget(state, kidComp, kidQueueX, kidQueueY);
      companions.push(kidComp);
    }
  }

  const maxWaitTime =
    COZY_BONUSES.politeLeaveSec +
    Math.max(0, orderItems.length - 1) * COZY_BONUSES.extraItemPatienceSec;

  const customer: CustomerState = {
    id,
    ticketNumber,
    name: appearance.name,
    partyKind,
    partyLabel,
    x: startX,
    y: startY,
    targetX: slotPos.x,
    targetY: slotPos.y,
    path: [],
    facingX: 0,
    facingY: -1,
    phase: 'walking_to_counter',
    seatKind: wantsTakeaway ? 'takeaway' : 'table',
    counterSlot: openSlot,
    tableStationId: null,
    seatIndex: 0,
    order: orderItems[0].item,
    order2: orderItems[1]?.item ?? null,
    orderDone: false,
    order2Done: false,
    orderItems,
    companions,
    tableItems: [],
    carriedItem: null,
    waitTime: 0,
    maxWaitTime,
    enjoyTimer: 0,
    walkCycle: 0,
    outfitColor: appearance.outfit,
    hairColor: appearance.hair,
    skinColor: appearance.skin,
    servedHappy: false,
    politeDeparted: false,
    hasDog,
  };

  assignRouteToTarget(state, customer, slotPos.x, slotPos.y);
  state.customers.push(customer);

  if (hasDog) {
    const dogId = state.nextDogId++;
    const dogLook = DOG_APPEARANCES[(dogId - 1) % DOG_APPEARANCES.length];
    state.dogs.push({
      id: dogId,
      ownerId: customer.id,
      name: dogLook.name,
      x: startX + 36,
      y: startY + 18,
      facingX: 0,
      facingY: -1,
      walkCycle: 0,
      tailWag: dogId,
      furColor: dogLook.fur,
      earColor: dogLook.ear,
      petted: false,
      drankWater: false,
      petBounce: 0,
    });
  }

  return customer;
}

function stepCustomersAndDogs(state: GameState, dt: number): void {
  if (state.isOpen && !state.dayEnded) {
    state.customerSpawnTimer -= dt;
    if (state.customerSpawnTimer <= 0) {
      spawnCustomer(state);
      state.customerSpawnTimer = getEffectiveSpawnInterval(
        state.dayTimeMinutes,
        state.dayNumber,
        state.settings.difficulty,
      );
    }
  }

  const customerById = new Map<number, CustomerState>();

  for (let i = state.customers.length - 1; i >= 0; i -= 1) {
    const c = state.customers[i];
    if (c.serveNodTimer && c.serveNodTimer > 0) {
      c.serveNodTimer = Math.max(0, c.serveNodTimer - dt);
    }
    tickWarmth(c.carriedItem, dt);
    for (const comp of c.companions) {
      tickWarmth(comp.carriedItem, dt);
    }

    // Move companions smoothly along their obstacle-free waypoint paths whenever they aren't settled
    if (c.phase !== 'enjoying') {
      for (const comp of c.companions) {
        const compReached = followWaypointPath(comp, CUSTOMER_PACING.walkSpeed * 1.03, dt);
        if (compReached && c.phase === 'waiting_at_counter') {
          comp.facingX = 0;
          comp.facingY = -1;
        }
      }
    } else {
      // Companions finish stepping onto their picnic table benches if still arriving
      const table = state.stations.find((s) => s.id === c.tableStationId);
      const seats = table ? getPicnicTableSeats(table) : null;
      for (const comp of c.companions) {
        const compReached = followWaypointPath(comp, CUSTOMER_PACING.walkSpeed * 1.05, dt);
        if (compReached && seats) {
          const seat = seats[comp.seatIndex % 4];
          comp.x = seat.x;
          comp.y = seat.y;
          comp.facingX = seat.facingX;
          comp.facingY = seat.facingY;
          comp.carriedItem = null;
        }
      }
    }

    if (
      c.phase === 'walking_to_counter' ||
      c.phase === 'walking_to_table' ||
      c.phase === 'leaving'
    ) {
      const arrived = followWaypointPath(c, CUSTOMER_PACING.walkSpeed, dt);

      if (arrived) {
        if (c.phase === 'walking_to_counter') {
          c.phase = 'waiting_at_counter';
          c.facingX = 0;
          c.facingY = -1;
        } else if (c.phase === 'walking_to_table') {
          c.phase = 'enjoying';
          c.enjoyTimer = COZY_BONUSES.tableEnjoyDurationSec + ((c.id % 3) - 1) * 4;
          const table = state.stations.find((s) => s.id === c.tableStationId);
          if (table) {
            const seats = getPicnicTableSeats(table);
            const leaderSeat = seats[c.seatIndex % 4];
            c.x = leaderSeat.x;
            c.y = leaderSeat.y;
            c.facingX = leaderSeat.facingX;
            c.facingY = leaderSeat.facingY;
            if (c.tableItems.length > 0) {
              table.item = c.tableItems[0];
            } else if (c.carriedItem) {
              table.item = c.carriedItem;
            }
            c.carriedItem = null;
          }
        } else {
          // Wait until all leaving companions also clear the southern garden edge before despawning
          const companionsCleared = c.companions.every(
            (comp) => comp.path.length === 0 || comp.y >= WORLD_HEIGHT + 4,
          );
          if (companionsCleared) {
            state.customers.splice(i, 1);
            continue;
          }
        }
      }
      customerById.set(c.id, c);
      continue;
    }

    if (c.phase === 'waiting_at_counter') {
      c.waitTime += dt;
      // Zero-Stress Polite Departure: scales with party size (75s..135s), zero anger/penalty!
      if (c.waitTime >= c.maxWaitTime) {
        c.counterSlot = null;
        c.politeDeparted = true;
        c.phase = 'leaving';
        state.serviceStreak = 0;
        assignRouteToTarget(state, c, CUSTOMER_PACING.spawnX, CUSTOMER_PACING.spawnY);
        for (let idx = 0; idx < c.companions.length; idx += 1) {
          assignRouteToTarget(
            state,
            c.companions[idx],
            CUSTOMER_PACING.spawnX + (idx - 0.5) * 32,
            CUSTOMER_PACING.spawnY + 14,
          );
        }
        emitSound(state, 'polite_bye');
        state.statusHint = `${c.partyLabel} waved warmly: "No worries, we'll swing by later!"`;
      }
      customerById.set(c.id, c);
      continue;
    }

    if (c.phase === 'enjoying') {
      c.enjoyTimer -= dt;
      if (c.enjoyTimer <= 0) {
        const table = state.stations.find((s) => s.id === c.tableStationId);
        const seats = table ? getPicnicTableSeats(table) : null;
        if (table) {
          // Dine-in parties always leave their wooden serving tray behind to be cleared & washed at the Sink!
          table.item = { kind: 'dirty_tray' };
          table.dirtySince = state.timeElapsed;
        }
        c.tableItems = [];
        c.tableStationId = null;
        c.phase = 'leaving';

        // Step cleanly off the picnic bench before routing out around all tables!
        const leaderFacingY = seats ? seats[c.seatIndex % 4].facingY : -1;
        assignRouteLeavingBench(
          state,
          c,
          leaderFacingY,
          CUSTOMER_PACING.spawnX,
          CUSTOMER_PACING.spawnY,
        );
        for (let idx = 0; idx < c.companions.length; idx += 1) {
          const comp = c.companions[idx];
          const compFacingY = seats ? seats[comp.seatIndex % 4].facingY : -1;
          assignRouteLeavingBench(
            state,
            comp,
            compFacingY,
            CUSTOMER_PACING.spawnX + (idx - 0.5) * 32,
            CUSTOMER_PACING.spawnY + 14,
          );
        }
        emitSound(state, 'polite_bye');
      }
      customerById.set(c.id, c);
    }
  }

  // Update Dog Companions (with obstacle collision resolution so dogs never walk through tables!)
  const dogBowl = state.stations.find((s) => s.kind === 'dog_bowl');
  for (let i = state.dogs.length - 1; i >= 0; i -= 1) {
    const dog = state.dogs[i];
    const owner = customerById.get(dog.ownerId);
    if (!owner) {
      state.dogs.splice(i, 1);
      continue;
    }

    dog.tailWag += dt * (dog.petBounce > 0 ? 18 : 8.5);
    if (dog.petBounce > 0) {
      dog.petBounce = Math.max(0, dog.petBounce - dt * 3.5);
    }

    let targetX = owner.x + 36;
    let targetY = owner.y + 18;
    if (owner.phase === 'enjoying' && owner.tableStationId) {
      const table = state.stations.find((s) => s.id === owner.tableStationId);
      if (table) {
        // Nap cozily right beside the picnic table instead of inside it!
        targetX = table.x + table.w + 22;
        targetY = table.y + table.h * 0.5 + 8;
      }
    }

    let headingToBowl = false;
    if (
      dogBowl &&
      dogBowl.isActive &&
      !dog.drankWater &&
      (owner.phase === 'waiting_at_counter' || owner.phase === 'enjoying')
    ) {
      targetX = dogBowl.x + dogBowl.w * 0.5 + 24;
      targetY = dogBowl.y + dogBowl.h * 0.5 + 4;
      headingToBowl = true;
      // Route dogs cleanly around moved picnic tables/props with A* when trotting to the water bowl!
      if (!dog.path || dog.path.length === 0) {
        dog.path = findYardPath(state, dog.x, dog.y, targetX, targetY);
      }
    } else if (dog.path && dog.path.length > 0) {
      dog.path = [];
    }

    let moveTargetX = targetX;
    let moveTargetY = targetY;
    if (headingToBowl && dog.path && dog.path.length > 0) {
      const wp = dog.path[0];
      if (Math.hypot(wp.x - dog.x, wp.y - dog.y) <= 10) {
        dog.path.shift();
      }
      if (dog.path.length > 0) {
        moveTargetX = dog.path[0].x;
        moveTargetY = dog.path[0].y;
      }
    }

    const dx = moveTargetX - dog.x;
    const dy = moveTargetY - dog.y;
    const dist = Math.hypot(dx, dy);
    const goalDist = Math.hypot(targetX - dog.x, targetY - dog.y);

    if (goalDist > 6 && dist > 1) {
      const step = Math.min(dist, CUSTOMER_PACING.dogSpeed * dt);
      dog.facingX = dx / dist;
      dog.facingY = dy / dist;
      dog.x += dog.facingX * step;
      dog.y += dog.facingY * step;
      const safe = resolveActorObstacles(dog.x, dog.y, 12, state);
      dog.x = clamp(safe.x, YARD_BOUNDS.minX + 10, YARD_BOUNDS.maxX - 10);
      // Keep dogs strictly inside the wooden yard fence unless passing through the southern center gate (x ∈ [512..768])!
      const inSouthGate = dog.x >= 512 && dog.x <= 768;
      dog.y = inSouthGate
        ? Math.max(YARD_BOUNDS.minY + 10, safe.y)
        : clamp(safe.y, YARD_BOUNDS.minY + 10, YARD_BOUNDS.maxY - 8);
      dog.walkCycle += dt * 11;
    } else if (headingToBowl && dogBowl) {
      dog.drankWater = true;
      dog.path = [];
      dog.petBounce = 1;
      const heartBonus = hasUpgrade(state, 'deluxe_dog_station') ? 2 : 1;
      state.cozyHearts += heartBonus;
      state.dailyHearts += heartBonus;
      emitSound(state, 'dog_bark');
      state.statusHint = `${dog.name} drank fresh water from the bowl! (+${heartBonus} Cozy Heart${heartBonus > 1 ? 's' : ''})`;
      spawnParticle(
        state,
        'heart',
        dog.x,
        dog.y - 16,
        0,
        -28,
        1.3,
        10,
        PALETTE.heart,
      );
      spawnParticle(
        state,
        'droplet',
        dogBowl.x + dogBowl.w * 0.5,
        dogBowl.y + 10,
        6,
        -26,
        0.7,
        5,
        PALETTE.water,
      );
    }
  }
}

function findDirtyPicnicTable(state: GameState): StationState | null {
  let oldest: StationState | null = null;
  let oldestTime = Infinity;
  for (const s of state.stations) {
    if (
      s.kind !== 'picnic_table' ||
      (s.item?.kind !== 'dirty_tray' && s.item?.kind !== 'empty_cup')
    ) {
      continue;
    }
    const occupied = state.customers.some(
      (c) =>
        c.tableStationId === s.id &&
        (c.phase === 'enjoying' || c.phase === 'walking_to_table'),
    );
    if (!occupied) {
      const dirtyAt = s.dirtySince ?? 0;
      if (dirtyAt < oldestTime) {
        oldestTime = dirtyAt;
        oldest = s;
      }
    }
  }
  return oldest;
}

function pickBestTableApproach(state: GameState, dirtyTable: StationState): Vec2 {
  const candidates: Vec2[] = [
    { x: dirtyTable.x + dirtyTable.w * 0.5, y: dirtyTable.y - 26 },
    { x: dirtyTable.x + dirtyTable.w * 0.5, y: dirtyTable.y + dirtyTable.h + 26 },
    { x: dirtyTable.x - 26, y: dirtyTable.y + dirtyTable.h * 0.5 },
    { x: dirtyTable.x + dirtyTable.w + 26, y: dirtyTable.y + dirtyTable.h * 0.5 },
  ];
  for (const pt of candidates) {
    if (
      pt.x < YARD_BOUNDS.minX + 20 ||
      pt.x > YARD_BOUNDS.maxX - 20 ||
      pt.y < YARD_BOUNDS.minY + 20 ||
      pt.y > YARD_BOUNDS.maxY - 20
    ) {
      continue;
    }
    const blockedByStation = state.stations.some(
      (s) => s.solid && s.id !== dirtyTable.id && distancePointToRect(pt.x, pt.y, s) < 16,
    );
    const blockedByProp = state.yardProps.some(
      (p) => distancePointToRect(pt.x, pt.y, p) < 16,
    );
    if (!blockedByStation && !blockedByProp) {
      return pt;
    }
  }
  return {
    x: clamp(dirtyTable.x + dirtyTable.w * 0.5, YARD_BOUNDS.minX + 24, YARD_BOUNDS.maxX - 24),
    y: clamp(dirtyTable.y - 26, YARD_BOUNDS.minY + 24, YARD_BOUNDS.maxY - 24),
  };
}

function routeBusboyToTable(
  state: GameState,
  b: BusboyState,
  dirtyTable: StationState,
  viaRamp: boolean,
): void {
  b.targetTableId = dirtyTable.id;
  b.phase = 'walking_to_table';
  const approach = pickBestTableApproach(state, dirtyTable);
  if (viaRamp) {
    const yardPath = findYardPath(state, BUSBOY_HOME.x, BUSBOY_HOME.y, approach.x, approach.y);
    b.targetX = approach.x;
    b.targetY = approach.y;
    b.path = [{ x: BUSBOY_HOME.x, y: BUSBOY_HOME.y }, ...yardPath];
  } else {
    assignRouteToTarget(state, b, approach.x, approach.y);
  }
}

function stepBusboy(state: GameState, dt: number): void {
  const b = state.busboy;
  if (!b || state.dayEnded) return;
  const hasCart = hasUpgrade(state, 'busboy_cart');
  const maxCarry = hasCart ? 2 : 1;
  const moveSpeed = hasCart ? BUSBOY_SPEED * 1.25 : BUSBOY_SPEED;

  if (b.phase === 'idle') {
    const dirtyTable = findDirtyPicnicTable(state);
    if (dirtyTable) {
      routeBusboyToTable(state, b, dirtyTable, false);
    }
    return;
  }

  if (b.phase === 'walking_to_table') {
    const table = state.stations.find((s) => s.id === b.targetTableId);
    const tableOccupied = Boolean(
      table &&
        state.customers.some(
          (c) =>
            c.tableStationId === table.id &&
            (c.phase === 'enjoying' || c.phase === 'walking_to_table'),
        ),
    );
    if (
      !table ||
      tableOccupied ||
      (table.item?.kind !== 'dirty_tray' && table.item?.kind !== 'empty_cup')
    ) {
      // A player already cleared this table! Immediately chain to another dirty table or wash what Nadav is already carrying.
      b.targetTableId = null;
      const carried = b.heldTrayCount ?? (b.heldItem ? 1 : 0);
      const anotherDirty = findDirtyPicnicTable(state);
      const insideCart = b.x <= CART_BOUNDS.x + CART_BOUNDS.w + 4 && b.y <= CART_BOUNDS.y + CART_BOUNDS.h + 12;
      if (anotherDirty && carried < maxCarry) {
        routeBusboyToTable(state, b, anotherDirty, insideCart);
      } else if (carried > 0) {
        b.phase = 'carrying_to_sink';
        const rampPath = findYardPath(state, b.x, b.y, BUSBOY_HOME.x, BUSBOY_HOME.y);
        rampPath.push({ x: BUSBOY_SINK_SPOT.x, y: BUSBOY_SINK_SPOT.y });
        b.targetX = BUSBOY_SINK_SPOT.x;
        b.targetY = BUSBOY_SINK_SPOT.y;
        b.path = rampPath;
      } else {
        b.phase = 'returning_home';
        assignRouteToTarget(state, b, BUSBOY_HOME.x, BUSBOY_HOME.y);
      }
      return;
    }
    const arrived = followWaypointPath(b, moveSpeed, dt);
    if (arrived) {
      b.heldItem = table.item;
      b.heldTrayCount = (b.heldTrayCount ?? 0) + 1;
      table.item = null;
      table.dirtySince = undefined;
      table.actionPulse = 0.7;
      b.targetTableId = null;
      emitSound(state, 'pickup');

      // With the Rolling Busboy Cart, scoop a second dirty table on the way before returning to the Wash Sink!
      if (b.heldTrayCount < maxCarry) {
        const secondDirty = findDirtyPicnicTable(state);
        if (secondDirty) {
          routeBusboyToTable(state, b, secondDirty, false);
          return;
        }
      }

      b.phase = 'carrying_to_sink';
      // Route around yard tables to the right open cart ramp, then smoothly step inside to the Wash Sink!
      const rampPath = findYardPath(state, b.x, b.y, BUSBOY_HOME.x, BUSBOY_HOME.y);
      rampPath.push({ x: BUSBOY_SINK_SPOT.x, y: BUSBOY_SINK_SPOT.y });
      b.targetX = BUSBOY_SINK_SPOT.x;
      b.targetY = BUSBOY_SINK_SPOT.y;
      b.path = rampPath;
    }
    return;
  }

  if (b.phase === 'carrying_to_sink') {
    const arrived = followWaypointPath(b, moveSpeed, dt);
    if (arrived) {
      b.facingX = 0;
      b.facingY = -1;
      b.phase = 'washing';
      b.washTimer = hasCart ? BUSBOY_WASH_SEC * 0.85 : BUSBOY_WASH_SEC;
      emitSound(state, 'wash');
    }
    return;
  }

  if (b.phase === 'washing') {
    b.washTimer -= dt;
    if (Math.floor((b.washTimer + dt) * 2) !== Math.floor(b.washTimer * 2)) {
      spawnParticle(
        state,
        'droplet',
        BUSBOY_SINK_SPOT.x,
        BUSBOY_SINK_SPOT.y - 26,
        8,
        -28,
        0.6,
        5,
        PALETTE.water,
      );
    }
    if (b.washTimer <= 0) {
      const washedCount = Math.max(1, b.heldTrayCount ?? (b.heldItem ? 1 : 0));
      b.heldItem = null;
      b.heldTrayCount = 0;
      state.cleanTrays = Math.min(state.maxTrays, state.cleanTrays + washedCount);
      emitSound(state, 'chime');
      spawnParticle(
        state,
        'sparkle',
        BUSBOY_SINK_SPOT.x,
        BUSBOY_SINK_SPOT.y - 28,
        0,
        -22,
        0.75,
        7,
        PALETTE.water,
      );
      // Immediately chain to the next oldest dirty table if one is waiting (no wasted idle return!)
      const nextDirty = findDirtyPicnicTable(state);
      if (nextDirty) {
        routeBusboyToTable(state, b, nextDirty, true);
      } else {
        b.phase = 'returning_home';
        b.targetX = BUSBOY_HOME.x;
        b.targetY = BUSBOY_HOME.y;
        b.path = [{ x: BUSBOY_HOME.x, y: BUSBOY_HOME.y }];
      }
    }
    return;
  }

  if (b.phase === 'returning_home') {
    const arrived = followWaypointPath(b, moveSpeed, dt);
    if (arrived) {
      b.phase = 'idle';
      b.facingX = -1;
      b.facingY = 0;
    }
  }
}

export function spawnVipCritic(state: GameState): CustomerState | null {
  const usedSlots = new Set(
    state.customers
      .filter((c) => c.counterSlot !== null)
      .map((c) => c.counterSlot as number),
  );
  let openSlot: number | null = null;
  for (let i = 0; i < COUNTER_QUEUE_SLOTS.length; i += 1) {
    if (!usedSlots.has(i)) {
      openSlot = i;
      break;
    }
  }
  if (openSlot === null) return null;

  const profile =
    VIP_CRITIC_PROFILES[(state.dayNumber - 1) % VIP_CRITIC_PROFILES.length];
  const tastingDrink: MenuItemKind =
    state.dayNumber % 2 === 1 ? 'iced_matcha' : 'iced_latte';
  const tastingFood: MenuItemKind =
    state.dayNumber % 2 === 1 ? 'avocado_toast' : 'croissant';

  const vip = spawnCustomer(
    state,
    tastingDrink,
    'table',
    false,
    null,
    'solo',
    [tastingDrink, tastingFood],
  );
  if (!vip) return null;

  vip.name = profile.name;
  vip.partyLabel = `⭐ ${profile.name}`;
  vip.outfitColor = profile.outfit;
  vip.hairColor = profile.hair;
  vip.skinColor = profile.skin;
  vip.isVip = true;
  vip.maxWaitTime = COZY_BONUSES.politeLeaveSec + 45;
  state.vipVisitedToday = true;
  emitSound(state, 'chime');
  state.statusHint = `⭐ VIP Visit: ${profile.name} arrived for a tasting! Serve for +${COZY_BONUSES.vipTipCoins}c & a Café Review!`;
  return vip;
}

export function spawnSpill(state: GameState, forcedSpot?: Vec2): SpillState | null {
  if (state.spills.length >= 2) return null;
  let spot: Vec2 | null = forcedSpot ?? null;
  if (!spot) {
    for (let attempt = 0; attempt < SPILL_SPOTS.length; attempt += 1) {
      const candidate =
        SPILL_SPOTS[(state.nextSpillId + attempt) % SPILL_SPOTS.length];
      const tooClose = state.spills.some(
        (sp) => Math.hypot(sp.x - candidate.x, sp.y - candidate.y) < 48,
      );
      if (!tooClose) {
        spot = candidate;
        break;
      }
    }
  }
  if (!spot) return null;
  const spill: SpillState = {
    id: state.nextSpillId++,
    x: spot.x,
    y: spot.y,
    radius: 26,
  };
  state.spills.push(spill);
  return spill;
}

function findNearestSpill(
  player: PlayerState,
  spills: readonly SpillState[],
  isFirstPerson = false,
): SpillState | null {
  let best: SpillState | null = null;
  let bestDist = 52;
  for (const sp of spills) {
    const dx = sp.x - player.x;
    const dy = sp.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d >= bestDist) continue;
    // In First-Person POV, ignore spills behind your back unless you're standing directly on top of them!
    if (isFirstPerson && d > 22) {
      const dot = (dx * player.facingX + dy * player.facingY) / Math.max(1, d);
      if (dot < 0.1) continue;
    }
    bestDist = d;
    best = sp;
  }
  return best;
}

function wipeSpill(state: GameState, player: PlayerState, spill: SpillState): void {
  const idx = state.spills.findIndex((s) => s.id === spill.id);
  if (idx === -1) return;
  state.spills.splice(idx, 1);
  player.interactBounce = 1;
  state.coins += COZY_BONUSES.spillCleanCoins;
  state.dailyCoins += COZY_BONUSES.spillCleanCoins;
  state.cozyHearts += 1;
  state.dailyHearts += 1;
  advanceDailyContract(state, 'cozy_care', 1);
  emitSound(state, 'wash');
  state.statusHint = `${player.name} wiped the coffee spill sparkling clean! (+${COZY_BONUSES.spillCleanCoins}c, +1 ♥)`;
  for (let i = 0; i < 4; i += 1) {
    spawnParticle(
      state,
      'droplet',
      spill.x + (i - 1.5) * 10,
      spill.y - 6,
      (i - 1.5) * 14,
      -30,
      0.7,
      5,
      PALETTE.water,
    );
  }
}

function ensureExtraTableStation(state: GameState): void {
  if (state.stations.some((s) => s.id === EXTRA_PICNIC_TABLE_BLUEPRINT.id)) {
    return;
  }
  const bp = EXTRA_PICNIC_TABLE_BLUEPRINT;
  let spawnX = bp.x;
  let spawnY = bp.y;

  if (!isValidDecorPlacement(state, bp.id, spawnX, spawnY, bp.w, bp.h, false)) {
    let found = false;
    for (let y = 440; y <= YARD_BOUNDS.maxY - bp.h; y += 36) {
      for (let x = YARD_BOUNDS.minX + 12; x <= YARD_BOUNDS.maxX - bp.w - 12; x += 44) {
        if (isValidDecorPlacement(state, bp.id, x, y, bp.w, bp.h, false)) {
          spawnX = x;
          spawnY = y;
          found = true;
          break;
        }
      }
      if (found) break;
    }
  }

  state.stations.push({
    id: bp.id,
    kind: bp.kind,
    label: bp.label,
    x: spawnX,
    y: spawnY,
    w: bp.w,
    h: bp.h,
    solid: bp.solid,
    item: null,
    displayStock: [],
    progress: 0,
    processDuration: 0,
    processingOutput: null,
    steamProgress: 0,
    steamDuration: 0,
    steamReady: false,
    isWashing: false,
    stock: 0,
    maxStock: 0,
    extraSlices: 0,
    actionPulse: 1,
    isActive: false,
  });
}

export function setDecorMode(state: GameState, enabled: boolean): void {
  state.decorMode = enabled;
  if (!enabled) {
    state.selectedDecorId = null;
  }
}

export function selectDecorItem(state: GameState, id: string | null): void {
  state.selectedDecorId = id;
}

export function findDecorTargetAt(state: GameState, wx: number, wy: number): string | null {
  for (const prop of state.yardProps) {
    if (
      wx >= prop.x - 16 &&
      wx <= prop.x + prop.w + 16 &&
      wy >= prop.y - 16 &&
      wy <= prop.y + prop.h + 16
    ) {
      return prop.id;
    }
  }
  for (const station of state.stations) {
    if (!MOVABLE_STATION_KINDS.has(station.kind)) continue;
    if (
      wx >= station.x - 16 &&
      wx <= station.x + station.w + 16 &&
      wy >= station.y - 16 &&
      wy <= station.y + station.h + 16
    ) {
      return station.id;
    }
  }
  return null;
}

export function isValidDecorPlacement(
  state: GameState,
  ignoreId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  checkPlayers = true,
): boolean {
  if (
    x < YARD_BOUNDS.minX ||
    y < YARD_BOUNDS.minY ||
    x + w > YARD_BOUNDS.maxX ||
    y + h > YARD_BOUNDS.maxY
  ) {
    return false;
  }

  const cartNoGo: Rect = {
    x: CART_BOUNDS.x - 40,
    y: CART_BOUNDS.y - 18,
    w: CART_BOUNDS.w + 80,
    h: CART_BOUNDS.h + 84,
  };
  const candidate: Rect = { x, y, w, h };
  if (rectsOverlap(candidate, cartNoGo, 0)) {
    return false;
  }

  if (checkPlayers) {
    for (const player of state.players) {
      if (distancePointToRect(player.x, player.y, candidate) < player.radius + 8) {
        return false;
      }
    }
  }

  for (const station of state.stations) {
    if (station.id === ignoreId) continue;
    if (rectsOverlap(candidate, station, 10)) {
      return false;
    }
  }

  for (const prop of state.yardProps) {
    if (prop.id === ignoreId) continue;
    if (rectsOverlap(candidate, prop, 10)) {
      return false;
    }
  }

  return true;
}

export function moveYardItem(
  state: GameState,
  itemId: string,
  centerX: number,
  centerY: number,
  silent = false,
): boolean {
  const station = state.stations.find(
    (s) => s.id === itemId && MOVABLE_STATION_KINDS.has(s.kind),
  );
  if (station) {
    const nx = Math.round(
      clamp(centerX - station.w * 0.5, YARD_BOUNDS.minX, YARD_BOUNDS.maxX - station.w),
    );
    const ny = Math.round(
      clamp(centerY - station.h * 0.5, YARD_BOUNDS.minY, YARD_BOUNDS.maxY - station.h),
    );
    if (!isValidDecorPlacement(state, station.id, nx, ny, station.w, station.h)) {
      return false;
    }
    station.x = nx;
    station.y = ny;
    station.actionPulse = 1;
    repathMovingParties(state);
    if (!silent) {
      emitSound(state, 'place_decor');
      state.statusHint = `Moved ${station.label} to its new cozy spot!`;
    }
    for (let i = 0; i < 3; i += 1) {
      spawnParticle(
        state,
        'sparkle',
        nx + station.w * 0.5 + (i - 1) * 18,
        ny + station.h * 0.5,
        (i - 1) * 12,
        -24,
        0.75,
        8,
        PALETTE.gold,
      );
    }
    return true;
  }

  const prop = state.yardProps.find((p) => p.id === itemId);
  if (prop) {
    const nx = Math.round(
      clamp(centerX - prop.w * 0.5, YARD_BOUNDS.minX, YARD_BOUNDS.maxX - prop.w),
    );
    const ny = Math.round(
      clamp(centerY - prop.h * 0.5, YARD_BOUNDS.minY, YARD_BOUNDS.maxY - prop.h),
    );
    if (!isValidDecorPlacement(state, prop.id, nx, ny, prop.w, prop.h)) {
      return false;
    }
    prop.x = nx;
    prop.y = ny;
    repathMovingParties(state);
    if (!silent) {
      emitSound(state, 'place_decor');
      state.statusHint = `Placed ${prop.label} in the yard!`;
    }
    for (let i = 0; i < 3; i += 1) {
      spawnParticle(
        state,
        'sparkle',
        nx + prop.w * 0.5 + (i - 1) * 14,
        ny + prop.h * 0.5,
        (i - 1) * 10,
        -24,
        0.75,
        8,
        PALETTE.gold,
      );
    }
    return true;
  }

  return false;
}

export function buyUpgrade(state: GameState, upgradeId: UpgradeId): boolean {
  if (hasUpgrade(state, upgradeId)) {
    return false;
  }
  if (getUpgradeLockReason(state, upgradeId) !== null) {
    return false;
  }
  const def = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!def || state.coins < def.price) {
    return false;
  }

  state.coins -= def.price;
  state.purchasedUpgrades.push(upgradeId);

  if (upgradeId === 'extra_table') {
    ensureExtraTableStation(state);
    repathMovingParties(state);
  }
  if (
    upgradeId === 'faster_grinder' ||
    upgradeId === 'bigger_oven' ||
    upgradeId === 'extra_trays' ||
    upgradeId === 'nursery_expansion' ||
    upgradeId === 'rare_conservatory'
  ) {
    syncStationStockCapacities(state, false);
  }
  if (upgradeId === 'rare_conservatory') {
    const nursery = state.stations.find((s) => s.kind === 'nursery_stand');
    if (nursery) nursery.isActive = true;
  }
  if (upgradeId === 'busboy_helper' && !state.busboy) {
    state.busboy = createBusboy();
  }

  emitSound(state, 'purchase');
  state.statusHint = `Unlocked ${def.name}!`;
  for (let i = 0; i < 5; i += 1) {
    spawnParticle(
      state,
      'sparkle',
      WORLD_WIDTH * 0.5 + (i - 2) * 32,
      360,
      (i - 2) * 16,
      -30,
      1.0,
      9,
      PALETTE.gold,
    );
  }
  return true;
}

export function buyYardProp(state: GameState, kind: YardPropKind): YardProp | null {
  const def = YARD_PROP_CATALOG.find((p) => p.kind === kind);
  if (!def || state.coins < def.price) {
    return null;
  }

  // Curated perimeter & outer-patio spots that keep all central table aisles & southern entrance gate wide open!
  const candidateSpots: Vec2[] = [
    { x: 92, y: 164 },
    { x: 92, y: 266 },
    { x: 92, y: 382 },
    { x: 1134, y: 164 },
    { x: 1134, y: 274 },
    { x: 1134, y: 392 },
    { x: 82, y: 500 },
    { x: 1110, y: 498 },
    { x: 256, y: 616 },
    { x: 942, y: 614 },
    { x: 1068, y: 614 },
    { x: 82, y: 610 },
  ];

  const blocksCentralEntrance = (x: number, y: number, w: number, h: number): boolean =>
    x + w > 450 && x < 790 && y + h > 460;

  let chosen: Vec2 | null = null;
  for (const spot of candidateSpots) {
    if (isValidDecorPlacement(state, '', spot.x, spot.y, def.w, def.h)) {
      chosen = spot;
      break;
    }
  }
  if (!chosen) {
    // Pass 1: Scan perimeter & outer lawn first, keeping the central southern entrance corridor clear
    for (let y = YARD_BOUNDS.minY + 16; y <= YARD_BOUNDS.maxY - def.h - 8; y += 36) {
      for (let x = YARD_BOUNDS.minX + 12; x <= YARD_BOUNDS.maxX - def.w - 12; x += 36) {
        if (blocksCentralEntrance(x, y, def.w, def.h)) continue;
        if (isValidDecorPlacement(state, '', x, y, def.w, def.h)) {
          chosen = { x, y };
          break;
        }
      }
      if (chosen) break;
    }
  }
  if (!chosen) {
    for (let y = 440; y <= YARD_BOUNDS.maxY - def.h; y += 44) {
      for (let x = YARD_BOUNDS.minX + 12; x <= YARD_BOUNDS.maxX - def.w - 12; x += 48) {
        if (isValidDecorPlacement(state, '', x, y, def.w, def.h)) {
          chosen = { x, y };
          break;
        }
      }
      if (chosen) break;
    }
  }

  if (!chosen) {
    state.statusHint = 'Yard is wonderfully full! Try moving an item first.';
    return null;
  }

  state.coins -= def.price;
  const prop: YardProp = {
    id: `prop_${state.nextPropId++}`,
    kind: def.kind,
    label: def.name,
    x: chosen.x,
    y: chosen.y,
    w: def.w,
    h: def.h,
  };
  state.yardProps.push(prop);
  repathMovingParties(state);
  emitSound(state, 'purchase');
  state.statusHint = `Added ${def.name} to your yard! Click Decorate Yard to move it anywhere.`;
  spawnParticle(
    state,
    'sparkle',
    prop.x + prop.w * 0.5,
    prop.y + prop.h * 0.5,
    0,
    -26,
    0.9,
    9,
    PALETTE.gold,
  );
  return prop;
}

export function serializeSaveState(state: GameState): SaveDataV1 {
  const stationPositions: Record<string, Vec2> = {};
  for (const station of state.stations) {
    if (MOVABLE_STATION_KINDS.has(station.kind)) {
      stationPositions[station.id] = { x: station.x, y: station.y };
    }
  }
  return {
    version: 1,
    dayNumber: state.dayNumber,
    coins: state.coins,
    cozyHearts: state.cozyHearts,
    servedCount: state.servedCount,
    cozyStamps: state.cozyStamps,
    regulars: { ...state.regulars },
    settings: { ...state.settings },
    purchasedUpgrades: [...state.purchasedUpgrades],
    stationPositions,
    yardProps: state.yardProps.map((p) => ({ ...p })),
  };
}

export function createInitialState(
  overrides?: InitialStateOptions,
): GameState {
  const saved = overrides?.savedData ?? null;

  const settings: GameSettings = {
    dayDurationSeconds:
      overrides?.dayDurationSeconds ??
      saved?.settings.dayDurationSeconds ??
      DEFAULT_DAY_DURATION,
    muted: overrides?.muted ?? saved?.settings.muted ?? false,
    difficulty:
      overrides?.difficulty ?? saved?.settings.difficulty ?? 'cozy',
    cameraMode:
      overrides?.cameraMode ?? saved?.settings.cameraMode ?? 'first_person',
    splitLayout:
      overrides?.splitLayout ?? saved?.settings.splitLayout ?? 'vertical',
    hapticsEnabled:
      overrides?.hapticsEnabled ?? saved?.settings.hapticsEnabled ?? true,
  };

  const startMinutes =
    overrides?.startHour !== undefined
      ? clamp(overrides.startHour * 60, DAY_START_MINUTES, DAY_END_MINUTES)
      : DAY_START_MINUTES;

  const dayNumber = saved?.dayNumber ?? 1;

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
    displayStock: [],
    progress: 0,
    processDuration: 0,
    processingOutput: null,
    steamProgress: 0,
    steamDuration: 0,
    steamReady: false,
    isWashing: false,
    stock: 0,
    maxStock: 0,
    extraSlices: 0,
    actionPulse: 0,
    isActive: bp.defaultActive ?? false,
  }));

  const byId = new Map(stations.map((s) => [s.id, s]));
  const counter = byId.get('counter');
  if (counter) counter.item = { kind: 'espresso_cup', warm: true };
  const displayCase = byId.get('display_case');
  if (displayCase) {
    displayCase.displayStock.push(
      { kind: 'croissant', warm: true, warmTimer: WARM_PASTRY_DURATION },
      { kind: 'croissant', warm: true, warmTimer: WARM_PASTRY_DURATION },
      { kind: 'sourdough_loaf', warm: true, warmTimer: WARM_PASTRY_DURATION },
    );
  }

  const players: [PlayerState, PlayerState] = [
    {
      id: 1,
      name: 'Bari',
      x: 478,
      y: 256,
      radius: PLAYER_RADIUS,
      facingX: 0,
      facingY: 1,
      yaw: 0,
      pitch: -0.16,
      quickTurnTargetYaw: null,
      moving: false,
      walkCycle: 0,
      heldItem: null,
      highlightedStationId: null,
      highlightedDogId: null,
      highlightedSpillId: null,
      inputMode: 'keyboard',
      interactBounce: 0,
      apronColor: PALETTE.terracotta,
      accentColor: PALETTE.terracottaDark,
    },
    {
      id: 2,
      name: 'Milo',
      x: 796,
      y: 256,
      radius: PLAYER_RADIUS,
      facingX: 0,
      facingY: 1,
      yaw: 0,
      pitch: -0.16,
      quickTurnTargetYaw: null,
      moving: false,
      walkCycle: 0,
      heldItem: null,
      highlightedStationId: null,
      highlightedDogId: null,
      highlightedSpillId: null,
      inputMode: 'keyboard',
      interactBounce: 0,
      apronColor: PALETTE.sageTeal,
      accentColor: PALETTE.sageTealDark,
    },
  ];

  const season = getSeasonForDay(dayNumber);
  const garlandOnMin = season === 'winter' ? 16 * 60 + 30 : GARLAND_ON_MINUTES;

  const state: GameState = {
    timeElapsed: 0,
    dayNumber,
    season,
    isFestivalDay: isFestivalDayNumber(dayNumber),
    dailySpecial: getDailySpecialForDay(dayNumber),
    weather: getWeatherForDay(dayNumber),
    dailyContract: createDailyContractForDay(dayNumber),
    dayTimeMinutes: startMinutes,
    dayEnded: startMinutes >= DAY_END_MINUTES,
    garlandsOn: startMinutes >= garlandOnMin,
    decorMode: false,
    selectedDecorId: null,
    coins: saved?.coins ?? 0,
    cozyHearts: saved?.cozyHearts ?? 3,
    servedCount: saved?.servedCount ?? 0,
    cozyStamps: saved?.cozyStamps ?? 0,
    regulars: saved?.regulars ? { ...saved.regulars } : {},
    dailyCoins: 0,
    dailyWholesaleCost: 0,
    dailyStaffShare: 0,
    dailyHearts: 0,
    dailyServed: 0,
    serviceStreak: 0,
    dailyMedal: 'none',
    cleanTrays: TRAY_CAPACITY.base,
    maxTrays: TRAY_CAPACITY.base,
    isRushHour: isRushHourTime(startMinutes),
    cyclistWaveTriggered: startMinutes >= CYCLIST_WAVE_MINUTES,
    vipVisitedToday: startMinutes >= VIP_CRITIC_MINUTES,
    criticReview: null,
    spills: [],
    nextSpillId: 1,
    busboy: null,
    isOpen: startMinutes < DAY_END_MINUTES,
    settings,
    purchasedUpgrades: saved ? Array.from(new Set(saved.purchasedUpgrades)) : [],
    yardProps: [],
    nextPropId: 1,
    players,
    stations,
    customers: [],
    dogs: [],
    nextCustomerId: 1,
    nextTicketNumber: 1,
    nextDogId: 1,
    customerSpawnTimer: CUSTOMER_PACING.firstSpawnDelaySec,
    particles: [],
    nextParticleId: 1,
    statusHint: 'Welcome to Crumb & Cup! Walk near any station to see live key prompts.',
    pendingSounds: [],
  };

  if (hasUpgrade(state, 'extra_table')) {
    ensureExtraTableStation(state);
  }
  if (hasUpgrade(state, 'busboy_helper')) {
    state.busboy = createBusboy();
  }
  if (hasUpgrade(state, 'rare_conservatory')) {
    const nursery = state.stations.find((s) => s.kind === 'nursery_stand');
    if (nursery) nursery.isActive = true;
  }
  syncStationStockCapacities(state, true);
  if (saved?.stationPositions) {
    for (const station of state.stations) {
      if (!MOVABLE_STATION_KINDS.has(station.kind)) continue;
      const pos = saved.stationPositions[station.id];
      if (
        pos &&
        Number.isFinite(pos.x) &&
        Number.isFinite(pos.y) &&
        isValidDecorPlacement(state, station.id, pos.x, pos.y, station.w, station.h, false)
      ) {
        station.x = pos.x;
        station.y = pos.y;
      }
    }
  }
  if (saved?.yardProps) {
    let maxPropNum = 0;
    for (const prop of saved.yardProps) {
      const def = YARD_PROP_CATALOG.find((d) => d.kind === prop.kind);
      if (!def) continue;
      if (
        Number.isFinite(prop.x) &&
        Number.isFinite(prop.y) &&
        isValidDecorPlacement(state, prop.id, prop.x, prop.y, def.w, def.h, false)
      ) {
        state.yardProps.push({
          id: prop.id,
          kind: def.kind,
          label: def.name,
          x: prop.x,
          y: prop.y,
          w: def.w,
          h: def.h,
        });
        const parsedNum = Number(prop.id.replace('prop_', ''));
        if (Number.isFinite(parsedNum) && parsedNum > maxPropNum) {
          maxPropNum = parsedNum;
        }
      }
    }
    state.nextPropId = maxPropNum + 1;
  }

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
    const snap =
      settings.cameraMode === 'first_person'
        ? findFirstPersonTarget(player, state.stations)
        : findSmartSnapStation(player, state.stations);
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

export function setDifficulty(
  state: GameState,
  difficulty: GameDifficulty,
): void {
  state.settings.difficulty = difficulty;
}

export function setCameraMode(state: GameState, mode: CameraMode): void {
  state.settings.cameraMode = mode;
  // Sync yaw to current facing direction when entering First-Person so camera starts seamlessly
  if (mode === 'first_person') {
    for (const p of state.players) {
      p.yaw = Math.atan2(p.facingX, p.facingY);
      p.pitch = -0.16;
      p.quickTurnTargetYaw = null;
    }
  }
}

export function setSplitLayout(state: GameState, layout: SplitLayout): void {
  state.settings.splitLayout = layout;
}

export function setHapticsEnabled(state: GameState, enabled: boolean): void {
  state.settings.hapticsEnabled = enabled;
}

const FP_LOOK_YAW_SPEED = 2.55; // rad/sec for Right Stick / keyboard turn
const FP_LOOK_PITCH_SPEED = 1.65;
const FP_MOUSE_SENSITIVITY = 0.0024;
const FP_PITCH_MIN = -0.68;
const FP_PITCH_MAX = 0.48;

function stepPlayerMovement(
  player: PlayerState,
  input: PlayerInputFrame,
  stations: readonly StationState[],
  props: readonly YardProp[],
  spills: readonly SpillState[],
  cameraMode: CameraMode,
  dt: number,
): void {
  if (input.inputMode) {
    player.inputMode = input.inputMode;
  }

  const isFirstPerson = cameraMode === 'first_person';

  if (isFirstPerson) {
    // Smooth 180° Quick-Turn (B/LB/RB on gamepad, R / Comma on keyboard) to flip between Counter & Appliances!
    if (input.quickTurnPressed) {
      const baseYaw = player.quickTurnTargetYaw ?? player.yaw;
      player.quickTurnTargetYaw = baseYaw + Math.PI;
    }

    const lookX = input.lookX ?? 0;
    const lookY = input.lookY ?? 0;
    const mouseDx = input.mouseDeltaX ?? 0;
    const mouseDy = input.mouseDeltaY ?? 0;
    let yawChanged = false;

    if (Math.abs(lookX) > 0.001 || Math.abs(mouseDx) > 0.001) {
      player.quickTurnTargetYaw = null; // Manual look cancels auto-flip smoothly
      player.yaw -= lookX * FP_LOOK_YAW_SPEED * dt;
      player.yaw -= mouseDx * FP_MOUSE_SENSITIVITY;
      yawChanged = true;
    }

    if (player.quickTurnTargetYaw !== null) {
      const diff = player.quickTurnTargetYaw - player.yaw;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 12.5);
      player.yaw += step;
      yawChanged = true;
      if (Math.abs(player.quickTurnTargetYaw - player.yaw) < 0.01) {
        player.yaw = player.quickTurnTargetYaw;
        player.quickTurnTargetYaw = null;
      }
    }

    if (Math.abs(lookY) > 0.001 || Math.abs(mouseDy) > 0.001) {
      player.pitch = clamp(
        player.pitch - lookY * FP_LOOK_PITCH_SPEED * dt - mouseDy * FP_MOUSE_SENSITIVITY,
        FP_PITCH_MIN,
        FP_PITCH_MAX,
      );
    }

    if (yawChanged) {
      player.facingX = Math.sin(player.yaw);
      player.facingY = Math.cos(player.yaw);
    }
  }

  let mx = input.moveX;
  let my = input.moveY;
  const mag = Math.hypot(mx, my);

  if (mag > 0.01) {
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    const inSpill = spills.some(
      (sp) => Math.hypot(sp.x - player.x, sp.y - player.y) < sp.radius + 8,
    );
    const speed = inSpill ? PLAYER_SPEED * 0.74 : PLAYER_SPEED;

    if (isFirstPerson) {
      // Camera-relative movement: moveY = -1 is forward along (sin(yaw), cos(yaw)), moveX = +1 is right strafe (-cos(yaw), sin(yaw))
      const fwdX = Math.sin(player.yaw);
      const fwdY = Math.cos(player.yaw);
      const rightX = -Math.cos(player.yaw);
      const rightY = Math.sin(player.yaw);
      const forwardInput = -my;
      const worldVx = fwdX * forwardInput + rightX * mx;
      const worldVy = fwdY * forwardInput + rightY * mx;
      player.x += worldVx * speed * dt;
      player.y += worldVy * speed * dt;
      player.facingX = fwdX;
      player.facingY = fwdY;
    } else {
      player.x += mx * speed * dt;
      player.y += my * speed * dt;
      player.facingX = mx / Math.max(mag, 1);
      player.facingY = my / Math.max(mag, 1);
      const fMag = Math.hypot(player.facingX, player.facingY);
      if (fMag > 0.001) {
        player.facingX /= fMag;
        player.facingY /= fMag;
      }
      player.yaw = Math.atan2(player.facingX, player.facingY);
    }
    player.moving = true;
    player.walkCycle += dt * 10;
  } else {
    player.moving = false;
  }

  player.x = clamp(player.x, YARD_BOUNDS.minX + player.radius, YARD_BOUNDS.maxX - player.radius);
  player.y = clamp(player.y, YARD_BOUNDS.minY + player.radius, YARD_BOUNDS.maxY - player.radius);

  for (const station of stations) {
    if (station.solid) {
      resolveCircleRectCollision(player, station);
    }
  }
  for (const prop of props) {
    resolveCircleRectCollision(player, prop);
  }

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

  // 0. Advance 07:00–19:00 Day Clock
  if (!state.dayEnded) {
    const minutesPerSec = DAY_TOTAL_MINUTES / state.settings.dayDurationSeconds;
    state.dayTimeMinutes = Math.min(
      DAY_END_MINUTES,
      state.dayTimeMinutes + dt * minutesPerSec,
    );

    const garlandTriggerMin = state.season === 'winter' ? 16 * 60 + 30 : GARLAND_ON_MINUTES;
    if (!state.garlandsOn && state.dayTimeMinutes >= garlandTriggerMin) {
      state.garlandsOn = true;
      emitSound(state, 'garlands_on');
      state.statusHint =
        state.season === 'winter'
          ? 'Cozy winter twilight (16:30)! The yard string lights glowed on early!'
          : 'Golden hour (17:30)! The yard string lights glowed on!';
    }

    const nowRush = isRushHourTime(state.dayTimeMinutes);
    if (nowRush && !state.isRushHour) {
      emitSound(state, 'chime');
      state.statusHint =
        state.dayTimeMinutes < 12 * 60
          ? '⚡ Morning Coffee Rush (08:30–10:30)! Check your beans & trays!'
          : '⚡ Afternoon Family Rush (15:30–17:30)! Couples & families arriving!';
      // Busy rush occasionally creates a wipeable coffee spill
      spawnSpill(state);
    }
    state.isRushHour = nowRush;

    // Live Daily Event #1: Morning Cyclist Peloton at 08:35!
    if (
      state.isOpen &&
      !state.cyclistWaveTriggered &&
      state.dayTimeMinutes >= CYCLIST_WAVE_MINUTES
    ) {
      const c1 = spawnCustomer(state, 'iced_latte', 'table', false, null, 'couple', [
        'iced_latte',
        'croissant',
      ]);
      const c2 = spawnCustomer(state, 'espresso_cup', 'takeaway', false, 'avocado_toast', 'solo');
      if (c1 || c2) {
        state.cyclistWaveTriggered = true;
        emitSound(state, 'chime');
        state.statusHint = '🚴 Morning Cyclist Peloton arrived! Iced Lattes & Avo Toast!';
      }
    }

    // Live Daily Event #2: VIP Coffee Critic at 12:30!
    if (
      state.isOpen &&
      !state.vipVisitedToday &&
      state.dayTimeMinutes >= VIP_CRITIC_MINUTES
    ) {
      spawnVipCritic(state);
    }

    if (state.dayTimeMinutes >= DAY_END_MINUTES) {
      endDayNow(state);
    }
  }

  // 1. Move both players + gently cool held warm pastries
  const isFirstPerson = state.settings.cameraMode === 'first_person' && !state.decorMode;
  stepPlayerMovement(
    state.players[0],
    input.p1,
    state.stations,
    state.yardProps,
    state.spills,
    isFirstPerson ? 'first_person' : 'isometric',
    dt,
  );
  stepPlayerMovement(
    state.players[1],
    input.p2,
    state.stations,
    state.yardProps,
    state.spills,
    isFirstPerson ? 'first_person' : 'isometric',
    dt,
  );
  resolvePlayerSeparation(state.players[0], state.players[1], isFirstPerson);
  tickWarmth(state.players[0].heldItem, dt);
  tickWarmth(state.players[1].heldItem, dt);

  for (const player of state.players) {
    for (const station of state.stations) {
      if (station.solid) {
        resolveCircleRectCollision(player, station);
      }
    }
    for (const prop of state.yardProps) {
      resolveCircleRectCollision(player, prop);
    }
    player.x = clamp(player.x, YARD_BOUNDS.minX + player.radius, YARD_BOUNDS.maxX - player.radius);
    player.y = clamp(player.y, YARD_BOUNDS.minY + player.radius, YARD_BOUNDS.maxY - player.radius);
  }

  // 2. Smart Snap station & dog petting interactions (3-action model — paused cleanly once 19:00 dayEnded!)
  const inputs: [PlayerInputFrame, PlayerInputFrame] = [input.p1, input.p2];
  for (let i = 0; i < 2; i += 1) {
    if (state.dayEnded) break;
    const player = state.players[i];
    const pInput = inputs[i];
    const prevSnapId = player.highlightedStationId;
    const snapped = isFirstPerson
      ? findFirstPersonTarget(player, state.stations)
      : findSmartSnapStation(player, state.stations);
    const nearbyDog = findNearestDog(player, state.dogs);
    const nearbySpill = findNearestSpill(player, state.spills, isFirstPerson);
    player.highlightedStationId = snapped?.id ?? null;
    player.highlightedDogId = nearbyDog?.id ?? null;
    player.highlightedSpillId = nearbySpill?.id ?? null;

    const soundsStart = state.pendingSounds.length;

    if (snapped && snapped.id !== prevSnapId && player.moving) {
      emitSound(state, 'snap_tick', player.id);
    }

    if (pInput.pickupPressed) {
      if (snapped) {
        handlePickupOrDrop(state, player, snapped);
      } else if (nearbyDog && !player.heldItem) {
        petDog(state, player, nearbyDog);
      }
    }

    if (pInput.actionPressed) {
      if (nearbySpill && shouldPrioritizeSpill(player, snapped, nearbySpill)) {
        player.interactGesture = 'wipe';
        wipeSpill(state, player, nearbySpill);
      } else if (nearbyDog && (!snapped || snapped.kind === 'picnic_table')) {
        petDog(state, player, nearbyDog);
      } else if (snapped) {
        handlePrimaryAction(state, player, snapped);
      } else if (nearbyDog) {
        petDog(state, player, nearbyDog);
      }
    }

    if (pInput.secondaryActionPressed && snapped) {
      handleSecondaryAction(state, player, snapped);
    }

    // Tag player-local SFX with playerId for gentle Split-Screen stereo panning (-0.35 / +0.35)!
    for (let sIdx = soundsStart; sIdx < state.pendingSounds.length; sIdx += 1) {
      const ev = state.pendingSounds[sIdx];
      if (!ev.playerId && PLAYER_PAN_SOUNDS.has(ev.kind)) {
        ev.playerId = player.id;
      }
    }
  }

  // 3. Advance station crafting timers & pastry warmth
  stepStationProcesses(state, dt);

  // 4. Advance zero-stress counter customers, dog companions, and optional Busboy Helper
  stepCustomersAndDogs(state, dt);
  stepBusboy(state, dt);

  // 5. Ambient cozy particles (steam from espresso/wand/oven/warm cups/display, drifting leaves)
  if (currSecondBucket > prevSecondBucket) {
    const espresso = state.stations.find((s) => s.id === 'espresso');
    if (espresso && (isStationBusy(espresso) || isSteamWandBusy(espresso) || espresso.item)) {
      spawnParticle(
        state,
        'steam',
        espresso.x + espresso.w * (isSteamWandBusy(espresso) ? 0.78 : 0.45),
        espresso.y + 12,
        ((currSecondBucket % 3) - 1) * 5,
        -24,
        1.4,
        8,
        PALETTE.cream,
      );
    }

    const oven = state.stations.find((s) => s.id === 'stone_oven');
    if (oven && (isStationBusy(oven) || currSecondBucket % 2 === 0)) {
      spawnParticle(
        state,
        'steam',
        oven.x + oven.w * 0.5,
        oven.y + 6,
        4,
        -19,
        1.7,
        9,
        PALETTE.creamWarm,
      );
    }

    if (currSecondBucket % 2 === 0) {
      for (const station of state.stations) {
        if (isHotDrink(station.item)) {
          spawnParticle(
            state,
            'steam',
            station.x + station.w * 0.5,
            station.y + station.h * 0.5,
            0,
            -18,
            1.2,
            6.5,
            PALETTE.cream,
          );
        }
      }
      for (const player of state.players) {
        if (isHotDrink(player.heldItem)) {
          spawnParticle(
            state,
            'steam',
            player.x + player.facingX * 16,
            player.y + player.facingY * 14,
            0,
            -18,
            1.1,
            6,
            PALETTE.cream,
          );
        }
      }
      const display = state.stations.find((s) => s.id === 'display_case');
      if (display && display.displayStock.some((item) => item.warm)) {
        spawnParticle(
          state,
          'steam',
          display.x + display.w * 0.5,
          display.y + 12,
          0,
          -16,
          1.3,
          7,
          PALETTE.cream,
        );
      }
    }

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

  // 6. Update particles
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
