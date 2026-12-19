export type PlayerId = 1 | 2;

export type InputMode = 'keyboard' | 'gamepad';

export type DayDurationSeconds = 210 | 300 | 480;

export type GameDifficulty = 'cozy' | 'bustling';

export type CameraMode = 'first_person' | 'isometric';

export type SplitLayout = 'vertical' | 'horizontal';

export type InteractGesture = 'pickup' | 'brew' | 'chop' | 'serve' | 'wipe';

export type AlertDirection = 'behind' | 'left' | 'right';

export interface BehindBackAlert {
  id: string;
  label: string;
  icon: string;
  direction: AlertDirection;
  urgent?: boolean;
}

export type DayMedal = 'none' | 'bronze' | 'silver' | 'gold';

export type DayPeriod = 'morning' | 'midday' | 'afternoon' | 'sunset';

export type DayWeather = 'sunny' | 'breezy_market' | 'cozy_drizzle';

export type SeasonKind = 'spring' | 'summer' | 'autumn' | 'winter';

export type DailyContractKind =
  | 'perfect_crafts'
  | 'nursery_sales'
  | 'hot_drinks'
  | 'bakery_treats'
  | 'cozy_care';

export interface DailyContractState {
  kind: DailyContractKind;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardStamps: number;
  completed: boolean;
}

export type StationKind =
  | 'grinder'
  | 'espresso'
  | 'counter'
  | 'dough_bench'
  | 'stone_oven'
  | 'display_case'
  | 'picnic_table'
  | 'planter'
  | 'dog_bowl'
  | 'sink'
  | 'compost'
  | 'supply_crate'
  | 'cold_bar'
  | 'prep_board'
  | 'nursery_stand'
  | 'open_sign';

export type MenuItemKind =
  | 'espresso_cup'
  | 'latte_cup'
  | 'caramel_latte'
  | 'iced_latte'
  | 'iced_matcha'
  | 'croissant'
  | 'sourdough_loaf'
  | 'avocado_toast'
  | 'potted_monstera'
  | 'potted_fern';

export type ItemKind =
  | 'ground_coffee'
  | 'steamed_milk'
  | 'ice_cup'
  | 'croissant_tray_raw'
  | 'croissant_tray_baked'
  | 'sourdough_dough'
  | 'supply_basket'
  | MenuItemKind
  | 'dirty_tray'
  | 'empty_cup';

export interface HeldItem {
  kind: ItemKind;
  warm?: boolean;
  /** Seconds remaining for "fresh from the oven" warm bonus (0 = gently cooled, never burned) */
  warmTimer?: number;
  /** True when crafted via Barista/Chef Sweet Spot timing (+3 coins, +1 Cozy Heart!) */
  perfect?: boolean;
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
  /** Stock of individual pastries in the glass display case */
  displayStock: HeldItem[];
  /** Current primary crafting progress (0..1) */
  progress: number;
  /** Duration in seconds of the active station process (0 when idle) */
  processDuration: number;
  /** Output item that appears when primary process finishes (null for sink wash) */
  processingOutput: ItemKind | null;
  /** Preserves ★ Artisan Perfect status across multi-stage stations (e.g. Dough -> Oven, Espresso -> Latte/Iced Latte) */
  processingPerfect?: boolean;
  /** Preserves Warm Oven freshness across multi-stage prep (e.g. Sourdough -> Avocado Toast) */
  processingWarm?: boolean;
  /** Built-in milk steam wand progress on the merged Espresso & Steam Bar (0..1) */
  steamProgress: number;
  /** Duration of active milk steaming on the side wand (0 when idle) */
  steamDuration: number;
  /** True when fresh steamed milk is ready in the side pitcher on the Espresso Bar */
  steamReady: boolean;
  /** True while sink is washing a cup or tray */
  isWashing: boolean;
  /** Remaining ingredient stock (beans on grinder, milk on espresso bar, flour on dough bench, ice/matcha on cold bar) */
  stock: number;
  /** Maximum ingredient stock for this station (0 for stations that do not consume supplies) */
  maxStock: number;
  /** Extra ready slices stacked on the Brunch Cutting Board (e.g. 2nd Avocado Toast slice from 1 loaf!) */
  extraSlices: number;
  /** Visual feedback timer (0..1) when an action is performed */
  actionPulse: number;
  /** Station-specific cozy state (e.g., watered planter, filled dog bowl, open sign) */
  isActive: boolean;
  /** Simulation timestamp when a dirty tray was left on this picnic table (for oldest-first Busboy clearing!) */
  dirtySince?: number;
}

export type CustomerPhase =
  | 'walking_to_counter'
  | 'waiting_at_counter'
  | 'walking_to_table'
  | 'enjoying'
  | 'leaving';

export type CustomerSeatKind = 'table' | 'takeaway';

export type PartyKind = 'solo' | 'couple' | 'family';

export interface OrderEntry {
  item: MenuItemKind;
  done: boolean;
}

export interface PartyCompanion {
  id: number;
  name: string;
  isChild: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facingX: number;
  facingY: number;
  walkCycle: number;
  outfitColor: string;
  hairColor: string;
  skinColor: string;
  seatIndex: number;
  carriedItem: HeldItem | null;
  path: Vec2[];
}

export interface CustomerState {
  id: number;
  /** Sequential ticket number (#1, #2...) for the Digital Order Board */
  ticketNumber: number;
  name: string;
  partyKind: PartyKind;
  /** Friendly group label (e.g. "Maya", "Noa & Omer", "Tamar's Family") */
  partyLabel: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  /** Obstacle-avoiding waypoint queue computed by A* pathfinding */
  path: Vec2[];
  facingX: number;
  facingY: number;
  phase: CustomerPhase;
  seatKind: CustomerSeatKind;
  /** Queue slot index (0..2) in front of the Serving Counter while ordering */
  counterSlot: number | null;
  /** Assigned picnic table station ID once seated / heading to sit */
  tableStationId: string | null;
  /** Assigned bench seat index (0..3) at the picnic table */
  seatIndex: number;
  /** Primary requested menu item (synced with orderItems[0]) */
  order: MenuItemKind;
  /** Optional second item (synced with orderItems[1]) */
  order2: MenuItemKind | null;
  /** True once `order` has been delivered */
  orderDone: boolean;
  /** True once `order2` has been delivered */
  order2Done: boolean;
  /** Canonical list of 1–4 ordered items for solo, couple, or family parties */
  orderItems: OrderEntry[];
  /** Accompanying partner / family members (0 for solo, 1 for couple, 2–3 for family) */
  companions: PartyCompanion[];
  /** Items placed on the picnic table while the party enjoys their meal */
  tableItems: HeldItem[];
  /** Item physically carried in party leader's hands */
  carriedItem: HeldItem | null;
  /** Wait time in seconds — used for swift tip bonus & polite zero-stress departure */
  waitTime: number;
  /** Total generous patience window before polite departure (scales with party order size) */
  maxWaitTime: number;
  /** Remaining seconds enjoying their order at a picnic table */
  enjoyTimer: number;
  walkCycle: number;
  outfitColor: string;
  hairColor: string;
  skinColor: string;
  servedHappy: boolean;
  /** True if guest waved goodbye politely after generous waiting window (zero anger/penalty) */
  politeDeparted: boolean;
  hasDog: boolean;
  /** True for the daily visiting VIP Coffee Critic (beret + big tip + End-of-Day review!) */
  isVip?: boolean;
  /** Cheerful happy nod/hop animation timer (seconds) right after being handed a drink or pastry! */
  serveNodTimer?: number;
}

export interface SpillState {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface DogState {
  id: number;
  ownerId: number;
  name: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  walkCycle: number;
  tailWag: number;
  furColor: string;
  earColor: string;
  petted: boolean;
  drankWater: boolean;
  petBounce: number;
  /** Optional A* path waypoints so dogs never snag on moved picnic tables */
  path?: Vec2[];
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  x: number;
  y: number;
  radius: number;
  facingX: number;
  facingY: number;
  /** First-Person horizontal look angle in radians (0 = +Z South toward counter, PI = -Z North toward espresso bar) */
  yaw: number;
  /** First-Person vertical look pitch in radians (negative looks slightly down at counter workspace) */
  pitch: number;
  /** Smooth 180° quick-turn target yaw when flipping between back wall & serving window (null when not auto-turning) */
  quickTurnTargetYaw: number | null;
  moving: boolean;
  walkCycle: number;
  heldItem: HeldItem | null;
  /** Station currently soft-highlighted via Smart Snap */
  highlightedStationId: string | null;
  /** Dog currently within cozy petting range */
  highlightedDogId: number | null;
  /** Nearby coffee spill puddle ready to wipe up */
  highlightedSpillId: number | null;
  /** Most recently used input device for dynamic on-screen key prompts */
  inputMode: InputMode;
  /** Brief animation timer on pickup/action */
  interactBounce: number;
  /** Distinct First-Person hand gesture matching the latest interaction */
  interactGesture?: InteractGesture;
  apronColor: string;
  accentColor: string;
}

export interface PlayerInputFrame {
  moveX: number;
  moveY: number;
  /** Optional First-Person look rate (-1..1 from Right Stick or keyboard turn keys) */
  lookX?: number;
  lookY?: number;
  /** Optional raw Pointer Lock mouse pixel deltas for P1 First-Person look */
  mouseDeltaX?: number;
  mouseDeltaY?: number;
  /** Tap B/LB/RB or R/Comma to smoothly flip 180° between Back Appliances & Front Serving Window */
  quickTurnPressed?: boolean;
  pickupPressed: boolean;
  actionPressed: boolean;
  secondaryActionPressed?: boolean;
  inputMode?: InputMode;
}

export interface InputSnapshot {
  p1: PlayerInputFrame;
  p2: PlayerInputFrame;
  connectedGamepads: number;
}

export type PromptActionSlot = 'pickup' | 'action1' | 'action2';

export interface PromptAction {
  slot: PromptActionSlot;
  label: string;
  tone?: 'primary' | 'serve' | 'cozy';
}

export interface PlayerStationPrompt {
  playerId: PlayerId;
  inputMode: InputMode;
  stationId: string | null;
  dogId: number | null;
  title: string;
  subtitle?: string;
  /** Active station progress (0..1) when crafting/baking/wrapping */
  progress?: number;
  /** Optional Barista/Chef Sweet Spot timing window rendered live inside the prompt card */
  sweetSpot?: {
    min: number;
    max: number;
    active: boolean;
  };
  worldX: number;
  worldY: number;
  actions: PromptAction[];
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

export type BusboyPhase =
  | 'idle'
  | 'walking_to_table'
  | 'carrying_to_sink'
  | 'washing'
  | 'returning_home';

export interface BusboyState {
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facingX: number;
  facingY: number;
  walkCycle: number;
  phase: BusboyPhase;
  targetTableId: string | null;
  heldItem: HeldItem | null;
  /** Number of dirty trays currently carried on Nadav's arms/rolling cart (1 base, up to 2 with `busboy_cart`!) */
  heldTrayCount?: number;
  washTimer: number;
  path: Vec2[];
}

export type UpgradeId =
  | 'order_board'
  | 'faster_grinder'
  | 'extra_trays'
  | 'bigger_oven'
  | 'extra_table'
  | 'umbrella_canopy'
  | 'lush_planters'
  | 'deluxe_dog_station'
  | 'busboy_helper'
  | 'nursery_expansion'
  | 'artisan_syrups'
  | 'espresso_mastery'
  | 'garden_gazebo'
  | 'busboy_cart'
  | 'roastery_drum'
  | 'steam_deck_oven'
  | 'rare_conservatory'
  | 'cold_brew_tower'
  | 'patio_heaters'
  | 'master_barista_bar'
  | 'greenhouse_wing'
  | 'grand_pavilion';

export type YardPropKind =
  | 'olive_pot'
  | 'garden_bench'
  | 'lantern_post'
  | 'flower_barrel'
  | 'herb_arch'
  | 'birdbath'
  | 'tea_pergola'
  | 'koi_pond';

export interface YardProp {
  id: string;
  kind: YardPropKind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SaveDataV1 {
  version: 1;
  dayNumber: number;
  coins: number;
  cozyHearts: number;
  servedCount: number;
  /** Optional Cozy Stamps earned from Daily Medals, Contracts & Festivals */
  cozyStamps?: number;
  /** Optional friendship XP map for Named Regulars (e.g. { Noa: 14, Omer: 6 }) */
  regulars?: Record<string, number>;
  settings: GameSettings;
  purchasedUpgrades: UpgradeId[];
  stationPositions: Record<string, Vec2>;
  yardProps: YardProp[];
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
  | 'dough_pat'
  | 'oven_bell'
  | 'serve'
  | 'combo'
  | 'coins'
  | 'wash'
  | 'compost'
  | 'dog_bark'
  | 'polite_bye'
  | 'snap_tick'
  | 'garlands_on'
  | 'day_end'
  | 'purchase'
  | 'place_decor'
  | 'celebration'
  | 'syrup_pump'
  | 'plant_wrap'
  | 'mist_spray'
  | 'sweet_spot';

export interface SoundEvent {
  kind: SoundEventKind;
  /** Optional player ID (1 = gently panned left, 2 = gently panned right in Split-Screen POV) */
  playerId?: PlayerId;
}

export interface GameSettings {
  dayDurationSeconds: DayDurationSeconds;
  muted: boolean;
  difficulty: GameDifficulty;
  cameraMode: CameraMode;
  splitLayout: SplitLayout;
  hapticsEnabled: boolean;
}

export interface InitialStateOptions extends Partial<GameSettings> {
  /** Optional starting hour (7..19) for tests or sunset preview */
  startHour?: number;
  /** Optional persisted save snapshot to hydrate */
  savedData?: SaveDataV1 | null;
}

export interface GameState {
  timeElapsed: number;
  dayNumber: number;
  /** Rotating menu item earning bonus coins today */
  dailySpecial: MenuItemKind;
  /** Daily cozy weather/event theme shaping ambiance and guest cravings */
  weather: DayWeather;
  /** Current 21-day cozy season (Spring / Summer / Autumn / Winter) */
  season: SeasonKind;
  /** True on Seasonal Festival Days (Day 21, 42, 63, 84...) — 2× festival bonus! */
  isFestivalDay: boolean;
  /** Daily Co-op Contract bonus goal */
  dailyContract: DailyContractState;
  /** Cozy Stamps earned from Medals, Contracts & Festivals */
  cozyStamps: number;
  /** Named neighborhood regulars friendship serves count (grows Lv 1 → Lv 5!) */
  regulars: Record<string, number>;
  /** End-of-day wholesale supplies & staff tip-share ledger (deducted cleanly once on day wrap-up) */
  dailyWholesaleCost: number;
  dailyStaffShare: number;
  /** In-game clock in minutes since midnight: 420 (07:00) -> 1140 (19:00) */
  dayTimeMinutes: number;
  /** True once 19:00 is reached (or day wrapped early via Open/Closed sign) */
  dayEnded: boolean;
  /** Automatically switches true at 17:30 (1050 minutes) */
  garlandsOn: boolean;
  /** True while players are freely arranging tables & yard props */
  decorMode: boolean;
  /** Currently selected station or prop ID in Decor Mode */
  selectedDecorId: string | null;
  coins: number;
  cozyHearts: number;
  servedCount: number;
  dailyCoins: number;
  dailyHearts: number;
  dailyServed: number;
  /** Consecutive parties served before polite departure (rewards flow streak tips!) */
  serviceStreak: number;
  /** Highest daily medal already awarded today so bonus coins pay once per tier */
  dailyMedal: DayMedal;
  /** Clean reusable wooden serving trays available for dine-in guests */
  cleanTrays: number;
  maxTrays: number;
  /** True during Morning (08:30–10:30) or Afternoon (15:30–17:30) Rush Hours */
  isRushHour: boolean;
  /** Live daily event tracking (Morning Cyclists @ 08:30, VIP Critic @ 12:30) */
  cyclistWaveTriggered: boolean;
  vipVisitedToday: boolean;
  criticReview: string | null;
  /** Wipeable coffee puddles on deck/patio during busy rushes */
  spills: SpillState[];
  nextSpillId: number;
  /** Autonomous 3D Busboy / Dishwasher Helper once `busboy_helper` upgrade is unlocked */
  busboy: BusboyState | null;
  isOpen: boolean;
  settings: GameSettings;
  purchasedUpgrades: UpgradeId[];
  yardProps: YardProp[];
  nextPropId: number;
  players: [PlayerState, PlayerState];
  stations: StationState[];
  customers: CustomerState[];
  dogs: DogState[];
  nextCustomerId: number;
  nextTicketNumber: number;
  nextDogId: number;
  customerSpawnTimer: number;
  particles: Particle[];
  nextParticleId: number;
  /** Last cozy toast message for subtle HUD feedback */
  statusHint: string;
  /** Events emitted during the last step() for audio/UI consumption */
  pendingSounds: SoundEvent[];
}
