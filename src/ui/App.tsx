import { useEffect, useRef, useState } from 'react';
import { CozyAudio } from '../game/audio';
import {
  COZY_BONUSES,
  DAY_DURATION_LABELS,
  DAY_DURATION_OPTIONS,
  DAY_WAVES,
  DAY_WEATHER_META,
  ITEM_LABELS,
  MENU_PRICES,
  MOVABLE_STATION_KINDS,
  SEASON_META,
  UPGRADE_CATALOG,
  YARD_PROP_CATALOG,
  formatClockTime,
  getDailyGoalTargets,
  getDayOfSeason,
  getDayPeriod,
  getRegularFriendshipLevel,
  getReputationForHearts,
  getSeasonForDay,
  getWeatherForDay,
  getYearForDay,
} from '../game/config';
import {
  buyUpgrade,
  buyYardProp,
  createInitialState,
  drainPendingSounds,
  endDayNow,
  findDecorTargetAt,
  getActiveOrderTickets,
  getBehindBackAlerts,
  getPlayerPrompt,
  getUpgradeLockReason,
  getYardCharmTipBonus,
  moveYardItem,
  selectDecorItem,
  setCameraMode,
  setDayDuration,
  setDecorMode,
  setDifficulty,
  setHapticsEnabled,
  setMuted,
  setSplitLayout,
  startNextDay,
  stepGame,
  type OrderTicketSnapshot,
} from '../game/engine';
import { InputManager, type HapticPreset } from '../game/input';
import { CrumbAndCupRenderer } from '../game/renderer';
import { clearSavedGame, loadSavedGame, persistSavedGame } from '../game/save';
import type {
  BehindBackAlert,
  CameraMode,
  DailyContractState,
  DayDurationSeconds,
  DayMedal,
  DayWeather,
  GameDifficulty,
  GameState,
  HeldItem,
  InputMode,
  ItemKind,
  MenuItemKind,
  PlayerStationPrompt,
  SeasonKind,
  SoundEventKind,
  SplitLayout,
  UpgradeId,
  YardPropKind,
} from '../game/types';
import {
  CustomerOrderBubbles,
  type ProjectedOrderBubble,
} from './CustomerOrderBubbles';
import { OrderTicketRail } from './OrderTicketRail';
import { SplitScreenHud } from './SplitScreenHud';
import { StationPrompts } from './StationPrompts';
import './App.css';

function mapSoundToHaptic(kind: SoundEventKind): HapticPreset | null {
  switch (kind) {
    case 'sweet_spot':
      return 'sweet_spot';
    case 'serve':
      return 'serve';
    case 'combo':
    case 'celebration':
    case 'oven_bell':
      return 'celebration';
    case 'grind':
    case 'brew':
    case 'froth':
    case 'dough_pat':
    case 'syrup_pump':
    case 'plant_wrap':
    case 'mist_spray':
    case 'wash':
    case 'water':
      return 'craft';
    case 'pickup':
    case 'drop':
      return 'pickup';
    default:
      return null;
  }
}

interface HudSnapshot {
  dayNumber: number;
  season: SeasonKind;
  isFestivalDay: boolean;
  dailySpecial: MenuItemKind;
  weather: DayWeather;
  dailyContract: DailyContractState;
  cozyStamps: number;
  regulars: Record<string, number>;
  dailyWholesaleCost: number;
  dailyStaffShare: number;
  clockText: string;
  periodLabel: string;
  garlandsOn: boolean;
  dayEnded: boolean;
  decorMode: boolean;
  selectedDecorId: string | null;
  coins: number;
  cozyHearts: number;
  dailyCoins: number;
  dailyHearts: number;
  dailyServed: number;
  dailyMedal: DayMedal;
  serviceStreak: number;
  cleanTrays: number;
  maxTrays: number;
  isRushHour: boolean;
  isOpen: boolean;
  criticReview: string | null;
  purchasedUpgrades: UpgradeId[];
  yardPropCount: number;
  yardCharmBonus: number;
  statusHint: string;
  connectedGamepads: number;
}

type ActiveModal = 'none' | 'settings' | 'help';
type EndDayTab = 'summary' | 'shop';

function readUrlParams(): {
  startHour?: number;
  endOfDay: boolean;
  bonusCoins: number;
  cameraMode?: CameraMode;
  splitLayout?: SplitLayout;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const sh = params.get('startHour');
    const parsedHour = sh !== null ? Number(sh) : NaN;
    const bc = params.get('bonusCoins');
    const parsedCoins = bc !== null ? Number(bc) : 0;
    const viewParam = params.get('view');
    const splitParam = params.get('split');
    return {
      startHour: Number.isFinite(parsedHour) ? parsedHour : undefined,
      endOfDay: params.get('endOfDay') === '1',
      bonusCoins:
        Number.isFinite(parsedCoins) && parsedCoins > 0
          ? Math.floor(parsedCoins)
          : 0,
      cameraMode:
        viewParam === 'iso'
          ? 'isometric'
          : viewParam === 'fp'
            ? 'first_person'
            : undefined,
      splitLayout:
        splitParam === 'horizontal'
          ? 'horizontal'
          : splitParam === 'vertical'
            ? 'vertical'
            : undefined,
    };
  } catch {
    return { endOfDay: false, bonusCoins: 0 };
  }
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CrumbAndCupRenderer | null>(null);
  const draggingDecorRef = useRef<boolean>(false);

  const stateRef = useRef<GameState | null>(null);
  if (!stateRef.current) {
    const savedData = loadSavedGame();
    const urlOpts = readUrlParams();
    const initial = createInitialState({
      savedData,
      startHour: urlOpts.endOfDay ? 19 : urlOpts.startHour,
      cameraMode: urlOpts.cameraMode,
      splitLayout: urlOpts.splitLayout,
    });
    if (urlOpts.bonusCoins > 0) {
      initial.coins += urlOpts.bonusCoins;
    }
    stateRef.current = initial;
  }

  const audioRef = useRef<CozyAudio | null>(null);
  if (!audioRef.current) {
    const audio = new CozyAudio();
    audio.setMuted(stateRef.current.settings.muted);
    audioRef.current = audio;
  }

  const [modal, setModal] = useState<ActiveModal>('none');
  const modalRef = useRef<ActiveModal>('none');
  modalRef.current = modal;
  const [endDayTab, setEndDayTab] = useState<EndDayTab>('summary');
  const [confirmReset, setConfirmReset] = useState(false);
  const [playerPrompts, setPlayerPrompts] = useState<
    [PlayerStationPrompt | null, PlayerStationPrompt | null]
  >([null, null]);
  const [playerAlerts, setPlayerAlerts] = useState<
    [BehindBackAlert[], BehindBackAlert[]]
  >([[], []]);
  const [orderBubbles, setOrderBubbles] = useState<ProjectedOrderBubble[]>([]);
  const [orderTickets, setOrderTickets] = useState<OrderTicketSnapshot[]>([]);
  const [heldKinds, setHeldKinds] = useState<[ItemKind | null, ItemKind | null]>([
    null,
    null,
  ]);
  const [heldItems, setHeldItems] = useState<[HeldItem | null, HeldItem | null]>([
    null,
    null,
  ]);
  const [inputModes, setInputModes] = useState<[InputMode, InputMode]>([
    'keyboard',
    'keyboard',
  ]);
  const [cameraMode, setCameraModeState] = useState<CameraMode>(
    stateRef.current.settings.cameraMode,
  );
  const [splitLayout, setSplitLayoutState] = useState<SplitLayout>(
    stateRef.current.settings.splitLayout,
  );
  const [pointerLocked, setPointerLocked] = useState<boolean>(false);
  const [dayDuration, setDayDurationState] = useState<DayDurationSeconds>(
    stateRef.current.settings.dayDurationSeconds,
  );
  const [difficulty, setDifficultyState] = useState<GameDifficulty>(
    stateRef.current.settings.difficulty,
  );
  const [muted, setMutedState] = useState<boolean>(
    stateRef.current.settings.muted,
  );
  const [hapticsEnabled, setHapticsEnabledState] = useState<boolean>(
    stateRef.current.settings.hapticsEnabled,
  );
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const s = stateRef.current!;
    return {
      dayNumber: s.dayNumber,
      season: s.season,
      isFestivalDay: s.isFestivalDay,
      dailySpecial: s.dailySpecial,
      weather: s.weather,
      dailyContract: { ...s.dailyContract },
      cozyStamps: s.cozyStamps,
      regulars: { ...s.regulars },
      dailyWholesaleCost: s.dailyWholesaleCost,
      dailyStaffShare: s.dailyStaffShare,
      clockText: formatClockTime(s.dayTimeMinutes),
      periodLabel: DAY_WAVES[getDayPeriod(s.dayTimeMinutes)].label,
      garlandsOn: s.garlandsOn,
      dayEnded: s.dayEnded,
      decorMode: s.decorMode,
      selectedDecorId: s.selectedDecorId,
      coins: s.coins,
      cozyHearts: s.cozyHearts,
      dailyCoins: s.dailyCoins,
      dailyHearts: s.dailyHearts,
      dailyServed: s.dailyServed,
      dailyMedal: s.dailyMedal,
      serviceStreak: s.serviceStreak,
      cleanTrays: s.cleanTrays,
      maxTrays: s.maxTrays,
      isRushHour: s.isRushHour,
      isOpen: s.isOpen,
      criticReview: s.criticReview,
      purchasedUpgrades: [...s.purchasedUpgrades],
      yardPropCount: s.yardProps.length,
      yardCharmBonus: getYardCharmTipBonus(s),
      statusHint: '',
      connectedGamepads: 0,
    };
  });

  const flushPendingSounds = () => {
    const state = stateRef.current;
    if (!state) return;
    for (const sound of drainPendingSounds(state)) {
      audioRef.current?.play(sound.kind);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal('none');
        draggingDecorRef.current = false;
        if (stateRef.current?.decorMode) {
          setDecorMode(stateRef.current, false);
        }
      }
    };
    const onPointerLockChange = () => {
      setPointerLocked(Boolean(document.pointerLockElement));
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }, []);

  // Automatically release Pointer Lock whenever modals, End-of-Day, Decor Mode, or Isometric view become active
  useEffect(() => {
    const inLiveFp =
      cameraMode === 'first_person' &&
      modal === 'none' &&
      !hud.dayEnded &&
      !hud.decorMode;
    if (!inLiveFp && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [cameraMode, modal, hud.dayEnded, hud.decorMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stateRef.current) return;

    const renderer = new CrumbAndCupRenderer(canvas, stateRef.current);
    rendererRef.current = renderer;
    const handleResize = () => {
      renderer.resize(window.innerWidth, window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const input = new InputManager();
    input.attach();

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;
    let wasDayEnded = stateRef.current.dayEnded;
    let lastPromptSig = '';
    let lastAlertSig = '';
    let lastBubbleSig = '';
    let lastTicketSig = '';
    let lastHeldSig = '';
    const initialHint = stateRef.current.statusHint;

    const frame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      const state = stateRef.current!;
      const modalOpen = modalRef.current !== 'none';
      const uiInteractive = modalOpen || state.dayEnded || state.decorMode;
      const uiNav = input.pollUiNav(Math.min(dt, 0.05), uiInteractive);

      // 2-Controller Couch Co-op UI & Decor Navigation!
      if (uiNav.startPressed) {
        if (modalRef.current !== 'none') {
          setModal('none');
          setConfirmReset(false);
        } else if (!state.dayEnded && !state.decorMode) {
          setModal('settings');
        }
      }
      if (uiNav.cancelPressed) {
        if (modalRef.current !== 'none') {
          setModal('none');
          setConfirmReset(false);
        } else if (state.decorMode) {
          draggingDecorRef.current = false;
          setDecorMode(state, false);
          persistSavedGame(state);
        }
      }
      if (modalOpen || (state.dayEnded && !state.decorMode)) {
        if (!modalOpen && state.dayEnded) {
          if (uiNav.tabPrevPressed) setEndDayTab('summary');
          if (uiNav.tabNextPressed) setEndDayTab('shop');
          if (uiNav.quickNextDayPressed) {
            startNextDay(state);
            persistSavedGame(state);
            setEndDayTab('summary');
          }
        }
        const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
        const dialog = dialogs[dialogs.length - 1] ?? null;
        if (dialog) {
          const focusables = Array.from(
            dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
          );
          if (focusables.length > 0) {
            const activeIdx = focusables.indexOf(document.activeElement as HTMLButtonElement);
            if (uiNav.dirX !== 0 || uiNav.dirY !== 0) {
              const delta = uiNav.dirY !== 0 ? uiNav.dirY : uiNav.dirX;
              const nextIdx =
                activeIdx === -1
                  ? 0
                  : (activeIdx + delta + focusables.length) % focusables.length;
              focusables[nextIdx].focus();
              focusables[nextIdx].scrollIntoView({ block: 'nearest' });
            } else if (uiNav.confirmPressed) {
              const targetBtn = activeIdx >= 0 ? focusables[activeIdx] : focusables[0];
              targetBtn?.click();
            }
          }
        }
      } else if (state.decorMode) {
        const movableIds: string[] = [
          ...state.stations
            .filter((s) => MOVABLE_STATION_KINDS.has(s.kind))
            .map((s) => s.id),
          ...state.yardProps.map((p) => p.id),
        ];
        if (uiNav.confirmPressed && movableIds.length > 0) {
          const idx = state.selectedDecorId ? movableIds.indexOf(state.selectedDecorId) : -1;
          const nextId = movableIds[(idx + 1) % movableIds.length];
          selectDecorItem(state, nextId);
          audioRef.current?.play('snap_tick');
        }
        if ((uiNav.dirX !== 0 || uiNav.dirY !== 0) && movableIds.length > 0) {
          const activeId = state.selectedDecorId ?? movableIds[0];
          if (!state.selectedDecorId) selectDecorItem(state, activeId);
          const target =
            state.stations.find((s) => s.id === activeId) ??
            state.yardProps.find((p) => p.id === activeId);
          if (target) {
            const moved = moveYardItem(
              state,
              activeId,
              target.x + target.w * 0.5 + uiNav.dirX * 28,
              target.y + target.h * 0.5 + uiNav.dirY * 28,
            );
            if (moved) {
              persistSavedGame(state);
            }
          }
        }
        if (uiNav.quickNextDayPressed) {
          startNextDay(state);
          persistSavedGame(state);
          setEndDayTab('summary');
        }
      }

      let connectedGamepads = 0;
      if (!modalOpen) {
        if (state.dayEnded || state.decorMode) {
          // Freeze avatar movement during End-of-Day Shop & Decor Mode while still animating ambient particles & departing guests!
          if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
            for (const pad of navigator.getGamepads()) {
              if (pad && pad.connected) connectedGamepads += 1;
            }
          }
          const neutralFrame = {
            moveX: 0,
            moveY: 0,
            pickupPressed: false,
            actionPressed: false,
            secondaryActionPressed: false,
          };
          stepGame(
            state,
            { p1: neutralFrame, p2: neutralFrame, connectedGamepads },
            dt,
          );
        } else {
          const snapshot = input.poll();
          connectedGamepads = snapshot.connectedGamepads;
          stepGame(state, snapshot, dt);
        }
      } else if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        for (const pad of navigator.getGamepads()) {
          if (pad && pad.connected) connectedGamepads += 1;
        }
      }

      if (state.dayEnded && !wasDayEnded) {
        wasDayEnded = true;
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        persistSavedGame(state);
      } else if (!state.dayEnded) {
        wasDayEnded = false;
      }

      for (const sound of drainPendingSounds(state)) {
        audioRef.current?.play(sound.kind, sound.playerId);
        if (state.settings.hapticsEnabled) {
          const preset = mapSoundToHaptic(sound.kind);
          if (preset) {
            input.triggerHaptic(sound.playerId ?? 'both', preset);
          }
        }
      }

      // Live progress-coupled milk steaming hiss & window-facing garden acoustics!
      const espStation = state.stations.find((s) => s.id === 'espresso');
      const sideSteaming = Boolean(
        espStation && espStation.steamDuration > 0 && espStation.steamProgress < 1,
      );
      const deckSteaming = Boolean(
        espStation &&
          espStation.processDuration > 0 &&
          espStation.progress < 1 &&
          espStation.processingOutput === 'latte_cup',
      );
      const steamProg = sideSteaming
        ? (espStation?.steamProgress ?? 0)
        : deckSteaming
          ? (espStation?.progress ?? 0)
          : 0;
      audioRef.current?.tickLiveSteam(
        (sideSteaming || deckSteaming) && !state.dayEnded && !modalOpen,
        steamProg,
      );

      // Facing South (+Y) toward the sunlit Serving Window opens up garden birdsong & breeze!
      const avgSouthLook =
        (Math.max(0, state.players[0].facingY) + Math.max(0, state.players[1].facingY)) * 0.5;
      if (!modalOpen) {
        audioRef.current?.tickAmbient(
          state.dayTimeMinutes,
          Math.min(dt, 0.05),
          state.settings.cameraMode === 'first_person' ? avgSouthLook : 0.75,
        );
      }

      renderer.render(state);

      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;

        // Docked P1 (bottom-left) & P2 (bottom-right) contextual action cards — never obscure characters!
        const p1Prompt = getPlayerPrompt(state, 0);
        const p2Prompt = getPlayerPrompt(state, 1);
        const serializePrompt = (p: PlayerStationPrompt | null) =>
          p
            ? `${p.playerId}:${p.inputMode}:${p.title}:${p.stationId ?? ''}:${p.dogId ?? ''}:${p.subtitle ?? ''}:${p.progress !== undefined ? Math.round(p.progress * 40) : ''}:${p.sweetSpot?.active ? 1 : 0}:${p.actions.map((a) => `${a.slot}=${a.label}`).join(',')}`
            : 'none';
        const promptSig = `${serializePrompt(p1Prompt)}|${serializePrompt(p2Prompt)}`;
        if (promptSig !== lastPromptSig) {
          lastPromptSig = promptSig;
          setPlayerPrompts([p1Prompt, p2Prompt]);
        }

        // Update Digital Order Board tickets (always shown in First-Person POV for zero tunnel-vision, or in Isometric when `order_board` is owned!)
        const isFpView = state.settings.cameraMode === 'first_person' && !state.decorMode;

        // Directional behind-your-back alerts per viewport in First-Person POV!
        if (isFpView) {
          const a1 = getBehindBackAlerts(state, 0);
          const a2 = getBehindBackAlerts(state, 1);
          const alertSig = `${a1.map((a) => `${a.id}:${a.direction}:${a.label}:${a.urgent ? 1 : 0}`).join(',')}|${a2.map((a) => `${a.id}:${a.direction}:${a.label}:${a.urgent ? 1 : 0}`).join(',')}`;
          if (alertSig !== lastAlertSig) {
            lastAlertSig = alertSig;
            setPlayerAlerts([a1, a2]);
          }
        } else if (lastAlertSig !== '') {
          lastAlertSig = '';
          setPlayerAlerts([[], []]);
        }

        // Razor-sharp HTML/CSS order bubbles (only projected in Isometric view — FP uses 3D head icons + shared Order Rail!)
        if (!isFpView) {
          const nextBubbles: ProjectedOrderBubble[] = [];
          let bubbleSig = '';
          for (const c of state.customers) {
            if (c.phase !== 'waiting_at_counter') continue;
            const yOffset = c.companions.length > 0 ? 56 : 32;
            const screen = renderer.projectToScreen(c.x, c.y + yOffset, 0);
            const sx = Math.round(screen.x);
            const sy = Math.round(screen.y);
            nextBubbles.push({
              customerId: c.id,
              partyKind: c.partyKind,
              partyLabel: c.partyLabel,
              isVip: Boolean(c.isVip),
              items: c.orderItems.map((e) => ({ ...e })),
              screenX: sx,
              screenY: sy,
            });
            bubbleSig += `${c.id}:${c.isVip ? 1 : 0}:${sx},${sy}:${c.orderItems.map((e) => `${e.item}${e.done ? 1 : 0}`).join(',')}|`;
          }
          if (bubbleSig !== lastBubbleSig) {
            lastBubbleSig = bubbleSig;
            setOrderBubbles(nextBubbles);
          }
        } else if (lastBubbleSig !== '') {
          lastBubbleSig = '';
          setOrderBubbles([]);
        }
        const p1HeldObj = state.players[0].heldItem;
        const p2HeldObj = state.players[1].heldItem;
        const p1Mode = state.players[0].inputMode;
        const p2Mode = state.players[1].inputMode;
        const heldSig = `${p1HeldObj?.kind ?? ''}:${p1HeldObj?.perfect ? 1 : 0}|${p2HeldObj?.kind ?? ''}:${p2HeldObj?.perfect ? 1 : 0}|${p1Mode}|${p2Mode}`;
        if (heldSig !== lastHeldSig) {
          lastHeldSig = heldSig;
          setHeldItems([
            p1HeldObj ? { ...p1HeldObj } : null,
            p2HeldObj ? { ...p2HeldObj } : null,
          ]);
          setInputModes([p1Mode, p2Mode]);
        }

        const showTicketRail = isFpView || state.purchasedUpgrades.includes('order_board');
        if (!showTicketRail) {
          if (lastTicketSig !== '0') {
            lastTicketSig = '0';
            setOrderTickets([]);
            setHeldKinds([null, null]);
          }
        } else {
          const nextTickets = getActiveOrderTickets(state);
          const p1Held = p1HeldObj?.kind ?? null;
          const p2Held = p2HeldObj?.kind ?? null;
          const ticketSig = `1|${p1Held ?? ''}|${p2Held ?? ''}|${nextTickets
            .map(
              (tk) =>
                `${tk.ticketNumber}:${tk.arrivedAtCounter ? 1 : 0}:${Math.round(tk.patienceRatio * 20)}:${tk.items
                  .map((it) => `${it.item}${it.done ? 1 : 0}`)
                  .join(',')}`,
            )
            .join(';')}`;
          if (ticketSig !== lastTicketSig) {
            lastTicketSig = ticketSig;
            setOrderTickets(nextTickets);
            setHeldKinds([p1Held, p2Held]);
          }
        }

        const visibleHint =
          state.statusHint === initialHint ? '' : state.statusHint;
        const clockText = formatClockTime(state.dayTimeMinutes);
        const periodLabel = DAY_WAVES[getDayPeriod(state.dayTimeMinutes)].label;

        const yardCharmBonus = getYardCharmTipBonus(state);

        setHud((prev) => {
          if (
            prev.clockText === clockText &&
            prev.periodLabel === periodLabel &&
            prev.season === state.season &&
            prev.isFestivalDay === state.isFestivalDay &&
            prev.dailySpecial === state.dailySpecial &&
            prev.weather === state.weather &&
            prev.dailyContract.progress === state.dailyContract.progress &&
            prev.dailyContract.completed === state.dailyContract.completed &&
            prev.dailyContract.kind === state.dailyContract.kind &&
            prev.cozyStamps === state.cozyStamps &&
            prev.dailyWholesaleCost === state.dailyWholesaleCost &&
            prev.dailyStaffShare === state.dailyStaffShare &&
            prev.garlandsOn === state.garlandsOn &&
            prev.dayEnded === state.dayEnded &&
            prev.decorMode === state.decorMode &&
            prev.selectedDecorId === state.selectedDecorId &&
            prev.coins === state.coins &&
            prev.cozyHearts === state.cozyHearts &&
            prev.dailyCoins === state.dailyCoins &&
            prev.dailyHearts === state.dailyHearts &&
            prev.dailyServed === state.dailyServed &&
            prev.dailyMedal === state.dailyMedal &&
            prev.serviceStreak === state.serviceStreak &&
            prev.cleanTrays === state.cleanTrays &&
            prev.maxTrays === state.maxTrays &&
            prev.isRushHour === state.isRushHour &&
            prev.isOpen === state.isOpen &&
            prev.criticReview === state.criticReview &&
            prev.purchasedUpgrades.length === state.purchasedUpgrades.length &&
            prev.yardPropCount === state.yardProps.length &&
            prev.yardCharmBonus === yardCharmBonus &&
            prev.statusHint === visibleHint &&
            prev.connectedGamepads === connectedGamepads &&
            prev.dayNumber === state.dayNumber
          ) {
            return prev;
          }
          return {
            dayNumber: state.dayNumber,
            season: state.season,
            isFestivalDay: state.isFestivalDay,
            dailySpecial: state.dailySpecial,
            weather: state.weather,
            dailyContract: { ...state.dailyContract },
            cozyStamps: state.cozyStamps,
            regulars: { ...state.regulars },
            dailyWholesaleCost: state.dailyWholesaleCost,
            dailyStaffShare: state.dailyStaffShare,
            clockText,
            periodLabel,
            garlandsOn: state.garlandsOn,
            dayEnded: state.dayEnded,
            decorMode: state.decorMode,
            selectedDecorId: state.selectedDecorId,
            coins: state.coins,
            cozyHearts: state.cozyHearts,
            dailyCoins: state.dailyCoins,
            dailyHearts: state.dailyHearts,
            dailyServed: state.dailyServed,
            dailyMedal: state.dailyMedal,
            serviceStreak: state.serviceStreak,
            cleanTrays: state.cleanTrays,
            maxTrays: state.maxTrays,
            isRushHour: state.isRushHour,
            isOpen: state.isOpen,
            criticReview: state.criticReview,
            purchasedUpgrades: [...state.purchasedUpgrades],
            yardPropCount: state.yardProps.length,
            yardCharmBonus,
            statusHint: visibleHint,
            connectedGamepads,
          };
        });
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      input.detach();
      renderer.dispose();
      rendererRef.current = null;
      audioRef.current?.dispose();
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMutedState(next);
    if (stateRef.current) {
      setMuted(stateRef.current, next);
      persistSavedGame(stateRef.current);
    }
    audioRef.current?.setMuted(next);
  };

  const handleSelectDayDuration = (duration: DayDurationSeconds) => {
    setDayDurationState(duration);
    if (stateRef.current) {
      setDayDuration(stateRef.current, duration);
      persistSavedGame(stateRef.current);
    }
  };

  const handleSelectDifficulty = (nextDiff: GameDifficulty) => {
    setDifficultyState(nextDiff);
    if (stateRef.current) {
      setDifficulty(stateRef.current, nextDiff);
      persistSavedGame(stateRef.current);
    }
  };

  const handleSelectCameraMode = (nextMode: CameraMode) => {
    setCameraModeState(nextMode);
    if (nextMode !== 'first_person' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    if (stateRef.current) {
      setCameraMode(stateRef.current, nextMode);
      persistSavedGame(stateRef.current);
    }
  };

  const handleSelectSplitLayout = (nextLayout: SplitLayout) => {
    setSplitLayoutState(nextLayout);
    if (stateRef.current) {
      setSplitLayout(stateRef.current, nextLayout);
      persistSavedGame(stateRef.current);
    }
  };

  const handleToggleHaptics = (enabled: boolean) => {
    setHapticsEnabledState(enabled);
    if (stateRef.current) {
      setHapticsEnabled(stateRef.current, enabled);
      persistSavedGame(stateRef.current);
    }
  };

  const handleRequestMouseLook = () => {
    const canvas = canvasRef.current;
    if (!canvas || cameraMode !== 'first_person') return;
    try {
      Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
    } catch {
      // Ignore browsers that reject Pointer Lock outside a user gesture
    }
  };

  const handleStartNextDay = () => {
    if (!stateRef.current) return;
    startNextDay(stateRef.current);
    persistSavedGame(stateRef.current);
    setEndDayTab('summary');
  };

  const handleWrapUpEarly = () => {
    if (!stateRef.current) return;
    endDayNow(stateRef.current);
    flushPendingSounds();
    persistSavedGame(stateRef.current);
    setEndDayTab('summary');
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const state = stateRef.current;
    if (!state) return;
    if (buyUpgrade(state, id)) {
      flushPendingSounds();
      persistSavedGame(state);
    }
  };

  const handleBuyProp = (kind: YardPropKind) => {
    const state = stateRef.current;
    if (!state) return;
    const prop = buyYardProp(state, kind);
    if (prop) {
      flushPendingSounds();
      persistSavedGame(state);
    }
  };

  const handleEnterDecorMode = () => {
    if (!stateRef.current) return;
    setDecorMode(stateRef.current, true);
  };

  const handleExitDecorMode = () => {
    draggingDecorRef.current = false;
    if (!stateRef.current) return;
    setDecorMode(stateRef.current, false);
    persistSavedGame(stateRef.current);
  };

  const handleResetSave = () => {
    clearSavedGame();
    const fresh = createInitialState();
    if (stateRef.current) {
      Object.assign(stateRef.current, fresh);
    }
    setDayDurationState(fresh.settings.dayDurationSeconds);
    setDifficultyState(fresh.settings.difficulty);
    setCameraModeState(fresh.settings.cameraMode);
    setSplitLayoutState(fresh.settings.splitLayout);
    setMutedState(fresh.settings.muted);
    setHapticsEnabledState(fresh.settings.hapticsEnabled);
    audioRef.current?.setMuted(fresh.settings.muted);
    setConfirmReset(false);
    setModal('none');
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = stateRef.current;
    const renderer = rendererRef.current;
    if (!state || !renderer || !state.decorMode) return;

    const worldPos = renderer.screenToWorld(e.clientX, e.clientY);
    if (!worldPos) return;

    const hitId = findDecorTargetAt(state, worldPos.x, worldPos.y);
    if (hitId) {
      selectDecorItem(state, hitId);
      draggingDecorRef.current = true;
      return;
    }

    if (state.selectedDecorId) {
      if (moveYardItem(state, state.selectedDecorId, worldPos.x, worldPos.y)) {
        flushPendingSounds();
        persistSavedGame(state);
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = stateRef.current;
    const renderer = rendererRef.current;
    if (
      !state ||
      !renderer ||
      !state.decorMode ||
      !draggingDecorRef.current ||
      !state.selectedDecorId
    ) {
      return;
    }

    const worldPos = renderer.screenToWorld(e.clientX, e.clientY);
    if (!worldPos) return;
    moveYardItem(state, state.selectedDecorId, worldPos.x, worldPos.y, true);
  };

  const handleCanvasPointerUp = () => {
    if (draggingDecorRef.current && stateRef.current) {
      draggingDecorRef.current = false;
      audioRef.current?.play('place_decor');
      persistSavedGame(stateRef.current);
    }
  };

  const selectedDecorLabel = hud.selectedDecorId
    ? (stateRef.current?.stations.find((s) => s.id === hud.selectedDecorId)?.label ??
      stateRef.current?.yardProps.find((p) => p.id === hud.selectedDecorId)?.label ??
      null)
    : null;

  return (
    <div className="app-shell">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        style={{ cursor: hud.decorMode ? 'grab' : 'default' }}
        aria-label="Crumb & Cup 3D Cozy Yard"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onPointerLeave={handleCanvasPointerUp}
      />

      {/* Isometric Overlays vs. First-Person Split-Screen HUD */}
      {modal === 'none' && !hud.dayEnded && !hud.decorMode && (
        cameraMode === 'first_person' ? (
          <SplitScreenHud
            splitLayout={splitLayout}
            prompts={playerPrompts}
            alerts={playerAlerts}
            heldItems={heldItems}
            inputModes={inputModes}
            pointerLocked={pointerLocked}
            onRequestMouseLook={handleRequestMouseLook}
          />
        ) : (
          <>
            <CustomerOrderBubbles bubbles={orderBubbles} />
            <StationPrompts
              p1Prompt={playerPrompts[0]}
              p2Prompt={playerPrompts[1]}
            />
          </>
        )
      )}

      {/* Shared Live Order Ticket Rail (Always visible in First-Person POV, or in Isometric with `order_board` upgrade) */}
      {modal === 'none' &&
        !hud.dayEnded &&
        !hud.decorMode &&
        (cameraMode === 'first_person' ||
          hud.purchasedUpgrades.includes('order_board')) && (
          <OrderTicketRail
            tickets={orderTickets}
            p1Held={heldKinds[0]}
            p2Held={heldKinds[1]}
            orderBoardOwned={hud.purchasedUpgrades.includes('order_board')}
            layoutMode={
              cameraMode === 'first_person'
                ? splitLayout === 'horizontal'
                  ? 'fp-horizontal'
                  : 'fp-vertical'
                : 'isometric'
            }
          />
        )}

      {/* Compact, Airy Top HUD */}
      <header className="hud-top">
        <div className="hud-group">
          <div className="hud-pill brand-pill">
            <span className="brand-dot" />
            Crumb &amp; Cup
          </div>
          <div
            className="hud-pill"
            aria-label="Season, Day and Clock"
            title={`${SEASON_META[hud.season].icon} ${SEASON_META[hud.season].label} · Year ${getYearForDay(hud.dayNumber)} · Day ${getDayOfSeason(hud.dayNumber)}/21 (Total Day ${hud.dayNumber})${hud.isFestivalDay ? ` · 🎉 ${SEASON_META[hud.season].festivalName}!` : ''}`}
          >
            <span>
              {SEASON_META[hud.season].icon} D{hud.dayNumber} · {hud.clockText}
            </span>
            {hud.isFestivalDay && hud.isOpen && !hud.dayEnded ? (
              <span className="status-badge festival">🎉 Festival</span>
            ) : hud.isRushHour && hud.isOpen && !hud.dayEnded ? (
              <span className="status-badge rush">⚡ Rush</span>
            ) : hud.garlandsOn ? (
              <span className="status-badge sunset">✨ {hud.periodLabel}</span>
            ) : (
              <span className={`status-badge ${hud.isOpen ? 'open' : 'closed'}`}>
                {hud.isOpen ? 'Open' : 'Closed'}
              </span>
            )}
          </div>
          <div className="hud-pill" aria-label="Coins">
            <span>🪙 {hud.coins}</span>
          </div>
          {(() => {
            const rep = getReputationForHearts(hud.cozyHearts);
            const tipPct = Math.round(rep.tipMultiplier * 100);
            const nextHint = rep.nextHearts
              ? `${hud.cozyHearts}/${rep.nextHearts} ♥ to ${rep.stars + 1}★`
              : 'Max 10★ Grand Oasis!';
            return (
              <div
                className="hud-pill rep-pill"
                aria-label="Cozy Hearts and Café Reputation"
                title={`${rep.stars}★ ${rep.title} (+${tipPct}% tips · ${rep.maxCustomers} max guests) · ${nextHint}`}
              >
                <span>
                  ♥ {hud.cozyHearts} · <strong className="rep-stars">{rep.stars}★</strong>
                </span>
              </div>
            );
          })()}
          {hud.weather !== 'sunny' && (
            <div
              className="hud-pill weather-pill"
              title={DAY_WEATHER_META[hud.weather].bonusNote}
            >
              <span>
                {DAY_WEATHER_META[hud.weather].icon} {DAY_WEATHER_META[hud.weather].shortTag}
              </span>
            </div>
          )}
          <div
            className={`hud-pill${hud.cleanTrays <= 1 ? ' tray-low-pill' : ''}`}
            aria-label="Clean Serving Trays"
            title="Clean serving trays for dine-in picnic tables (wash dirty trays at Sink!)"
          >
            <span>
              🍽️ {hud.cleanTrays}/{hud.maxTrays}
            </span>
          </div>
          {(() => {
            const goals = getDailyGoalTargets(hud.dayNumber, difficulty, dayDuration);
            const nextGoal =
              hud.dailyServed < goals.bronze
                ? goals.bronze
                : hud.dailyServed < goals.silver
                  ? goals.silver
                  : goals.gold;
            const icon =
              hud.dailyMedal === 'gold'
                ? '🥇'
                : hud.dailyMedal === 'silver'
                  ? '🥈'
                  : hud.dailyMedal === 'bronze'
                    ? '🥉'
                    : '🎯';
            return (
              <div
                className="hud-pill"
                aria-label="Daily Goal Progress"
                title={`Bronze ${goals.bronze} · Silver ${goals.silver} · Gold ${goals.gold} · Contract: ${hud.dailyContract.title} (${hud.dailyContract.progress}/${hud.dailyContract.target})`}
              >
                <span>
                  {icon} {hud.dailyServed}/{nextGoal}
                </span>
              </div>
            );
          })()}
          {hud.isOpen && (
            <div className="hud-pill special-pill" aria-label="Daily Special">
              <span>
                ★ {ITEM_LABELS[hud.dailySpecial]} (+{COZY_BONUSES.dailySpecialCoins})
              </span>
            </div>
          )}
          {!hud.isOpen && !hud.dayEnded && (
            <button
              type="button"
              className="hud-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handleWrapUpEarly();
              }}
            >
              Wrap Up
            </button>
          )}
          {hud.connectedGamepads > 0 && (
            <div className="hud-pill">🎮 {hud.connectedGamepads}</div>
          )}
        </div>

        <div className="hud-group">
          <button
            type="button"
            className="hud-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              handleSelectCameraMode(
                cameraMode === 'first_person' ? 'isometric' : 'first_person',
              );
            }}
            aria-label="Toggle Camera View Mode"
            title="Switch instantly between First-Person Split-Screen POV and Isometric Diorama"
          >
            {cameraMode === 'first_person' ? '🎥 POV Split' : '🗺️ Isometric'}
          </button>
          <button
            type="button"
            className="hud-btn icon-only"
            onClick={(e) => {
              e.currentTarget.blur();
              handleToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute' : 'Sound On'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            className="hud-btn icon-only"
            onClick={(e) => {
              e.currentTarget.blur();
              setModal(modal === 'help' ? 'none' : 'help');
            }}
            aria-label="Recipes & Controls Help"
            title="Recipes & Controls"
          >
            ?
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              setModal(modal === 'settings' ? 'none' : 'settings');
            }}
          >
            ⚙ Settings
          </button>
        </div>
      </header>

      {/* Interactive Yard Decor Mode Floating Bar */}
      {hud.decorMode && (
        <div className="decor-banner" role="region" aria-label="Yard Decor Mode">
          <span>
            🌿 <strong>Yard Decor Mode:</strong>{' '}
            {selectedDecorLabel
              ? `Selected ${selectedDecorLabel} — drag, or use D-Pad/Stick + A (Cycle) · B (Back)`
              : 'Click any table/prop to drag, or press A on Gamepad to cycle & Stick to move'}
          </span>
          <button
            type="button"
            className="hud-btn"
            onClick={handleExitDecorMode}
          >
            Back to Shop
          </button>
          <button
            type="button"
            className="hud-btn primary"
            onClick={handleStartNextDay}
          >
            Open Day {hud.dayNumber + 1}
          </button>
        </div>
      )}

      {/* Subtle floating action toast */}
      {hud.statusHint && (!hud.dayEnded || hud.decorMode) && (
        <div
          className={`toast-anchor${cameraMode === 'first_person' && !hud.decorMode ? ` fp-toast split-${splitLayout}` : ''}`}
          role="status"
        >
          <div className="toast-pill">{hud.statusHint}</div>
        </div>
      )}

      {/* Timer-free End-of-Day Summary & Upgrade Shop */}
      {hud.dayEnded && !hud.decorMode && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="End of Day Summary & Shop"
        >
          <div className="settings-card endday-card">
            <div className="settings-header">
              <h2 className="settings-title">
                {hud.isFestivalDay
                  ? `🎉 ${SEASON_META[hud.season].festivalName} Complete!`
                  : `✨ ${SEASON_META[hud.season].icon} ${SEASON_META[hud.season].label} · Day ${hud.dayNumber} Complete!`}
              </h2>
              <span className="status-badge sunset">
                Year {getYearForDay(hud.dayNumber)} · No Timer · Auto-Saved
              </span>
            </div>

            <div className="tab-row">
              <button
                type="button"
                className={`tab-btn ${endDayTab === 'summary' ? 'active' : ''}`}
                onClick={() => setEndDayTab('summary')}
              >
                📊 Day Summary
              </button>
              <button
                type="button"
                className={`tab-btn ${endDayTab === 'shop' ? 'active' : ''}`}
                onClick={() => setEndDayTab('shop')}
              >
                🛍️ Upgrade &amp; Decor Shop (🪙 {hud.coins})
              </button>
            </div>

            {endDayTab === 'summary' ? (
              <>
                <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.5 }}>
                  The string lights are glowing softly over Crumb &amp; Cup.
                  Spend your coins on cozy upgrades, arrange your yard freely,
                  and open tomorrow whenever you&apos;re ready.
                </p>
                <div className="summary-stats summary-stats-4">
                  <div className="stat-box">
                    <div className="stat-value">☕ {hud.dailyServed}</div>
                    <div className="stat-label">Guests Served</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-value">
                      🪙 +{Math.max(0, hud.dailyCoins - hud.dailyWholesaleCost - hud.dailyStaffShare)}
                    </div>
                    <div className="stat-label">
                      {hud.dailyWholesaleCost + hud.dailyStaffShare > 0
                        ? `Net (${hud.dailyCoins} − ${hud.dailyWholesaleCost} supplies${hud.dailyStaffShare > 0 ? ` − ${hud.dailyStaffShare} staff` : ''})`
                        : 'Coins Earned'}
                    </div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-value">♥ +{hud.dailyHearts}</div>
                    <div className="stat-label">Cozy Hearts</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-value">🎫 {hud.cozyStamps}</div>
                    <div className="stat-label">Cozy Stamps</div>
                  </div>
                </div>
                {(() => {
                  const goals = getDailyGoalTargets(hud.dayNumber, difficulty, dayDuration);
                  const rep = getReputationForHearts(hud.cozyHearts);
                  const tipPct = Math.round(rep.tipMultiplier * 100);
                  const nextWeather = DAY_WEATHER_META[getWeatherForDay(hud.dayNumber + 1)];
                  const nextSeason = SEASON_META[getSeasonForDay(hud.dayNumber + 1)];
                  const medalLabel =
                    hud.dailyMedal === 'gold'
                      ? '🥇 Gold Service Medal (+1 🎫)!'
                      : hud.dailyMedal === 'silver'
                        ? '🥈 Silver Service Medal!'
                        : hud.dailyMedal === 'bronze'
                          ? '🥉 Bronze Service Medal!'
                          : '🎯 Daily Goal Progress';
                  const knownRegulars = Object.entries(hud.regulars)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 6);
                  return (
                    <>
                      <div className="medal-summary-bar">
                        <strong>{medalLabel}</strong>
                        <span>
                          Bronze {goals.bronze} · Silver {goals.silver} · Gold {goals.gold}
                        </span>
                      </div>
                      <div
                        className={`contract-summary-bar${hud.dailyContract.completed ? ' done' : ''}`}
                      >
                        <strong>
                          {hud.dailyContract.completed ? '✅' : '📜'} Contract:{' '}
                          {hud.dailyContract.title}
                        </strong>
                        <span>
                          {hud.dailyContract.progress}/{hud.dailyContract.target} · Reward +
                          {hud.dailyContract.rewardCoins}c &amp; +{hud.dailyContract.rewardStamps} 🎫
                        </span>
                      </div>
                      <div className="reputation-summary-bar">
                        <div>
                          <strong>
                            {rep.stars}★ {rep.title}
                          </strong>{' '}
                          <span>
                            (+{tipPct}% tips · {rep.maxCustomers} max guests)
                          </span>
                        </div>
                        <span>
                          {rep.nextHearts
                            ? `${hud.cozyHearts}/${rep.nextHearts} ♥ to ${rep.stars + 1}★`
                            : 'Max 10★ Grand Oasis!'}
                          {' · '}Tomorrow: {nextSeason.icon} {nextWeather.icon} {nextWeather.shortTag}
                        </span>
                      </div>
                      {knownRegulars.length > 0 && (
                        <div className="regulars-strip" aria-label="Neighborhood Regulars">
                          <span className="regulars-label">💛 Regulars:</span>
                          {knownRegulars.map(([name, visits]) => (
                            <span key={name} className="regular-chip">
                              {name} <strong>Lv{getRegularFriendshipLevel(visits)}</strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
                {hud.criticReview && (
                  <div className="critic-review-card" role="note" aria-label="VIP Critic Review">
                    <div className="critic-review-header">
                      <span>⭐ Daily Gazette Café Review</span>
                      <span>★★★★★</span>
                    </div>
                    <p className="critic-review-quote">{hud.criticReview}</p>
                  </div>
                )}
              </>
            ) : (
              <div>
                {(
                  [
                    [1, 'Tier 1 · Cart Foundations (Days 1–16)'],
                    [2, 'Tier 2 · Busy Yard & Staff (Days 17–40)'],
                    [3, 'Tier 3 · Artisan Craft & Patio (Days 41–72)'],
                    [4, 'Tier 4 · Grand Botanical Estate (Days 73–105+)'],
                  ] as const
                ).map(([tierNum, tierHeading]) => {
                  const tierItems = UPGRADE_CATALOG.filter((u) => u.tier === tierNum);
                  return (
                    <div key={tierNum} className="shop-tier-group">
                      <span className="settings-label">{tierHeading}</span>
                      <div className="shop-grid">
                        {tierItems.map((upg) => {
                          const owned = hud.purchasedUpgrades.includes(upg.id);
                          const lockReason =
                            !owned && stateRef.current
                              ? getUpgradeLockReason(stateRef.current, upg.id)
                              : null;
                          const canAfford = hud.coins >= upg.price;
                          return (
                            <div
                              key={upg.id}
                              className={`shop-item ${owned ? 'owned' : ''}${lockReason ? ' locked' : ''}`}
                            >
                              <div>
                                <div className="shop-item-head">
                                  <span>
                                    {upg.icon} {upg.name}
                                  </span>
                                </div>
                                <p className="shop-item-desc">{upg.description}</p>
                              </div>
                              {owned ? (
                                <span className="owned-tag">Owned ✓</span>
                              ) : lockReason ? (
                                <span className="lock-tag" title={lockReason}>
                                  🔒 {lockReason}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="buy-btn"
                                  disabled={!canAfford}
                                  onClick={() => handleBuyUpgrade(upg.id)}
                                >
                                  Buy · 🪙 {upg.price}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <span className="settings-label">
                  Placeable 3D Yard Decor · Yard Charm Seated Bonus: +{hud.yardCharmBonus}c
                </span>
                <div className="shop-grid">
                  {YARD_PROP_CATALOG.map((prop) => {
                    const canAfford = hud.coins >= prop.price;
                    return (
                      <div key={prop.kind} className="shop-item">
                        <div>
                          <div className="shop-item-head">
                            <span>
                              {prop.icon} {prop.name}
                            </span>
                            <span className="charm-pill">✨ +{prop.charm} Charm</span>
                          </div>
                          <p className="shop-item-desc">{prop.description}</p>
                        </div>
                        <button
                          type="button"
                          className="buy-btn"
                          disabled={!canAfford}
                          onClick={() => handleBuyProp(prop.kind)}
                        >
                          Add · 🪙 {prop.price}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="summary-footer">
              <button
                type="button"
                className="hud-btn"
                onClick={handleEnterDecorMode}
              >
                🌿 Decorate Yard
              </button>
              <button
                type="button"
                className="hud-btn primary"
                onClick={handleStartNextDay}
              >
                ☀️ Open Day {hud.dayNumber + 1} (07:00)
              </button>
            </div>
            {hud.connectedGamepads > 0 && (
              <div className="gamepad-ui-hint">
                🎮 D-Pad/Stick: Navigate · A: Select · LB/RB: Summary/Shop · Y: Open Day{' '}
                {hud.dayNumber + 1}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recipes & Controls Help Modal */}
      {modal === 'help' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Recipes & Controls Help"
          onClick={() => setModal('none')}
        >
          <div className="settings-card" onClick={(e) => e.stopPropagation()}>
            <div className="settings-header">
              <h2 className="settings-title">Recipes &amp; Yard Guide</h2>
              <button
                type="button"
                className="hud-btn"
                onClick={() => setModal('none')}
              >
                Close
              </button>
            </div>

            <div className="settings-section">
              <span className="settings-label">
                Counter Service &amp; Cozy Recipes (Zero Burn!)
              </span>
              <div className="controls-grid">
                <div className="control-row">
                  <div>
                    <strong>☕ Espresso ({MENU_PRICES.espresso_cup} coins):</strong> Bean Grinder →
                    Espresso &amp; Steam Bar → Serve at front Counter
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🥛 Latte ({MENU_PRICES.latte_cup} coins):</strong> Press Action 2 (
                    <code>F</code> / <code>.</code>) at the Espresso &amp; Steam Bar to steam milk
                    directly into an Espresso!
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🍮 Caramel Latte ({MENU_PRICES.caramel_latte} coins):</strong> Hold a
                    Latte at the <strong>Serving Counter</strong> or Espresso Bar and press Action 2
                    (<code>F</code> / <code>.</code> / <code>Y</code>) to pump golden Caramel Syrup!
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🪴 Botanical Nursery ({MENU_PRICES.potted_monstera} / {MENU_PRICES.potted_fern} coins):</strong>{' '}
                    Visit the <strong>Botanical Nursery</strong> on the right patio — Mist plants
                    first (<code>E</code> / <code>Enter</code>) for a <strong>Lush +2c &amp; +♥</strong>{' '}
                    bonus, then wrap a <strong>Monstera</strong> (<code>Q</code> / <code>/</code>) or{' '}
                    <strong>Boston Fern</strong> (<code>F</code> / <code>.</code>)!
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🧊 Iced Latte ({MENU_PRICES.iced_latte} coins):</strong> Bring an
                    Espresso to the <strong>Cold &amp; Matcha Bar</strong> (<code>E</code> /{' '}
                    <code>Enter</code>) — or combine Espresso + Ice Cup!
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🍵 Iced Matcha ({MENU_PRICES.iced_matcha} coins):</strong> Press Action
                    2 (<code>F</code> / <code>.</code>) at the <strong>Cold &amp; Matcha Bar</strong>{' '}
                    to whisk chilled ceremonial matcha.
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🥐 Croissants ({MENU_PRICES.croissant} coins):</strong> Dough Bench
                    Action 1 (<code>Q</code> / <code>/</code>) → Stone Oven → Glass Display (warm
                    bonus 45s!)
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🍞 Sourdough ({MENU_PRICES.sourdough_loaf} coins):</strong> Dough Bench
                    Action 2 (<code>F</code> / <code>.</code>) → Stone Oven → Serve or Display
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🥑 Avocado Toast ({MENU_PRICES.avocado_toast} coins ×2):</strong> Place
                    a baked Sourdough Loaf on the <strong>Brunch Cutting Board</strong> (
                    <code>E</code> / <code>Enter</code>) &amp; slice with Action 1 (<code>Q</code> /{' '}
                    <code>/</code>) for <strong>2 portions</strong>!
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>★ Sweet Spot, Spills &amp; VIP Critic:</strong> Tap Pickup/Action inside
                    the <strong>gold ring zone (68%–96%)</strong> while brewing, whisking, kneading,
                    or slicing for a <strong>★ Perfect (+2 coins, or +1c/croissant &amp; +1 ♥)</strong>{' '}
                    early pull! Wipe coffee spills with Action 1 (<code>Q</code> / <code>/</code>),
                    wash Dirty Trays at the Sink, refill stations with a Pantry Basket, and impress
                    the <strong>12:30 VIP Critic</strong> for +{COZY_BONUSES.vipTipCoins} coins &amp; a 5-star review!
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <span className="settings-label">Local Co-op Controls (Live Prompts Show Above Every Station!)</span>
              <div className="controls-grid">
                <div className="control-row">
                  <span className="tag-swatch p1" />
                  <div>
                    <strong>Player 1 (Bari — Terracotta):</strong> WASD · <code>Z</code>/<code>C</code> or Mouse Look · <code>R</code> 180° Flip · <code>E</code>/Space
                    Pickup · <code>Q</code> Action 1 · <code>F</code> Action 2
                  </div>
                </div>
                <div className="control-row">
                  <span className="tag-swatch p2" />
                  <div>
                    <strong>Player 2 (Milo — Sage):</strong> Arrows · <code>[</code>/<code>]</code> Look · <code>,</code> 180° Flip · <code>Enter</code>/RShift
                    Pickup · <code>/</code> Action 1 · <code>.</code> Action 2
                  </div>
                </div>
                <div className="control-row">
                  <span className="tag-swatch pad" />
                  <div>
                    <strong>Gamepads (Best for POV!):</strong> Left Stick Move · Right Stick Look · <code>B</code>/<code>LB</code> 180° Flip · <code>A</code>/<code>RT</code> Pickup ·{' '}
                    <code>X</code>/Square Action 1 · <code>Y</code>/Triangle Action 2 · <code>Start</code> Pause/Settings
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {modal === 'settings' && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Game Settings"
          onClick={() => {
            setModal('none');
            setConfirmReset(false);
          }}
        >
          <div className="settings-card" onClick={(e) => e.stopPropagation()}>
            <div className="settings-header">
              <h2 className="settings-title">Crumb &amp; Cup Settings</h2>
              <button
                type="button"
                className="hud-btn"
                onClick={() => {
                  setModal('none');
                  setConfirmReset(false);
                }}
              >
                Close
              </button>
            </div>

            <div className="settings-section">
              <span className="settings-label">
                Camera View &amp; Split-Screen (Auto-Saved)
              </span>
              <div className="duration-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <button
                  type="button"
                  className={`duration-option ${cameraMode === 'first_person' ? 'active' : ''}`}
                  onClick={() => handleSelectCameraMode('first_person')}
                >
                  🎥 First-Person Split-Screen
                </button>
                <button
                  type="button"
                  className={`duration-option ${cameraMode === 'isometric' ? 'active' : ''}`}
                  onClick={() => handleSelectCameraMode('isometric')}
                >
                  🗺️ Isometric Diorama
                </button>
              </div>
              {cameraMode === 'first_person' && (
                <div
                  className="duration-grid"
                  style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginTop: '8px' }}
                >
                  <button
                    type="button"
                    className={`duration-option ${splitLayout === 'vertical' ? 'active' : ''}`}
                    onClick={() => handleSelectSplitLayout('vertical')}
                  >
                    ◫ Left / Right Split
                  </button>
                  <button
                    type="button"
                    className={`duration-option ${splitLayout === 'horizontal' ? 'active' : ''}`}
                    onClick={() => handleSelectSplitLayout('horizontal')}
                  >
                    ⬓ Top / Bottom Split
                  </button>
                </div>
              )}
            </div>

            <div className="settings-section">
              <span className="settings-label">
                Café Pace &amp; Challenge (Auto-Saved)
              </span>
              <div className="duration-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <button
                  type="button"
                  className={`duration-option ${difficulty === 'cozy' ? 'active' : ''}`}
                  onClick={() => handleSelectDifficulty('cozy')}
                >
                  🌿 Cozy (Relaxed)
                </button>
                <button
                  type="button"
                  className={`duration-option ${difficulty === 'bustling' ? 'active' : ''}`}
                  onClick={() => handleSelectDifficulty('bustling')}
                >
                  ⚡ Bustling (Challenging)
                </button>
              </div>
            </div>

            <div className="settings-section">
              <span className="settings-label">
                Day Length (07:00–19:00 · Auto-Saved)
              </span>
              <div className="duration-grid">
                {DAY_DURATION_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={`duration-option ${
                      dayDuration === option ? 'active' : ''
                    }`}
                    onClick={() => handleSelectDayDuration(option)}
                  >
                    {DAY_DURATION_LABELS[option]}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-section">
              <span className="settings-label">
                Controller Vibration (Gamepad Haptics · Auto-Saved)
              </span>
              <div className="duration-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <button
                  type="button"
                  className={`duration-option ${hapticsEnabled ? 'active' : ''}`}
                  onClick={() => handleToggleHaptics(true)}
                >
                  🎮 Vibration On
                </button>
                <button
                  type="button"
                  className={`duration-option ${!hapticsEnabled ? 'active' : ''}`}
                  onClick={() => handleToggleHaptics(false)}
                >
                  🔇 Vibration Off
                </button>
              </div>
            </div>

            <div className="settings-section">
              <span className="settings-label">Local Co-op Controls</span>
              <div className="controls-grid">
                <div className="control-row">
                  <span className="tag-swatch p1" />
                  <div>
                    <strong>P1 (Bari):</strong> WASD · Z/C or Mouse Look · <code>R</code> 180° Flip · E Pickup · Q Action 1 · F Action 2
                  </div>
                </div>
                <div className="control-row">
                  <span className="tag-swatch p2" />
                  <div>
                    <strong>P2 (Milo):</strong> Arrows · [ / ] Look · <code>,</code> 180° Flip · Enter Pickup · / Action 1 · . Action 2
                  </div>
                </div>
                <div className="control-row">
                  <span className="tag-swatch pad" />
                  <div>
                    <strong>2 Gamepads (Best for POV!):</strong> Left Stick Move · Right Stick Look · <code>B</code>/<code>LB</code> 180° Flip · <code>A</code>/<code>RT</code> Pickup · <code>X</code> Action 1 · <code>Y</code> Action 2
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-section" style={{ marginBottom: 0 }}>
              <span className="settings-label">Saved Progress</span>
              {!confirmReset ? (
                <button
                  type="button"
                  className="hud-btn danger"
                  onClick={() => setConfirmReset(true)}
                >
                  Reset Saved Café Progress
                </button>
              ) : (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 700 }}>
                    Start fresh from Day 1?
                  </span>
                  <button
                    type="button"
                    className="hud-btn primary"
                    onClick={handleResetSave}
                  >
                    Yes, Reset
                  </button>
                  <button
                    type="button"
                    className="hud-btn"
                    onClick={() => setConfirmReset(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
