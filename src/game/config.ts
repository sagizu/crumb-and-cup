import type {
  DayDurationSeconds,
  DayPeriod,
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
 * Sprint 2 & 3 Cozy Recipe Timings & Economy (SPEC.md Sections 2, 3 & 4)
 * - Zero Stress: Customers NEVER have rage meters or walk out angry.
 * - No Burned Pastries: Pastries keep "fresh from the oven" warmth for 45s, then gently cool.
 */
export const PROCESS_TIMES = {
  grindBeans: 1.5,
  brewEspresso: 3.0,
  frothMilk: 3.0,
  shapeCroissantTray: 2.0,
  kneadSourdough: 2.2,
  bakeCroissants: 10.0,
  bakeSourdough: 12.0,
  washCup: 2.0,
} as const;

export const CROISSANT_BATCH_SIZE = 4;
export const DISPLAY_CASE_CAPACITY = 8;
export const WARM_PASTRY_DURATION = 45; // seconds fresh from the oven

export const MENU_PRICES: Record<MenuItemKind, number> = {
  espresso_cup: 12,
  latte_cup: 16,
  croissant: 14,
  sourdough_loaf: 24,
};

export const COZY_BONUSES = {
  /** Served within this window earns swift service tip + 1 Cozy Heart (slower service still earns full base price!) */
  swiftServiceWindowSec: 35,
  swiftTipCoins: 3,
  warmPastryTipCoins: 4,
  /** Customer enjoy time at a picnic table before leaving happily */
  tableEnjoyDurationSec: 7.5,
} as const;

/**
 * 4 Time-of-Day Customer Waves (SPEC.md §2):
 * - 07:00–11:00 Morning: joggers, dog owners, espresso, latte, warm croissants
 * - 11:00–15:00 Midday: relaxed pace, freelancers, sourdough loaves to take home
 * - 15:00–17:30 Afternoon: couples & families, lattes & sweet croissants
 * - 17:30–19:00 Sunset: community evening glow under string lights
 */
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
    spawnIntervalSec: 10.5,
    dogChance: 0.55,
    takeawayChance: 0.3,
    menuPool: ['espresso_cup', 'latte_cup', 'croissant', 'espresso_cup', 'croissant'],
  },
  midday: {
    period: 'midday',
    label: 'Midday',
    spawnIntervalSec: 13.0,
    dogChance: 0.35,
    takeawayChance: 0.5,
    menuPool: ['sourdough_loaf', 'latte_cup', 'espresso_cup', 'sourdough_loaf', 'croissant'],
  },
  afternoon: {
    period: 'afternoon',
    label: 'Afternoon',
    spawnIntervalSec: 11.5,
    dogChance: 0.45,
    takeawayChance: 0.3,
    menuPool: ['latte_cup', 'croissant', 'latte_cup', 'croissant', 'sourdough_loaf'],
  },
  sunset: {
    period: 'sunset',
    label: 'Golden Hour',
    spawnIntervalSec: 12.5,
    dogChance: 0.5,
    takeawayChance: 0.35,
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
  const clamped = Math.max(DAY_START_MINUTES, Math.min(DAY_END_MINUTES, Math.floor(dayTimeMinutes)));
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
  maxActiveCustomers: 5, // up to 3 queued at counter + seated guests at picnic tables
  walkSpeed: 118,
  dogSpeed: 148,
  spawnX: WORLD_WIDTH * 0.5,
  spawnY: WORLD_HEIGHT + 28,
} as const;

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
 * Unified Central Coffee Cart & Bakery Layout (SPEC.md Section 3):
 * - Single roomy caravan/cart centered in the north yard with open side entries & 100px central aisle:
 *   - Back-Left (Coffee): Bean Grinder, Espresso Machine, Milk Frother
 *   - Back-Right (Bakery & Wash): Dough Bench, Stone Pastry Oven, Wash Sink
 *   - Front Window (Yard-facing): Serving Counter (left) & Glass Pastry Display (right)
 * - Sunny Yard: Open/Closed A-Frame Sign, Herb & Flower Pots, 3 Picnic Tables, Dog Water Bowl
 */
export const INITIAL_STATIONS: readonly StationBlueprint[] = [
  // Unified Cart — Back-Left: Coffee Bar
  {
    id: 'grinder',
    kind: 'grinder',
    label: 'Bean Grinder',
    x: 318,
    y: 136,
    w: 94,
    h: 66,
    solid: true,
  },
  {
    id: 'espresso',
    kind: 'espresso',
    label: 'Espresso Machine',
    x: 420,
    y: 136,
    w: 112,
    h: 66,
    solid: true,
  },
  {
    id: 'frother',
    kind: 'frother',
    label: 'Milk Frother',
    x: 540,
    y: 136,
    w: 92,
    h: 66,
    solid: true,
  },

  // Unified Cart — Back-Right: Bakery & Sink
  {
    id: 'dough_bench',
    kind: 'dough_bench',
    label: 'Dough Bench',
    x: 650,
    y: 136,
    w: 112,
    h: 66,
    solid: true,
  },
  {
    id: 'stone_oven',
    kind: 'stone_oven',
    label: 'Stone Oven',
    x: 770,
    y: 130,
    w: 108,
    h: 74,
    solid: true,
    defaultActive: true,
  },
  {
    id: 'sink',
    kind: 'sink',
    label: 'Wash Sink',
    x: 886,
    y: 138,
    w: 84,
    h: 62,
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

  // Dog Water Bowl on the lawn (starts with welcoming fresh water; refillable anytime)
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
  croissant_tray_baked: 'Warm Croissant Tray (×4)',
  sourdough_dough: 'Sourdough Dough',
  espresso_cup: 'Espresso',
  latte_cup: 'Latte',
  croissant: 'Croissant',
  sourdough_loaf: 'Sourdough Loaf',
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
    id: 'faster_grinder',
    name: 'Precision Burr Grinder',
    icon: '⚙️',
    price: 45,
    description: 'Grinds beans 40% faster (0.9s) and speeds up Espresso extraction (2.4s).',
    category: 'equipment',
  },
  {
    id: 'bigger_oven',
    name: 'Artisan Double-Stone Oven',
    icon: '🔥',
    price: 65,
    description: 'Bakes faster, yields 6 Croissants per tray, and expands Pastry Display to 12.',
    category: 'equipment',
  },
  {
    id: 'extra_table',
    name: '4th Wooden Picnic Table',
    icon: '🪑',
    price: 75,
    description: 'Adds a 4th oak picnic table to the yard — freely movable in Decor Mode!',
    category: 'yard',
  },
  {
    id: 'umbrella_canopy',
    name: 'Cream Linen Umbrellas',
    icon: '⛱️',
    price: 55,
    description: 'Adds cozy shaded umbrellas to every picnic table (+1 bonus coin per seated guest).',
    category: 'yard',
  },
  {
    id: 'lush_planters',
    name: 'Botanical Herb Corner',
    icon: '🌿',
    price: 40,
    description: 'Adds blooming garden greenery and doubles daily Cozy Hearts from watering herbs.',
    category: 'yard',
  },
  {
    id: 'deluxe_dog_station',
    name: 'Cozy Pup Treat Corner',
    icon: '🐾',
    price: 35,
    description: 'Adds a dog cushion & treat jar by the water bowl (+2 Cozy Hearts from happy pups).',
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
    price: 20,
    w: 56,
    h: 56,
    description: 'A sunlit miniature olive tree in a warm terracotta planter.',
  },
  {
    kind: 'flower_barrel',
    name: 'Wildflower Oak Barrel',
    icon: '🌼',
    price: 25,
    w: 62,
    h: 62,
    description: 'Rustic oak half-barrel overflowing with cozy seasonal blooms.',
  },
  {
    kind: 'garden_bench',
    name: 'Oak Garden Bench',
    icon: '🪵',
    price: 30,
    w: 112,
    h: 52,
    description: 'A warm slatted wooden bench for guests waiting in the shade.',
  },
  {
    kind: 'lantern_post',
    name: 'Warm Lantern Post',
    icon: '🏮',
    price: 35,
    w: 44,
    h: 44,
    description: 'Timber garden lantern that glows warmly at 17:30 golden hour!',
  },
] as const;
