import type { InputMode, PlayerId, PlayerStationPrompt, PromptActionSlot } from '../game/types';

function getKeycapLabel(
  playerId: PlayerId,
  inputMode: InputMode,
  slot: PromptActionSlot,
): string {
  if (inputMode === 'gamepad') {
    if (slot === 'pickup') return 'A';
    if (slot === 'action1') return 'X';
    return 'Y';
  }
  if (playerId === 1) {
    if (slot === 'pickup') return 'E';
    if (slot === 'action1') return 'Q';
    return 'F';
  }
  if (slot === 'pickup') return 'Enter';
  if (slot === 'action1') return '/';
  return '.';
}

interface StationPromptsProps {
  p1Prompt: PlayerStationPrompt | null;
  p2Prompt: PlayerStationPrompt | null;
}

/**
 * Anchors P1 (bottom-left) and P2 (bottom-right) contextual action cards cleanly
 * in the empty grass corners so characters, stations, and customers are NEVER obscured
 * on any viewport aspect ratio.
 */
export function StationPrompts({ p1Prompt, p2Prompt }: StationPromptsProps) {
  const active = [p1Prompt, p2Prompt].filter(
    (p): p is PlayerStationPrompt => p !== null,
  );
  if (active.length === 0) return null;

  return (
    <div className="prompt-dock-layer" aria-live="polite">
      {active.map((prompt) => (
        <div
          key={`p${prompt.playerId}`}
          className={`station-prompt-dock p${prompt.playerId}${prompt.sweetSpot?.active ? ' sweet-active' : ''}`}
        >
          <div className="prompt-header">
            <span className={`prompt-player-pill p${prompt.playerId}`}>
              P{prompt.playerId}
            </span>
            <span className="prompt-title">{prompt.title}</span>
          </div>

          {prompt.subtitle && (
            <div className="prompt-subtitle">{prompt.subtitle}</div>
          )}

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
            <div className="prompt-actions">
              {prompt.actions.map((act) => (
                <div
                  key={`${act.slot}-${act.label}`}
                  className={`prompt-action-row ${act.tone ?? ''}`}
                >
                  <kbd className={`prompt-keycap p${prompt.playerId}`}>
                    {getKeycapLabel(prompt.playerId, prompt.inputMode, act.slot)}
                  </kbd>
                  <span>{act.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
