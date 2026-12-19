import { ITEM_LABELS } from '../game/config';
import type { OrderTicketSnapshot } from '../game/engine';
import type { ItemKind, MenuItemKind, PartyKind } from '../game/types';

const MENU_EMOJI: Record<MenuItemKind, string> = {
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

const PARTY_ICON: Record<PartyKind, string> = {
  solo: '👤',
  couple: '💕',
  family: '👨‍👩‍👧',
};

interface OrderTicketRailProps {
  tickets: readonly OrderTicketSnapshot[];
  p1Held: ItemKind | null;
  p2Held: ItemKind | null;
  orderBoardOwned?: boolean;
  layoutMode?: 'isometric' | 'fp-vertical' | 'fp-horizontal';
}

export function OrderTicketRail({
  tickets,
  p1Held,
  p2Held,
  orderBoardOwned = true,
  layoutMode = 'isometric',
}: OrderTicketRailProps) {
  // Track single-use held highlight across the whole queue (smart P1/P2 match tags unlocked by Digital Order Board!)
  let p1Used = false;
  let p2Used = false;

  return (
    <aside
      className={`order-ticket-rail${layoutMode === 'fp-vertical' ? ' centered' : ''}${layoutMode === 'fp-horizontal' ? ' fp-horizontal' : ''}`}
      aria-label="Digital Order Board"
    >
      <div className="ticket-rail-badge">
        {orderBoardOwned ? '📟 Pro Board' : '📋 Orders'}
      </div>
      {tickets.length === 0 ? (
        <div className="ticket-empty-pill">All caught up — cozy calm ☕</div>
      ) : (
        tickets.map((ticket) => (
            <div
              key={ticket.customerId}
              className={`order-ticket-card party-${ticket.partyKind}${ticket.isVip ? ' vip-ticket' : ''}${!ticket.arrivedAtCounter ? ' approaching-ticket' : ''}`}
            >
              <div className="ticket-head">
                <span className="ticket-num">#{ticket.ticketNumber}</span>
                <span className="ticket-party">
                  {ticket.isVip ? '⭐' : PARTY_ICON[ticket.partyKind]} {ticket.partyLabel}
                </span>
                {!ticket.arrivedAtCounter && (
                  <span
                    className="ticket-walking-tag"
                    title="Approaching the counter — prepare their order!"
                  >
                    🚶
                  </span>
                )}
                <span
                  className="ticket-seat-tag"
                  title={ticket.seatKind === 'table' ? 'Dine-In (uses clean tray)' : 'Take-Away'}
                >
                  {ticket.seatKind === 'table' ? '🪑' : '🛍️'}
                </span>
              </div>

              <div className="ticket-items">
                {ticket.items.map((entry, idx) => {
                  const matchP1 =
                    orderBoardOwned &&
                    ticket.arrivedAtCounter &&
                    !entry.done &&
                    !p1Used &&
                    p1Held === entry.item;
                  if (matchP1) p1Used = true;
                  const matchP2 =
                    orderBoardOwned &&
                    ticket.arrivedAtCounter &&
                    !entry.done &&
                    !p2Used &&
                    !matchP1 &&
                    p2Held === entry.item;
                  if (matchP2) p2Used = true;

                  return (
                    <div
                      key={`${ticket.customerId}-${idx}`}
                      className={`ticket-item-chip${entry.done ? ' done' : ''}${matchP1 ? ' match-p1' : ''}${matchP2 ? ' match-p2' : ''}`}
                    >
                      <span>{MENU_EMOJI[entry.item]}</span>
                      <span className="ticket-item-name">
                        {ITEM_LABELS[entry.item]}
                      </span>
                      {entry.done && <span className="ticket-check">✓</span>}
                      {matchP1 && <span className="ticket-match-tag p1">P1</span>}
                      {matchP2 && <span className="ticket-match-tag p2">P2</span>}
                    </div>
                  );
                })}
              </div>

              <div className="ticket-patience-track" aria-hidden="true">
                <div
                  className={`ticket-patience-fill${ticket.patienceRatio < 0.35 ? ' warm' : ''}`}
                  style={{ width: `${Math.round(ticket.patienceRatio * 100)}%` }}
                />
              </div>
            </div>
          ))
      )}
    </aside>
  );
}
