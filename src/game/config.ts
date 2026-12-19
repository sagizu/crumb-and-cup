import type {
  DailyContractState,
  DayDurationSeconds,
  DayMedal,
  DayPeriod,
  DayWeather,
  GameDifficulty,
  ItemKind,
  MenuItemKind,
  SeasonKind,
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
  bonusCoins: 2,
  /** Balanced per-pastry bonus on multi-item Croissant batches (4–8 per tray) for a 10+ hour campaign! */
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
  nurseryConservatory: 12,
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
  swiftTipCoins: 1,
  warmPastryTipCoins: 2,
  mistedPlantTipCoins: 2,
  nurseryUpgradeTipCoins: 2,
  artisanSyrupTipCoins: 2,
  espressoMasteryTipCoins: 2,
  gardenGazeboTipCoins: 2,
  roasteryTipCoins: 3,
  deckOvenTipCoins: 2,
  conservatoryTipCoins: 4,
  coldBrewTipCoins: 3,
  patioHeatersTipCoins: 2,
  greenhouseTipCoins: 5,
  grandPavilionTipCoins: 5,
  weatherMatchTipCoins: 2,
  dailySpecialCoins: 2,
  comboTipCoins: 2,
  comboBonusHearts: 2,
  coupleTipCoins: 2,
  coupleBonusHearts: 1,
  familyTipCoins: 4,
  familyBonusHearts: 2,
  vipTipCoins: 20,
  vipBonusHearts: 4,
  spillCleanCoins: 2,
  orderBoardTipCoins: 1,
  /** Cozy wholesale restock share deducted cleanly at End-of-Day (leaves 85% pure profit — zero bankruptcy!) */
  wholesaleShareRate: 0.15,
  /** Friendly staff tip-share once Busboy Nadav is hired */
  staffShareRate: 0.08,
  /** Generous base patience window before a solo guest politely waves goodbye (scales +18s per extra party item!) */
  politeLeaveSec: 70,
  extraItemPatienceSec: 18,
  /** Customer enjoy time at a picnic table (~26s so tables stay lively & dirty trays build steady flow) */
  tableEnjoyDurationSec: 26,
} as const;

export interface CafeReputationTier {
  stars: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  title: string;
  minHearts: number;
  nextHearts: number | null;
  /** Clean Tip Multiplier (e.g. 0.15 = +15% on served orders!) + flat prestige bonus */
  tipMultiplier: number;
  tipBonus: number;
  maxCustomers: number;
}

/** 10-Rank Cozy Hearts Reputation (1★ → 10★, 0 → 19,500 ♥) pacing a full 10+ hour 4-season co-op campaign! */
export const REPUTATION_TIERS: readonly CafeReputationTier[] = [
  { stars: 1, title: 'Neighborhood Cart', minHearts: 0, nextHearts: 260, tipMultiplier: 0, tipBonus: 0, maxCustomers: 6 },
  { stars: 2, title: 'Morning Corner', minHearts: 260, nextHearts: 720, tipMultiplier: 0.05, tipBonus: 1, maxCustomers: 6 },
  { stars: 3, title: 'Sunlit Patio', minHearts: 720, nextHearts: 1500, tipMultiplier: 0.1, tipBonus: 1, maxCustomers: 7 },
  { stars: 4, title: 'Garden Café', minHearts: 1500, nextHearts: 2700, tipMultiplier: 0.15, tipBonus: 2, maxCustomers: 7 },
  { stars: 5, title: 'Botanical Bistro', minHearts: 2700, nextHearts: 4500, tipMultiplier: 0.2, tipBonus: 2, maxCustomers: 8 },
  { stars: 6, title: 'Artisan Roastery', minHearts: 4500, nextHearts: 7000, tipMultiplier: 0.25, tipBonus: 3, maxCustomers: 8 },
  { stars: 7, title: 'Courtyard Landmark', minHearts: 7000, nextHearts: 10500, tipMultiplier: 0.32, tipBonus: 3, maxCustomers: 9 },
  { stars: 8, title: 'Regional Gem', minHearts: 10500, nextHearts: 14800, tipMultiplier: 0.38, tipBonus: 4, maxCustomers: 9 },
  { stars: 9, title: 'Master Conservatory', minHearts: 14800, nextHearts: 19500, tipMultiplier: 0.44, tipBonus: 4, maxCustomers: 10 },
  { stars: 10, title: 'Grand Botanical Oasis', minHearts: 19500, nextHearts: null, tipMultiplier: 0.5, tipBonus: 5, maxCustomers: 10 },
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

export const DAYS_PER_SEASON = 21;

export interface SeasonMeta {
  kind: SeasonKind;
  icon: string;
  label: string;
  festivalName: string;
  favoredItems: readonly MenuItemKind[];
}

export const SEASON_META: Record<SeasonKind, SeasonMeta> = {
  spring: {
    kind: 'spring',
    icon: '🌸',
    label: 'Spring',
    festivalName: 'Spring Blossom Pop-Up',
    favoredItems: ['potted_monstera', 'potted_fern', 'croissant', 'latte_cup'],
  },
  summer: {
    kind: 'summer',
    icon: '☀️',
    label: 'Summer',
    festivalName: 'Summer Solstice Market',
    favoredItems: ['iced_latte', 'iced_matcha', 'potted_monstera', 'avocado_toast'],
  },
  autumn: {
    kind: 'autumn',
    icon: '🍂',
    label: 'Autumn',
    festivalName: 'Harvest Bake-Off Festival',
    favoredItems: ['caramel_latte', 'sourdough_loaf', 'croissant', 'latte_cup'],
  },
  winter: {
    kind: 'winter',
    icon: '❄️',
    label: 'Winter',
    festivalName: 'Winter Lights Gala',
    favoredItems: ['espresso_cup', 'latte_cup', 'caramel_latte', 'sourdough_loaf'],
  },
};

export function getSeasonForDay(dayNumber: number): SeasonKind {
  const seasonIdx = Math.floor(Math.max(0, dayNumber - 1) / DAYS_PER_SEASON) % 4;
  return (['spring', 'summer', 'autumn', 'winter'] as const)[seasonIdx];
}

export function getYearForDay(dayNumber: number): number {
  return Math.floor(Math.max(0, dayNumber - 1) / (DAYS_PER_SEASON * 4)) + 1;
}

export function getDayOfSeason(dayNumber: number): number {
  return (Math.max(0, dayNumber - 1) % DAYS_PER_SEASON) + 1;
}

export function isFestivalDayNumber(dayNumber: number): boolean {
  return dayNumber >= DAYS_PER_SEASON && dayNumber % DAYS_PER_SEASON === 0;
}

export function getRegularFriendshipLevel(serves: number): 1 | 2 | 3 | 4 | 5 {
  if (serves >= 24) return 5;
  if (serves >= 14) return 4;
  if (serves >= 7) return 3;
  if (serves >= 3) return 2;
  return 1;
}

export function createDailyContractForDay(dayNumber: number): DailyContractState {
  const templates: readonly Omit<DailyContractState, 'progress' | 'completed'>[] = [
    { kind: 'perfect_crafts', title: 'Serve 5 ★ Perfect orders', target: 5, rewardCoins: 55, rewardStamps: 1 },
    { kind: 'nursery_sales', title: 'Sell 3 Potted Nursery Plants', target: 3, rewardCoins: 50, rewardStamps: 1 },
    { kind: 'hot_drinks', title: 'Serve 6 Hot Coffees & Lattes', target: 6, rewardCoins: 45, rewardStamps: 1 },
    { kind: 'bakery_treats', title: 'Serve 5 Warm Bakery & Brunch Treats', target: 5, rewardCoins: 50, rewardStamps: 1 },
    { kind: 'cozy_care', title: 'Spread Cozy Care (Mist, Water, Pet or Wipe ×3)', target: 3, rewardCoins: 40, rewardStamps: 1 },
  ];
  const base = templates[Math.max(0, dayNumber - 1) % templates.length];
  const scaleBump = Math.min(4, Math.floor(Math.max(0, dayNumber - 1) / 14));
  return {
    ...base,
    target: base.target + scaleBump,
    rewardCoins: base.rewardCoins + scaleBump * 15,
    progress: 0,
    completed: false,
  };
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
  const dayBump = Math.min(12, Math.floor(Math.max(0, dayNumber - 1) * 0.65));
  const diffBump = difficulty === 'bustling' ? 2 : 0;
  const durScale =
    dayDurationSeconds >= 480 ? 1.85 : dayDurationSeconds >= 300 ? 1.32 : 1.0;
  return {
    bronze: Math.round((6 + dayBump + diffBump) * durScale),
    silver: Math.round((10 + dayBump + diffBump) * durScale),
    gold: Math.round((14 + dayBump + diffBump) * durScale),
    rewards: {
      bronze: 10,
      silver: 15,
      gold: 25,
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
  { name: 'Daniel', outfit: '#5D7B82', hair: '#3B2A20', skin: '#F0C7A4' },
  { name: 'Shir', outfit: '#B57B5E', hair: '#2A1D18', skin: '#F5D6BA' },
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
  tier: 1 | 2 | 3 | 4;
  requires?: UpgradeId;
  minStars?: number;
  description: string;
  category: 'equipment' | 'yard';
}

/** 22-Upgrade 4-Tier Progression Tree (~124,000c total) paced across a full 10+ hour 4-season co-op year! */
export const UPGRADE_CATALOG: readonly UpgradeDefinition[] = [
  // --- TIER 1: Starter Cart Essentials (Days 1–16) ---
  {
    id: 'order_board',
    name: 'Digital Order Board',
    icon: '📟',
    price: 380,
    tier: 1,
    description:
      'Upgrades the live Order Ticket Rail with P1/P2 color-coded held match tags, 3D cart screen & +1c per order.',
    category: 'equipment',
  },
  {
    id: 'lush_planters',
    name: 'Botanical Herb Corner',
    icon: '🌿',
    price: 540,
    tier: 1,
    description:
      'Adds blooming garden greenery and doubles daily Cozy Hearts from watering herbs toward 10★ Reputation!',
    category: 'yard',
  },
  {
    id: 'deluxe_dog_station',
    name: 'Cozy Pup Treat Corner',
    icon: '🐾',
    price: 680,
    tier: 1,
    description:
      'Adds a dog cushion & treat jar by the water bowl (+2 Cozy Hearts from happy pups toward 10★ Reputation!).',
    category: 'yard',
  },
  {
    id: 'artisan_syrups',
    name: 'House-Made Syrup Bar',
    icon: '🍮',
    price: 880,
    tier: 1,
    description:
      'Stocks small-batch organic vanilla & salted caramel syrups (+2c & +1♥ per Caramel Latte!).',
    category: 'equipment',
  },
  {
    id: 'faster_grinder',
    name: 'Precision Burr Grinder',
    icon: '⚙️',
    price: 1050,
    tier: 1,
    description:
      'Grinds 40% faster, speeds Espresso brew, and expands Coffee Bean & Milk hoppers.',
    category: 'equipment',
  },
  {
    id: 'umbrella_canopy',
    name: 'Cream Linen Umbrellas',
    icon: '⛱️',
    price: 1250,
    tier: 1,
    description: 'Adds cozy shaded umbrellas to every picnic table (+1 bonus coin per seated party).',
    category: 'yard',
  },
  {
    id: 'extra_trays',
    name: 'Extra Oak Trays Set',
    icon: '🍽️',
    price: 1400,
    tier: 1,
    description: 'Expands your clean dine-in serving tray stack from 4 to 7 for busy Rush Hours!',
    category: 'equipment',
  },
  {
    id: 'nursery_expansion',
    name: 'Boutique Plant Nursery+',
    icon: '🪴',
    price: 1600,
    tier: 1,
    description:
      'Doubles Nursery shelf capacity (4 → 8) and adds gold-twine boutique wrap (+2c per plant sold!).',
    category: 'yard',
  },

  // --- TIER 2: Growing Patio & Staff (Days 17–40) ---
  {
    id: 'bigger_oven',
    name: 'Artisan Double-Stone Oven',
    icon: '🔥',
    price: 2300,
    tier: 2,
    description: 'Bakes faster, yields 6 Croissants per tray, expands Display to 12 & bigger flour bin.',
    category: 'equipment',
  },
  {
    id: 'extra_table',
    name: '4th Wooden Picnic Table',
    icon: '🪑',
    price: 2800,
    tier: 2,
    description: 'Adds a 4th oak picnic table to the yard — freely movable in Decor Mode!',
    category: 'yard',
  },
  {
    id: 'busboy_helper',
    name: 'Hire Busboy Helper (Nadav)',
    icon: '🧹',
    price: 3500,
    tier: 2,
    description:
      'Hires Nadav to clear dirty trays across all tables and wash at the Sink (8% friendly staff tip-share).',
    category: 'yard',
  },
  {
    id: 'espresso_mastery',
    name: 'Dual-Boiler Espresso Pro',
    icon: '☕',
    price: 4100,
    tier: 2,
    requires: 'faster_grinder',
    description:
      'Steams milk 30% faster and adds +2c craft bonus to every Espresso, Latte & Caramel Latte!',
    category: 'equipment',
  },
  {
    id: 'garden_gazebo',
    name: 'Botanical Courtyard Pavilion',
    icon: '🏡',
    price: 4900,
    tier: 2,
    requires: 'umbrella_canopy',
    description:
      'Elevates your garden into a destination café (+2c & +1♥ on every seated dine-in party!).',
    category: 'yard',
  },

  // --- TIER 3: Artisan Mastery & Staff Pro (Days 41–72) ---
  {
    id: 'busboy_cart',
    name: "Nadav's Rolling Tray Cart",
    icon: '🛒',
    price: 6200,
    tier: 3,
    requires: 'busboy_helper',
    minStars: 4,
    description:
      'Equips Nadav with an oak rolling bus-cart — clears 2 dirty trays per trip & moves 25% faster!',
    category: 'yard',
  },
  {
    id: 'roastery_drum',
    name: 'Small-Batch Bean Roaster',
    icon: '🫘',
    price: 7200,
    tier: 3,
    requires: 'espresso_mastery',
    minStars: 4,
    description:
      'Roasts heirloom single-origin beans on-site: ultra-fast grind & +3c margin on all hot coffees!',
    category: 'equipment',
  },
  {
    id: 'cold_brew_tower',
    name: 'Kyoto Cold-Brew Tower',
    icon: '🧊',
    price: 7800,
    tier: 3,
    requires: 'artisan_syrups',
    minStars: 4,
    description:
      'Slow-drip glass tower speeds Cold & Matcha Bar by 35% and adds +3c on every Iced Latte & Matcha!',
    category: 'equipment',
  },
  {
    id: 'steam_deck_oven',
    name: 'Steam-Injection Deck Oven',
    icon: '🥐',
    price: 8400,
    tier: 3,
    requires: 'bigger_oven',
    minStars: 5,
    description:
      'Professional bakery deck: 8 Croissants per batch, 16-slot display & +2c on all pastries & toast!',
    category: 'equipment',
  },
  {
    id: 'rare_conservatory',
    name: 'Rare Conservatory Nursery',
    icon: '🌺',
    price: 9200,
    tier: 3,
    requires: 'nursery_expansion',
    minStars: 5,
    description:
      'Expands Nursery to 12 plants, installs auto-mist irrigation (always Lush!) & +4c per plant sold!',
    category: 'yard',
  },
  {
    id: 'patio_heaters',
    name: 'Copper Patio Lanterns & Warmers',
    icon: '🔥',
    price: 10200,
    tier: 3,
    requires: 'garden_gazebo',
    minStars: 5,
    description:
      'Warms the entire patio during Autumn, Winter & Cozy Drizzle (+2c & +1♥ per seated party!).',
    category: 'yard',
  },

  // --- TIER 4: Grand Botanical Estate (Days 73–105+) ---
  {
    id: 'master_barista_bar',
    name: 'Lever-Press Master Bar',
    icon: '👑',
    price: 13500,
    tier: 4,
    requires: 'roastery_drum',
    minStars: 7,
    description:
      'Museum-grade brass lever espresso bar: brisk 1.8s extraction & +3c prestige on all drinks!',
    category: 'equipment',
  },
  {
    id: 'greenhouse_wing',
    name: 'Glasshouse Conservatory Wing',
    icon: '🪴',
    price: 16500,
    tier: 4,
    requires: 'rare_conservatory',
    minStars: 8,
    description:
      'Full sunlit glasshouse wing: +5c & +2♥ on all Nursery sales and triple daily Herb Hearts!',
    category: 'yard',
  },
  {
    id: 'grand_pavilion',
    name: 'Grand Starlight Pavilion',
    icon: '✨',
    price: 19500,
    tier: 4,
    requires: 'patio_heaters',
    minStars: 9,
    description:
      'The crown jewel of Crumb & Cup: +5c & +2♥ on every seated dine-in party across all seasons!',
    category: 'yard',
  },
] as const;

export interface YardPropDefinition {
  kind: YardPropKind;
  name: string;
  icon: string;
  price: number;
  charm: number;
  w: number;
  h: number;
  description: string;
}

export const YARD_PROP_CATALOG: readonly YardPropDefinition[] = [
  {
    kind: 'olive_pot',
    name: 'Terracotta Olive Tree',
    icon: '🪴',
    price: 160,
    charm: 1,
    w: 56,
    h: 56,
    description: 'A sunlit miniature olive tree in a warm terracotta planter (+1 Yard Charm).',
  },
  {
    kind: 'flower_barrel',
    name: 'Wildflower Oak Barrel',
    icon: '🌼',
    price: 210,
    charm: 1,
    w: 62,
    h: 62,
    description: 'Rustic oak half-barrel overflowing with cozy seasonal blooms (+1 Yard Charm).',
  },
  {
    kind: 'garden_bench',
    name: 'Oak Garden Bench',
    icon: '🪵',
    price: 320,
    charm: 2,
    w: 112,
    h: 52,
    description: 'A warm slatted wooden bench for guests waiting in the shade (+2 Yard Charm).',
  },
  {
    kind: 'lantern_post',
    name: 'Warm Lantern Post',
    icon: '🏮',
    price: 380,
    charm: 2,
    w: 44,
    h: 44,
    description: 'Timber garden lantern that glows warmly at golden hour (+2 Yard Charm).',
  },
  {
    kind: 'herb_arch',
    name: 'Rosemary Garden Arch',
    icon: '🌿',
    price: 950,
    charm: 4,
    w: 96,
    h: 44,
    description: 'Wrought-iron botanical trellis draped in fragrant rosemary & ivy (+4 Yard Charm).',
  },
  {
    kind: 'birdbath',
    name: 'Stone Songbird Fountain',
    icon: '🕊️',
    price: 1350,
    charm: 5,
    w: 58,
    h: 58,
    description: 'Carved limestone courtyard fountain inviting morning songbirds (+5 Yard Charm).',
  },
  {
    kind: 'tea_pergola',
    name: 'Cedar Shade Pergola',
    icon: '⛩️',
    price: 2900,
    charm: 8,
    w: 124,
    h: 72,
    description: 'Sun-dappled cedar pergola trailing golden jasmine vines (+8 Yard Charm).',
  },
  {
    kind: 'koi_pond',
    name: 'Tranquil Koi Pond',
    icon: '🐟',
    price: 5800,
    charm: 12,
    w: 116,
    h: 82,
    description: 'Serene stone-rimmed lily pond with golden koi shimmering in the sun (+12 Yard Charm).',
  },
] as const;
