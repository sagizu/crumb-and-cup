import type {
  DayDurationSeconds,
  DayMedal,
  DayPeriod,
  GameDifficulty,
  ItemKind,
  MenuItemKind,
  StationKind,
  UpgradeId,
  Vec2,
  YardPropKind,
} from './types';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 760;

/** Outer cozy garden fence margins inside the world */
export const YARD_BOUNDS = {
  minX: 52,
  maxX: WORLD_WIDTH - 52,
  minY: 76,
  maxY: WORLD_HEIGHT - 52,
} as const;

export const DAY_DURATION_OPTIONS: readonly DayDurationSeconds[] = [480, 600, 720] as const;
export const DEFAULT_DAY_DURATION: DayDurationSeconds = 480;

export const DAY_START_MINUTES = 7 * 60; // 07:00 (420)
export const DAY_END_MINUTES = 19 * 60; // 19:00 (1140)
export const DAY_TOTAL_MINUTES = DAY_END_MINUTES - DAY_START_MINUTES; // 720 in-game minutes
export const GARLAND_ON_MINUTES = 17 * 60 + 30; // 17:30 (1050)

export const DAY_DURATION_LABELS: Record<DayDurationSeconds, string> = {
  480: '8 min (Classic)',
  600: '10 min (Balanced)',
  720: '12 min (Long)',
};

export const SETTINGS_STORAGE_KEY = 'crumb-and-cup:settings:v1';
export const SAVE_STORAGE_KEY = 'crumb-and-cup:save:v1';

export const PLAYER_SPEED = 245; // px per second
export const PLAYER_RADIUS = 20;
export const SMART_SNAP_RANGE = 56;
export const SMART_SNAP_LOOKAHEAD = 26;
export const DOG_PET_RANGE = 68;

/**
 * Cozy Recipe Timings & Economy (Overcooked clarity × Leafy Corner warmth):
 * - Zero Stress: No rage meters, no penalties, no burnt trash.
 * - Polite Departure: After 75s waiting unserved, guests smile politely & free the counter slot.
 */
export const PROCESS_TIMES = {
  grindBeans: 1.6,
  brewEspresso: 3.1,
  steamMilk: 2.6,
  shapeCroissantTray: 2.1,
  kneadSourdough: 2.3,
  bakeCroissants: 10.0,
  bakeSourdough: 12.0,
  washCup: 2.2,
} as const;

export const STATION_STOCK_CAPS = {
  grinderBase: 6,
  grinderUpgraded: 10,
  espressoMilkBase: 5,
  espressoMilkUpgraded: 9,
  doughFlourBase: 6,
  doughFlourUpgraded: 10,
} as const;

export const TRAY_CAPACITY = {
  base: 4,
  upgraded: 7,
} as const;

export const CROISSANT_BATCH_SIZE = 4;
export const DISPLAY_CASE_CAPACITY = 8;
export const WARM_PASTRY_DURATION = 45; // seconds fresh from the oven

/** Rebalanced realistic economy (~180–260 coins on a great Day 1, scaling up on busy multi-party days!) */
export const MENU_PRICES: Record<MenuItemKind, number> = {
  espresso_cup: 7,
  latte_cup: 10,
  croissant: 8,
  sourdough_loaf: 14,
};

const DAILY_SPECIAL_ROTATION: readonly MenuItemKind[] = [
  'croissant',
  'latte_cup',
  'sourdough_loaf',
  'espresso_cup',
];

export function getDailySpecialForDay(dayNumber: number): MenuItemKind {
  const idx = Math.max(0, dayNumber - 1) % DAILY_SPECIAL_ROTATION.length;
  return DAILY_SPECIAL_ROTATION[idx];
}

export const COZY_BONUSES = {
  /** Served within this window earns swift service tip + 1 Cozy Heart */
  swiftServiceWindowSec: 34,
  swiftTipCoins: 2,
  warmPastryTipCoins: 2,
  dailySpecialCoins: 2,
  comboTipCoins: 3,
  comboBonusHearts: 2,
  coupleTipCoins: 3,
  coupleBonusHearts: 1,
  familyTipCoins: 6,
  familyBonusHearts: 2,
  orderBoardTipCoins: 1,
  /** Generous base patience window before a solo guest politely waves goodbye (scales +18s per extra party item!) */
  politeLeaveSec: 70,
  extraItemPatienceSec: 18,
  /** Customer enjoy time at a picnic table (~28s so tables stay lively & dirty trays build steady flow) */
  tableEnjoyDurationSec: 28,
} as const;

export interface DailyGoalTargets {
  bronze: number;
  silver: number;
  gold: number;
  rewards: Record<Exclude<DayMedal, 'none'>, number>;
}

export function getDailyGoalTargets(
  dayNumber: number,
  difficulty: GameDifficulty,
): DailyGoalTargets {
  const dayBump = Math.min(8, Math.max(0, dayNumber - 1) * 2);
  const diffBump = difficulty === 'bustling' ? 3 : 0;
  return {
    bronze: 8 + dayBump + diffBump,
    silver: 13 + dayBump + diffBump,
    gold: 18 + dayBump + diffBump,
    rewards: {
      bronze: 15,
      silver: 30,
      gold: 55,
    },
  };
}

/** Morning Coffee Rush (08:30–10:30) and Afternoon Family Rush (15:30–17:30) */
export function isRushHourTime(dayTimeMinutes: number): boolean {
  const inMorningRush = dayTimeMinutes >= 8 * 60 + 30 && dayTimeMinutes < 10 * 60 + 30;
  const inAfternoonRush = dayTimeMinutes >= 15 * 60 + 30 && dayTimeMinutes < 17 * 60 + 30;
  return inMorningRush || inAfternoonRush;
}

export function getEffectiveSpawnInterval(
  dayTimeMinutes: number,
  dayNumber: number,
  difficulty: GameDifficulty,
): number {
  const base = DAY_WAVES[getDayPeriod(dayTimeMinutes)].spawnIntervalSec;
  const dayScale = Math.max(0.72, 1 - Math.max(0, dayNumber - 1) * 0.05);
  const rushScale = isRushHourTime(dayTimeMinutes) ? 0.72 : 1.0;
  const diffScale = difficulty === 'bustling' ? 0.78 : 1.0;
  return Math.max(4.4, base * dayScale * rushScale * diffScale);
}

export interface DayWaveConfig {
  period: DayPeriod;
  label: string;
  spawnIntervalSec: number;
  dogChance: number;
  takeawayChance: number;
  menuPool: readonly MenuItemKind[];
}

export const DAY_WAVES: Record<DayPeriod, DayWaveConfig> = {
  morning: {
    period: 'morning',
    label: 'Morning',
    spawnIntervalSec: 11.0,
    dogChance: 0.5,
    takeawayChance: 0.22,
    menuPool: ['espresso_cup', 'latte_cup', 'croissant', 'espresso_cup', 'croissant'],
  },
  midday: {
    period: 'midday',
    label: 'Midday',
    spawnIntervalSec: 13.0,
    dogChance: 0.4,
    takeawayChance: 0.2,
    menuPool: ['sourdough_loaf', 'latte_cup', 'espresso_cup', 'sourdough_loaf', 'croissant'],
  },
  afternoon: {
    period: 'afternoon',
    label: 'Afternoon',
    spawnIntervalSec: 11.5,
    dogChance: 0.48,
    takeawayChance: 0.14,
    menuPool: ['latte_cup', 'croissant', 'latte_cup', 'croissant', 'sourdough_loaf'],
  },
  sunset: {
    period: 'sunset',
    label: 'Golden Hour',
    spawnIntervalSec: 12.5,
    dogChance: 0.52,
    takeawayChance: 0.15,
    menuPool: ['latte_cup', 'croissant', 'espresso_cup', 'sourdough_loaf'],
  },
};

export function getDayPeriod(dayTimeMinutes: number): DayPeriod {
  if (dayTimeMinutes < 11 * 60) return 'morning';
  if (dayTimeMinutes < 15 * 60) return 'midday';
  if (dayTimeMinutes < GARLAND_ON_MINUTES) return 'afternoon';
  return 'sunset';
}

export function formatClockTime(dayTimeMinutes: number): string {
  const clamped = Math.max(
    DAY_START_MINUTES,
    Math.min(DAY_END_MINUTES, Math.floor(dayTimeMinutes)),
  );
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** 3 tidy queue spots along the front of the Serving Counter where ALL customers order */
export const COUNTER_QUEUE_SLOTS: readonly Vec2[] = [
  { x: 480, y: 394 },
  { x: 392, y: 398 },
  { x: 568, y: 398 },
] as const;

export const CUSTOMER_PACING = {
  firstSpawnDelaySec: 2.0,
  /** Up to 6 active parties (e.g. 3–4 seated around picnic tables + 2–3 ordering at counter) */
  maxActiveCustomers: 6,
  walkSpeed: 122,
  dogSpeed: 150,
  spawnX: WORLD_WIDTH * 0.5,
  spawnY: WORLD_HEIGHT + 28,
} as const;

export interface PicnicSeatSlot {
  x: number;
  y: number;
  facingX: number;
  facingY: number;
}

/**
 * 4 real wooden bench seats around any picnic table (2 on north bench facing south, 2 on south bench facing north).
 * Bench Z offset matches renderer.ts (`sd * 0.42`), so seated guests sit directly on the wooden benches!
 */
export function getPicnicTableSeats(table: {
  x: number;
  y: number;
  w: number;
  h: number;
}): [PicnicSeatSlot, PicnicSeatSlot, PicnicSeatSlot, PicnicSeatSlot] {
  const cx = table.x + table.w * 0.5;
  const cy = table.y + table.h * 0.5;
  const dx = table.w * 0.24;
  const dy = table.h * 0.43;
  return [
    { x: cx - dx, y: cy - dy, facingX: 0, facingY: 1 }, // Seat 0: North-Left
    { x: cx - dx, y: cy + dy, facingX: 0, facingY: -1 }, // Seat 1: South-Left (faces partner!)
    { x: cx + dx, y: cy - dy, facingX: 0, facingY: 1 }, // Seat 2: North-Right
    { x: cx + dx, y: cy + dy, facingX: 0, facingY: -1 }, // Seat 3: South-Right
  ];
}

export const CHILD_APPEARANCES = [
  { name: 'Liam', outfit: '#F0B65E', hair: '#5A3A28', skin: '#F6D5B8' },
  { name: 'Alma', outfit: '#E48996', hair: '#3B2820', skin: '#F4CEAE' },
  { name: 'Ori', outfit: '#79B4A9', hair: '#4A3123', skin: '#ECC4A0' },
  { name: 'Ella', outfit: '#B58ECC', hair: '#6A442E', skin: '#F7DDC4' },
] as const;

export const CUSTOMER_APPEARANCES = [
  { name: 'Noa', outfit: '#E0A458', hair: '#4A3123', skin: '#F6D3B4' },
  { name: 'Omer', outfit: '#6B8EAD', hair: '#2F2623', skin: '#EBC29E' },
  { name: 'Tamar', outfit: '#C97B84', hair: '#6A442E', skin: '#F8DEC4' },
  { name: 'Yael', outfit: '#7C9A6E', hair: '#3B2820', skin: '#DFB08A' },
  { name: 'Ido', outfit: '#9B7FA8', hair: '#563928', skin: '#F2CCA8' },
  { name: 'Maya', outfit: '#D8835B', hair: '#2D211B', skin: '#F6D7BA' },
] as const;

export const DOG_APPEARANCES = [
  { name: 'Biscuit', fur: '#E0B274', ear: '#B58044' },
  { name: 'Mochi', fur: '#F5EAD6', ear: '#C9B396' },
  { name: 'Maple', fur: '#C47D4E', ear: '#8A4F2B' },
  { name: 'Olive', fur: '#8E735B', ear: '#5C4634' },
] as const;

export const PALETTE = {
  grass: '#A8C3A0',
  grassLight: '#B6CFAF',
  grassDark: '#8FAD86',
  gravel: '#E6D8C3',
  gravelBorder: '#D2C0A4',
  oak: '#C99A6B',
  oakLight: '#DFB991',
  oakDark: '#A17449',
  cream: '#FAF3E8',
  creamWarm: '#F2E5D2',
  terracotta: '#D97B59',
  terracottaDark: '#B85E3E',
  espresso: '#3B2A22',
  espressoSoft: 'rgba(59, 42, 34, 0.22)',
  paper: '#FFFBF2',
  sageTeal: '#5E8C7A',
  sageTealDark: '#446B5C',
  gold: '#F2C166',
  goldGlow: 'rgba(242, 193, 102, 0.45)',
  water: '#7DB8C9',
  heart: '#E37A7A',
  leafLight: '#97B882',
  leafDark: '#6C8F5E',
  awningStripeA: '#D97B59',
  awningStripeB: '#FAF3E8',
} as const;

export interface StationBlueprint {
  id: string;
  kind: StationKind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  solid: boolean;
  defaultActive?: boolean;
}

/** Footprint of the unified central Crumb & Cup coffee cart & bakery caravan */
export const CART_BOUNDS = {
  x: 296,
  y: 120,
  w: 688,
  h: 248,
} as const;

/**
 * Unified Central Coffee Cart & Bakery Layout (Sprint 5 Merged Espresso & Steam Bar!):
 * - Back-Left (Coffee): Bean Grinder + Hero Merged Espresso & Steam Bar
 * - Back-Right (Bakery & Cleanup): Split Dough Bench, Stone Oven, Wash Sink, Compost Bin
 * - Front Window: Serving Counter (left) & Clear Glass Pastry Display (right)
 */
export const INITIAL_STATIONS: readonly StationBlueprint[] = [
  // Unified Cart — Back-Left: Coffee Bar
  {
    id: 'grinder',
    kind: 'grinder',
    label: 'Bean Grinder',
    x: 314,
    y: 136,
    w: 96,
    h: 66,
    solid: true,
  },
  {
    id: 'espresso',
    kind: 'espresso',
    label: 'Espresso & Steam Bar',
    x: 422,
    y: 132,
    w: 164,
    h: 70,
    solid: true,
  },

  // Unified Cart — Back-Right: Bakery, Sink & Compost
  {
    id: 'dough_bench',
    kind: 'dough_bench',
    label: 'Dough Bench',
    x: 600,
    y: 136,
    w: 126,
    h: 66,
    solid: true,
  },
  {
    id: 'stone_oven',
    kind: 'stone_oven',
    label: 'Stone Oven',
    x: 738,
    y: 130,
    w: 106,
    h: 74,
    solid: true,
    defaultActive: true,
  },
  {
    id: 'sink',
    kind: 'sink',
    label: 'Wash Sink',
    x: 856,
    y: 138,
    w: 64,
    h: 62,
    solid: true,
  },
  {
    id: 'compost',
    kind: 'compost',
    label: 'Compost Bin',
    x: 928,
    y: 142,
    w: 46,
    h: 56,
    solid: true,
  },

  // Unified Cart — Front Window facing the yard
  {
    id: 'counter',
    kind: 'counter',
    label: 'Serving Counter',
    x: 336,
    y: 306,
    w: 288,
    h: 52,
    solid: true,
  },
  {
    id: 'display_case',
    kind: 'display_case',
    label: 'Pastry Display',
    x: 656,
    y: 306,
    w: 288,
    h: 52,
    solid: true,
  },

  // Outside beside the cart
  {
    id: 'open_sign',
    kind: 'open_sign',
    label: 'Open / Closed Sign',
    x: 196,
    y: 300,
    w: 58,
    h: 50,
    solid: true,
    defaultActive: true,
  },
  {
    id: 'planter',
    kind: 'planter',
    label: 'Herb & Flower Pots',
    x: 1030,
    y: 274,
    w: 106,
    h: 78,
    solid: true,
    defaultActive: false,
  },

  // Wooden Pantry / Supply Crate right beside the cart's left entrance (beans, milk & flour restock!)
  {
    id: 'supply_crate',
    kind: 'supply_crate',
    label: 'Pantry Crate',
    x: 212,
    y: 168,
    w: 64,
    h: 64,
    solid: true,
  },
  // 3 Wooden Picnic Tables in the sunny yard
  {
    id: 'table_1',
    kind: 'picnic_table',
    label: 'Picnic Table 1',
    x: 186,
    y: 492,
    w: 164,
    h: 94,
    solid: true,
  },
  {
    id: 'table_2',
    kind: 'picnic_table',
    label: 'Picnic Table 2',
    x: 558,
    y: 524,
    w: 164,
    h: 94,
    solid: true,
  },
  {
    id: 'table_3',
    kind: 'picnic_table',
    label: 'Picnic Table 3',
    x: 930,
    y: 492,
    w: 164,
    h: 94,
    solid: true,
  },

  // Dog Water Bowl on the lawn
  {
    id: 'dog_bowl',
    kind: 'dog_bowl',
    label: 'Dog Water Bowl',
    x: 396,
    y: 632,
    w: 58,
    h: 48,
    solid: false,
    defaultActive: false,
  },
];

export const ITEM_LABELS: Record<ItemKind, string> = {
  ground_coffee: 'Ground Coffee',
  steamed_milk: 'Steamed Milk',
  croissant_tray_raw: 'Croissant Tray (Raw)',
  croissant_tray_baked: 'Warm Croissant Tray',
  sourdough_dough: 'Sourdough Dough',
  supply_basket: 'Pantry Basket',
  espresso_cup: 'Espresso',
  latte_cup: 'Latte',
  croissant: 'Croissant',
  sourdough_loaf: 'Sourdough Loaf',
  dirty_tray: 'Dirty Tray',
  empty_cup: 'Empty Cup',
};

/** Stations that players can freely move & arrange in Yard Decor Mode */
export const MOVABLE_STATION_KINDS: ReadonlySet<StationKind> = new Set<StationKind>([
  'picnic_table',
  'planter',
  'dog_bowl',
  'open_sign',
]);

export const EXTRA_PICNIC_TABLE_BLUEPRINT: StationBlueprint = {
  id: 'table_4',
  kind: 'picnic_table',
  label: 'Picnic Table 4',
  x: 752,
  y: 606,
  w: 164,
  h: 94,
  solid: true,
};

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  icon: string;
  price: number;
  description: string;
  category: 'equipment' | 'yard';
}

export const UPGRADE_CATALOG: readonly UpgradeDefinition[] = [
  {
    id: 'order_board',
    name: 'Digital Order Board',
    icon: '📟',
    price: 140,
    description:
      'Mounts an Overcooked-style live Order Ticket Rail & 3D cart screen highlighting held matches (+1 coin per order).',
    category: 'equipment',
  },
  {
    id: 'lush_planters',
    name: 'Botanical Herb Corner',
    icon: '🌿',
    price: 150,
    description: 'Adds blooming garden greenery and doubles daily Cozy Hearts from watering herbs.',
    category: 'yard',
  },
  {
    id: 'deluxe_dog_station',
    name: 'Cozy Pup Treat Corner',
    icon: '🐾',
    price: 160,
    description: 'Adds a dog cushion & treat jar by the water bowl (+2 Cozy Hearts from happy pups).',
    category: 'yard',
  },
  {
    id: 'faster_grinder',
    name: 'Precision Burr Grinder',
    icon: '⚙️',
    price: 190,
    description:
      'Grinds 40% faster, speeds Espresso brew, and expands Coffee Bean & Milk hoppers.',
    category: 'equipment',
  },
  {
    id: 'umbrella_canopy',
    name: 'Cream Linen Umbrellas',
    icon: '⛱️',
    price: 220,
    description: 'Adds cozy shaded umbrellas to every picnic table (+1 bonus coin per seated party).',
    category: 'yard',
  },
  {
    id: 'extra_trays',
    name: 'Extra Oak Trays Set',
    icon: '🍽️',
    price: 240,
    description: 'Expands your clean dine-in serving tray stack from 4 to 7 for busy Rush Hours!',
    category: 'equipment',
  },
  {
    id: 'bigger_oven',
    name: 'Artisan Double-Stone Oven',
    icon: '🔥',
    price: 320,
    description: 'Bakes faster, yields 6 Croissants per tray, expands Display to 12 & bigger flour bin.',
    category: 'equipment',
  },
  {
    id: 'extra_table',
    name: '4th Wooden Picnic Table',
    icon: '🪑',
    price: 360,
    description: 'Adds a 4th oak picnic table to the yard — freely movable in Decor Mode!',
    category: 'yard',
  },
  {
    id: 'busboy_helper',
    name: 'Hire Busboy Helper (Nadav)',
    icon: '🧹',
    price: 480,
    description:
      'Hires a cheerful yard helper who clears dirty trays from picnic tables and washes them at the Sink for you!',
    category: 'yard',
  },
] as const;

export interface YardPropDefinition {
  kind: YardPropKind;
  name: string;
  icon: string;
  price: number;
  w: number;
  h: number;
  description: string;
}

export const YARD_PROP_CATALOG: readonly YardPropDefinition[] = [
  {
    kind: 'olive_pot',
    name: 'Terracotta Olive Tree',
    icon: '🪴',
    price: 55,
    w: 56,
    h: 56,
    description: 'A sunlit miniature olive tree in a warm terracotta planter.',
  },
  {
    kind: 'flower_barrel',
    name: 'Wildflower Oak Barrel',
    icon: '🌼',
    price: 65,
    w: 62,
    h: 62,
    description: 'Rustic oak half-barrel overflowing with cozy seasonal blooms.',
  },
  {
    kind: 'garden_bench',
    name: 'Oak Garden Bench',
    icon: '🪵',
    price: 80,
    w: 112,
    h: 52,
    description: 'A warm slatted wooden bench for guests waiting in the shade.',
  },
  {
    kind: 'lantern_post',
    name: 'Warm Lantern Post',
    icon: '🏮',
    price: 95,
    w: 44,
    h: 44,
    description: 'Timber garden lantern that glows warmly at 17:30 golden hour!',
  },
] as const;
