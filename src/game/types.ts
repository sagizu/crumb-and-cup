export type PlayerId = 1 | 2;

export type DayDurationSeconds = 480 | 600 | 720;

export type StationKind =
  | 'grinder'
  | 'espresso'
  | 'frother'
  | 'counter'
  | 'dough_bench'
  | 'stone_oven'
  | 'display_case'
  | 'picnic_table'
  | 'planter'
  | 'dog_bowl'
  | 'sink'
  | 'open_sign';

export type MenuItemKind =
  | 'espresso_cup'
  | 'latte_cup'
  | 'croissant'
  | 'sourdough_loaf';

export type ItemKind =
  | 'ground_coffee'
  | 'steamed_milk'
  | 'croissant_tray_raw'
  | 'croissant_tray_baked'
  | 'sourdough_dough'
  | MenuItemKind
  | 'empty_cup';

export interface HeldItem {
  kind: ItemKind;
  warm?: boolean;
  /** Seconds remaining for "fresh from the oven" warm bonus (0 = gently cooled, never burned) */
  warmTimer?: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StationState {
  id: string;
  kind: StationKind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Whether players collide with this station's footprint */
  solid: boolean;
  /** Single item currently resting on this station */
  item: HeldItem | null;
  /** Stock of individual pastries in the glass display case (up to DISPLAY_CASE_CAPACITY) */
  displayStock: HeldItem[];
  /** Current crafting progress (0..1) */
  progress: number;
  /** Duration in seconds of the active station process (0 when idle) */
  processDuration: number;
  /** Output item that appears when process finishes (null for sink wash) */
  processingOutput: ItemKind | null;
  /** True while sink is washing a cup */
  isWashing: boolean;
  /** Visual feedback timer (0..1) when an action is performed */
  actionPulse: number;
  /** Station-specific cozy state (e.g., watered planter, filled dog bowl, open sign) */
  isActive: boolean;
}

export type CustomerPhase = 'walking_in' | 'waiting_order' | 'enjoying' | 'leaving';

export type CustomerSeatKind = 'table' | 'takeaway';

export interface CustomerState {
  id: number;
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facingX: number;
  facingY: number;
  phase: CustomerPhase;
  seatKind: CustomerSeatKind;
  targetStationId: string;
  order: MenuItemKind;
  /** Wait time in seconds — used only for swift-service tip bonus (ZERO rage/walkout) */
  waitTime: number;
  /** Remaining seconds enjoying their order at a picnic table */
  enjoyTimer: number;
  walkCycle: number;
  outfitColor: string;
  hairColor: string;
  skinColor: string;
  servedHappy: boolean;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  x: number;
  y: number;
  radius: number;
  facingX: number;
  facingY: number;
  moving: boolean;
  walkCycle: number;
  heldItem: HeldItem | null;
  /** Station currently soft-highlighted via Smart Snap */
  highlightedStationId: string | null;
  /** Brief animation timer on pickup/action */
  interactBounce: number;
  apronColor: string;
  accentColor: string;
}

export interface PlayerInputFrame {
  moveX: number;
  moveY: number;
  pickupPressed: boolean;
  actionPressed: boolean;
}

export interface InputSnapshot {
  p1: PlayerInputFrame;
  p2: PlayerInputFrame;
  connectedGamepads: number;
}

export type ParticleKind = 'steam' | 'heart' | 'leaf' | 'sparkle' | 'droplet';

export interface Particle {
  id: number;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
}

export type SoundEventKind =
  | 'pickup'
  | 'drop'
  | 'action'
  | 'water'
  | 'chime'
  | 'sign_flip'
  | 'grind'
  | 'brew'
  | 'froth'
  | 'oven_bell'
  | 'serve'
  | 'coins'
  | 'wash';

export interface SoundEvent {
  kind: SoundEventKind;
}

export interface GameSettings {
  dayDurationSeconds: DayDurationSeconds;
  muted: boolean;
}

export interface GameState {
  timeElapsed: number;
  dayNumber: number;
  coins: number;
  cozyHearts: number;
  servedCount: number;
  isOpen: boolean;
  settings: GameSettings;
  players: [PlayerState, PlayerState];
  stations: StationState[];
  customers: CustomerState[];
  nextCustomerId: number;
  customerSpawnTimer: number;
  particles: Particle[];
  nextParticleId: number;
  /** Last cozy toast message for subtle HUD feedback */
  statusHint: string;
  /** Events emitted during the last step() for audio/UI consumption */
  pendingSounds: SoundEvent[];
}
