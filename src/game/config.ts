import type {
  DayDurationSeconds,
  ItemKind,
  MenuItemKind,
  StationKind,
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

export const DAY_DURATION_LABELS: Record<DayDurationSeconds, string> = {
  480: '8 min (Classic)',
  600: '10 min (Balanced)',
  720: '12 min (Long)',
};

export const PLAYER_SPEED = 245; // px per second
export const PLAYER_RADIUS = 20;
export const SMART_SNAP_RANGE = 56;
export const SMART_SNAP_LOOKAHEAD = 26;

/**
 * Sprint 2 Cozy Recipe Timings & Economy (SPEC.md Sections 3 & 4)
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
  tableEnjoyDurationSec: 6.5,
} as const;

export const CUSTOMER_PACING = {
  firstSpawnDelaySec: 2.5,
  spawnIntervalSec: 11.5,
  maxActiveCustomers: 4, // up to 3 seated tables + 1 takeaway at the counter
  walkSpeed: 112,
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
  croissant_tray_baked: 'Warm Croissant Tray (×4)',
  sourdough_dough: 'Sourdough Dough',
  espresso_cup: 'Espresso',
  latte_cup: 'Latte',
  croissant: 'Croissant',
  sourdough_loaf: 'Sourdough Loaf',
  empty_cup: 'Empty Cup',
};
