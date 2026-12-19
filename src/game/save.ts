import {
  DEFAULT_DAY_DURATION,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  UPGRADE_CATALOG,
  YARD_PROP_CATALOG,
} from './config';
import { serializeSaveState } from './engine';
import type {
  GameSettings,
  GameState,
  SaveDataV1,
  UpgradeId,
  Vec2,
  YardProp,
  YardPropKind,
} from './types';

const VALID_UPGRADES = new Set<string>(UPGRADE_CATALOG.map((u) => u.id));
const PROP_DEF_BY_KIND = new Map(YARD_PROP_CATALOG.map((p) => [p.kind, p]));

export function sanitizeSettings(
  raw: (Partial<Omit<GameSettings, 'dayDurationSeconds'>> & { dayDurationSeconds?: number }) | undefined,
): GameSettings {
  const dur = raw?.dayDurationSeconds;
  let dayDurationSeconds: GameSettings['dayDurationSeconds'] = DEFAULT_DAY_DURATION;
  if (dur === 210 || dur === 300 || dur === 480) {
    dayDurationSeconds = dur;
  } else if (dur === 600) {
    dayDurationSeconds = 300;
  } else if (dur === 720) {
    dayDurationSeconds = 480;
  }
  return {
    dayDurationSeconds,
    muted: Boolean(raw?.muted),
    difficulty: raw?.difficulty === 'bustling' ? 'bustling' : 'cozy',
    cameraMode: raw?.cameraMode === 'isometric' ? 'isometric' : 'first_person',
    splitLayout: raw?.splitLayout === 'horizontal' ? 'horizontal' : 'vertical',
    hapticsEnabled: raw?.hapticsEnabled !== false,
  };
}

function sanitizeFiniteInt(value: unknown, min: number, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= min) {
    return Math.floor(value);
  }
  return fallback;
}

interface DesktopBridge {
  isDesktop?: boolean;
  readSaveSync?: () => string | null;
  writeSave?: (json: string) => void;
  clearSave?: () => void;
}

function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { crumbDesktop?: DesktopBridge }).crumbDesktop;
  return bridge?.isDesktop ? bridge : null;
}

export function loadSavedGame(): SaveDataV1 | null {
  if (typeof window === 'undefined') return null;

  // 1. Try primary SaveDataV1 payload (native Desktop OS file first if running in Crumb & Cup Desktop App, then localStorage)
  try {
    const desktopRaw = getDesktopBridge()?.readSaveSync?.();
    const raw = desktopRaw ?? window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveDataV1>;
      if (parsed && parsed.version === 1) {
        const purchasedUpgrades = Array.isArray(parsed.purchasedUpgrades)
          ? Array.from(
              new Set(
                parsed.purchasedUpgrades.filter(
                  (u): u is UpgradeId =>
                    typeof u === 'string' && VALID_UPGRADES.has(u),
                ),
              ),
            )
          : [];

        const stationPositions: Record<string, Vec2> = {};
        if (parsed.stationPositions && typeof parsed.stationPositions === 'object') {
          for (const [id, pos] of Object.entries(parsed.stationPositions)) {
            if (
              pos &&
              typeof pos.x === 'number' &&
              typeof pos.y === 'number' &&
              Number.isFinite(pos.x) &&
              Number.isFinite(pos.y)
            ) {
              stationPositions[id] = { x: pos.x, y: pos.y };
            }
          }
        }

        const seenPropIds = new Set<string>();
        const yardProps: YardProp[] = [];
        if (Array.isArray(parsed.yardProps)) {
          for (const p of parsed.yardProps) {
            if (
              !p ||
              typeof p.id !== 'string' ||
              seenPropIds.has(p.id) ||
              typeof p.kind !== 'string' ||
              typeof p.x !== 'number' ||
              typeof p.y !== 'number' ||
              !Number.isFinite(p.x) ||
              !Number.isFinite(p.y)
            ) {
              continue;
            }
            const def = PROP_DEF_BY_KIND.get(p.kind as YardPropKind);
            if (!def) continue;
            seenPropIds.add(p.id);
            yardProps.push({
              id: p.id,
              kind: def.kind,
              label: def.name,
              x: p.x,
              y: p.y,
              w: def.w,
              h: def.h,
            });
          }
        }

        const regulars: Record<string, number> = {};
        if (parsed.regulars && typeof parsed.regulars === 'object') {
          for (const [name, count] of Object.entries(parsed.regulars)) {
            if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
              regulars[name] = Math.floor(count);
            }
          }
        }

        return {
          version: 1,
          dayNumber: sanitizeFiniteInt(parsed.dayNumber, 1, 1),
          coins: sanitizeFiniteInt(parsed.coins, 0, 0),
          cozyHearts: sanitizeFiniteInt(parsed.cozyHearts, 0, 3),
          servedCount: sanitizeFiniteInt(parsed.servedCount, 0, 0),
          cozyStamps: sanitizeFiniteInt(parsed.cozyStamps, 0, 0),
          regulars,
          settings: sanitizeSettings(parsed.settings),
          purchasedUpgrades,
          stationPositions,
          yardProps,
        };
      }
    }
  } catch {
    // Fall through to legacy settings fallback
  }

  // 2. Fallback migration from legacy settings-only storage key
  try {
    const legacySettingsRaw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (legacySettingsRaw) {
      const legacySettings = sanitizeSettings(
        JSON.parse(legacySettingsRaw) as Partial<GameSettings>,
      );
      return {
        version: 1,
        dayNumber: 1,
        coins: 0,
        cozyHearts: 3,
        servedCount: 0,
        settings: legacySettings,
        purchasedUpgrades: [],
        stationPositions: {},
        yardProps: [],
      };
    }
  } catch {
    // Ignore corrupt or unavailable localStorage
  }

  return null;
}

export function persistSavedGame(state: GameState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = serializeSaveState(state);
    const serialized = JSON.stringify(payload);
    getDesktopBridge()?.writeSave?.(serialized);
    window.localStorage.setItem(SAVE_STORAGE_KEY, serialized);
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify(payload.settings),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function clearSavedGame(): void {
  if (typeof window === 'undefined') return;
  try {
    getDesktopBridge()?.clearSave?.();
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore errors
  }
}
