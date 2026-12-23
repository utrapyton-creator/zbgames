import { BARREL_HP, BARREL_RADIUS, LOOT_META, SECTOR_SIZE } from './constants';
import { circleIntersectsRect } from './collision';
import type {
  ExplosiveBarrel,
  LootItem,
  LootKind,
  MapTheme,
  Obstacle,
  ObstacleStyle,
  SectorData,
  SectorKind,
  SectorProp,
} from './types';

function hashCoord(sx: number, sy: number): number {
  let h = (sx * 374761393 + sy * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getSectorKey(sx: number, sy: number): string {
  return `${sx},${sy}`;
}

export const PRISON_SECTOR_SX = 1;
export const PRISON_SECTOR_SY = 0;

export const PRISON_SAFEZONE = {
  x: 460,
  y: -940,
  w: 2320,
  h: 1880,
  wallThick: 34,
  wallExtrude: 68,
  towerSize: 72,
  towerExtrude: 88,
  gateWidth: 144,
  westGateY1: -72,
  westGateY2: 72,
  southGateX1: 1548,
  southGateX2: 1692,
  cx: 1620,
  cy: 0,
} as const;

let cachedPrisonObstacles: Obstacle[] | null = null;

/**
 * Single source of truth for all solid Prison Safezone walls and corner watchtowers.
 * Always reused directly by map generation, collision physics, projectile checks, and rendering
 * so walls/hitboxes can never go missing due to sector streaming or caching.
 */
export function getPrisonObstacles(mapTheme: MapTheme): Obstacle[] {
  if (mapTheme === 'classic') return [];
  if (cachedPrisonObstacles) return cachedPrisonObstacles;

  const p = PRISON_SAFEZONE;
  const key = getSectorKey(PRISON_SECTOR_SX, PRISON_SECTOR_SY);
  const wt = p.wallThick;
  const ts = p.towerSize;
  const inset = ts - 10; // tower bastion overhangs 10px outward, extending 62px into compound
  const out: Obstacle[] = [];

  // 4 Corner Guard Watchtowers
  const towers = [
    { id: 'nw', x: p.x - 10, y: p.y - 10 },
    { id: 'ne', x: p.x + p.w - ts + 10, y: p.y - 10 },
    { id: 'sw', x: p.x - 10, y: p.y + p.h - ts + 10 },
    { id: 'se', x: p.x + p.w - ts + 10, y: p.y + p.h - ts + 10 },
  ];
  for (const tw of towers) {
    out.push({
      id: `${key}-pt-${tw.id}`,
      x: tw.x,
      y: tw.y,
      w: ts,
      h: ts,
      extrude: p.towerExtrude,
      style: 'prison_tower',
      sectorKey: key,
    });
  }

  // Split each perimeter run into <=180px segments so distance culling never clips wall ends
  const pushWallRun = (
    prefix: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    horizontal: boolean
  ) => {
    const total = Math.round(horizontal ? x2 - x1 : y2 - y1);
    const count = Math.max(1, Math.ceil(total / 180));
    const base = Math.floor(total / count);
    let rem = total - base * count;
    let cursor = horizontal ? x1 : y1;
    for (let i = 0; i < count; i++) {
      const len = base + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
      out.push({
        id: `${key}-pw-${prefix}${i + 1}`,
        x: horizontal ? cursor : x1,
        y: horizontal ? y1 : cursor,
        w: horizontal ? len : wt,
        h: horizontal ? wt : len,
        extrude: p.wallExtrude,
        style: 'prison_wall',
        sectorKey: key,
      });
      cursor += len;
    }
  };

  pushWallRun('n', p.x + inset, p.y, p.x + p.w - inset, p.y, true);
  pushWallRun('sl', p.x + inset, p.y + p.h - wt, p.southGateX1, p.y + p.h - wt, true);
  pushWallRun('sr', p.southGateX2, p.y + p.h - wt, p.x + p.w - inset, p.y + p.h - wt, true);
  pushWallRun('e', p.x + p.w - wt, p.y + inset, p.x + p.w - wt, p.y + p.h - inset, false);
  pushWallRun('wt', p.x, p.y + inset, p.x, p.westGateY1, false);
  pushWallRun('wb', p.x, p.westGateY2, p.x, p.y + p.h - inset, false);

  cachedPrisonObstacles = out;
  return out;
}

export const PRISON_SPEED_MULT = 1.38;

export const PRISON_VENDOR = {
  /** Dedicated Armory booth bay in the South-East corner inside the Prison Safezone */
  boothX: 2384,
  boothY: 642,
  boothW: 326,
  boothH: 226,
  /** Solid gunmetal counter hitbox */
  counter: {
    id: 'prison-vendor-counter',
    x: 2436,
    y: 726,
    w: 222,
    h: 46,
    extrude: 18,
    style: 'block_slate',
    sectorKey: getSectorKey(PRISON_SECTOR_SX, PRISON_SECTOR_SY),
  } as Obstacle,
  /** Animated arms dealer standing behind the counter facing north */
  npcX: 2547,
  npcY: 794,
  /** Interaction center right in front of the counter */
  interactX: 2547,
  interactY: 690,
  interactRadius: 150,
} as const;

export function isNearPrisonVendor(x: number, y: number, mapTheme: MapTheme, extraPad = 0): boolean {
  if (mapTheme === 'classic') return false;
  if (!isInsidePrisonSafezone(x, y, mapTheme, -2)) return false;
  const v = PRISON_VENDOR;
  return Math.hypot(x - v.interactX, y - v.interactY) <= v.interactRadius + extraPad;
}

export function isInsidePrisonSafezone(x: number, y: number, mapTheme: MapTheme, pad = 0): boolean {
  if (mapTheme === 'classic') return false;
  const p = PRISON_SAFEZONE;
  return x > p.x - pad && x < p.x + p.w + pad && y > p.y - pad && y < p.y + p.h + pad;
}

export function pushOutOfPrisonSafezone(
  x: number,
  y: number,
  radius: number,
  mapTheme: MapTheme
): { x: number; y: number; blocked: boolean } {
  if (mapTheme === 'classic') return { x, y, blocked: false };
  const p = PRISON_SAFEZONE;
  const pad = Math.max(0, radius) + 6;
  const left = p.x - pad;
  const right = p.x + p.w + pad;
  const top = p.y - pad;
  const bottom = p.y + p.h + pad;
  if (x <= left || x >= right || y <= top || y >= bottom) {
    return { x, y, blocked: false };
  }
  const dLeft = x - left;
  const dRight = right - x;
  const dTop = y - top;
  const dBottom = bottom - y;
  const m = Math.min(dLeft, dRight, dTop, dBottom);
  if (m === dLeft) return { x: left, y, blocked: true };
  if (m === dRight) return { x: right, y, blocked: true };
  if (m === dTop) return { x, y: top, blocked: true };
  return { x, y: bottom, blocked: true };
}

export function worldToSector(x: number, y: number): { sx: number; sy: number } {
  // Sector [0, 0] is centered at (0, 0), spanning [-SECTOR_SIZE/2, +SECTOR_SIZE/2]
  const half = SECTOR_SIZE * 0.5;
  return {
    sx: Math.floor((x + half) / SECTOR_SIZE),
    sy: Math.floor((y + half) / SECTOR_SIZE),
  };
}

function rectsOverlapWithGap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  gap: number
): boolean {
  return !(
    a.x + a.w + gap < b.x ||
    a.x > b.x + b.w + gap ||
    a.y + a.h + gap < b.y ||
    a.y > b.y + b.h + gap
  );
}

function circleHitsRectRaw(
  cx: number,
  cy: number,
  radius: number,
  rect: { x: number; y: number; w: number; h: number }
): boolean {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

const OBSTACLE_TEMPLATES: { style: ObstacleStyle; w: number; h: number; extrude: number }[] = [
  { style: 'crate_orange', w: 72, h: 72, extrude: 30 },
  { style: 'container_blue', w: 120, h: 64, extrude: 32 },
  { style: 'container_green', w: 68, h: 118, extrude: 32 },
  { style: 'block_slate', w: 108, h: 56, extrude: 24 },
];

const HOUSE_TEMPLATES: { style: ObstacleStyle; w: number; h: number; extrude: number }[] = [
  { style: 'house_cottage', w: 156, h: 108, extrude: 46 },
  { style: 'house_cabin', w: 144, h: 100, extrude: 44 },
  { style: 'house_brick', w: 168, h: 112, extrude: 54 },
  { style: 'house_garage', w: 164, h: 104, extrude: 42 },
  { style: 'house_colonial', w: 170, h: 112, extrude: 48 },
  { style: 'house_modern', w: 172, h: 106, extrude: 46 },
  { style: 'house_farmhouse', w: 174, h: 116, extrude: 50 },
  { style: 'house_blue_siding', w: 154, h: 104, extrude: 46 },
  { style: 'house_victorian', w: 162, h: 114, extrude: 56 },
  { style: 'house_greenhouse', w: 158, h: 102, extrude: 40 },
  { style: 'house_diner', w: 174, h: 102, extrude: 46 },
  { style: 'house_stone_keep', w: 156, h: 112, extrude: 52 },
];

const HOUSE_WALL_T = 10;
const HOUSE_DOOR_W = 62;

function pushHouse(
  obstacles: Obstacle[],
  footprints: { x: number; y: number; w: number; h: number; enterable: boolean; doorWidth: number; style: ObstacleStyle; id: string }[],
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extrude: number,
  style: ObstacleStyle,
  sectorKey: string,
  enterable: boolean
): void {
  if (!enterable) {
    obstacles.push({
      id,
      x,
      y,
      w,
      h,
      extrude,
      style,
      sectorKey,
      enterable: false,
    });
    footprints.push({ x, y, w, h, enterable: false, doorWidth: 0, style, id });
    return;
  }

  const doorW = Math.min(HOUSE_DOOR_W, Math.max(54, Math.floor(w * 0.42)));
  const sideW = Math.floor((w - doorW) / 2);
  const rightW = w - doorW - sideW;

  // Visual shell record (skipped in physics & raycast)
  obstacles.push({
    id,
    x,
    y,
    w,
    h,
    extrude,
    style,
    sectorKey,
    isHouseShell: true,
    enterable: true,
    doorWidth: doorW,
    houseGroupId: id,
  });

  // Solid perimeter walls leaving a wide centered doorway on the south wall
  const wallExtrude = 16;
  obstacles.push(
    {
      id: `${id}-wn`,
      x,
      y,
      w,
      h: HOUSE_WALL_T,
      extrude: wallExtrude,
      style,
      sectorKey,
      isWall: true,
      houseGroupId: id,
    },
    {
      id: `${id}-ww`,
      x,
      y: y + HOUSE_WALL_T,
      w: HOUSE_WALL_T,
      h: h - HOUSE_WALL_T * 2,
      extrude: wallExtrude,
      style,
      sectorKey,
      isWall: true,
      houseGroupId: id,
    },
    {
      id: `${id}-we`,
      x: x + w - HOUSE_WALL_T,
      y: y + HOUSE_WALL_T,
      w: HOUSE_WALL_T,
      h: h - HOUSE_WALL_T * 2,
      extrude: wallExtrude,
      style,
      sectorKey,
      isWall: true,
      houseGroupId: id,
    },
    {
      id: `${id}-wsl`,
      x,
      y: y + h - HOUSE_WALL_T,
      w: sideW,
      h: HOUSE_WALL_T,
      extrude: wallExtrude,
      style,
      sectorKey,
      isWall: true,
      houseGroupId: id,
    },
    {
      id: `${id}-wsr`,
      x: x + sideW + doorW,
      y: y + h - HOUSE_WALL_T,
      w: rightW,
      h: HOUSE_WALL_T,
      extrude: wallExtrude,
      style,
      sectorKey,
      isWall: true,
      houseGroupId: id,
    }
  );

  footprints.push({ x, y, w, h, enterable: true, doorWidth: doorW, style, id });
}

export function generateSector(
  sx: number,
  sy: number,
  spawnLootFn: (x: number, y: number, kind: LootKind, amount: number, sectorKey: string) => LootItem,
  mapTheme: MapTheme = 'city'
): { sector: SectorData; loot: LootItem[] } {
  const isClassic = mapTheme === 'classic';
  const key = getSectorKey(sx, sy);
  const rng = createRng(hashCoord(sx, sy));
  const half = SECTOR_SIZE * 0.5;
  const originX = sx * SECTOR_SIZE - half;
  const originY = sy * SECTOR_SIZE - half;
  const obstacles: Obstacle[] = [];
  const footprints: { x: number; y: number; w: number; h: number; enterable: boolean; doorWidth: number; style: ObstacleStyle; id: string }[] = [];
  const allSolidBounds: { x: number; y: number; w: number; h: number }[] = [];
  if (!isClassic && (sx !== 0 || sy !== 0) && !(sx === PRISON_SECTOR_SX && sy === PRISON_SECTOR_SY)) {
    // Keep neighboring city sectors from spawning houses, crates, barrels, or trees inside the expanded Prison compound
    allSolidBounds.push({
      x: PRISON_SAFEZONE.x - 36,
      y: PRISON_SAFEZONE.y - 36,
      w: PRISON_SAFEZONE.w + 72,
      h: PRISON_SAFEZONE.h + 72,
    });
  }
  const barrels: ExplosiveBarrel[] = [];
  const loot: LootItem[] = [];
  const props: SectorProp[] = [];

  // Determine sector identity
  let kind: SectorKind = 'normal';
  if (sx !== 0 || sy !== 0) {
    const roll = rng();
    if (roll < 0.24) kind = 'armazem';
    else if (roll < 0.48) kind = 'corredores';
    else if (roll < 0.72) kind = 'horda';
    else kind = 'normal';
  }

  // Keep edge corridors open so transitions between sectors are never blocked
  const margin = kind === 'corredores' ? 84 : 96;

  if (sx === 0 && sy === 0) {
    // Hand-curated opening sector around Setor [+0, +0]
    const starterPropsObs: { ox: number; oy: number; style: ObstacleStyle; w: number; h: number; extrude: number }[] = [
      { ox: -195, oy: -230, style: 'crate_orange', w: 74, h: 70, extrude: 32 },
      { ox: 125, oy: -235, style: 'container_blue', w: 122, h: 64, extrude: 34 },
      { ox: -175, oy: 155, style: 'block_slate', w: 110, h: 56, extrude: 26 },
      { ox: 160, oy: 145, style: 'crate_orange', w: 74, h: 72, extrude: 32 },
      { ox: -375, oy: -60, style: 'container_green', w: 64, h: 116, extrude: 30 },
      { ox: 315, oy: isClassic ? -35 : -185, style: 'container_green', w: 64, h: 116, extrude: 30 },
    ];
    starterPropsObs.forEach((item, idx) => {
      obstacles.push({
        id: `${key}-s${idx}`,
        x: item.ox,
        y: item.oy,
        w: item.w,
        h: item.h,
        extrude: item.extrude,
        style: item.style,
        sectorKey: key,
      });
      allSolidBounds.push({ x: item.ox, y: item.oy, w: item.w, h: item.h });
    });

    // 4 distinct enterable neighborhood houses around the starting meadow (city map only)
    if (!isClassic) {
      const starterHouses: { ox: number; oy: number; style: ObstacleStyle; w: number; h: number; extrude: number; enterable: boolean }[] = [
        { ox: -392, oy: -372, style: 'house_cabin', w: 144, h: 100, extrude: 44, enterable: true },
        { ox: 235, oy: -392, style: 'house_cottage', w: 156, h: 108, extrude: 46, enterable: true },
        { ox: -395, oy: 258, style: 'house_garage', w: 164, h: 104, extrude: 42, enterable: true },
        { ox: 242, oy: 268, style: 'house_brick', w: 168, h: 112, extrude: 54, enterable: true },
      ];
      starterHouses.forEach((h, idx) => {
        pushHouse(obstacles, footprints, `${key}-sh${idx}`, h.ox, h.oy, h.w, h.h, h.extrude, h.style, key, h.enterable);
        allSolidBounds.push({ x: h.ox, y: h.oy, w: h.w, h: h.h });
      });
    }

    // Strategic red explosive barrels (pair on left to showcase chain reactions!)
    const starterBarrels: { x: number; y: number }[] = [
      { x: -120, y: -110 },
      { x: -82, y: -126 },
      { x: 118, y: 82 },
    ];
    starterBarrels.forEach((b, idx) => {
      barrels.push({
        id: `${key}-b${idx}`,
        x: b.x,
        y: b.y,
        radius: BARREL_RADIUS,
        hp: BARREL_HP,
        maxHp: BARREL_HP,
        fuseTimer: 0,
        hitFlash: 0,
        sectorKey: key,
      });
    });

    // Welcoming initial loot crates visible around the starting spotlight
    const starterLoot: { x: number; y: number; kind: LootKind }[] = [
      { x: 6, y: -158, kind: 'hp' },
      { x: 78, y: -265, kind: '9mm' },
      { x: -58, y: 185, kind: '7.62' },
      { x: 245, y: 45, kind: '9mm' },
      { x: -245, y: 95, kind: '12G' },
      { x: 28, y: 310, kind: '12G' },
    ];
    for (const item of starterLoot) {
      loot.push(spawnLootFn(item.x, item.y, item.kind, LOOT_META[item.kind].amount, key));
    }

    // Bonus interior loot inside every starter house! (city map only)
    if (!isClassic) {
      loot.push(spawnLootFn(-348, -326, '12G', LOOT_META['12G'].amount, key));
      loot.push(spawnLootFn(-288, -330, 'hp', LOOT_META['hp'].amount, key));
      loot.push(spawnLootFn(292, -342, '7.62', LOOT_META['7.62'].amount, key));
      loot.push(spawnLootFn(348, -338, '9mm', LOOT_META['9mm'].amount, key));
      loot.push(spawnLootFn(-340, 306, '7.62', LOOT_META['7.62'].amount, key));
      loot.push(spawnLootFn(-278, 308, 'hp', LOOT_META['hp'].amount, key));
      loot.push(spawnLootFn(298, 318, '12G', LOOT_META['12G'].amount, key));
      loot.push(spawnLootFn(360, 318, 'hp', LOOT_META['hp'].amount, key));
    }
  } else if (!isClassic && sx === PRISON_SECTOR_SX && sy === PRISON_SECTOR_SY) {
    // Hand-crafted large Prison Safezone compound exclusively on the city map
    kind = 'normal';
    const p = PRISON_SAFEZONE;

    const prisonObs = getPrisonObstacles(mapTheme);
    for (const po of prisonObs) {
      obstacles.push(po);
      allSolidBounds.push({ x: po.x, y: po.y, w: po.w, h: po.h });
    }

    // Reserve entire compound interior so procedural props/trees never spawn inside
    allSolidBounds.push({ x: p.x - 16, y: p.y - 16, w: p.w + 32, h: p.h + 32 });

    // Exterior warm guiding lamps flanking the West & South safezone gates
    const gateLamps = [
      { x: p.x - 32, y: p.westGateY1 - 24 },
      { x: p.x - 32, y: p.westGateY2 + 24 },
      { x: p.southGateX1 - 28, y: p.y + p.h + 34 },
      { x: p.southGateX2 + 28, y: p.y + p.h + 34 },
    ];
    gateLamps.forEach((l, i) => {
      props.push({ id: `${key}-pgl${i}`, kind: 'lamp', x: l.x, y: l.y, radius: 135, variant: i % 2 });
    });

    // Dirt road stubs connecting to both gates
    props.push({
      id: `${key}-prw`,
      kind: 'dirt_path',
      x: originX,
      y: -64,
      w: p.x - originX + 12,
      h: 128,
      variant: 1,
    });
    props.push({
      id: `${key}-prs`,
      kind: 'dirt_path',
      x: p.southGateX1 + 6,
      y: p.y + p.h - 4,
      w: p.gateWidth - 12,
      h: 112,
      variant: 2,
    });

    // Safe +HP medkits only inside the giant Prison courtyard (no ammo allowed inside)
    const prisonLoot: { x: number; y: number; kind: LootKind }[] = [
      { x: p.cx - 320, y: p.cy + 120, kind: 'hp' },
      { x: p.cx + 320, y: p.cy + 120, kind: 'hp' },
      { x: p.cx - 560, y: p.cy - 220, kind: 'hp' },
      { x: p.cx + 560, y: p.cy - 220, kind: 'hp' },
      { x: p.cx - 240, y: p.cy + 460, kind: 'hp' },
      { x: p.cx + 240, y: p.cy + 460, kind: 'hp' },
    ];
    for (const item of prisonLoot) {
      loot.push(spawnLootFn(item.x, item.y, item.kind, LOOT_META[item.kind].amount, key));
    }
  } else {
    // Place 1-3 distinct houses first so each sector feels like a real neighborhood (city map only)
    const targetHouses = isClassic
      ? 0
      : kind === 'horda'
      ? 1 + (rng() < 0.35 ? 1 : 0)
      : kind === 'corredores'
      ? 1 + (rng() < 0.55 ? 1 : 0)
      : 2 + (rng() < 0.45 ? 1 : 0);
    const houseGap = kind === 'corredores' ? 76 : 92;
    let hAttempts = 0;
    let housesPlaced = 0;
    while (housesPlaced < targetHouses && hAttempts < 50) {
      hAttempts++;
      const tpl = HOUSE_TEMPLATES[Math.floor(rng() * HOUSE_TEMPLATES.length)];
      const hMargin = 72;
      const px = Math.round(originX + hMargin + rng() * (SECTOR_SIZE - hMargin * 2 - tpl.w));
      const py = Math.round(originY + hMargin + rng() * (SECTOR_SIZE - hMargin * 2 - tpl.h));
      const candidate = { x: px, y: py, w: tpl.w, h: tpl.h };
      if (!allSolidBounds.some((o) => rectsOverlapWithGap(candidate, o, houseGap))) {
        const enterable = rng() < 0.78;
        pushHouse(obstacles, footprints, `${key}-h${housesPlaced}`, px, py, tpl.w, tpl.h, tpl.extrude, tpl.style, key, enterable);
        allSolidBounds.push(candidate);
        housesPlaced++;
      }
    }

    const extraObstacleTarget =
      kind === 'corredores'
        ? 6 + Math.floor(rng() * 3)
        : kind === 'armazem'
        ? 5 + Math.floor(rng() * 2)
        : kind === 'horda'
        ? 3 + Math.floor(rng() * 2)
        : 4 + Math.floor(rng() * 3);
    const targetTotalFootprints = housesPlaced + extraObstacleTarget;
    const minGap = kind === 'corredores' ? 54 : 72;

    let attempts = 0;
    let placedExtra = 0;
    while (allSolidBounds.length < targetTotalFootprints && attempts < 85) {
      attempts++;
      const tpl =
        kind === 'corredores' && rng() < 0.7
          ? rng() < 0.5
            ? OBSTACLE_TEMPLATES[1]
            : OBSTACLE_TEMPLATES[2]
          : OBSTACLE_TEMPLATES[Math.floor(rng() * OBSTACLE_TEMPLATES.length)];
      const px = Math.round(originX + margin + rng() * (SECTOR_SIZE - margin * 2 - tpl.w));
      const py = Math.round(originY + margin + rng() * (SECTOR_SIZE - margin * 2 - tpl.h));
      const candidate = { x: px, y: py, w: tpl.w, h: tpl.h };

      // Avoid blocking any enterable house south doorway lane
      const blocksDoor = footprints.some((fp) => {
        if (!fp.enterable) return false;
        const doorZone = {
          x: fp.x + (fp.w - fp.doorWidth) * 0.5 - 12,
          y: fp.y + fp.h - 4,
          w: fp.doorWidth + 24,
          h: 64,
        };
        return rectsOverlapWithGap(candidate, doorZone, 8);
      });

      const collides = blocksDoor || allSolidBounds.some((o) => rectsOverlapWithGap(candidate, o, minGap));
      if (!collides) {
        obstacles.push({
          id: `${key}-o${placedExtra++}`,
          x: px,
          y: py,
          w: tpl.w,
          h: tpl.h,
          extrude: tpl.extrude,
          style: tpl.style,
          sectorKey: key,
        });
        allSolidBounds.push(candidate);
      }
    }

    // Spawn explosive barrels (more barrels in Zona Horda for satisfying crowd control!)
    const targetBarrels = kind === 'horda' ? 4 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 3);
    let bAttempts = 0;
    while (barrels.length < targetBarrels && bAttempts < 50) {
      bAttempts++;
      const bx = originX + 100 + rng() * (SECTOR_SIZE - 200);
      const by = originY + 100 + rng() * (SECTOR_SIZE - 200);
      const blocked = allSolidBounds.some((o) => circleHitsRectRaw(bx, by, BARREL_RADIUS + 18, o));
      const overlapsBarrel = barrels.some((b) => Math.hypot(b.x - bx, b.y - by) < 38);
      if (!blocked && !overlapsBarrel) {
        barrels.push({
          id: `${key}-b${barrels.length}`,
          x: Math.round(bx),
          y: Math.round(by),
          radius: BARREL_RADIUS,
          hp: BARREL_HP,
          maxHp: BARREL_HP,
          fuseTimer: 0,
          hitFlash: 0,
          sectorKey: key,
        });
        // Occasionally place a buddy barrel nearby for chain explosions
        if (barrels.length < targetBarrels && rng() < 0.48) {
          const cx = Math.round(bx + (rng() < 0.5 ? 42 : -42));
          const cy = Math.round(by + (rng() - 0.5) * 30);
          const cBlocked = allSolidBounds.some((o) => circleHitsRectRaw(cx, cy, BARREL_RADIUS + 12, o));
          if (!cBlocked) {
            barrels.push({
              id: `${key}-b${barrels.length}`,
              x: cx,
              y: cy,
              radius: BARREL_RADIUS,
              hp: BARREL_HP,
              maxHp: BARREL_HP,
              fuseTimer: 0,
              hitFlash: 0,
              sectorKey: key,
            });
          }
        }
      }
    }

    // Guaranteed bonus loot inside every procedural enterable house!
    const houseLootPool: LootKind[] = ['12G', '7.62', 'hp', '9mm'];
    for (const fp of footprints) {
      if (!fp.enterable) continue;
      const k1 = houseLootPool[Math.floor(rng() * houseLootPool.length)];
      loot.push(
        spawnLootFn(
          Math.round(fp.x + fp.w * 0.34),
          Math.round(fp.y + fp.h * 0.45),
          k1,
          LOOT_META[k1].amount,
          key
        )
      );
      if (rng() < 0.65) {
        const k2 = rng() < 0.45 ? 'hp' : houseLootPool[Math.floor(rng() * houseLootPool.length)];
        loot.push(
          spawnLootFn(
            Math.round(fp.x + fp.w * 0.66),
            Math.round(fp.y + fp.h * 0.48),
            k2,
            LOOT_META[k2].amount,
            key
          )
        );
      }
    }

    // Spawn ambient loot crates (richer rare loot in Armazém Raro!)
    const lootKinds: LootKind[] =
      kind === 'armazem'
        ? ['12G', '7.62', '7.62', 'hp', '9mm', '12G']
        : ['9mm', '9mm', '12G', '7.62', 'hp'];
    const ambientLootTarget = kind === 'armazem' ? 6 + Math.floor(rng() * 3) : 3 + Math.floor(rng() * 3);
    let ambientSpawned = 0;
    let lootAttempts = 0;
    while (ambientSpawned < ambientLootTarget && lootAttempts < 50) {
      lootAttempts++;
      const lx = originX + 80 + rng() * (SECTOR_SIZE - 160);
      const ly = originY + 80 + rng() * (SECTOR_SIZE - 160);
      const blocked =
        allSolidBounds.some((o) => circleHitsRectRaw(lx, ly, 26, o)) ||
        obstacles.some((o) => circleIntersectsRect(lx, ly, 26, o)) ||
        barrels.some((b) => Math.hypot(b.x - lx, b.y - ly) < 34);
      if (!blocked) {
        const lKind = lootKinds[Math.floor(rng() * lootKinds.length)];
        loot.push(spawnLootFn(lx, ly, lKind, LOOT_META[lKind].amount, key));
        ambientSpawned++;
      }
    }
  }

  // ---- Natural scenery props (deterministic per sector, city map only) ----
  if (!isClassic) {
    const doorwayZones: { x: number; y: number; w: number; h: number }[] = [];

  for (let i = 0; i < footprints.length; i++) {
    const fp = footprints[i];
    if (fp.enterable) {
      const pathW = Math.max(40, fp.doorWidth - 8);
      const pathX = fp.x + (fp.w - pathW) * 0.5;
      const pathH = 60 + Math.round(rng() * 24);
      const pathY = fp.y + fp.h - 4;
      props.push({
        id: `${key}-dp${i}`,
        kind: 'dirt_path',
        x: Math.round(pathX),
        y: Math.round(pathY),
        w: Math.round(pathW),
        h: pathH,
        variant: i % 3,
      });
      doorwayZones.push({ x: pathX - 18, y: pathY - 8, w: pathW + 36, h: pathH + 24 });

      // Cozy warm streetlamp beside the doorway path
      const lampSide = rng() < 0.5 ? -1 : 1;
      const lampX = Math.round(
        lampSide < 0 ? fp.x + (fp.w - fp.doorWidth) * 0.5 - 24 : fp.x + (fp.w + fp.doorWidth) * 0.5 + 24
      );
      const lampY = Math.round(fp.y + fp.h + 22);
      const lampBlocked =
        allSolidBounds.some((o) => circleHitsRectRaw(lampX, lampY, 16, o)) ||
        barrels.some((b) => Math.hypot(b.x - lampX, b.y - lampY) < 24);
      if (!lampBlocked) {
        props.push({
          id: `${key}-lp${i}`,
          kind: 'lamp',
          x: lampX,
          y: lampY,
          radius: 120,
          variant: i % 2,
        });
      }
    }

    // Short rustic decorative wooden fence beside the house yard
    if (rng() < 0.72) {
      const side = rng() < 0.5 ? -1 : 1;
      const fx = Math.round(side < 0 ? fp.x - 42 : fp.x + fp.w + 8);
      const fy = Math.round(fp.y + fp.h - 16);
      const fenceRect = { x: fx, y: fy, w: 34, h: 12 };
      const blocked =
        fx < originX + 18 ||
        fx + 34 > originX + SECTOR_SIZE - 18 ||
        allSolidBounds.some((o) => rectsOverlapWithGap(fenceRect, o, 4));
      if (!blocked) {
        props.push({
          id: `${key}-fn${i}`,
          kind: 'fence',
          x: fx,
          y: fy,
          w: 34,
          h: 10,
          variant: i % 2,
        });
      }
    }
  }

  // Water puddles in open grass margins
  const targetPuddles = sx === 0 && sy === 0 ? 2 : 1 + Math.floor(rng() * 3);
  let pAttempts = 0;
  let puddlesPlaced = 0;
  while (puddlesPlaced < targetPuddles && pAttempts < 24) {
    pAttempts++;
    const px = Math.round(originX + 70 + rng() * (SECTOR_SIZE - 140));
    const py = Math.round(originY + 70 + rng() * (SECTOR_SIZE - 140));
    const r = 22 + Math.round(rng() * 18);
    if (sx === 0 && sy === 0 && Math.hypot(px, py) < 95) continue;
    const blocked =
      allSolidBounds.some((o) => circleHitsRectRaw(px, py, r + 8, o)) ||
      doorwayZones.some((d) => circleHitsRectRaw(px, py, r + 4, d));
    if (!blocked) {
      props.push({
        id: `${key}-pd${puddlesPlaced}`,
        kind: 'puddle',
        x: px,
        y: py,
        radius: r,
        angle: rng() * Math.PI,
        variant: puddlesPlaced % 3,
      });
      puddlesPlaced++;
    }
  }

  // Leafy bushes
  const targetBushes = sx === 0 && sy === 0 ? 10 : 8 + Math.floor(rng() * 6);
  let buAttempts = 0;
  let bushesPlaced = 0;
  while (bushesPlaced < targetBushes && buAttempts < 60) {
    buAttempts++;
    const bx = Math.round(originX + 42 + rng() * (SECTOR_SIZE - 84));
    const by = Math.round(originY + 42 + rng() * (SECTOR_SIZE - 84));
    const r = 13 + Math.round(rng() * 8);
    if (sx === 0 && sy === 0 && Math.hypot(bx, by) < 110) continue;
    const blocked =
      allSolidBounds.some((o) => circleHitsRectRaw(bx, by, r + 8, o)) ||
      doorwayZones.some((d) => circleHitsRectRaw(bx, by, r + 6, d)) ||
      barrels.some((b) => Math.hypot(b.x - bx, b.y - by) < r + 24);
    if (!blocked) {
      props.push({
        id: `${key}-bu${bushesPlaced}`,
        kind: 'bush',
        x: bx,
        y: by,
        radius: r,
        angle: rng() * Math.PI * 2,
        variant: Math.floor(rng() * 3),
      });
      bushesPlaced++;
    }
  }

  // Trees (oak and pine) placed carefully in outer margins & meadow pockets
  const targetTrees = sx === 0 && sy === 0 ? 10 : 7 + Math.floor(rng() * 6);
  let tAttempts = 0;
  let treesPlaced = 0;
  const placedTrees: { x: number; y: number; r: number }[] = [];
  while (treesPlaced < targetTrees && tAttempts < 80) {
    tAttempts++;
    const tx = Math.round(originX + 46 + rng() * (SECTOR_SIZE - 92));
    const ty = Math.round(originY + 46 + rng() * (SECTOR_SIZE - 92));
    const r = 28 + Math.round(rng() * 14);
    if (sx === 0 && sy === 0 && Math.hypot(tx, ty) < 155) continue;
    const blocked =
      allSolidBounds.some((o) => circleHitsRectRaw(tx, ty, r + 14, o)) ||
      doorwayZones.some((d) => circleHitsRectRaw(tx, ty, r + 14, d)) ||
      barrels.some((b) => Math.hypot(b.x - tx, b.y - ty) < r + 28) ||
      loot.some((l) => Math.hypot(l.x - tx, l.y - ty) < r + 14) ||
      placedTrees.some((t) => Math.hypot(t.x - tx, t.y - ty) < t.r + r + 10);
    if (!blocked) {
      props.push({
        id: `${key}-tr${treesPlaced}`,
        kind: rng() < 0.56 ? 'tree_oak' : 'tree_pine',
        x: tx,
        y: ty,
        radius: r,
        angle: rng() * Math.PI * 2,
        variant: Math.floor(rng() * 3),
      });
      placedTrees.push({ x: tx, y: ty, r });
      treesPlaced++;
    }
  }

  // Extra starter meadow warm lamps + eastbound road straight to the Prison safezone gate
  if (sx === 0 && sy === 0) {
    props.push({
      id: `${key}-prison-road`,
      kind: 'dirt_path',
      x: 248,
      y: -64,
      w: 204,
      h: 128,
      variant: 1,
    });
    const extraLamps = [
      { x: -102, y: -158 },
      { x: 108, y: -158 },
      { x: -48, y: 128 },
      { x: 356, y: -64 },
      { x: 356, y: 64 },
    ];
    extraLamps.forEach((l, i) => {
      props.push({ id: `${key}-slp${i}`, kind: 'lamp', x: l.x, y: l.y, radius: 130, variant: i % 2 });
    });
  }
  } // end !isClassic

  return {
    sector: { sx, sy, key, kind, obstacles, barrels, props, lootSpawned: true },
    loot,
  };
}
