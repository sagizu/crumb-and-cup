import { ITEM_LABELS } from '../game/config';
import type {
  AlertDirection,
  BehindBackAlert,
  HeldItem,
  InputMode,
  PlayerId,
  PlayerStationPrompt,
  PromptActionSlot,
  SplitLayout,
} from '../game/types';

function getDirectionPrefix(dir: AlertDirection): string {
  if (dir === 'left') return '⬅';
  if (dir === 'right') return '➡';
  return '🔄';
}

function getKeycapLabel(
  playerId: PlayerId,
  inputMode: InputMode,
  slot: PromptActionSlot,
  pointerLocked = false,
): string {
  if (inputMode === 'gamepad') {
    if (slot === 'pickup') return 'A';
    if (slot === 'action1') return 'X';
    return 'Y';
  }
  if (playerId === 1) {
    if (pointerLocked) {
      if (slot === 'pickup') return 'LMB';
      if (slot === 'action1') return 'RMB';
      return 'MMB';
    }
    if (slot === 'pickup') return 'E';
    if (slot === 'action1') return 'Q';
    return 'F';
  }
  if (slot === 'pickup') return 'Enter';
  if (slot === 'action1') return '/';
  return '.';
}

interface SplitScreenHudProps {
  splitLayout: SplitLayout;
  prompts: readonly [PlayerStationPrompt | null, PlayerStationPrompt | null];
  alerts: readonly [readonly BehindBackAlert[], readonly BehindBackAlert[]];
  heldItems: readonly [HeldItem | null, HeldItem | null];
  inputModes: readonly [InputMode, InputMode];
  pointerLocked: boolean;
  onRequestMouseLook: () => void;
}

/**
 * Clean First-Person Split-Screen overlay:
 * - Slim warm-wood split divider (Vertical Left/Right or Horizontal Top/Bottom)
 * - Soft centered cozy reticle per half that glows warm when targeting a station, spill, or dog
 * - Minimal P1/P2 corner badge + held item pill + directional off-screen alerts + contextual action card
 */
export function SplitScreenHud({
  splitLayout,
  prompts,
  alerts,
  heldItems,
  inputModes,
  pointerLocked,
  onRequestMouseLook,
}: SplitScreenHudProps) {
  const players: { id: PlayerId; name: string; idx: 0 | 1 }[] = [
    { id: 1, name: 'Bari', idx: 0 },
    { id: 2, name: 'Milo', idx: 1 },
  ];

  return (
    <div
      className={`split-hud-layer layout-${splitLayout}`}
      aria-label="First-Person Split-Screen HUD"
    >
      <div className={`split-divider layout-${splitLayout}`} aria-hidden="true" />

      {players.map(({ id, name, idx }) => {
        const prompt = prompts[idx];
        const playerAlerts = alerts[idx];
        const held = heldItems[idx];
        const mode = inputModes[idx];
        const hasTarget = Boolean(prompt);
        const flipHint =
          mode === 'gamepad'
            ? 'R-Stick: Look · B/LB: 180° Flip'
            : id === 1
              ? pointerLocked
                ? 'Mouse: Look · LMB/RMB/MMB: Act · R: 180° · Esc: Free'
                : 'Z/C: Turn · R: 180° Flip'
              : '[ / ]: Turn · ,: 180° Flip';

        return (
          <section
            key={id}
            className={`split-pane pane-p${id}`}
            aria-label={`Player ${id} ${name} View`}
          >
            {/* Soft Centered Reticle */}
            <div
              className={`fp-reticle p${id}${hasTarget ? ' active' : ''}`}
              aria-hidden="true"
            />

            {/* Compact Player & Held Item Corner Badge */}
            <div className="split-corner-meta">
              <span className={`prompt-player-pill p${id}`}>
                P{id} {name}
              </span>
              {held && (
                <span className={`fp-held-chip${held.perfect ? ' perfect' : ''}`}>
                  {held.perfect ? '★ ' : ''}
                  {ITEM_LABELS[held.kind]}
                </span>
              )}
              {id === 1 && mode === 'keyboard' && !pointerLocked && (
                <button
                  type="button"
                  className="fp-mouse-lock-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRequestMouseLook();
                  }}
                  title="Optional: Lock mouse for P1 First-Person look (Esc to unlock)"
                >
                  🖱 Mouse Look
                </button>
              )}
            </div>

            {/* Directional Behind-Your-Back Cozy Spatial Alerts (Zero tunnel vision!) */}
            {playerAlerts.length > 0 && (
              <div className="fp-spatial-alerts" aria-live="polite">
                {playerAlerts.map((al) => (
                  <div
                    key={al.id}
                    className={`fp-alert-pill dir-${al.direction}${al.urgent ? ' urgent' : ''}`}
                  >
                    <span>{getDirectionPrefix(al.direction)}</span>
                    <span>
                      {al.icon} {al.label}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom-Centered Contextual Prompt inside this Player's Viewport */}
            <div className="split-bottom-zone">
              {prompt && (
                <div
                  className={`fp-prompt-card p${id}${prompt.sweetSpot?.active ? ' sweet-active' : ''}`}
                >
                  <div className="fp-prompt-head">
                    <span className="prompt-title">{prompt.title}</span>
                    {prompt.subtitle && (
                      <span className="fp-prompt-sub">{prompt.subtitle}</span>
                    )}
                  </div>
                  {prompt.progress !== undefined && (
                    <div
                      className={`sweet-meter-track${prompt.sweetSpot?.active ? ' active' : ''}`}
                      role="progressbar"
                      aria-valuenow={Math.round(prompt.progress * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      {prompt.sweetSpot && (
                        <div
                          className="sweet-meter-zone"
                          style={{
                            left: `${Math.round(prompt.sweetSpot.min * 100)}%`,
                            width: `${Math.round((prompt.sweetSpot.max - prompt.sweetSpot.min) * 100)}%`,
                          }}
                        />
                      )}
                      <div
                        className="sweet-meter-fill"
                        style={{ width: `${Math.min(100, Math.round(prompt.progress * 100))}%` }}
                      />
                      <div
                        className="sweet-meter-needle"
                        style={{ left: `${Math.min(100, Math.round(prompt.progress * 100))}%` }}
                      />
                    </div>
                  )}
                  {prompt.actions.length > 0 && (
                    <div className="fp-prompt-actions">
                      {prompt.actions.map((act) => (
                        <div
                          key={`${act.slot}-${act.label}`}
                          className={`prompt-action-row ${act.tone ?? ''}`}
                        >
                          <kbd className={`prompt-keycap p${id}`}>
                            {getKeycapLabel(id, prompt.inputMode, act.slot, pointerLocked)}
                          </kbd>
                          <span>{act.label}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="fp-controls-whisper">{flipHint}</div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
