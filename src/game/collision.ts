import type { Obstacle, Zombie } from './types';

export function resolveCircleRect(
  cx: number,
  cy: number,
  radius: number,
  rect: Obstacle
): { x: number; y: number; hit: boolean } {
  if (rect.isHouseShell) {
    return { x: cx, y: cy, hit: false };
  }
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x: cx, y: cy, hit: false };
  }

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
      hit: true,
    };
  }

  // Center is inside the rectangle: push out via nearest edge
  const left = cx - rect.x;
  const right = rect.x + rect.w - cx;
  const top = cy - rect.y;
  const bottom = rect.y + rect.h - cy;
  const minEdge = Math.min(left, right, top, bottom);

  if (minEdge === left) return { x: rect.x - radius, y: cy, hit: true };
  if (minEdge === right) return { x: rect.x + rect.w + radius, y: cy, hit: true };
  if (minEdge === top) return { x: cx, y: rect.y - radius, hit: true };
  return { x: cx, y: rect.y + rect.h + radius, hit: true };
}

export function pointInRect(px: number, py: number, rect: Obstacle): boolean {
  if (rect.isHouseShell) return false;
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function circleIntersectsRect(cx: number, cy: number, radius: number, rect: Obstacle): boolean {
  if (rect.isHouseShell) return false;
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

/**
 * Ray-AABB intersection (slab method). Returns distance t in [0, maxDist] or null.
 */
export function rayRectIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  rect: Obstacle
): number | null {
  if (rect.isHouseShell) return null;
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < rect.x || ox > rect.x + rect.w) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (rect.x - ox) * invD;
    let t2 = (rect.x + rect.w - ox) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < rect.y || oy > rect.y + rect.h) return null;
  } else {
    const invD = 1 / dy;
    let t1 = (rect.y - oy) * invD;
    let t2 = (rect.y + rect.h - oy) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

/**
 * Ray-circle intersection. Returns closest hit distance t in [0, maxDist] or null.
 */
export function rayCircleIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  cx: number,
  cy: number,
  radius: number
): number | null {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) * 0.5;
  if (t1 >= 0 && t1 <= maxDist) return t1;
  return null;
}

/**
 * Segment-circle distance check for fast-moving bullets to avoid tunneling.
 */
export function segmentCircleIntersect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.0001) {
    const dx = cx - x1;
    const dy = cy - y1;
    return dx * dx + dy * dy <= radius * radius;
  }
  const t = Math.max(0, Math.min(1, ((cx - x1) * vx + (cy - y1) * vy) / lenSq));
  const px = x1 + t * vx;
  const py = y1 + t * vy;
  const dx = cx - px;
  const dy = cy - py;
  return dx * dx + dy * dy <= radius * radius;
}

export function castLaserRay(
  ox: number,
  oy: number,
  angle: number,
  maxDist: number,
  obstacles: Obstacle[],
  zombies: Zombie[]
): { endX: number; endY: number; hitType: 'none' | 'wall' | 'zombie'; dist: number } {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let bestDist = maxDist;
  let hitType: 'none' | 'wall' | 'zombie' = 'none';

  for (let i = 0; i < obstacles.length; i++) {
    const t = rayRectIntersect(ox, oy, dx, dy, bestDist, obstacles[i]);
    if (t !== null && t < bestDist) {
      bestDist = t;
      hitType = 'wall';
    }
  }

  for (let i = 0; i < zombies.length; i++) {
    const z = zombies[i];
    const t = rayCircleIntersect(ox, oy, dx, dy, bestDist, z.x, z.y, z.radius);
    if (t !== null && t < bestDist) {
      bestDist = t;
      hitType = 'zombie';
    }
  }

  return {
    endX: ox + dx * bestDist,
    endY: oy + dy * bestDist,
    hitType,
    dist: bestDist,
  };
}
