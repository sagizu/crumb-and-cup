import { useEffect, useRef, useState } from 'react';
import { CozyAudio } from '../game/audio';
import {
  DAY_DURATION_LABELS,
  DAY_DURATION_OPTIONS,
  DEFAULT_DAY_DURATION,
  MENU_PRICES,
} from '../game/config';
import {
  createInitialState,
  setDayDuration,
  setMuted,
  stepGame,
} from '../game/engine';
import { InputManager } from '../game/input';
import { CrumbAndCupRenderer } from '../game/renderer';
import type { DayDurationSeconds, GameState } from '../game/types';
import './App.css';

interface HudSnapshot {
  dayNumber: number;
  coins: number;
  cozyHearts: number;
  servedCount: number;
  isOpen: boolean;
  statusHint: string;
  connectedGamepads: number;
}

type ActiveModal = 'none' | 'settings' | 'help';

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

  const [modal, setModal] = useState<ActiveModal>('none');
  const [dayDuration, setDayDurationState] =
    useState<DayDurationSeconds>(DEFAULT_DAY_DURATION);
  const [muted, setMutedState] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    dayNumber: 1,
    coins: 0,
    cozyHearts: 3,
    servedCount: 0,
    isOpen: true,
    statusHint: '',
    connectedGamepads: 0,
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
      if (hudTimer >= 0.12) {
        hudTimer = 0;
        const visibleHint =
          state.statusHint === initialHint ? '' : state.statusHint;
        setHud((prev) => {
          if (
            prev.coins === state.coins &&
            prev.cozyHearts === state.cozyHearts &&
            prev.servedCount === state.servedCount &&
            prev.isOpen === state.isOpen &&
            prev.statusHint === visibleHint &&
            prev.connectedGamepads === snapshot.connectedGamepads &&
            prev.dayNumber === state.dayNumber
          ) {
            return prev;
          }
          return {
            dayNumber: state.dayNumber,
            coins: state.coins,
            cozyHearts: state.cozyHearts,
            servedCount: state.servedCount,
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
  };

  const handleSelectDayDuration = (duration: DayDurationSeconds) => {
    setDayDurationState(duration);
    if (stateRef.current) setDayDuration(stateRef.current, duration);
  };

  return (
    <div className="app-shell">
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label="Crumb & Cup 3D Cozy Yard"
      />

      {/* Minimal, Airy Top HUD */}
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
          <div className="hud-pill" aria-label="Coins">
            <span>🪙 {hud.coins}</span>
          </div>
          <div className="hud-pill" aria-label="Cozy Hearts">
            <span>♥ {hud.cozyHearts}</span>
          </div>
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
      {hud.statusHint && (
        <div className="toast-anchor" role="status">
          <div className="toast-pill">{hud.statusHint}</div>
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
              <h2 className="settings-title">Recipes &amp; Controls</h2>
              <button
                type="button"
                className="hud-btn"
                onClick={() => setModal('none')}
              >
                Close
              </button>
            </div>

            <div className="settings-section">
              <span className="settings-label">Menu &amp; Cozy Recipes (Zero Burn!)</span>
              <div className="controls-grid">
                <div className="control-row">
                  <div>
                    <strong>☕ Espresso ({MENU_PRICES.espresso_cup} coins):</strong> Grinder →
                    Espresso Machine (3s)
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
                    <strong>🫧 Empty Cups:</strong> Pick up from Picnic Table → Wash Sink (2s)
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
              <span className="settings-label">Day Length (07:00–19:00)</span>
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
