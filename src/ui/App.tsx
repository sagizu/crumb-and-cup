import { useEffect, useRef, useState } from 'react';
import { CozyAudio } from '../game/audio';
import {
  DAY_DURATION_LABELS,
  DAY_DURATION_OPTIONS,
  DAY_WAVES,
  DEFAULT_DAY_DURATION,
  MENU_PRICES,
  SETTINGS_STORAGE_KEY,
  formatClockTime,
  getDayPeriod,
} from '../game/config';
import {
  createInitialState,
  endDayNow,
  setDayDuration,
  setMuted,
  startNextDay,
  stepGame,
} from '../game/engine';
import { InputManager } from '../game/input';
import { CrumbAndCupRenderer } from '../game/renderer';
import type {
  DayDurationSeconds,
  GameSettings,
  GameState,
} from '../game/types';
import './App.css';

interface HudSnapshot {
  dayNumber: number;
  clockText: string;
  periodLabel: string;
  garlandsOn: boolean;
  dayEnded: boolean;
  coins: number;
  cozyHearts: number;
  dailyCoins: number;
  dailyHearts: number;
  dailyServed: number;
  isOpen: boolean;
  statusHint: string;
  connectedGamepads: number;
}

type ActiveModal = 'none' | 'settings' | 'help';

function loadSavedSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { dayDurationSeconds: DEFAULT_DAY_DURATION, muted: false };
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const validDuration =
      parsed.dayDurationSeconds === 480 ||
      parsed.dayDurationSeconds === 600 ||
      parsed.dayDurationSeconds === 720
        ? parsed.dayDurationSeconds
        : DEFAULT_DAY_DURATION;
    return {
      dayDurationSeconds: validDuration,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { dayDurationSeconds: DEFAULT_DAY_DURATION, muted: false };
  }
}

function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function readStartHourParam(): number | undefined {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('startHour');
    if (!val) return undefined;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function App() {
  const savedSettingsRef = useRef<GameSettings | null>(null);
  if (!savedSettingsRef.current) {
    savedSettingsRef.current = loadSavedSettings();
  }

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState | null>(null);
  if (!stateRef.current) {
    stateRef.current = createInitialState({
      ...savedSettingsRef.current,
      startHour: readStartHourParam(),
    });
  }

  const audioRef = useRef<CozyAudio | null>(null);
  if (!audioRef.current) {
    const audio = new CozyAudio();
    audio.setMuted(savedSettingsRef.current.muted);
    audioRef.current = audio;
  }

  const [modal, setModal] = useState<ActiveModal>('none');
  const [dayDuration, setDayDurationState] = useState<DayDurationSeconds>(
    savedSettingsRef.current.dayDurationSeconds,
  );
  const [muted, setMutedState] = useState<boolean>(
    savedSettingsRef.current.muted,
  );
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const s = stateRef.current!;
    return {
      dayNumber: s.dayNumber,
      clockText: formatClockTime(s.dayTimeMinutes),
      periodLabel: DAY_WAVES[getDayPeriod(s.dayTimeMinutes)].label,
      garlandsOn: s.garlandsOn,
      dayEnded: s.dayEnded,
      coins: s.coins,
      cozyHearts: s.cozyHearts,
      dailyCoins: s.dailyCoins,
      dailyHearts: s.dailyHearts,
      dailyServed: s.dailyServed,
      isOpen: s.isOpen,
      statusHint: '',
      connectedGamepads: 0,
    };
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stateRef.current) return;

    const renderer = new CrumbAndCupRenderer(canvas, stateRef.current);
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
    const initialHint = stateRef.current.statusHint;

    const frame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      const snapshot = input.poll();
      const state = stateRef.current!;
      stepGame(state, snapshot, dt);

      for (const sound of state.pendingSounds) {
        audioRef.current?.play(sound.kind);
      }

      renderer.render(state);

      hudTimer += dt;
      if (hudTimer >= 0.14) {
        hudTimer = 0;
        const visibleHint =
          state.statusHint === initialHint ? '' : state.statusHint;
        const clockText = formatClockTime(state.dayTimeMinutes);
        const periodLabel = DAY_WAVES[getDayPeriod(state.dayTimeMinutes)].label;

        setHud((prev) => {
          if (
            prev.clockText === clockText &&
            prev.periodLabel === periodLabel &&
            prev.garlandsOn === state.garlandsOn &&
            prev.dayEnded === state.dayEnded &&
            prev.coins === state.coins &&
            prev.cozyHearts === state.cozyHearts &&
            prev.dailyCoins === state.dailyCoins &&
            prev.dailyHearts === state.dailyHearts &&
            prev.dailyServed === state.dailyServed &&
            prev.isOpen === state.isOpen &&
            prev.statusHint === visibleHint &&
            prev.connectedGamepads === snapshot.connectedGamepads &&
            prev.dayNumber === state.dayNumber
          ) {
            return prev;
          }
          return {
            dayNumber: state.dayNumber,
            clockText,
            periodLabel,
            garlandsOn: state.garlandsOn,
            dayEnded: state.dayEnded,
            coins: state.coins,
            cozyHearts: state.cozyHearts,
            dailyCoins: state.dailyCoins,
            dailyHearts: state.dailyHearts,
            dailyServed: state.dailyServed,
            isOpen: state.isOpen,
            statusHint: visibleHint,
            connectedGamepads: snapshot.connectedGamepads,
          };
        });
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      input.detach();
      renderer.dispose();
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMutedState(next);
    if (stateRef.current) setMuted(stateRef.current, next);
    audioRef.current?.setMuted(next);
    saveSettings({ dayDurationSeconds: dayDuration, muted: next });
  };

  const handleSelectDayDuration = (duration: DayDurationSeconds) => {
    setDayDurationState(duration);
    if (stateRef.current) setDayDuration(stateRef.current, duration);
    saveSettings({ dayDurationSeconds: duration, muted });
  };

  const handleStartNextDay = () => {
    if (!stateRef.current) return;
    startNextDay(stateRef.current);
  };

  const handleWrapUpEarly = () => {
    if (!stateRef.current) return;
    endDayNow(stateRef.current);
    audioRef.current?.play('day_end');
  };

  return (
    <div className="app-shell">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label="Crumb & Cup 3D Cozy Yard"
      />

      {/* Compact, Airy Top HUD */}
      <header className="hud-top">
        <div className="hud-group">
          <div className="hud-pill brand-pill">
            <span className="brand-dot" />
            Crumb &amp; Cup
          </div>
          <div className="hud-pill" aria-label="Day and Clock">
            <span>
              Day {hud.dayNumber} · {hud.clockText}
            </span>
            {hud.garlandsOn ? (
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
          <div className="hud-pill" aria-label="Cozy Hearts">
            <span>♥ {hud.cozyHearts}</span>
          </div>
          {!hud.isOpen && !hud.dayEnded && (
            <button
              type="button"
              className="hud-btn"
              onClick={handleWrapUpEarly}
            >
              Wrap Up Day
            </button>
          )}
          {hud.connectedGamepads > 0 && (
            <div className="hud-pill">🎮 {hud.connectedGamepads}</div>
          )}
        </div>

        <div className="hud-group">
          <button
            type="button"
            className="hud-btn icon-only"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute' : 'Sound On'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            className="hud-btn icon-only"
            onClick={() => setModal(modal === 'help' ? 'none' : 'help')}
            aria-label="Recipes & Controls Help"
            title="Recipes & Controls"
          >
            ?
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={() => setModal(modal === 'settings' ? 'none' : 'settings')}
          >
            ⚙ Settings
          </button>
        </div>
      </header>

      {/* Subtle floating action toast only after interaction */}
      {hud.statusHint && !hud.dayEnded && (
        <div className="toast-anchor" role="status">
          <div className="toast-pill">{hud.statusHint}</div>
        </div>
      )}

      {/* Timer-free Cozy End-of-Day Summary (19:00 or Early Close) */}
      {hud.dayEnded && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="End of Day Summary"
        >
          <div className="settings-card">
            <div className="settings-header">
              <h2 className="settings-title">
                ✨ Day {hud.dayNumber} Complete!
              </h2>
              <span className="status-badge sunset">No Timer · Relax</span>
            </div>
            <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.5 }}>
              The string lights are glowing softly over Crumb &amp; Cup. Take a
              breath and admire your cozy day before opening tomorrow morning.
            </p>
            <div className="summary-stats">
              <div className="stat-box">
                <div className="stat-value">☕ {hud.dailyServed}</div>
                <div className="stat-label">Guests Served</div>
              </div>
              <div className="stat-box">
                <div className="stat-value">🪙 +{hud.dailyCoins}</div>
                <div className="stat-label">Coins Earned</div>
              </div>
              <div className="stat-box">
                <div className="stat-value">♥ +{hud.dailyHearts}</div>
                <div className="stat-label">Cozy Hearts</div>
              </div>
            </div>
            <div className="summary-footer">
              <button
                type="button"
                className="hud-btn primary"
                onClick={handleStartNextDay}
              >
                Open Day {hud.dayNumber + 1} (07:00)
              </button>
            </div>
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
                    <strong>☕ Espresso ({MENU_PRICES.espresso_cup} coins):</strong> Grinder →
                    Espresso Machine (3s) → Serve at front Counter
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🥛 Latte ({MENU_PRICES.latte_cup} coins):</strong> Espresso + Steamed
                    Milk from Frother (combine on Frother, Machine, or Counter!)
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🥐 Croissants ×4 ({MENU_PRICES.croissant} coins):</strong> Dough Bench
                    (Action <code>Q</code> / <code>/</code>) → Stone Oven (10s) → Glass Display
                    (stays warm 45s!)
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🍞 Sourdough ({MENU_PRICES.sourdough_loaf} coins):</strong> Dough Bench
                    (Pickup <code>E</code> / <code>Enter</code>) → Stone Oven (12s) → Serve / Display
                  </div>
                </div>
                <div className="control-row">
                  <div>
                    <strong>🌿 Yard Care &amp; Dogs:</strong> Clear empty cups from picnic tables to
                    the Wash Sink (2s), water the herb pots, fill the dog water bowl, and pet
                    visiting dogs with Action (<code>Q</code> / <code>/</code>) for Cozy Hearts!
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <span className="settings-label">Local Co-op Controls</span>
              <div className="controls-grid">
                <div className="control-row">
                  <span className="tag-swatch p1" />
                  <div>
                    <strong>Player 1 (Bari — Terracotta):</strong> WASD · E/Space Pickup · Q Action
                  </div>
                </div>
                <div className="control-row">
                  <span className="tag-swatch p2" />
                  <div>
                    <strong>Player 2 (Milo — Sage):</strong> Arrows · Enter/RShift Pickup · / or
                    RCtrl Action
                  </div>
                </div>
                <div className="control-row">
                  <span className="tag-swatch pad" />
                  <div>
                    <strong>Gamepads:</strong> Left Stick / D-Pad · A/Cross (Pickup) · X/Square
                    (Action)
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
          onClick={() => setModal('none')}
        >
          <div className="settings-card" onClick={(e) => e.stopPropagation()}>
            <div className="settings-header">
              <h2 className="settings-title">Crumb &amp; Cup Settings</h2>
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
                Day Length (07:00–19:00 · Saved Automatically)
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
              <span className="settings-label">Local Co-op Controls</span>
              <div className="controls-grid">
                <div className="control-row">
                  <span className="tag-swatch p1" />
                  <div>
                    <strong>P1 (Bari):</strong> WASD · E/Space Pickup · Q Action
                  </div>
                </div>
                <div className="control-row">
                  <span className="tag-swatch p2" />
                  <div>
                    <strong>P2 (Milo):</strong> Arrows · Enter/RShift Pickup · / or RCtrl Action
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
