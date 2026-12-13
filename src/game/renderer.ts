import { PALETTE, WORLD_HEIGHT, WORLD_WIDTH } from './config';
import type { GameState, HeldItem, Particle, PlayerState, StationState } from './types';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSoftShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha = 0.16,
): void {
  ctx.save();
  ctx.fillStyle = `rgba(59, 42, 34, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawYardBackground(ctx: CanvasRenderingContext2D, time: number): void {
  // Base sage lawn
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Soft sunlit grass patches
  ctx.fillStyle = PALETTE.grassLight;
  const patches = [
    [220, 420, 180, 95],
    [640, 390, 210, 110],
    [1040, 450, 175, 95],
    [430, 645, 160, 75],
    [870, 650, 170, 70],
  ];
  for (const [x, y, rx, ry] of patches) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm gravel courtyard path connecting Cart, Bakery, and Picnic Tables
  ctx.fillStyle = PALETTE.gravelBorder;
  roundRectPath(ctx, 84, 108, 1112, 244, 42);
  ctx.fill();
  ctx.fillStyle = PALETTE.gravel;
  roundRectPath(ctx, 90, 114, 1100, 232, 38);
  ctx.fill();

  // Soft central walkway to the southern picnic area
  ctx.fillStyle = PALETTE.gravelBorder;
  roundRectPath(ctx, 488, 330, 304, 134, 46);
  ctx.fill();
  ctx.fillStyle = PALETTE.gravel;
  roundRectPath(ctx, 494, 332, 292, 126, 42);
  ctx.fill();

  // Stepping stones leading to left & right picnic tables
  ctx.fillStyle = PALETTE.gravel;
  ctx.strokeStyle = PALETTE.gravelBorder;
  ctx.lineWidth = 2;
  const stones = [
    [418, 430, 36, 20],
    [356, 444, 30, 18],
    [852, 430, 36, 20],
    [914, 444, 30, 18],
    [640, 618, 44, 22],
  ];
  for (const [sx, sy, rx, ry] of stones) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle pebbles on gravel
  ctx.fillStyle = 'rgba(161, 116, 73, 0.22)';
  const pebbles = [
    [135, 240],
    [455, 215],
    [680, 232],
    [1020, 228],
    [540, 385],
    [712, 402],
    [610, 355],
    [290, 334],
    [885, 336],
  ];
  for (const [px, py] of pebbles) {
    ctx.beginPath();
    ctx.ellipse(px, py, 5, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle grass blades
  ctx.strokeStyle = PALETTE.grassDark;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const tufts = [
    [110, 445],
    [138, 632],
    [372, 678],
    [775, 672],
    [1140, 405],
    [1160, 620],
    [515, 595],
  ];
  for (let i = 0; i < tufts.length; i += 1) {
    const [gx, gy] = tufts[i];
    const sway = Math.sin(time * 1.6 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx - 5 + sway, gy - 10, gx - 8 + sway, gy - 14);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 3 + sway, gy - 11, gx + 7 + sway, gy - 15);
    ctx.stroke();
  }

  // Wooden garden fence around the yard perimeter
  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2.5;
  ctx.fillStyle = PALETTE.oak;
  // Top fence rail
  roundRectPath(ctx, 26, 46, WORLD_WIDTH - 52, 14, 6);
  ctx.fill();
  ctx.stroke();
  // Bottom fence rail
  roundRectPath(ctx, 26, WORLD_HEIGHT - 36, WORLD_WIDTH - 52, 14, 6);
  ctx.fill();
  ctx.stroke();
  // Fence posts along top and bottom
  for (let px = 44; px <= WORLD_WIDTH - 44; px += 118) {
    ctx.fillStyle = PALETTE.oakLight;
    roundRectPath(ctx, px - 8, 36, 16, 28, 5);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, px - 8, WORLD_HEIGHT - 44, 16, 26, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Coffee Cart Wooden Deck (North-West)
  drawSoftShadow(ctx, 280, 218, 195, 92, 0.12);
  ctx.fillStyle = PALETTE.oakLight;
  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, 98, 122, 366, 174, 18);
  ctx.fill();
  ctx.stroke();
  // Deck planks
  ctx.strokeStyle = 'rgba(161, 116, 73, 0.35)';
  ctx.lineWidth = 1.5;
  for (let py = 148; py < 286; py += 26) {
    ctx.beginPath();
    ctx.moveTo(104, py);
    ctx.lineTo(458, py);
    ctx.stroke();
  }

  // Bakery Corner Warm Stone Pad (North-East)
  drawSoftShadow(ctx, 868, 218, 195, 92, 0.12);
  ctx.fillStyle = PALETTE.creamWarm;
  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, 698, 122, 344, 174, 18);
  ctx.fill();
  ctx.stroke();
  // Subtle stone tile lines
  ctx.strokeStyle = 'rgba(161, 116, 73, 0.22)';
  ctx.lineWidth = 1.5;
  for (let tx = 754; tx < 1020; tx += 56) {
    ctx.beginPath();
    ctx.moveTo(tx, 126);
    ctx.lineTo(tx, 292);
    ctx.stroke();
  }
}

function drawAwningAndGarlands(ctx: CanvasRenderingContext2D, time: number): void {
  // Striped Coffee Cart Awning above North-West cart
  const awningX = 104;
  const awningY = 82;
  const awningW = 354;
  const awningH = 44;
  const stripeCount = 10;
  const stripeW = awningW / stripeCount;

  drawSoftShadow(ctx, awningX + awningW * 0.5, awningY + awningH + 8, awningW * 0.5, 10, 0.14);

  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.awningStripeA : PALETTE.awningStripeB;
    const sx = awningX + i * stripeW;
    ctx.beginPath();
    ctx.moveTo(sx, awningY);
    ctx.lineTo(sx + stripeW, awningY);
    ctx.lineTo(sx + stripeW, awningY + awningH - 10);
    ctx.arc(sx + stripeW * 0.5, awningY + awningH - 10, stripeW * 0.5, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, awningX, awningY, awningW, awningH - 8, 10);
  ctx.stroke();

  // Warm garland string draped between Coffee Cart & Bakery Corner
  ctx.save();
  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(456, 98);
  ctx.quadraticCurveTo(580, 124, 704, 98);
  ctx.stroke();

  // Little warm bulbs (soft amber glow)
  for (let i = 1; i <= 5; i += 1) {
    const t = i / 6;
    const bx = 456 + (704 - 456) * t;
    const by = 98 + Math.sin(t * Math.PI) * 14;
    const twinkle = 0.78 + Math.sin(time * 2.4 + i) * 0.16;
    ctx.fillStyle = `rgba(242, 193, 102, ${twinkle * 0.35})`;
    ctx.beginPath();
    ctx.arc(bx, by + 4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.strokeStyle = PALETTE.espresso;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by + 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawCornerTrees(ctx: CanvasRenderingContext2D, time: number): void {
  const trees = [
    { x: 54, y: 684, r: 58 },
    { x: 1226, y: 676, r: 62 },
    { x: 1224, y: 128, r: 54 },
  ];

  for (let i = 0; i < trees.length; i += 1) {
    const tree = trees[i];
    const sway = Math.sin(time * 1.1 + i * 2) * 2.2;
    drawSoftShadow(ctx, tree.x + 8, tree.y + 18, tree.r * 0.95, tree.r * 0.6, 0.16);

    ctx.fillStyle = PALETTE.leafDark;
    ctx.strokeStyle = PALETTE.espresso;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(tree.x - 16 + sway, tree.y - 6, tree.r * 0.66, 0, Math.PI * 2);
    ctx.arc(tree.x + 18 + sway, tree.y + 2, tree.r * 0.62, 0, Math.PI * 2);
    ctx.arc(tree.x + sway, tree.y - 20, tree.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.leafLight;
    ctx.beginPath();
    ctx.arc(tree.x - 6 + sway, tree.y - 18, tree.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawItemIcon(
  ctx: CanvasRenderingContext2D,
  item: HeldItem,
  cx: number,
  cy: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2;

  switch (item.kind) {
    case 'coffee_beans': {
      ctx.fillStyle = '#6B442A';
      for (const [bx, by, rot] of [
        [-6, 2, -0.4],
        [6, 3, 0.4],
        [0, -5, 0.1],
      ]) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'espresso_cup':
    case 'latte_cup':
    case 'empty_cup': {
      // Saucer
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.ellipse(0, 5, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cup body
      ctx.fillStyle = item.kind === 'latte_cup' ? '#F6E5D4' : PALETTE.paper;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Handle
      ctx.beginPath();
      ctx.arc(10, 0, 3.5, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Liquid inside
      if (item.kind !== 'empty_cup') {
        ctx.fillStyle = item.kind === 'latte_cup' ? '#C79263' : '#4E2E1D';
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        if (item.kind === 'latte_cup') {
          ctx.fillStyle = PALETTE.cream;
          ctx.beginPath();
          ctx.arc(-2, -1, 2.2, 0, Math.PI * 2);
          ctx.arc(2, -1, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'croissant': {
      ctx.fillStyle = '#E6A85C';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-5, -6);
      ctx.lineTo(-3, 6);
      ctx.moveTo(5, -6);
      ctx.lineTo(3, 6);
      ctx.stroke();
      break;
    }
    case 'sourdough_loaf': {
      ctx.fillStyle = '#C98A52';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(-1, 4);
      ctx.moveTo(2, -4);
      ctx.lineTo(7, 4);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawStation(
  ctx: CanvasRenderingContext2D,
  station: StationState,
  highlightedBy: PlayerState[],
  time: number,
): void {
  const pulseScale = 1 + Math.sin(station.actionPulse * Math.PI) * 0.04;
  const cx = station.x + station.w * 0.5;
  const cy = station.y + station.h * 0.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulseScale, pulseScale);
  ctx.translate(-cx, -cy);

  // Soft Smart Snap Highlight Halo
  if (highlightedBy.length > 0) {
    const breathe = 0.55 + Math.sin(time * 5.2) * 0.2;
    ctx.save();
    ctx.fillStyle = `rgba(242, 193, 102, ${breathe * 0.34})`;
    roundRectPath(ctx, station.x - 9, station.y - 9, station.w + 18, station.h + 18, 18);
    ctx.fill();
    ctx.strokeStyle =
      highlightedBy.length === 1 ? highlightedBy[0].apronColor : PALETTE.gold;
    ctx.lineWidth = 3.5;
    roundRectPath(ctx, station.x - 5, station.y - 5, station.w + 10, station.h + 10, 15);
    ctx.stroke();
    ctx.restore();
  }

  // Station drop shadow
  drawSoftShadow(
    ctx,
    cx,
    station.y + station.h + 3,
    station.w * 0.48,
    Math.min(18, station.h * 0.28),
    0.16,
  );

  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2.5;

  switch (station.kind) {
    case 'grinder': {
      ctx.fillStyle = PALETTE.cream;
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 14);
      ctx.fill();
      ctx.stroke();
      // Coffee bean hopper
      ctx.fillStyle = '#5C3A21';
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8B5A38';
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 8, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'espresso': {
      ctx.fillStyle = '#D6C7B2';
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 14);
      ctx.fill();
      ctx.stroke();
      // Espresso top chassis
      ctx.fillStyle = PALETTE.terracotta;
      roundRectPath(ctx, station.x + 10, station.y + 8, station.w - 20, 26, 8);
      ctx.fill();
      ctx.stroke();
      // Brass pressure gauges & drip tray
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(cx - 18, station.y + 21, 6, 0, Math.PI * 2);
      ctx.arc(cx + 18, station.y + 21, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6E5A4E';
      roundRectPath(ctx, station.x + 18, station.y + 44, station.w - 36, 18, 6);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'frother': {
      ctx.fillStyle = PALETTE.cream;
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 14);
      ctx.fill();
      ctx.stroke();
      // Milk pitcher
      ctx.fillStyle = '#E6ECEE';
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.paper;
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'counter': {
      ctx.fillStyle = PALETTE.oak;
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 14);
      ctx.fill();
      ctx.stroke();
      // Cream marble serving strip
      ctx.fillStyle = PALETTE.cream;
      roundRectPath(ctx, station.x + 10, station.y + 8, station.w - 20, station.h - 16, 8);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'dough_bench': {
      ctx.fillStyle = PALETTE.oakLight;
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 14);
      ctx.fill();
      ctx.stroke();
      // Flour dusting
      ctx.fillStyle = 'rgba(255, 251, 242, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx - 14, cy, 28, 16, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Rolling pin
      ctx.fillStyle = PALETTE.oakDark;
      roundRectPath(ctx, cx + 14, cy - 6, 36, 12, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'stone_oven': {
      // Rounded terracotta brick dome
      ctx.fillStyle = '#C96F4B';
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 28);
      ctx.fill();
      ctx.stroke();
      // Inner stone dome highlight
      ctx.fillStyle = '#DC8663';
      roundRectPath(ctx, station.x + 10, station.y + 8, station.w - 20, station.h - 32, 20);
      ctx.fill();
      // Glowing hearth opening
      ctx.fillStyle = '#4B281B';
      roundRectPath(ctx, cx - 28, station.y + station.h - 28, 56, 22, 10);
      ctx.fill();
      ctx.stroke();
      const glow = 0.72 + Math.sin(time * 4) * 0.14;
      ctx.fillStyle = `rgba(246, 179, 82, ${glow})`;
      ctx.beginPath();
      ctx.ellipse(cx, station.y + station.h - 14, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'display_case': {
      ctx.fillStyle = PALETTE.oak;
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 14);
      ctx.fill();
      ctx.stroke();
      // Warm glass dome top
      ctx.fillStyle = 'rgba(235, 246, 245, 0.78)';
      roundRectPath(ctx, station.x + 10, station.y + 7, station.w - 20, station.h - 14, 10);
      ctx.fill();
      ctx.stroke();
      // Soft diagonal glass sheen
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(station.x + 26, station.y + 14);
      ctx.lineTo(station.x + 42, station.y + 38);
      ctx.moveTo(station.x + 142, station.y + 14);
      ctx.lineTo(station.x + 158, station.y + 38);
      ctx.stroke();
      break;
    }

    case 'sink': {
      ctx.fillStyle = PALETTE.cream;
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#B8DCE6';
      roundRectPath(ctx, station.x + 14, station.y + 14, station.w - 28, station.h - 24, 10);
      ctx.fill();
      ctx.stroke();
      // Faucet
      ctx.fillStyle = PALETTE.oakDark;
      roundRectPath(ctx, cx - 5, station.y + 6, 10, 14, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'open_sign': {
      ctx.fillStyle = PALETTE.oak;
      roundRectPath(ctx, station.x, station.y, station.w, station.h, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = station.isActive ? '#4F7A65' : '#A9553B';
      roundRectPath(ctx, station.x + 6, station.y + 6, station.w - 12, station.h - 12, 6);
      ctx.fill();
      ctx.fillStyle = PALETTE.paper;
      ctx.font = '700 11px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(station.isActive ? 'OPEN' : 'CLOSED', cx, cy + 1);
      break;
    }

    case 'picnic_table': {
      // Top & bottom wooden benches
      ctx.fillStyle = PALETTE.oakDark;
      roundRectPath(ctx, station.x + 14, station.y, station.w - 28, 16, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, station.x + 14, station.y + station.h - 16, station.w - 28, 16, 6);
      ctx.fill();
      ctx.stroke();
      // Main tabletop
      ctx.fillStyle = PALETTE.oak;
      roundRectPath(ctx, station.x, station.y + 20, station.w, station.h - 40, 12);
      ctx.fill();
      ctx.stroke();
      // Cozy cream runner strip
      ctx.fillStyle = PALETTE.cream;
      roundRectPath(ctx, cx - 22, station.y + 22, 44, station.h - 44, 4);
      ctx.fill();
      break;
    }

    case 'planter': {
      // Terracotta planter box
      ctx.fillStyle = PALETTE.terracotta;
      roundRectPath(ctx, station.x, station.y + 18, station.w, station.h - 18, 14);
      ctx.fill();
      ctx.stroke();
      // Soil
      ctx.fillStyle = '#5E4232';
      roundRectPath(ctx, station.x + 8, station.y + 24, station.w - 16, station.h - 32, 8);
      ctx.fill();
      // Lush herb/flower clusters
      const leafColor = station.isActive ? '#6F9F62' : '#85A37A';
      ctx.fillStyle = leafColor;
      for (const [ox, oy, r] of [
        [-22, 16, 15],
        [0, 10, 17],
        [24, 16, 14],
      ]) {
        ctx.beginPath();
        ctx.arc(cx + ox, station.y + oy + 14, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Blossoms appear when watered!
      if (station.isActive) {
        for (const [fx, fy, col] of [
          [-22, 24, '#F5D06B'],
          [2, 18, '#F29B9B'],
          [24, 24, '#FFFBF2'],
        ] as const) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(cx + fx, station.y + fy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'dog_bowl': {
      ctx.fillStyle = PALETTE.terracotta;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 26, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = station.isActive ? PALETTE.water : '#9D5037';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 18, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      if (station.isActive) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx - 3, cy + 1, 6 + Math.sin(time * 3) * 1.5, 0, Math.PI);
        ctx.stroke();
      }
      break;
    }
  }

  // Draw item resting on station
  if (station.item) {
    drawItemIcon(ctx, station.item, cx, cy, 1.05);
  }

  ctx.restore();

  // Floating Smart Snap station pill label (avoid overlapping player standing above station)
  if (highlightedBy.length > 0) {
    ctx.save();
    ctx.font = '700 12px Nunito, sans-serif';
    const textWidth = ctx.measureText(station.label).width;
    const pillW = textWidth + 18;
    const pillH = 22;
    const pillX = cx - pillW * 0.5;
    const playerAbove = highlightedBy.some((p) => p.y < station.y);
    const pillY = playerAbove ? station.y + station.h + 8 : station.y - 28;
    ctx.fillStyle = PALETTE.paper;
    ctx.strokeStyle = PALETTE.espresso;
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, pillX, pillY, pillW, pillH, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.espresso;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(station.label, cx, pillY + pillH * 0.5 + 0.5);
    ctx.restore();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, player: PlayerState): void {
  const bob = player.moving ? Math.sin(player.walkCycle) * 2.6 : 0;
  const scale = 1 + player.interactBounce * 0.08;

  // Ground shadow
  drawSoftShadow(ctx, player.x, player.y + player.radius - 2, 19, 10, 0.2);

  ctx.save();
  ctx.translate(player.x, player.y + bob);
  ctx.scale(scale, scale);

  // Body / cozy apron
  ctx.fillStyle = player.apronColor;
  ctx.strokeStyle = PALETTE.espresso;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 4, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Apron pocket highlight
  ctx.fillStyle = 'rgba(255, 251, 242, 0.35)';
  roundRectPath(ctx, -7, 6, 14, 7, 3);
  ctx.fill();

  // Head
  ctx.fillStyle = '#F7D7BC';
  ctx.beginPath();
  ctx.arc(0, -7, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cozy hair / cap top
  ctx.fillStyle = player.id === 1 ? '#5B3A29' : '#3E332C';
  ctx.beginPath();
  ctx.arc(0, -11, 13, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute directional eyes
  const eyeOffsetX = player.facingX * 3.5;
  const eyeOffsetY = player.facingY * 2.2;
  ctx.fillStyle = PALETTE.espresso;
  ctx.beginPath();
  ctx.arc(-4.2 + eyeOffsetX, -6 + eyeOffsetY, 2, 0, Math.PI * 2);
  ctx.arc(4.2 + eyeOffsetX, -6 + eyeOffsetY, 2, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(227, 122, 122, 0.45)';
  ctx.beginPath();
  ctx.arc(-7.5 + eyeOffsetX * 0.6, -3.5 + eyeOffsetY * 0.6, 2.5, 0, Math.PI * 2);
  ctx.arc(7.5 + eyeOffsetX * 0.6, -3.5 + eyeOffsetY * 0.6, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Held item in hands
  if (player.heldItem) {
    const holdX = player.facingX * 22;
    const holdY = player.facingY * 18 + 2;
    drawItemIcon(ctx, player.heldItem, holdX, holdY, 0.92);
  }

  // Subtle player tag pill
  ctx.font = '700 10px Nunito, sans-serif';
  const tag = `P${player.id}`;
  ctx.fillStyle = player.apronColor;
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 2;
  roundRectPath(ctx, -11, -34, 22, 14, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.paper;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, 0, -27);

  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
  ctx.save();
  ctx.globalAlpha = alpha * (p.kind === 'steam' ? 0.6 : 0.9);
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);

  switch (p.kind) {
    case 'steam': {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1.25 - alpha * 0.4), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'leaf': {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heart': {
      const s = p.size * 0.6;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, s);
      ctx.bezierCurveTo(-s * 1.4, -s * 0.2, -s * 0.8, -s * 1.4, 0, -s * 0.4);
      ctx.bezierCurveTo(s * 0.8, -s * 1.4, s * 1.4, -s * 0.2, 0, s);
      ctx.fill();
      break;
    }
    case 'droplet': {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sparkle': {
      const r = p.size;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.28, -r * 0.28);
      ctx.lineTo(r, 0);
      ctx.lineTo(r * 0.28, r * 0.28);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.28, r * 0.28);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-r * 0.28, -r * 0.28);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
): void {
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 1. Yard ground, gravel paths, fence, decks
  drawYardBackground(ctx, state.timeElapsed);

  // 2. Depth-sorted stations & players (painter's order by bottom Y)
  type Drawable =
    | { kind: 'station'; y: number; station: StationState }
    | { kind: 'player'; y: number; player: PlayerState };

  const drawables: Drawable[] = [
    ...state.stations.map((station) => ({
      kind: 'station' as const,
      y: station.y + station.h,
      station,
    })),
    ...state.players.map((player) => ({
      kind: 'player' as const,
      y: player.y + player.radius,
      player,
    })),
  ];

  drawables.sort((a, b) => a.y - b.y);

  for (const item of drawables) {
    if (item.kind === 'station') {
      const highlightedBy = state.players.filter(
        (p) => p.highlightedStationId === item.station.id,
      );
      drawStation(ctx, item.station, highlightedBy, state.timeElapsed);
    } else {
      drawPlayer(ctx, item.player);
    }
  }

  // 3. Overhead awning, garlands, and corner tree canopies
  drawAwningAndGarlands(ctx, state.timeElapsed);
  drawCornerTrees(ctx, state.timeElapsed);

  // 4. Particles (steam, hearts, drifting leaves, droplets, sparkles)
  for (const p of state.particles) {
    drawParticle(ctx, p);
  }
}
