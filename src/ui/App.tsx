import { useEffect, useRef, useState } from 'react';
import { CozyAudio } from '../game/audio';
import {
  DAY_DURATION_LABELS,
  DAY_DURATION_OPTIONS,
  DEFAULT_DAY_DURATION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/config';
import {
  createInitialState,
  setDayDuration,
  setMuted,
  stepGame,
} from '../game/engine';
import { InputManager } from '../game/input';
import { renderGame } from '../game/renderer';
import type { DayDurationSeconds, GameState } from '../game/types';
import './App.css';

interface HudSnapshot {
  dayNumber: number;
  cozyHearts: number;
  isOpen: boolean;
  statusHint: string;
  connectedGamepads: number;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState | null>(null);
  if (!stateRef.current) {
    stateRef.current = createInitialState();
  }
  const audioRef = useRef<CozyAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new CozyAudio();
  }

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dayDuration, setDayDurationState] =
    useState<DayDurationSeconds>(DEFAULT_DAY_DURATION);
  const [muted, setMutedState] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    dayNumber: 1,
    cozyHearts: 3,
    isOpen: true,
    statusHint: stateRef.current.statusHint,
    connectedGamepads: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WORLD_WIDTH * dpr;
    canvas.height = WORLD_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const input = new InputManager();
    input.attach();

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const frame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      const snapshot = input.poll();
      const state = stateRef.current!;
      stepGame(state, snapshot, dt);

      for (const sound of state.pendingSounds) {
        audioRef.current?.play(sound.kind);
      }

      renderGame(ctx, state);

      hudTimer += dt;
      if (hudTimer >= 0.12) {
        hudTimer = 0;
        setHud((prev) => {
          if (
            prev.cozyHearts === state.cozyHearts &&
            prev.isOpen === state.isOpen &&
            prev.statusHint === state.statusHint &&
            prev.connectedGamepads === snapshot.connectedGamepads &&
            prev.dayNumber === state.dayNumber
          ) {
            return prev;
          }
          return {
            dayNumber: state.dayNumber,
            cozyHearts: state.cozyHearts,
            isOpen: state.isOpen,
            statusHint: state.statusHint,
            connectedGamepads: snapshot.connectedGamepads,
          };
        });
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      input.detach();
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMutedState(next);
    if (stateRef.current) setMuted(stateRef.current, next);
    audioRef.current?.setMuted(next);
  };

  const handleSelectDayDuration = (duration: DayDurationSeconds) => {
    setDayDurationState(duration);
    if (stateRef.current) setDayDuration(stateRef.current, duration);
  };

  return (
    <div className="app-shell">
      <div className="stage-frame">
        <canvas
          ref={canvasRef}
          className="game-canvas"
          aria-label="Crumb & Cup Cozy Yard"
        />

        {/* Top HUD */}
        <header className="hud-top">
          <div className="hud-group">
            <div className="hud-pill brand-pill">
              <span className="brand-dot" />
              Crumb &amp; Cup
            </div>
            <div className="hud-pill">
              <span>Day {hud.dayNumber} · 07:00</span>
              <span className={`status-badge ${hud.isOpen ? 'open' : 'closed'}`}>
                {hud.isOpen ? 'Open' : 'Closed'}
              </span>
            </div>
            <div className="hud-pill" aria-label="Cozy Hearts">
              <span>♥ {hud.cozyHearts}</span>
            </div>
            {hud.connectedGamepads > 0 && (
              <div className="hud-pill">
                🎮 {hud.connectedGamepads} Gamepad
                {hud.connectedGamepads > 1 ? 's' : ''}
              </div>
            )}
          </div>

          <div className="hud-group">
            <button
              type="button"
              className="hud-btn"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? '🔇 Muted' : '🔊 Sound'}
            </button>
            <button
              type="button"
              className="hud-btn"
              onClick={() => setSettingsOpen(true)}
            >
              ⚙ Settings
            </button>
          </div>
        </header>

        {/* Bottom Cozy Hint & Controls Legend */}
        <footer className="hud-bottom">
          <div className="hint-pill" role="status">
            {hud.statusHint}
          </div>
          <div className="controls-pill">
            <span className="player-tag">
              <span className="tag-swatch p1" />
              P1: WASD · E/Space Pickup · Q Action
            </span>
            <span className="player-tag">
              <span className="tag-swatch p2" />
              P2: Arrows · Enter Pickup · / Action
            </span>
          </div>
        </footer>

        {/* Settings Modal */}
        {settingsOpen && (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Game Settings"
            onClick={() => setSettingsOpen(false)}
          >
            <div
              className="settings-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="settings-header">
                <h2 className="settings-title">Crumb &amp; Cup Settings</h2>
                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => setSettingsOpen(false)}
                >
                  Close
                </button>
              </div>

              <div className="settings-section">
                <span className="settings-label">
                  Day Length (07:00–19:00)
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
                <ul className="controls-list">
                  <li>
                    <strong>Player 1 (Bari):</strong> WASD to move · E or Space
                    to Pickup/Drop · Q for Action
                  </li>
                  <li>
                    <strong>Player 2 (Milo):</strong> Arrow Keys to move · Enter
                    or Right Shift to Pickup/Drop · / or Right Ctrl for Action
                  </li>
                  <li>
                    <strong>Controllers:</strong> Plug in 1 or 2 gamepads
                    anytime — Left Stick/D-Pad, A/Cross (Pickup), X/Square
                    (Action)
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
