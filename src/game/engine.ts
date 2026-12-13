import {
  CART_BOUNDS,
  COUNTER_QUEUE_SLOTS,
  COZY_BONUSES,
  CROISSANT_BATCH_SIZE,
  CUSTOMER_APPEARANCES,
  CUSTOMER_PACING,
  DAY_END_MINUTES,
  DAY_START_MINUTES,
  DAY_TOTAL_MINUTES,
  DAY_WAVES,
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
  SMART_SNAP_LOOKAHEAD,
  SMART_SNAP_RANGE,
  UPGRADE_CATALOG,
  WARM_PASTRY_DURATION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  YARD_BOUNDS,
  YARD_PROP_CATALOG,
  getDayPeriod,
} from './config';
import type {
  CustomerState,
  DayDurationSeconds,
  DogState,
  GameSettings,
  GameState,
  HeldItem,
  InitialStateOptions,
  InputSnapshot,
  ItemKind,
  MenuItemKind,
  ParticleKind,
  PlayerInputFrame,
  PlayerState,
  Rect,
  SaveDataV1,
  SoundEventKind,
  StationState,
  UpgradeId,
  Vec2,
  YardProp,
  YardPropKind,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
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
    kind === 'croissant' ||
    kind === 'sourdough_loaf'
  );
}

function isPastryItem(kind: ItemKind): boolean {
  return (
    kind === 'croissant' ||
    kind === 'sourdough_loaf' ||
    kind === 'croissant_tray_baked'
  );
}

function isHotDrink(item: HeldItem | null): boolean {
  return Boolean(
    item &&
      item.warm &&
      (item.kind === 'espresso_cup' || item.kind === 'latte_cup'),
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

function resolvePlayerSeparation(p1: PlayerState, p2: PlayerState): void {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const minDist = p1.radius + p2.radius - 4;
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

function isStationBusy(station: StationState): boolean {
  return station.processDuration > 0 && station.progress < 1;
}

function startStationProcess(
  station: StationState,
  duration: number,
  output: ItemKind | null,
  isWashing = false,
): void {
  station.progress = 0;
  station.processDuration = duration;
  station.processingOutput = output;
  station.isWashing = isWashing;
  station.actionPulse = 1;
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

function findNearestDog(player: PlayerState, dogs: readonly DogState[]): DogState | null {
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
  dog.petBounce = 1;
  const firstPet = !dog.petted;
  dog.petted = true;
  const heartBonus = hasUpgrade(state, 'deluxe_dog_station') ? 2 : 1;
  if (firstPet) {
    state.cozyHearts += heartBonus;
    state.dailyHearts += heartBonus;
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

/**
 * Find the longest-waiting customer at the front Serving Counter whose order matches `itemKind`.
 */
function findMatchingCounterCustomer(
  state: GameState,
  itemKind: MenuItemKind,
): CustomerState | null {
  let best: CustomerState | null = null;
  for (const customer of state.customers) {
    if (
      customer.phase === 'waiting_at_counter' &&
      customer.order === itemKind
    ) {
      if (!best || customer.waitTime > best.waitTime) {
        best = customer;
      }
    }
  }
  return best;
}

function serveCounterCustomer(
  state: GameState,
  player: PlayerState,
  counterStation: StationState,
  customer: CustomerState,
  deliveredItem: HeldItem,
): void {
  const basePrice = MENU_PRICES[customer.order];
  let tip = 0;
  let heartsEarned = 0;
  const bonusTags: string[] = [];

  if (customer.waitTime <= COZY_BONUSES.swiftServiceWindowSec) {
    tip += COZY_BONUSES.swiftTipCoins;
    heartsEarned += 1;
    bonusTags.push('Swift +3');
  }

  if (
    deliveredItem.warm &&
    (customer.order === 'croissant' || customer.order === 'sourdough_loaf')
  ) {
    tip += COZY_BONUSES.warmPastryTipCoins;
    heartsEarned += 1;
    bonusTags.push('Warm Oven +4');
  }

  // Dine-in customers carry their own order to a free picnic table; Takeaway customers stroll out happy!
  const freeTable =
    customer.seatKind === 'table' ? findFreePicnicTable(state) : null;
  if (freeTable && hasUpgrade(state, 'umbrella_canopy')) {
    tip += 1;
    bonusTags.push('Shade +1');
  }

  const totalCoins = basePrice + tip;
  state.coins += totalCoins;
  state.dailyCoins += totalCoins;
  state.cozyHearts += heartsEarned;
  state.dailyHearts += heartsEarned;
  state.servedCount += 1;
  state.dailyServed += 1;
  player.heldItem = null;
  counterStation.actionPulse = 1;

  // Release counter slot and put the served item visibly into the customer's hands!
  customer.counterSlot = null;
  customer.carriedItem = deliveredItem;
  customer.servedHappy = true;

  if (freeTable) {
    customer.tableStationId = freeTable.id;
    customer.phase = 'walking_to_table';
    customer.targetX = freeTable.x + freeTable.w * 0.5;
    customer.targetY = freeTable.y + freeTable.h + 14;
  } else {
    customer.tableStationId = null;
    customer.phase = 'leaving';
    customer.targetX = CUSTOMER_PACING.spawnX;
    customer.targetY = CUSTOMER_PACING.spawnY;
  }

  emitSound(state, 'serve');
  emitSound(state, 'coins');

  const bonusSuffix =
    bonusTags.length > 0 ? ` (${bonusTags.join(', ')})` : '';
  state.statusHint = `Served ${ITEM_LABELS[customer.order]} to ${customer.name}! +${totalCoins} coins${bonusSuffix}`;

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
  for (let i = 0; i < 4; i += 1) {
    spawnParticle(
      state,
      'sparkle',
      cx + (i - 1.5) * 14,
      cy - 10,
      (i - 1.5) * 16,
      -26 - (i % 2) * 10,
      0.9,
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
    return { kind: 'latte_cup', warm: true };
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

  if (isStationBusy(station)) {
    state.statusHint = `${station.label} is working...`;
    return;
  }

  // 1. ALL customers order & pick up at the Serving Counter!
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
    case 'grinder': {
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (!player.heldItem && !station.item) {
        const grindDur = hasUpgrade(state, 'faster_grinder')
          ? PROCESS_TIMES.grindBeans * 0.6
          : PROCESS_TIMES.grindBeans;
        startStationProcess(station, grindDur, 'ground_coffee');
        emitSound(state, 'grind');
        state.statusHint = `${player.name} is grinding fresh coffee beans...`;
        return;
      }
      state.statusHint = 'Grinder makes ground coffee when hands are free';
      return;
    }

    case 'espresso': {
      if (player.heldItem && station.item) {
        const latte = tryCombineLatte(player.heldItem, station.item);
        if (latte) {
          player.heldItem = latte;
          station.item = null;
          station.actionPulse = 1;
          emitSound(state, 'chime');
          state.statusHint = `${player.name} poured a creamy Latte!`;
          spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
          return;
        }
      }
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (player.heldItem?.kind === 'ground_coffee' && !station.item) {
        player.heldItem = null;
        const brewDur = hasUpgrade(state, 'faster_grinder')
          ? PROCESS_TIMES.brewEspresso * 0.8
          : PROCESS_TIMES.brewEspresso;
        startStationProcess(station, brewDur, 'espresso_cup');
        emitSound(state, 'brew');
        state.statusHint = `${player.name} started brewing Espresso (${brewDur.toFixed(1)}s)...`;
        return;
      }
      state.statusHint = 'Bring Ground Coffee from the Bean Grinder to brew Espresso';
      return;
    }

    case 'frother': {
      if (player.heldItem && station.item) {
        const latte = tryCombineLatte(player.heldItem, station.item);
        if (latte) {
          player.heldItem = latte;
          station.item = null;
          station.actionPulse = 1;
          emitSound(state, 'chime');
          state.statusHint = `${player.name} crafted a silky Latte!`;
          spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -24, 0.8, 8, PALETTE.gold);
          return;
        }
      }
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up Steamed Milk`;
        return;
      }
      if (!player.heldItem && !station.item) {
        startStationProcess(station, PROCESS_TIMES.frothMilk, 'steamed_milk');
        emitSound(state, 'froth');
        state.statusHint = `${player.name} is frothing warm milk (3s)...`;
        return;
      }
      state.statusHint = 'Froth milk first, then combine with Espresso for a Latte';
      return;
    }

    case 'dough_bench': {
      if (!player.heldItem && station.item) {
        player.heldItem = station.item;
        station.item = null;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        state.statusHint = `${player.name} picked up ${ITEM_LABELS[player.heldItem.kind]}`;
        return;
      }
      if (!player.heldItem && !station.item) {
        startStationProcess(station, PROCESS_TIMES.kneadSourdough, 'sourdough_dough');
        emitSound(state, 'action');
        state.statusHint = `${player.name} is kneading Sourdough Dough (press Action for Croissants)...`;
        return;
      }
      if (player.heldItem && !station.item) {
        station.item = player.heldItem;
        player.heldItem = null;
        station.actionPulse = 0.6;
        emitSound(state, 'drop');
        state.statusHint = `${player.name} placed ${ITEM_LABELS[station.item.kind]} on Dough Bench`;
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
        player.heldItem = null;
        const bakeDur = hasUpgrade(state, 'bigger_oven')
          ? 7.0
          : PROCESS_TIMES.bakeCroissants;
        startStationProcess(station, bakeDur, 'croissant_tray_baked');
        emitSound(state, 'drop');
        state.statusHint = `${player.name} slid a Croissant Tray into the Stone Oven (${bakeDur}s)...`;
        return;
      }
      if (!station.item && player.heldItem?.kind === 'sourdough_dough') {
        player.heldItem = null;
        const bakeDur = hasUpgrade(state, 'bigger_oven')
          ? 8.5
          : PROCESS_TIMES.bakeSourdough;
        startStationProcess(station, bakeDur, 'sourdough_loaf');
        emitSound(state, 'drop');
        state.statusHint = `${player.name} slid Sourdough Dough into the Stone Oven (${bakeDur}s)...`;
        return;
      }
      state.statusHint = 'Bring a Croissant Tray or Sourdough Dough from the Dough Bench';
      return;
    }

    case 'display_case': {
      const displayCap = hasUpgrade(state, 'bigger_oven')
        ? 12
        : DISPLAY_CASE_CAPACITY;
      const batchSize = hasUpgrade(state, 'bigger_oven')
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
        for (let i = 0; i < toAdd; i += 1) {
          station.displayStock.push({
            kind: 'croissant',
            warm: isWarm,
            warmTimer,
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
          player.heldItem.kind === 'sourdough_loaf')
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

      if (!player.heldItem && station.displayStock.length > 0) {
        const pastry = station.displayStock.shift()!;
        player.heldItem = pastry;
        station.actionPulse = 0.7;
        emitSound(state, 'pickup');
        const warmText = pastry.warm ? 'Warm ' : '';
        state.statusHint = `${player.name} took a ${warmText}${ITEM_LABELS[pastry.kind]}`;
        return;
      }

      state.statusHint = 'Bake Croissants or Sourdough in the Stone Oven to stock the Display';
      return;
    }

    case 'sink': {
      if (player.heldItem?.kind === 'empty_cup') {
        player.heldItem = null;
        startStationProcess(station, PROCESS_TIMES.washCup, null, true);
        emitSound(state, 'wash');
        state.statusHint = `${player.name} is washing a cup (2s)...`;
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
      state.statusHint = 'Bring used Empty Cups from picnic tables to wash them here';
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
          state.statusHint = `${player.name} combined Espresso + Steamed Milk into a Latte!`;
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

function handleStationAction(
  state: GameState,
  player: PlayerState,
  station: StationState,
): void {
  const center = getStationCenter(station);
  player.interactBounce = 1;

  if (isStationBusy(station)) {
    state.statusHint = `${station.label} is working...`;
    return;
  }

  switch (station.kind) {
    case 'grinder': {
      if (!station.item) {
        const grindDur = hasUpgrade(state, 'faster_grinder')
          ? PROCESS_TIMES.grindBeans * 0.6
          : PROCESS_TIMES.grindBeans;
        startStationProcess(station, grindDur, 'ground_coffee');
        emitSound(state, 'grind');
        state.statusHint = `${player.name} is grinding fresh coffee beans...`;
      } else {
        state.statusHint = 'Ground Coffee is ready — press Pickup to grab it!';
      }
      break;
    }

    case 'frother': {
      if (!station.item) {
        startStationProcess(station, PROCESS_TIMES.frothMilk, 'steamed_milk');
        emitSound(state, 'froth');
        state.statusHint = `${player.name} is frothing warm milk (3s)...`;
      } else {
        state.statusHint = 'Steamed Milk is ready — combine with Espresso for a Latte!';
      }
      break;
    }

    case 'dough_bench': {
      if (!station.item) {
        startStationProcess(
          station,
          PROCESS_TIMES.shapeCroissantTray,
          'croissant_tray_raw',
        );
        emitSound(state, 'action');
        state.statusHint = `${player.name} is shaping a Croissant Tray (×4)...`;
      } else if (station.item.kind === 'croissant_tray_raw') {
        station.item = { kind: 'sourdough_dough' };
        station.actionPulse = 0.8;
        emitSound(state, 'action');
        state.statusHint = `${player.name} reshaped dough into a Sourdough Loaf`;
      } else if (station.item.kind === 'sourdough_dough') {
        station.item = { kind: 'croissant_tray_raw' };
        station.actionPulse = 0.8;
        emitSound(state, 'action');
        state.statusHint = `${player.name} shaped dough into a Croissant Tray (×4)`;
      } else {
        state.statusHint = 'Press Pickup to grab the prepared dough';
      }
      break;
    }

    case 'display_case': {
      if (station.displayStock.length > 1) {
        const first = station.displayStock.shift()!;
        station.displayStock.push(first);
        station.actionPulse = 0.5;
        emitSound(state, 'action');
        const front = station.displayStock[0];
        state.statusHint = `Display front: ${front.warm ? 'Warm ' : ''}${ITEM_LABELS[front.kind]}`;
      }
      break;
    }

    case 'planter': {
      const firstWater = !station.isActive;
      station.isActive = true;
      station.actionPulse = 1;
      const heartBonus = hasUpgrade(state, 'lush_planters') ? 2 : 1;
      if (firstWater) {
        state.cozyHearts += heartBonus;
        state.dailyHearts += heartBonus;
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
      if (state.isOpen) {
        state.isOpen = false;
        station.isActive = false;
        station.actionPulse = 1;
        emitSound(state, 'sign_flip');
        state.statusHint =
          'Sign flipped to CLOSED — press Action again to wrap up Day early, or press Pickup to reopen';
        spawnParticle(state, 'sparkle', center.x, center.y - 16, 0, -22, 0.8, 7, PALETTE.gold);
      } else {
        endDayNow(state);
      }
      break;
    }

    default: {
      station.actionPulse = 0.6;
      emitSound(state, 'action');
      break;
    }
  }
}

export function endDayNow(state: GameState): void {
  if (state.dayEnded) return;
  state.dayEnded = true;
  state.isOpen = false;
  const sign = state.stations.find((s) => s.kind === 'open_sign');
  if (sign) sign.isActive = false;
  emitSound(state, 'celebration');
  state.statusHint = `Day ${state.dayNumber} wrapped up! Browse upgrades or decorate the yard with zero timer.`;
}

export function startNextDay(state: GameState): void {
  state.dayNumber += 1;
  state.dayTimeMinutes = DAY_START_MINUTES;
  state.dayEnded = false;
  state.decorMode = false;
  state.selectedDecorId = null;
  state.garlandsOn = false;
  state.isOpen = true;
  state.dailyCoins = 0;
  state.dailyHearts = 0;
  state.dailyServed = 0;
  state.customers = [];
  state.dogs = [];
  state.customerSpawnTimer = CUSTOMER_PACING.firstSpawnDelaySec;

  for (const station of state.stations) {
    station.progress = 0;
    station.processDuration = 0;
    station.processingOutput = null;
    station.isWashing = false;
    station.item = null;
    if (station.kind === 'planter' || station.kind === 'dog_bowl') {
      station.isActive = false;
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

  const counter = state.stations.find((s) => s.id === 'counter');
  if (counter) counter.item = { kind: 'espresso_cup', warm: true };

  state.players[0].heldItem = null;
  state.players[1].heldItem = null;
  state.statusHint = `Good morning! Day ${state.dayNumber} is now open at Crumb & Cup.`;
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

    if (station.processDuration <= 0) continue;

    station.progress = Math.min(1, station.progress + dt / station.processDuration);

    if (station.progress >= 1) {
      const center = getStationCenter(station);
      const output = station.processingOutput;
      const wasWashing = station.isWashing;

      station.progress = 0;
      station.processDuration = 0;
      station.processingOutput = null;
      station.isWashing = false;
      station.actionPulse = 1;

      if (wasWashing) {
        emitSound(state, 'chime');
        state.statusHint = 'Cup washed sparkling clean!';
        spawnParticle(state, 'sparkle', center.x, center.y - 14, 0, -22, 0.7, 7, PALETTE.water);
      } else if (output) {
        const isBaked = isPastryItem(output);
        station.item = {
          kind: output,
          warm: isBaked || output === 'espresso_cup' || output === 'steamed_milk',
          warmTimer: isBaked ? WARM_PASTRY_DURATION : undefined,
        };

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

export function spawnCustomer(
  state: GameState,
  forcedOrder?: MenuItemKind,
  forcedSeatKind?: 'table' | 'takeaway',
  forcedHasDog?: boolean,
): CustomerState | null {
  if (state.customers.length >= CUSTOMER_PACING.maxActiveCustomers) {
    return null;
  }

  // Find an open Counter Queue Slot — ALL guests order at the Serving Counter!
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
  const appearance = CUSTOMER_APPEARANCES[(id - 1) % CUSTOMER_APPEARANCES.length];
  const wave = DAY_WAVES[getDayPeriod(state.dayTimeMinutes)];
  const order = forcedOrder ?? wave.menuPool[(id - 1) % wave.menuPool.length];

  // Sourdough loaves are usually takeaway; otherwise decide by wave takeaway mix
  const wantsTakeaway =
    forcedSeatKind !== undefined
      ? forcedSeatKind === 'takeaway'
      : order === 'sourdough_loaf'
        ? true
        : ((id * 37) % 100) / 100 < wave.takeawayChance;

  const hasDog =
    forcedHasDog !== undefined
      ? forcedHasDog
      : ((id * 53 + 17) % 100) / 100 < wave.dogChance;

  const slotPos = COUNTER_QUEUE_SLOTS[openSlot];
  const startX = CUSTOMER_PACING.spawnX + ((id % 3) - 1) * 44;
  const startY = CUSTOMER_PACING.spawnY;

  const customer: CustomerState = {
    id,
    name: appearance.name,
    x: startX,
    y: startY,
    targetX: slotPos.x,
    targetY: slotPos.y,
    facingX: 0,
    facingY: -1,
    phase: 'walking_to_counter',
    seatKind: wantsTakeaway ? 'takeaway' : 'table',
    counterSlot: openSlot,
    tableStationId: null,
    order,
    carriedItem: null,
    waitTime: 0,
    enjoyTimer: 0,
    walkCycle: 0,
    outfitColor: appearance.outfit,
    hairColor: appearance.hair,
    skinColor: appearance.skin,
    servedHappy: false,
    hasDog,
  };

  state.customers.push(customer);

  if (hasDog) {
    const dogId = state.nextDogId++;
    const dogLook = DOG_APPEARANCES[(dogId - 1) % DOG_APPEARANCES.length];
    state.dogs.push({
      id: dogId,
      ownerId: customer.id,
      name: dogLook.name,
      x: startX + 34,
      y: startY + 14,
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
  const wave = DAY_WAVES[getDayPeriod(state.dayTimeMinutes)];

  if (state.isOpen && !state.dayEnded) {
    state.customerSpawnTimer -= dt;
    if (state.customerSpawnTimer <= 0) {
      spawnCustomer(state);
      state.customerSpawnTimer = wave.spawnIntervalSec;
    }
  }

  const customerById = new Map<number, CustomerState>();

  for (let i = state.customers.length - 1; i >= 0; i -= 1) {
    const c = state.customers[i];
    tickWarmth(c.carriedItem, dt);

    if (
      c.phase === 'walking_to_counter' ||
      c.phase === 'walking_to_table' ||
      c.phase === 'leaving'
    ) {
      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 6) {
        c.x = c.targetX;
        c.y = c.targetY;
        if (c.phase === 'walking_to_counter') {
          c.phase = 'waiting_at_counter';
          c.facingX = 0;
          c.facingY = -1; // face the Serving Counter window
        } else if (c.phase === 'walking_to_table') {
          c.phase = 'enjoying';
          c.enjoyTimer = COZY_BONUSES.tableEnjoyDurationSec;
          c.facingX = 0;
          c.facingY = -1;
          const table = state.stations.find((s) => s.id === c.tableStationId);
          if (table && c.carriedItem) {
            table.item = c.carriedItem;
            c.carriedItem = null;
          }
        } else {
          state.customers.splice(i, 1);
          continue;
        }
      } else {
        const step = Math.min(dist, CUSTOMER_PACING.walkSpeed * dt);
        c.facingX = dx / dist;
        c.facingY = dy / dist;
        c.x += c.facingX * step;
        c.y += c.facingY * step;
        c.walkCycle += dt * 8.5;
      }
      customerById.set(c.id, c);
      continue;
    }

    if (c.phase === 'waiting_at_counter') {
      // Zero-stress: waitTime is ONLY for optional swift-service tip bonus!
      c.waitTime += dt;
      customerById.set(c.id, c);
      continue;
    }

    if (c.phase === 'enjoying') {
      c.enjoyTimer -= dt;
      if (c.enjoyTimer <= 0) {
        const table = state.stations.find((s) => s.id === c.tableStationId);
        if (table) {
          if (c.order === 'espresso_cup' || c.order === 'latte_cup') {
            table.item = { kind: 'empty_cup' };
          } else {
            table.item = null;
          }
        }
        c.tableStationId = null;
        c.phase = 'leaving';
        c.targetX = CUSTOMER_PACING.spawnX;
        c.targetY = CUSTOMER_PACING.spawnY;
      }
      customerById.set(c.id, c);
    }
  }

  // Update Dog Companions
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

    // Decide where the dog trots: to the filled water bowl for a quick happy sip, or beside their owner
    let targetX = owner.x + 36;
    let targetY = owner.y + 18;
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
    }

    const dx = targetX - dog.x;
    const dy = targetY - dog.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 6) {
      const step = Math.min(dist, CUSTOMER_PACING.dogSpeed * dt);
      dog.facingX = dx / dist;
      dog.facingY = dy / dist;
      dog.x += dog.facingX * step;
      dog.y += dog.facingY * step;
      dog.walkCycle += dt * 11;
    } else if (headingToBowl && dogBowl) {
      dog.drankWater = true;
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
    isWashing: false,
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

  // Keep the unified coffee cart + generous side entrances + front counter queue clear!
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

  // Prevent soft-locking either player inside placed furniture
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
): boolean {
  const station = state.stations.find(
    (s) => s.id === itemId && MOVABLE_STATION_KINDS.has(s.kind),
  );
  if (station) {
    const nx = Math.round(clamp(centerX - station.w * 0.5, YARD_BOUNDS.minX, YARD_BOUNDS.maxX - station.w));
    const ny = Math.round(clamp(centerY - station.h * 0.5, YARD_BOUNDS.minY, YARD_BOUNDS.maxY - station.h));
    if (!isValidDecorPlacement(state, station.id, nx, ny, station.w, station.h)) {
      return false;
    }
    station.x = nx;
    station.y = ny;
    station.actionPulse = 1;
    emitSound(state, 'place_decor');
    state.statusHint = `Moved ${station.label} to its new cozy spot!`;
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
    const nx = Math.round(clamp(centerX - prop.w * 0.5, YARD_BOUNDS.minX, YARD_BOUNDS.maxX - prop.w));
    const ny = Math.round(clamp(centerY - prop.h * 0.5, YARD_BOUNDS.minY, YARD_BOUNDS.maxY - prop.h));
    if (!isValidDecorPlacement(state, prop.id, nx, ny, prop.w, prop.h)) {
      return false;
    }
    prop.x = nx;
    prop.y = ny;
    emitSound(state, 'place_decor');
    state.statusHint = `Placed ${prop.label} in the yard!`;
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
  const def = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!def || state.coins < def.price) {
    return false;
  }

  state.coins -= def.price;
  state.purchasedUpgrades.push(upgradeId);

  if (upgradeId === 'extra_table') {
    ensureExtraTableStation(state);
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

  // Find a pleasant open spot in the sunny yard
  const candidateSpots: Vec2[] = [
    { x: 108, y: 400 },
    { x: 1080, y: 400 },
    { x: 420, y: 500 },
    { x: 800, y: 500 },
    { x: 160, y: 630 },
    { x: 1040, y: 630 },
    { x: 560, y: 640 },
    { x: 740, y: 640 },
  ];

  let chosen: Vec2 | null = null;
  for (const spot of candidateSpots) {
    if (isValidDecorPlacement(state, '', spot.x, spot.y, def.w, def.h)) {
      chosen = spot;
      break;
    }
  }
  if (!chosen) {
    // Fallback grid scan in southern yard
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
  };

  const startMinutes =
    overrides?.startHour !== undefined
      ? clamp(overrides.startHour * 60, DAY_START_MINUTES, DAY_END_MINUTES)
      : DAY_START_MINUTES;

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
    isWashing: false,
    actionPulse: 0,
    isActive: bp.defaultActive ?? false,
  }));

  // Seed cozy starter items so players can serve right away while crafting more!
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
      moving: false,
      walkCycle: 0,
      heldItem: null,
      highlightedStationId: null,
      highlightedDogId: null,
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
      moving: false,
      walkCycle: 0,
      heldItem: null,
      highlightedStationId: null,
      highlightedDogId: null,
      interactBounce: 0,
      apronColor: PALETTE.sageTeal,
      accentColor: PALETTE.sageTealDark,
    },
  ];

  const state: GameState = {
    timeElapsed: 0,
    dayNumber: saved?.dayNumber ?? 1,
    dayTimeMinutes: startMinutes,
    dayEnded: startMinutes >= DAY_END_MINUTES,
    garlandsOn: startMinutes >= GARLAND_ON_MINUTES,
    decorMode: false,
    selectedDecorId: null,
    coins: saved?.coins ?? 0,
    cozyHearts: saved?.cozyHearts ?? 3,
    servedCount: saved?.servedCount ?? 0,
    dailyCoins: 0,
    dailyHearts: 0,
    dailyServed: 0,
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
    nextDogId: 1,
    customerSpawnTimer: CUSTOMER_PACING.firstSpawnDelaySec,
    particles: [],
    nextParticleId: 1,
    statusHint: 'Welcome to Crumb & Cup! Press ? anytime for recipes & controls.',
    pendingSounds: [],
  };

  // Hydrate extra picnic table, validated saved movable station coordinates & validated yard props
  if (hasUpgrade(state, 'extra_table')) {
    ensureExtraTableStation(state);
  }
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

  // Seed gentle drifting leaves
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
  props: readonly YardProp[],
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

  // 0. Advance 07:00–19:00 Day Clock (freezes cleanly once dayEnded)
  if (!state.dayEnded) {
    const minutesPerSec = DAY_TOTAL_MINUTES / state.settings.dayDurationSeconds;
    state.dayTimeMinutes = Math.min(
      DAY_END_MINUTES,
      state.dayTimeMinutes + dt * minutesPerSec,
    );

    if (!state.garlandsOn && state.dayTimeMinutes >= GARLAND_ON_MINUTES) {
      state.garlandsOn = true;
      emitSound(state, 'garlands_on');
      state.statusHint = 'Golden hour (17:30)! The yard string lights glowed on!';
    }

    if (state.dayTimeMinutes >= DAY_END_MINUTES) {
      endDayNow(state);
    }
  }

  // 1. Move both players + gently cool held warm pastries
  stepPlayerMovement(state.players[0], input.p1, state.stations, state.yardProps, dt);
  stepPlayerMovement(state.players[1], input.p2, state.stations, state.yardProps, dt);
  resolvePlayerSeparation(state.players[0], state.players[1]);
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

  // 2. Smart Snap station & dog petting interactions
  const inputs: [PlayerInputFrame, PlayerInputFrame] = [input.p1, input.p2];
  for (let i = 0; i < 2; i += 1) {
    const player = state.players[i];
    const pInput = inputs[i];
    const snapped = findSmartSnapStation(player, state.stations);
    const nearbyDog = findNearestDog(player, state.dogs);
    player.highlightedStationId = snapped?.id ?? null;
    player.highlightedDogId = nearbyDog?.id ?? null;

    if (pInput.pickupPressed) {
      if (snapped) {
        // Reopen Open/Closed sign cleanly with Pickup when closed
        if (snapped.kind === 'open_sign' && !state.isOpen && !state.dayEnded) {
          state.isOpen = true;
          snapped.isActive = true;
          snapped.actionPulse = 1;
          emitSound(state, 'sign_flip');
          state.statusHint = 'Sign flipped back to OPEN — welcome back!';
        } else {
          handlePickupOrDrop(state, player, snapped);
        }
      } else if (nearbyDog && !player.heldItem) {
        petDog(state, player, nearbyDog);
      }
    }

    if (pInput.actionPressed) {
      if (nearbyDog && (!snapped || snapped.kind === 'picnic_table')) {
        petDog(state, player, nearbyDog);
      } else if (snapped) {
        handleStationAction(state, player, snapped);
      } else if (nearbyDog) {
        petDog(state, player, nearbyDog);
      }
    }
  }

  // 3. Advance station crafting timers & pastry warmth
  stepStationProcesses(state, dt);

  // 4. Advance zero-stress counter customers & dog companions
  stepCustomersAndDogs(state, dt);

  // 5. Ambient cozy particles (steam from espresso/oven/warm cups/display, drifting leaves)
  if (currSecondBucket > prevSecondBucket) {
    const espresso = state.stations.find((s) => s.id === 'espresso');
    if (espresso && (isStationBusy(espresso) || espresso.item)) {
      spawnParticle(
        state,
        'steam',
        espresso.x + espresso.w * 0.5,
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

    // Gentle rising steam above hot coffee cups on counters/tables or held by players!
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
