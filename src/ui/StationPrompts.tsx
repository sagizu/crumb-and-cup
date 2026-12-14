import type { InputMode, PlayerId, PlayerStationPrompt, PromptActionSlot } from '../game/types';

export interface ProjectedPrompt {
  prompt: PlayerStationPrompt;
  screenX: number;
  screenY: number;
}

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

function estimateCardHeight(prompt: PlayerStationPrompt): number {
  const headerH = 26;
  const subH = prompt.subtitle ? 16 : 0;
  const actionsH = prompt.actions.length * 22;
  return headerH + subH + actionsH + 14;
}

interface StationPromptsProps {
  prompts: readonly ProjectedPrompt[];
  orderBoardActive?: boolean;
}

export function StationPrompts({
  prompts,
  orderBoardActive = false,
}: StationPromptsProps) {
  if (prompts.length === 0) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardHalfW = 104;

  // Compute clamped screen coordinates first, accounting for card height so top edge never enters the top HUD or Order Board
  const computeMinTop = (x: number, estH: number) =>
    (orderBoardActive && x < 740 ? 186 : 56) + estH;

  const positioned = prompts.map(({ prompt, screenX, screenY }) => {
    const estH = estimateCardHeight(prompt);
    const x = Math.max(cardHalfW + 8, Math.min(vw - cardHalfW - 8, screenX));
    const y = Math.max(computeMinTop(x, estH), Math.min(vh - 46, screenY - 14));
    return { prompt, x, y, estH };
  });

  // Resolve horizontal collision whenever two cards would overlap (same station, same dog, OR adjacent stations!)
  if (positioned.length === 2) {
    const [a, b] = positioned;
    const sameTarget =
      (a.prompt.stationId !== null && a.prompt.stationId === b.prompt.stationId) ||
      (a.prompt.dogId !== null && a.prompt.dogId === b.prompt.dogId);
    const minSepX = 216;
    const dy = Math.abs(a.y - b.y);
    const dx = Math.abs(a.x - b.x);
    if (sameTarget || (dx < minSepX && dy < Math.max(a.estH, b.estH) + 8)) {
      const aLeft = sameTarget ? a.prompt.playerId === 1 : a.x <= b.x;
      const midX = (a.x + b.x) * 0.5;
      const halfSep = minSepX * 0.5;
      if (aLeft) {
        a.x = Math.max(cardHalfW + 8, midX - halfSep);
        b.x = Math.min(vw - cardHalfW - 8, a.x + minSepX);
      } else {
        b.x = Math.max(cardHalfW + 8, midX - halfSep);
        a.x = Math.min(vw - cardHalfW - 8, b.x + minSepX);
      }
      // Re-clamp Y in case horizontal push moved a card underneath the Order Ticket Rail
      a.y = Math.max(computeMinTop(a.x, a.estH), a.y);
      b.y = Math.max(computeMinTop(b.x, b.estH), b.y);
    }
  }

  return (
    <div className="prompt-layer" aria-live="polite">
      {positioned.map(({ prompt, x, y }) => (
        <div
          key={`p${prompt.playerId}`}
          className={`station-prompt-card p${prompt.playerId}`}
          style={{ left: `${Math.round(x)}px`, top: `${Math.round(y)}px` }}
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
