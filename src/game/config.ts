import type { DayDurationSeconds, ItemKind, StationKind } from './types';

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

/**
 * Initial Crumb & Cup yard layout (SPEC.md Section 3):
 * - North-West: Coffee Cart (Grinder, Espresso Machine, Milk Frother, Serving Counter)
 * - North-East: Bakery Corner (Dough Bench, Stone Oven, Wooden Display Case)
 * - Center/South: 3 Picnic Tables, Potted Plants, Dog Water Bowl, Wash Sink, Open/Closed Sign
 */
export const INITIAL_STATIONS: readonly StationBlueprint[] = [
  // Coffee Cart (North-West)
  {
    id: 'grinder',
    kind: 'grinder',
    label: 'Bean Grinder',
    x: 120,
    y: 138,
    w: 96,
    h: 72,
    solid: true,
  },
  {
    id: 'espresso',
    kind: 'espresso',
    label: 'Espresso Machine',
    x: 224,
    y: 138,
    w: 112,
    h: 72,
    solid: true,
  },
  {
    id: 'frother',
    kind: 'frother',
    label: 'Milk Frother',
    x: 344,
    y: 138,
    w: 96,
    h: 72,
    solid: true,
  },
  {
    id: 'counter',
    kind: 'counter',
    label: 'Serving Counter',
    x: 156,
    y: 264,
    w: 248,
    h: 58,
    solid: true,
  },

  // Bakery Corner (North-East)
  {
    id: 'dough_bench',
    kind: 'dough_bench',
    label: 'Dough Bench',
    x: 724,
    y: 138,
    w: 136,
    h: 72,
    solid: true,
  },
  {
    id: 'stone_oven',
    kind: 'stone_oven',
    label: 'Stone Oven',
    x: 874,
    y: 130,
    w: 136,
    h: 84,
    solid: true,
    defaultActive: true,
  },
  {
    id: 'display_case',
    kind: 'display_case',
    label: 'Pastry Display',
    x: 760,
    y: 264,
    w: 210,
    h: 58,
    solid: true,
  },

  // Utility & Yard Sign
  {
    id: 'sink',
    kind: 'sink',
    label: 'Wash Sink',
    x: 526,
    y: 142,
    w: 110,
    h: 66,
    solid: true,
  },
  {
    id: 'open_sign',
    kind: 'open_sign',
    label: 'Open / Closed Sign',
    x: 562,
    y: 266,
    w: 62,
    h: 52,
    solid: true,
    defaultActive: true,
  },

  // 3 Picnic Tables (South & Center Yard)
  {
    id: 'table_1',
    kind: 'picnic_table',
    label: 'Picnic Table 1',
    x: 196,
    y: 470,
    w: 164,
    h: 94,
    solid: true,
  },
  {
    id: 'table_2',
    kind: 'picnic_table',
    label: 'Picnic Table 2',
    x: 556,
    y: 492,
    w: 164,
    h: 94,
    solid: true,
  },
  {
    id: 'table_3',
    kind: 'picnic_table',
    label: 'Picnic Table 3',
    x: 916,
    y: 470,
    w: 164,
    h: 94,
    solid: true,
  },

  // Cozy Yard Extras
  {
    id: 'planter',
    kind: 'planter',
    label: 'Herb & Flower Pots',
    x: 1084,
    y: 256,
    w: 100,
    h: 82,
    solid: true,
    defaultActive: false,
  },
  {
    id: 'dog_bowl',
    kind: 'dog_bowl',
    label: 'Dog Water Bowl',
    x: 424,
    y: 624,
    w: 64,
    h: 52,
    solid: false,
    defaultActive: false,
  },
];

export const ITEM_LABELS: Record<ItemKind, string> = {
  coffee_beans: 'Coffee Beans',
  espresso_cup: 'Espresso',
  latte_cup: 'Latte',
  croissant: 'Warm Croissant',
  sourdough_loaf: 'Sourdough Loaf',
  empty_cup: 'Empty Cup',
};
