import type {
  DayDurationSeconds,
  DayMedal,
  DayPeriod,
  DayWeather,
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

export const DAY_DURATION_OPTIONS: readonly DayDurationSeconds[] = [210, 300, 480] as const;
export const DEFAULT_DAY_DURATION: DayDurationSeconds = 210;

export const DAY_START_MINUTES = 7 * 60; // 07:00 (420)
export const DAY_END_MINUTES = 19 * 60; // 19:00 (1140)
export const DAY_TOTAL_MINUTES = DAY_END_MINUTES - DAY_START_MINUTES; // 720 in-game minutes
export const GARLAND_ON_MINUTES = 17 * 60 + 30; // 17:30 (1050)
export const CYCLIST_WAVE_MINUTES = 8 * 60 + 35; // 08:35 Morning Cyclist Peloton (staggered 5m after 08:30 Rush chime)!
export const VIP_CRITIC_MINUTES = 12 * 60 + 30; // 12:30 VIP Coffee Critic Visit!

export const DAY_DURATION_LABELS: Record<DayDurationSeconds, string> = {
  210: '3.5 min (Snappy)',
  300: '5 min (Balanced)',
  480: '8 min (Long Cozy)',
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
  grindBeans: 1.5,
  brewEspresso: 3.0,
  steamMilk: 2.5,
  icedLatte: 1.7,
  whiskMatcha: 2.3,
  shapeCroissantTray: 2.0,
  kneadSourdough: 2.2,
  sliceAvoToast: 2.4,
  bakeCroissants: 9.5,
  bakeSourdough: 11.0,
  washCup: 2.2,
  wrapPlant: 1.8,
} as const;

/** Active Barista & Chef Sweet Spot mastery window (0.68..0.96) — pull early for ★ Artisan Perfect! */
export const SWEET_SPOT = {
  min: 0.68,
  max: 0.96,
  bonusCoins: 3,
  /** Balanced per-pastry bonus on multi-item Croissant batches (4–6 per tray) so economy spans a full week! */
  batchBonusCoins: 1,
  bonusHearts: 1,
} as const;

export const STATION_STOCK_CAPS = {
  grinderBase: 6,
  grinderUpgraded: 10,
  espressoMilkBase: 5,
  espressoMilkUpgraded: 9,
  doughFlourBase: 6,
  doughFlourUpgraded: 10,
  coldBarBase: 6,
  coldBarUpgraded: 10,
  nurseryBase: 4,
  nurseryUpgraded: 8,
} as const;

export const TRAY_CAPACITY = {
  base: 4,
  upgraded: 7,
} as const;

export const CROISSANT_BATCH_SIZE = 4;
export const DISPLAY_CASE_CAPACITY = 8;
export const WARM_PASTRY_DURATION = 45; // seconds fresh from the oven

/** Rebalanced 10-item artisan menu prices (coffee, bakery & botanical nursery) */
export const MENU_PRICES: Record<MenuItemKind, number> = {
  espresso_cup: 7,
  latte_cup: 10,
  caramel_latte: 13,
  iced_latte: 11,
  iced_matcha: 12,
  croissant: 8,
  sourdough_loaf: 14,
  avocado_toast: 13,
  potted_monstera: 16,
  potted_fern: 14,
};

const DAILY_SPECIAL_ROTATION: readonly MenuItemKind[] = [
  'croissant',
  'iced_latte',
  'potted_monstera',
  'caramel_latte',
  'avocado_toast',
  'iced_matcha',
  'potted_fern',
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
  mistedPlantTipCoins: 2,
  nurseryUpgradeTipCoins: 3,
  artisanSyrupTipCoins: 3,
  espressoMasteryTipCoins: 2,
  gardenGazeboTipCoins: 3,
  weatherMatchTipCoins: 2,
  dailySpecialCoins: 2,
  comboTipCoins: 3,
  comboBonusHearts: 2,
  coupleTipCoins: 3,
  coupleBonusHearts: 1,
  familyTipCoins: 6,
  familyBonusHearts: 2,
  vipTipCoins: 25,
  vipBonusHearts: 4,
  spillCleanCoins: 3,
  orderBoardTipCoins: 2,
  /** Generous base patience window before a solo guest politely waves goodbye (scales +18s per extra party item!) */
  politeLeaveSec: 70,
  extraItemPatienceSec: 18,
  /** Customer enjoy time at a picnic table (~26s so tables stay lively & dirty trays build steady flow) */
  tableEnjoyDurationSec: 26,
} as const;

export interface CafeReputationTier {
  stars: 1 | 2 | 3 | 4 | 5;
  title: string;
  minHearts: number;
  nextHearts: number | null;
  tipBonus: number;
  maxCustomers: number;
}

/** Cozy Hearts (♥) drive your Café's 1★ → 5★ Reputation, increasing party tips & courtyard capacity! */
export const REPUTATION_TIERS: readonly CafeReputationTier[] = [
  { stars: 1, title: 'Neighborhood Cart', minHearts: 0, nextHearts: 45, tipBonus: 0, maxCustomers: 6 },
  { stars: 2, title: 'Sunlit Patio', minHearts: 45, nextHearts: 135, tipBonus: 1, maxCustomers: 7 },
  { stars: 3, title: 'Botanical Bistro', minHearts: 135, nextHearts: 270, tipBonus: 2, maxCustomers: 7 },
  { stars: 4, title: 'Garden Landmark', minHearts: 270, nextHearts: 450, tipBonus: 3, maxCustomers: 8 },
  { stars: 5, title: 'Five-Star Oasis', minHearts: 450, nextHearts: null, tipBonus: 4, maxCustomers: 8 },
] as const;

export function getReputationForHearts(cozyHearts: number): CafeReputationTier {
  let current = REPUTATION_TIERS[0];
  for (const tier of REPUTATION_TIERS) {
    if (cozyHearts >= tier.minHearts) {
      current = tier;
    }
  }
  return current;
}

export interface DayWeatherMeta {
  kind: DayWeather;
  icon: string;
  label: string;
  shortTag: string;
  bonusNote: string;
  favoredItems: readonly MenuItemKind[];
}

export const DAY_WEATHER_META: Record<DayWeather, DayWeatherMeta> = {
  sunny: {
    kind: 'sunny',
    icon: '☀️',
    label: 'Sunlit Garden',
    shortTag: 'Sunny',
    bonusNote: 'Balanced sunny garden orders all day.',
    favoredItems: [],
  },
  breezy_market: {
    kind: 'breezy_market',
    icon: '🌿',
    label: 'Botanical Market Day',
    shortTag: 'Market Day',
    bonusNote: '+2c bonus on Iced Drinks & Botanical Nursery plants!',
    favoredItems: ['iced_latte', 'iced_matcha', 'potted_monstera', 'potted_fern'],
  },
  cozy_drizzle: {
    kind: 'cozy_drizzle',
    icon: '🌦️',
    label: 'Cozy Drizzle',
    shortTag: 'Cozy Rain',
    bonusNote: '+2c warmth bonus on Hot Coffees & Fresh Bakery!',
    favoredItems: ['espresso_cup', 'latte_cup', 'caramel_latte', 'croissant', 'sourdough_loaf'],
  },
};

export function getWeatherForDay(dayNumber: number): DayWeather {
  const mod = Math.max(0, dayNumber - 1) % 3;
  if (mod === 1) return 'breezy_market';
  if (mod === 2) return 'cozy_drizzle';
  return 'sunny';
}

export interface DailyGoalTargets {
  bronze: number;
  silver: number;
  gold: number;
  rewards: Record<Exclude<DayMedal, 'none'>, number>;
}

export function getDailyGoalTargets(
  dayNumber: number,
  difficulty: GameDifficulty,
  dayDurationSeconds: DayDurationSeconds = DEFAULT_DAY_DURATION,
): DailyGoalTargets {
  const dayBump = Math.min(6, Math.max(0, dayNumber - 1) * 2);
  const diffBump = difficulty === 'bustling' ? 2 : 0;
  const durScale =
    dayDurationSeconds >= 480 ? 1.85 : dayDurationSeconds >= 300 ? 1.32 : 1.0;
  return {
    bronze: Math.round((6 + dayBump + diffBump) * durScale),
    silver: Math.round((10 + dayBump + diffBump) * durScale),
    gold: Math.round((14 + dayBump + diffBump) * durScale),
    rewards: {
      bronze: 15,
      silver: 25,
      gold: 45,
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
    spawnIntervalSec: 9.5,
    dogChance: 0.48,
    takeawayChance: 0.2,
    menuPool: [
      'espresso_cup',
      'caramel_latte',
      'iced_latte',
      'croissant',
      'latte_cup',
      'avocado_toast',
      'potted_fern',
    ],
  },
  midday: {
    period: 'midday',
    label: 'Midday',
    spawnIntervalSec: 10.5,
    dogChance: 0.38,
    takeawayChance: 0.18,
    menuPool: [
      'iced_matcha',
      'avocado_toast',
      'caramel_latte',
      'iced_latte',
      'sourdough_loaf',
      'potted_monstera',
      'croissant',
    ],
  },
  afternoon: {
    period: 'afternoon',
    label: 'Afternoon',
    spawnIntervalSec: 9.5,
    dogChance: 0.48,
    takeawayChance: 0.12,
    menuPool: [
      'iced_latte',
      'iced_matcha',
      'caramel_latte',
      'croissant',
      'potted_monstera',
      'potted_fern',
      'avocado_toast',
      'latte_cup',
    ],
  },
  sunset: {
    period: 'sunset',
    label: 'Golden Hour',
    spawnIntervalSec: 10.5,
    dogChance: 0.52,
    takeawayChance: 0.14,
    menuPool: [
      'latte_cup',
      'caramel_latte',
      'croissant',
      'potted_fern',
      'espresso_cup',
      'avocado_toast',
      'sourdough_loaf',
    ],
  },
};

export const VIP_CRITIC_PROFILES = [
  { name: 'Critic Dana', outfit: '#6E2E3B', hair: '#2B1F1B', skin: '#F4CEAE' },
  { name: 'Chef Avi', outfit: '#3E4E5E', hair: '#4A3A31', skin: '#EBC29E' },
] as const;

export const CRITIC_REVIEWS = [
  '"★★★★★ — Velvety microfoam, crispy sourdough avocado toast, and warm garden charm!"',
  '"★★★★★ — Best Iced Matcha in the neighborhood. Unmatched sunlit courtyard atmosphere!"',
  '"★★★★★ — Flaky golden croissants and attentive 2-barista teamwork. A true gem!"',
] as const;

/** Candidate spots on the wooden cart aisle & stone patio where occasional coffee spills can appear */
export const SPILL_SPOTS: readonly Vec2[] = [
  { x: 520, y: 258 },
  { x: 740, y: 258 },
  { x: 540, y: 446 },
  { x: 760, y: 432 },
] as const;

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
  { x: 538, y: 394 },
  { x: 446, y: 398 },
  { x: 630, y: 398 },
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

  // Unified Cart — Front Row: Cold & Matcha Bar, Serving Counter, Glass Display & Brunch Cutting Board!
  {
    id: 'cold_bar',
    kind: 'cold_bar',
    label: 'Cold & Matcha Bar',
    x: 306,
    y: 304,
    w: 100,
    h: 54,
    solid: true,
  },
  {
    id: 'counter',
    kind: 'counter',
    label: 'Serving Counter',
    x: 416,
    y: 306,
    w: 244,
    h: 52,
    solid: true,
  },
  {
    id: 'display_case',
    kind: 'display_case',
    label: 'Pastry Display',
    x: 672,
    y: 306,
    w: 186,
    h: 52,
    solid: true,
  },
  {
    id: 'prep_board',
    kind: 'prep_board',
    label: 'Brunch Cutting Board',
    x: 868,
    y: 306,
    w: 106,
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
    id: 'nursery_stand',
    kind: 'nursery_stand',
    label: 'Botanical Nursery',
    x: 1048,
    y: 132,
    w: 92,
    h: 72,
    solid: true,
    defaultActive: false,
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
  // 3 Wooden Picnic Tables in the sunny yard (spaced cleanly so Table 4 has >=48px clearance on all 4 sides!)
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
    x: 524,
    y: 506,
    w: 164,
    h: 94,
    solid: true,
  },
  {
    id: 'table_3',
    kind: 'picnic_table',
    label: 'Picnic Table 3',
    x: 954,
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
  ice_cup: 'Chilled Ice Cup',
  croissant_tray_raw: 'Croissant Tray (Raw)',
  croissant_tray_baked: 'Warm Croissant Tray',
  sourdough_dough: 'Sourdough Dough',
  supply_basket: 'Pantry Basket',
  espresso_cup: 'Espresso',
  latte_cup: 'Latte',
  caramel_latte: 'Caramel Latte',
  iced_latte: 'Iced Latte',
  iced_matcha: 'Iced Matcha',
  croissant: 'Croissant',
  sourdough_loaf: 'Sourdough Loaf',
  avocado_toast: 'Avocado Toast',
  potted_monstera: 'Potted Monstera',
  potted_fern: 'Potted Fern',
  dirty_tray: 'Dirty Tray',
  empty_cup: 'Empty Cup',
};

/** Stations that players can freely move & arrange in Yard Decor Mode */
export const MOVABLE_STATION_KINDS: ReadonlySet<StationKind> = new Set<StationKind>([
  'picnic_table',
  'nursery_stand',
  'planter',
  'dog_bowl',
  'open_sign',
]);

export const EXTRA_PICNIC_TABLE_BLUEPRINT: StationBlueprint = {
  id: 'table_4',
  kind: 'picnic_table',
  label: 'Picnic Table 4',
  x: 742,
  y: 558,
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
    price: 160,
    description:
      'Upgrades the live Order Ticket Rail with P1/P2 color-coded held match tags, 3D cart screen & +2c per order!',
    category: 'equipment',
  },
  {
    id: 'lush_planters',
    name: 'Botanical Herb Corner',
    icon: '🌿',
    price: 190,
    description:
      'Adds blooming garden greenery and doubles daily Cozy Hearts from watering herbs (faster 5★ Reputation!).',
    category: 'yard',
  },
  {
    id: 'deluxe_dog_station',
    name: 'Cozy Pup Treat Corner',
    icon: '🐾',
    price: 210,
    description:
      'Adds a dog cushion & treat jar by the water bowl (+2 Cozy Hearts from happy pups toward 5★ Reputation!).',
    category: 'yard',
  },
  {
    id: 'artisan_syrups',
    name: 'House-Made Syrup Bar',
    icon: '🍮',
    price: 240,
    description:
      'Stocks small-batch organic vanilla & salted caramel syrups (+3 bonus coins & +1♥ per Caramel Latte!).',
    category: 'equipment',
  },
  {
    id: 'faster_grinder',
    name: 'Precision Burr Grinder',
    icon: '⚙️',
    price: 280,
    description:
      'Grinds 40% faster, speeds Espresso brew, and expands Coffee Bean & Milk hoppers.',
    category: 'equipment',
  },
  {
    id: 'umbrella_canopy',
    name: 'Cream Linen Umbrellas',
    icon: '⛱️',
    price: 310,
    description: 'Adds cozy shaded umbrellas to every picnic table (+1 bonus coin per seated party).',
    category: 'yard',
  },
  {
    id: 'extra_trays',
    name: 'Extra Oak Trays Set',
    icon: '🍽️',
    price: 340,
    description: 'Expands your clean dine-in serving tray stack from 4 to 7 for busy Rush Hours!',
    category: 'equipment',
  },
  {
    id: 'nursery_expansion',
    name: 'Boutique Plant Nursery+',
    icon: '🪴',
    price: 380,
    description:
      'Doubles Nursery shelf capacity (4 → 8) and adds gold-twine boutique wrap (+3 bonus coins per plant sold!).',
    category: 'yard',
  },
  {
    id: 'bigger_oven',
    name: 'Artisan Double-Stone Oven',
    icon: '🔥',
    price: 440,
    description: 'Bakes faster, yields 6 Croissants per tray, expands Display to 12 & bigger flour bin.',
    category: 'equipment',
  },
  {
    id: 'extra_table',
    name: '4th Wooden Picnic Table',
    icon: '🪑',
    price: 480,
    description: 'Adds a 4th oak picnic table to the yard — freely movable in Decor Mode!',
    category: 'yard',
  },
  {
    id: 'espresso_mastery',
    name: 'Dual-Boiler Espresso Pro',
    icon: '☕',
    price: 560,
    description:
      'Tier-2 barista upgrade: steams milk 30% faster and adds +2c craft bonus to every Espresso, Latte & Caramel Latte!',
    category: 'equipment',
  },
  {
    id: 'busboy_helper',
    name: 'Hire Busboy Helper (Nadav)',
    icon: '🧹',
    price: 620,
    description:
      'Hires a cheerful yard helper who clears the oldest dirty trays across all tables and chains washes at the Sink!',
    category: 'yard',
  },
  {
    id: 'garden_gazebo',
    name: 'Botanical Courtyard Pavilion',
    icon: '🏡',
    price: 740,
    description:
      'Tier-2 prestige upgrade: elevates your garden into a destination café (+3c & +1♥ on every seated dine-in party!).',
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
