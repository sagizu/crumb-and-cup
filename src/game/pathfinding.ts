import { CART_BOUNDS, WORLD_HEIGHT, WORLD_WIDTH, YARD_BOUNDS } from './config';
import type { GameState, Rect, Vec2 } from './types';

const CELL_SIZE = 16;
const GRID_COLS = Math.ceil(WORLD_WIDTH / CELL_SIZE); // 80
const GRID_ROWS = Math.ceil((WORLD_HEIGHT + 48) / CELL_SIZE); // 51 (covers exit apron y < 816)
const TOTAL_CELLS = GRID_COLS * GRID_ROWS;
const OBSTACLE_PAD = 10;

const DIRS: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [-1, 1, 1.414],
  [1, -1, 1.414],
  [-1, -1, 1.414],
];

// Reusable typed arrays for zero-GC A* searches (single-threaded simulation)
const blockedGrid = new Uint8Array(TOTAL_CELLS);
const gScore = new Float32Array(TOTAL_CELLS);
const fScore = new Float32Array(TOTAL_CELLS);
const parentIdx = new Int32Array(TOTAL_CELLS);
const closedSet = new Uint8Array(TOTAL_CELLS);
const inOpenSet = new Uint8Array(TOTAL_CELLS);
const openList: number[] = [];

function toCol(x: number): number {
  return Math.max(0, Math.min(GRID_COLS - 1, Math.floor(x / CELL_SIZE)));
}

function toRow(y: number): number {
  return Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(y / CELL_SIZE)));
}

function cellCenterX(col: number): number {
  return col * CELL_SIZE + CELL_SIZE * 0.5;
}

function cellCenterY(row: number): number {
  return row * CELL_SIZE + CELL_SIZE * 0.5;
}

function cellIndex(col: number, row: number): number {
  return row * GRID_COLS + col;
}

export function getYardObstacleRects(
  state: GameState,
  ignoreStationId?: string | null,
): Rect[] {
  const rects: Rect[] = [];

  // Unified coffee cart footprint (leave the counter front apron y >= 376 walkable!)
  rects.push({
    x: CART_BOUNDS.x - 4,
    y: CART_BOUNDS.y - 8,
    w: CART_BOUNDS.w + 8,
    h: CART_BOUNDS.h + 4,
  });

  for (const s of state.stations) {
    if (!s.solid) continue;
    if (ignoreStationId && s.id === ignoreStationId) continue;
    // Stations inside the cart are already covered by CART_BOUNDS
    if (
      s.x >= CART_BOUNDS.x - 10 &&
      s.x + s.w <= CART_BOUNDS.x + CART_BOUNDS.w + 10 &&
      s.y >= CART_BOUNDS.y - 10 &&
      s.y + s.h <= CART_BOUNDS.y + CART_BOUNDS.h + 10
    ) {
      continue;
    }
    rects.push({ x: s.x, y: s.y, w: s.w, h: s.h });
  }

  for (const p of state.yardProps) {
    rects.push({ x: p.x, y: p.y, w: p.w, h: p.h });
  }

  return rects;
}

function buildBlockedGrid(rects: readonly Rect[]): void {
  blockedGrid.fill(0);

  // Keep yard perimeter fences & outer trees solid (leaving ONLY the southern center gate x ∈ [512..768] open!)
  const northWallMaxRow = toRow(YARD_BOUNDS.minY - 16);
  const southFenceStartRow = toRow(YARD_BOUNDS.maxY);
  const gateMinCol = toCol(512);
  const gateMaxCol = toCol(768);
  const westFenceMaxCol = toCol(YARD_BOUNDS.minX - 24);
  const eastFenceMinCol = toCol(YARD_BOUNDS.maxX + 24);

  for (let col = 0; col < GRID_COLS; col += 1) {
    for (let row = 0; row <= northWallMaxRow; row += 1) {
      blockedGrid[cellIndex(col, row)] = 1;
    }
    if (col < gateMinCol || col > gateMaxCol) {
      for (let row = southFenceStartRow; row < GRID_ROWS; row += 1) {
        blockedGrid[cellIndex(col, row)] = 1;
      }
    }
  }
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col <= westFenceMaxCol; col += 1) {
      blockedGrid[cellIndex(col, row)] = 1;
    }
    for (let col = eastFenceMinCol; col < GRID_COLS; col += 1) {
      blockedGrid[cellIndex(col, row)] = 1;
    }
  }

  for (const r of rects) {
    const minC = toCol(r.x - OBSTACLE_PAD);
    const maxC = toCol(r.x + r.w + OBSTACLE_PAD);
    const minR = toRow(r.y - OBSTACLE_PAD);
    const maxR = toRow(r.y + r.h + OBSTACLE_PAD);
    for (let row = minR; row <= maxR; row += 1) {
      for (let col = minC; col <= maxC; col += 1) {
        blockedGrid[cellIndex(col, row)] = 1;
      }
    }
  }
}

function findNearestWalkableCell(col: number, row: number): [number, number] {
  if (!blockedGrid[cellIndex(col, row)]) {
    return [col, row];
  }
  for (let radius = 1; radius <= 14; radius += 1) {
    let bestC = -1;
    let bestR = -1;
    let bestDistSq = Infinity;
    for (let dr = -radius; dr <= radius; dr += 1) {
      for (let dc = -radius; dc <= radius; dc += 1) {
        if (Math.abs(dr) !== radius && Math.abs(dc) !== radius) continue;
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
        if (blockedGrid[cellIndex(nc, nr)]) continue;
        const dSq = dc * dc + dr * dr;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestC = nc;
          bestR = nr;
        }
      }
    }
    if (bestC !== -1) {
      return [bestC, bestR];
    }
  }
  return [col, row];
}

function hasLineOfSight(ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(2, Math.ceil(dist / 12));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const px = ax + dx * t;
    const py = ay + dy * t;
    if (blockedGrid[cellIndex(toCol(px), toRow(py))]) {
      return false;
    }
  }
  return true;
}

/**
 * Computes a smooth, obstacle-free sequence of yard waypoints around all picnic tables,
 * planters, props, and the coffee cart. Pure TypeScript — zero DOM/Three.js dependencies.
 */
export function findYardPath(
  state: GameState,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  ignoreStationId?: string | null,
): Vec2[] {
  const rects = getYardObstacleRects(state, ignoreStationId);
  buildBlockedGrid(rects);

  // Fast path: unobstructed straight line
  if (
    !blockedGrid[cellIndex(toCol(startX), toRow(startY))] &&
    !blockedGrid[cellIndex(toCol(goalX), toRow(goalY))] &&
    hasLineOfSight(startX, startY, goalX, goalY)
  ) {
    return [{ x: goalX, y: goalY }];
  }

  const [sc, sr] = findNearestWalkableCell(toCol(startX), toRow(startY));
  const [gc, gr] = findNearestWalkableCell(toCol(goalX), toRow(goalY));

  const startIdx = cellIndex(sc, sr);
  const goalIdx = cellIndex(gc, gr);

  if (startIdx === goalIdx) {
    return [{ x: goalX, y: goalY }];
  }

  gScore.fill(Infinity);
  fScore.fill(Infinity);
  parentIdx.fill(-1);
  closedSet.fill(0);
  inOpenSet.fill(0);
  openList.length = 0;

  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(gc - sc, gr - sr);
  openList.push(startIdx);
  inOpenSet[startIdx] = 1;

  let found = false;

  while (openList.length > 0) {
    // Pick lowest fScore in openList (grid is tiny <= 1080 cells, linear scan < 0.05ms)
    let bestPos = 0;
    let bestF = fScore[openList[0]];
    for (let i = 1; i < openList.length; i += 1) {
      const candidateF = fScore[openList[i]];
      if (candidateF < bestF) {
        bestF = candidateF;
        bestPos = i;
      }
    }

    const current = openList[bestPos];
    openList[bestPos] = openList[openList.length - 1];
    openList.pop();
    inOpenSet[current] = 0;

    if (current === goalIdx) {
      found = true;
      break;
    }

    closedSet[current] = 1;
    const cc = current % GRID_COLS;
    const cr = Math.floor(current / GRID_COLS);

    for (let d = 0; d < DIRS.length; d += 1) {
      const [dc, dr, stepCost] = DIRS[d];
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;

      const nIdx = cellIndex(nc, nr);
      if (closedSet[nIdx] || blockedGrid[nIdx]) continue;

      // Prevent diagonal corner-cutting across a blocked table edge
      if (dc !== 0 && dr !== 0) {
        if (blockedGrid[cellIndex(cc + dc, cr)] || blockedGrid[cellIndex(cc, cr + dr)]) {
          continue;
        }
      }

      const tentativeG = gScore[current] + stepCost;
      if (tentativeG < gScore[nIdx]) {
        parentIdx[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(gc - nc, gr - nr);
        if (!inOpenSet[nIdx]) {
          openList.push(nIdx);
          inOpenSet[nIdx] = 1;
        }
      }
    }
  }

  if (!found) {
    return [{ x: goalX, y: goalY }];
  }

  // Reconstruct raw cell centers from start to goal
  const raw: Vec2[] = [];
  let trace = goalIdx;
  while (trace !== -1 && trace !== startIdx) {
    const tc = trace % GRID_COLS;
    const tr = Math.floor(trace / GRID_COLS);
    raw.push({ x: cellCenterX(tc), y: cellCenterY(tr) });
    trace = parentIdx[trace];
  }
  raw.reverse();

  // String-pull smoothing so characters walk natural arcs around tables instead of grid zig-zags
  const smoothed: Vec2[] = [];
  let anchorX = startX;
  let anchorY = startY;
  let idx = 0;

  while (idx < raw.length) {
    let furthest = idx;
    for (let j = raw.length - 1; j > idx; j -= 1) {
      if (hasLineOfSight(anchorX, anchorY, raw[j].x, raw[j].y)) {
        furthest = j;
        break;
      }
    }
    const nextPt = raw[furthest];
    smoothed.push(nextPt);
    anchorX = nextPt.x;
    anchorY = nextPt.y;
    idx = furthest + 1;
  }

  // Ensure exact final destination
  if (
    smoothed.length === 0 ||
    Math.hypot(
      smoothed[smoothed.length - 1].x - goalX,
      smoothed[smoothed.length - 1].y - goalY,
    ) > 6
  ) {
    smoothed.push({ x: goalX, y: goalY });
  } else {
    smoothed[smoothed.length - 1] = { x: goalX, y: goalY };
  }

  return smoothed;
}

/**
 * Returns the clear outside approach point right behind a picnic bench seat,
 * so walking guests route around the tabletop cleanly and then step straight onto the bench!
 */
export function getBenchApproachPoint(
  seatX: number,
  seatY: number,
  facingY: number,
): Vec2 {
  // North bench faces south (facingY > 0) -> approach from north (y - 26)
  // South bench faces north (facingY < 0) -> approach from south (y + 26)
  return {
    x: seatX,
    y: seatY + (facingY > 0 ? -26 : 26),
  };
}

function pushOutOfRect(
  rx: number,
  ry: number,
  radius: number,
  x: number,
  y: number,
  w: number,
  h: number,
  out: Vec2,
): void {
  const closestX = Math.max(x, Math.min(rx, x + w));
  const closestY = Math.max(y, Math.min(ry, y + h));
  const dx = rx - closestX;
  const dy = ry - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= radius * radius) {
    out.x = rx;
    out.y = ry;
    return;
  }
  if (distSq > 0.001) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    out.x = rx + (dx / dist) * push;
    out.y = ry + (dy / dist) * push;
    return;
  }
  const leftPen = rx - x;
  const rightPen = x + w - rx;
  const topPen = ry - y;
  const bottomPen = y + h - ry;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
  out.x = rx;
  out.y = ry;
  if (minPen === topPen) out.y = y - radius;
  else if (minPen === bottomPen) out.y = y + h + radius;
  else if (minPen === leftPen) out.x = x - radius;
  else out.x = x + w + radius;
}

const actorPushOut: Vec2 = { x: 0, y: 0 };

/**
 * Gently pushes a freely wandering actor (e.g. dog) out of any solid picnic table, prop, or cart
 * so companions and pets never clip through solid furniture (zero per-frame allocations).
 */
export function resolveActorObstacles(
  x: number,
  y: number,
  radius: number,
  state: GameState,
): Vec2 {
  actorPushOut.x = x;
  actorPushOut.y = y;

  // Cart footprint
  pushOutOfRect(
    actorPushOut.x,
    actorPushOut.y,
    radius,
    CART_BOUNDS.x - 4,
    CART_BOUNDS.y - 8,
    CART_BOUNDS.w + 8,
    CART_BOUNDS.h + 4,
    actorPushOut,
  );

  for (let i = 0; i < state.stations.length; i += 1) {
    const s = state.stations[i];
    if (!s.solid) continue;
    if (
      s.x >= CART_BOUNDS.x - 10 &&
      s.x + s.w <= CART_BOUNDS.x + CART_BOUNDS.w + 10 &&
      s.y >= CART_BOUNDS.y - 10 &&
      s.y + s.h <= CART_BOUNDS.y + CART_BOUNDS.h + 10
    ) {
      continue;
    }
    pushOutOfRect(actorPushOut.x, actorPushOut.y, radius, s.x, s.y, s.w, s.h, actorPushOut);
  }

  for (let i = 0; i < state.yardProps.length; i += 1) {
    const p = state.yardProps[i];
    pushOutOfRect(actorPushOut.x, actorPushOut.y, radius, p.x, p.y, p.w, p.h, actorPushOut);
  }

  return actorPushOut;
}
