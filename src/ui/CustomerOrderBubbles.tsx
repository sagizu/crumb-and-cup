import { COZY_BONUSES } from '../game/config';
import type { MenuItemKind, OrderEntry, PartyKind } from '../game/types';

export interface ProjectedOrderBubble {
  customerId: number;
  partyKind: PartyKind;
  partyLabel: string;
  isVip?: boolean;
  items: readonly OrderEntry[];
  screenX: number;
  screenY: number;
}

const SHORT_ITEM_LABEL: Record<MenuItemKind, string> = {
  espresso_cup: 'Espresso',
  latte_cup: 'Latte',
  caramel_latte: 'Caramel Latte',
  iced_latte: 'Iced Latte',
  iced_matcha: 'Iced Matcha',
  croissant: 'Croissant',
  sourdough_loaf: 'Sourdough',
  avocado_toast: 'Avo Toast',
  potted_monstera: 'Monstera',
  potted_fern: 'Boston Fern',
};

const ITEM_ICON: Record<MenuItemKind, string> = {
  espresso_cup: '☕',
  latte_cup: '🥛',
  caramel_latte: '🍮',
  iced_latte: '🧊',
  iced_matcha: '🍵',
  croissant: '🥐',
  sourdough_loaf: '🍞',
  avocado_toast: '🥑',
  potted_monstera: '🪴',
  potted_fern: '🌿',
};

function getPartyTag(
  partyKind: PartyKind,
  count: number,
  isVip?: boolean,
): string | null {
  if (isVip) return `⭐ VIP Critic +${COZY_BONUSES.vipTipCoins}`;
  if (partyKind === 'family') return `👨‍👩‍👧 Family +${COZY_BONUSES.familyTipCoins}`;
  if (partyKind === 'couple') return `💕 Couple +${COZY_BONUSES.coupleTipCoins}`;
  if (count >= 2) return `★ Combo +${COZY_BONUSES.comboTipCoins}`;
  return null;
}

interface CustomerOrderBubblesProps {
  bubbles: readonly ProjectedOrderBubble[];
}

/**
 * Razor-sharp HTML/CSS order bubbles projected directly above waiting counter customers.
 * Stays crisp and readable on every screen size & aspect ratio, with automatic horizontal
 * spacing so adjacent counter slots never overlap each other.
 */
export function CustomerOrderBubbles({ bubbles }: CustomerOrderBubblesProps) {
  if (bubbles.length === 0) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  // Sort left-to-right and separate horizontally with generous air gap so adjacent bubbles NEVER overlap
  const sorted = bubbles
    .map((b) => ({
      ...b,
      estW: b.items.length >= 2 ? 174 : 102,
      x: b.screenX,
      y: Math.min(vh - 96, Math.max(120, b.screenY + 4)),
    }))
    .sort((a, b) => a.x - b.x);

  // Three-pass horizontal separation preserving order & viewport bounds
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const minGap = (prev.estW + curr.estW) * 0.5 + 14;
      const dist = curr.x - prev.x;
      if (dist < minGap) {
        const push = (minGap - dist) * 0.5;
        prev.x -= push;
        curr.x += push;
      }
    }
    for (const b of sorted) {
      const half = b.estW * 0.5 + 10;
      b.x = Math.max(half, Math.min(vw - half, b.x));
    }
  }

  return (
    <div className="order-bubble-layer" aria-label="Customer Orders">
      {sorted.map((bubble) => {
        const partyTag = getPartyTag(
          bubble.partyKind,
          bubble.items.length,
          bubble.isVip,
        );
        return (
          <div
            key={bubble.customerId}
            className={`customer-order-bubble party-${bubble.partyKind}${bubble.isVip ? ' vip-critic' : ''}`}
            style={{
              left: `${Math.round(bubble.x)}px`,
              top: `${Math.round(bubble.y)}px`,
            }}
          >
            <div className="bubble-pointer" aria-hidden="true" />
            {partyTag && (
              <div
                className={`bubble-party-tag party-${bubble.partyKind}${bubble.isVip ? ' vip-critic' : ''}`}
              >
                {partyTag}
              </div>
            )}
            <div className="bubble-items-list">
              {bubble.items.map((entry, idx) => (
                <div
                  key={`${bubble.customerId}-${idx}`}
                  className={`bubble-item-row${entry.done ? ' done' : ''}`}
                >
                  <span className="bubble-item-icon">{ITEM_ICON[entry.item]}</span>
                  <span className="bubble-item-label">
                    {SHORT_ITEM_LABEL[entry.item]}
                  </span>
                  {entry.done && <span className="bubble-check">✓</span>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
