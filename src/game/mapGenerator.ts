import { BARREL_HP, BARREL_RADIUS, LOOT_META, SECTOR_SIZE } from './constants';
import { circleIntersectsRect } from './collision';
import type {
  ExplosiveBarrel,
  LootItem,
  LootKind,
  Obstacle,
  ObstacleStyle,
  SectorData,
  SectorKind,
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

export function worldToSector(x: number, y: number): { sx: number; sy: number } {
  // Sector [0, 0] is centered at (0, 0), spanning [-SECTOR_SIZE/2, +SECTOR_SIZE/2]
  const half = SECTOR_SIZE * 0.5;
  return {
    sx: Math.floor((x + half) / SECTOR_SIZE),
    sy: Math.floor((y + half) / SECTOR_SIZE),
  };
}

function rectsOverlapWithGap(a: Obstacle, b: Obstacle, gap: number): boolean {
  return !(
    a.x + a.w + gap < b.x ||
    a.x > b.x + b.w + gap ||
    a.y + a.h + gap < b.y ||
    a.y > b.y + b.h + gap
  );
}

const OBSTACLE_TEMPLATES: { style: ObstacleStyle; w: number; h: number; extrude: number }[] = [
  { style: 'crate_orange', w: 72, h: 72, extrude: 30 },
  { style: 'container_blue', w: 120, h: 64, extrude: 32 },
  { style: 'container_green', w: 68, h: 118, extrude: 32 },
  { style: 'block_slate', w: 108, h: 56, extrude: 24 },
];

export function generateSector(
  sx: number,
  sy: number,
  spawnLootFn: (x: number, y: number, kind: LootKind, amount: number, sectorKey: string) => LootItem
): { sector: SectorData; loot: LootItem[] } {
  const key = getSectorKey(sx, sy);
  const rng = createRng(hashCoord(sx, sy));
  const half = SECTOR_SIZE * 0.5;
  const originX = sx * SECTOR_SIZE - half;
  const originY = sy * SECTOR_SIZE - half;
  const obstacles: Obstacle[] = [];
  const barrels: ExplosiveBarrel[] = [];
  const loot: LootItem[] = [];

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
    // Hand-curated opening sector inspired by the reference screenshot around Setor [+0, +0]
    const starters: { ox: number; oy: number; style: ObstacleStyle; w: number; h: number; extrude: number }[] = [
      { ox: -195, oy: -230, style: 'crate_orange', w: 74, h: 70, extrude: 32 },
      { ox: 125, oy: -235, style: 'container_blue', w: 122, h: 64, extrude: 34 },
      { ox: -175, oy: 155, style: 'block_slate', w: 110, h: 56, extrude: 26 },
      { ox: 160, oy: 145, style: 'crate_orange', w: 74, h: 72, extrude: 32 },
      { ox: -375, oy: -60, style: 'container_green', w: 64, h: 116, extrude: 30 },
      { ox: 315, oy: -35, style: 'container_green', w: 64, h: 116, extrude: 30 },
    ];
    starters.forEach((item, idx) => {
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
    });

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
  } else {
    const targetObstacles =
      kind === 'corredores'
        ? 8 + Math.floor(rng() * 3)
        : kind === 'armazem'
        ? 6 + Math.floor(rng() * 3)
        : kind === 'horda'
        ? 4 + Math.floor(rng() * 3)
        : 5 + Math.floor(rng() * 4);
    const minGap = kind === 'corredores' ? 54 : 72;

    let attempts = 0;
    while (obstacles.length < targetObstacles && attempts < 85) {
      attempts++;
      const tpl =
        kind === 'corredores' && rng() < 0.7
          ? rng() < 0.5
            ? OBSTACLE_TEMPLATES[1]
            : OBSTACLE_TEMPLATES[2]
          : OBSTACLE_TEMPLATES[Math.floor(rng() * OBSTACLE_TEMPLATES.length)];
      const px = originX + margin + rng() * (SECTOR_SIZE - margin * 2 - tpl.w);
      const py = originY + margin + rng() * (SECTOR_SIZE - margin * 2 - tpl.h);
      const candidate: Obstacle = {
        id: `${key}-${obstacles.length}`,
        x: Math.round(px),
        y: Math.round(py),
        w: tpl.w,
        h: tpl.h,
        extrude: tpl.extrude,
        style: tpl.style,
        sectorKey: key,
      };

      const collides = obstacles.some((o) => rectsOverlapWithGap(candidate, o, minGap));
      if (!collides) {
        obstacles.push(candidate);
      }
    }

    // Spawn explosive barrels (more barrels in Zona Horda for satisfying crowd control!)
    const targetBarrels = kind === 'horda' ? 4 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 3);
    let bAttempts = 0;
    while (barrels.length < targetBarrels && bAttempts < 50) {
      bAttempts++;
      const bx = originX + 100 + rng() * (SECTOR_SIZE - 200);
      const by = originY + 100 + rng() * (SECTOR_SIZE - 200);
      const blocked = obstacles.some((o) => circleIntersectsRect(bx, by, BARREL_RADIUS + 16, o));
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
          const cBlocked = obstacles.some((o) => circleIntersectsRect(cx, cy, BARREL_RADIUS + 12, o));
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

    // Spawn ambient loot crates (richer rare loot in Armazém Raro!)
    const lootKinds: LootKind[] =
      kind === 'armazem'
        ? ['12G', '7.62', '7.62', 'hp', '9mm', '12G']
        : ['9mm', '9mm', '12G', '7.62', 'hp'];
    const lootCount = kind === 'armazem' ? 6 + Math.floor(rng() * 3) : 3 + Math.floor(rng() * 3);
    let lootAttempts = 0;
    while (loot.length < lootCount && lootAttempts < 50) {
      lootAttempts++;
      const lx = originX + 80 + rng() * (SECTOR_SIZE - 160);
      const ly = originY + 80 + rng() * (SECTOR_SIZE - 160);
      const blocked =
        obstacles.some((o) => circleIntersectsRect(lx, ly, 26, o)) ||
        barrels.some((b) => Math.hypot(b.x - lx, b.y - ly) < 34);
      if (!blocked) {
        const lKind = lootKinds[Math.floor(rng() * lootKinds.length)];
        loot.push(spawnLootFn(lx, ly, lKind, LOOT_META[lKind].amount, key));
      }
    }
  }

  return {
    sector: { sx, sy, key, kind, obstacles, barrels, lootSpawned: true },
    loot,
  };
}
