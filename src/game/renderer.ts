import {
  formatSectorCoord,
  LOOT_META,
  SECTOR_KIND_META,
  SECTOR_SIZE,
  TILE_SIZE,
  WEAPON_DEFS,
  ZOMBIE_ARCHETYPES,
} from './constants';
import { castLaserRay } from './collision';
import {
  getPrisonObstacles,
  isInsidePrisonSafezone,
  isNearPrisonVendor,
  PRISON_SAFEZONE,
  PRISON_VENDOR,
} from './mapGenerator';
import type {
  Airdrop,
  EmpPulseFX,
  ExplosionFX,
  ExplosiveBarrel,
  Grenade,
  Henchman,
  LootItem,
  MapTheme,
  Obstacle,
  Particle,
  PlayerState,
  Projectile,
  ProximityMine,
  SectorKind,
  SectorProp,
  ToxicCloudFX,
  Turret,
  Zombie,
} from './types';
import type { MpRemotePlayer } from './mpTypes';
import { getSkinById, type PlayerSkinId } from './progression';

export interface RenderSceneState {
  player: PlayerState;
  localPlayerName?: string;
  localSkinId?: PlayerSkinId;
  remotePlayers?: MpRemotePlayer[];
  obstacles: Obstacle[];
  barrels: ExplosiveBarrel[];
  props?: SectorProp[];
  turrets: Turret[];
  mines: ProximityMine[];
  henchmen: Henchman[];
  airdrop: Airdrop | null;
  zombies: Zombie[];
  loot: LootItem[];
  projectiles: Projectile[];
  grenades: Grenade[];
  explosions: ExplosionFX[];
  empPulses: EmpPulseFX[];
  toxicClouds: ToxicCloudFX[];
  particles: Particle[];
  sectorKinds: Map<string, SectorKind>;
  waveRemaining: number;
  cameraX: number;
  cameraY: number;
  time: number;
  showLaser: boolean;
  mapTheme?: MapTheme;
}

export class GameRenderer {
  private grassPattern: CanvasPattern | null = null;
  private grassCanvas: HTMLCanvasElement | null = null;

  private ensureGrassPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.grassPattern) return this.grassPattern;
    if (!this.grassCanvas) {
      const size = 256;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const g = off.getContext('2d');
      if (!g) return null;

      // Deterministic PRNG so the grass tile is identical and seamless every session
      let seed = 42197;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      // Base rich forest-meadow green (calibrated for high entity contrast under night spotlight)
      g.fillStyle = '#1B3A23';
      g.fillRect(0, 0, size, size);

      // Soft organic turf & moss patches (wrapped toroidally for seamless tiling)
      const patchColors = [
        'rgba(20, 44, 26, 0.55)',
        'rgba(34, 72, 40, 0.45)',
        'rgba(43, 86, 46, 0.36)',
        'rgba(24, 52, 30, 0.5)',
        'rgba(52, 78, 42, 0.25)',
      ];
      for (let i = 0; i < 65; i++) {
        const px = rand() * size;
        const py = rand() * size;
        const rx = 14 + rand() * 34;
        const ry = 10 + rand() * 26;
        const rot = rand() * Math.PI;
        g.fillStyle = patchColors[Math.floor(rand() * patchColors.length)];
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            g.beginPath();
            g.ellipse(px + ox * size, py + oy * size, rx, ry, rot, 0, Math.PI * 2);
            g.fill();
          }
        }
      }

      // Fine mottled soil & turf speckles
      for (let i = 0; i < 420; i++) {
        const sx = rand() * size;
        const sy = rand() * size;
        const r = 0.8 + rand() * 1.9;
        g.fillStyle =
          rand() < 0.45
            ? 'rgba(13, 30, 17, 0.45)'
            : rand() < 0.85
            ? 'rgba(54, 102, 54, 0.32)'
            : 'rgba(84, 118, 58, 0.26)';
        g.fillRect(sx, sy, r, r);
      }

      // Individual layered grass blades & tiny tufts (wrapped across tile boundaries)
      const bladeColors = ['#26522E', '#2F6637', '#3B7A41', '#478B48', '#527841'];
      const drawBlade = (bx: number, by: number, len: number, lean: number, width: number, color: string) => {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx + lean * 0.45, by - len * 0.55, bx + lean, by - len);
        g.stroke();
      };

      for (let i = 0; i < 240; i++) {
        const tx = rand() * size;
        const ty = rand() * size;
        const blades = rand() < 0.45 ? 3 : 2;
        const baseColor = bladeColors[Math.floor(rand() * bladeColors.length)];
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const cx = tx + ox * size;
            const cy = ty + oy * size;
            if (cx < -16 || cx > size + 16 || cy < -16 || cy > size + 16) continue;
            // Subtle root shadow under each tuft
            g.fillStyle = 'rgba(10, 24, 14, 0.35)';
            g.beginPath();
            g.ellipse(cx, cy + 1, 3.2, 1.4, 0, 0, Math.PI * 2);
            g.fill();
            for (let b = 0; b < blades; b++) {
              const offset = (b - (blades - 1) * 0.5) * 2.4;
              const len = 5 + ((i * 13 + b * 7) % 6);
              const lean = offset * 1.45 + (b === 1 ? 0.5 : -0.4);
              drawBlade(cx + offset, cy, len, lean, b === 1 ? 1.4 : 1.15, baseColor);
            }
          }
        }
      }

      // A few sparse dried leaves / tiny pale wildflower dots for organic depth
      for (let i = 0; i < 14; i++) {
        const fx = rand() * size;
        const fy = rand() * size;
        if (rand() < 0.6) {
          g.fillStyle = 'rgba(114, 98, 52, 0.38)';
          g.beginPath();
          g.ellipse(fx, fy, 2.6, 1.2, rand() * Math.PI, 0, Math.PI * 2);
          g.fill();
        } else {
          g.fillStyle = 'rgba(218, 224, 152, 0.35)';
          g.beginPath();
          g.arc(fx, fy, 1.3, 0, Math.PI * 2);
          g.fill();
        }
      }

      this.grassCanvas = off;
    }

    this.grassPattern = ctx.createPattern(this.grassCanvas, 'repeat');
    return this.grassPattern;
  }

  private isHouseStyle(style: Obstacle['style']): boolean {
    return style.startsWith('house_');
  }

  private isPlayerInsideHouse(player: PlayerState, obs: Obstacle): boolean {
    if (!obs.enterable) return false;
    return (
      player.x > obs.x - 4 &&
      player.x < obs.x + obs.w + 4 &&
      player.y > obs.y - 4 &&
      player.y < obs.y + obs.h + 10
    );
  }

  private drawHouseInterior(ctx: CanvasRenderingContext2D, obs: Obstacle): void {
    const { x, y, w, h, style } = obs;
    const T = 10;
    const doorW = obs.doorWidth ?? 58;
    const sideW = Math.floor((w - doorW) / 2);

    ctx.save();

    // Base floor fill per architectural style
    let floorBase = '#6B4D35';
    let plankLine = 'rgba(0,0,0,0.22)';
    if (style === 'house_garage') {
      floorBase = '#4A5056';
      plankLine = 'rgba(0,0,0,0.16)';
    } else if (style === 'house_diner') {
      floorBase = '#D6D3CD';
      plankLine = '#1F2937';
    } else if (style === 'house_modern') {
      floorBase = '#3F4B57';
      plankLine = 'rgba(255,255,255,0.06)';
    } else if (style === 'house_stone_keep' || style === 'house_brick') {
      floorBase = '#54504A';
      plankLine = 'rgba(0,0,0,0.24)';
    } else if (style === 'house_greenhouse') {
      floorBase = '#38472F';
      plankLine = 'rgba(0,0,0,0.22)';
    }

    ctx.fillStyle = floorBase;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

    // Subtle interior floor pattern
    if (style === 'house_diner') {
      const tile = 16;
      ctx.fillStyle = '#2B3038';
      for (let ty = y + T; ty < y + h - T; ty += tile) {
        for (let tx = x + T; tx < x + w - T; tx += tile) {
          if ((Math.floor((tx - x) / tile) + Math.floor((ty - y) / tile)) % 2 === 0) {
            ctx.fillRect(tx, ty, Math.min(tile, x + w - T - tx), Math.min(tile, y + h - T - ty));
          }
        }
      }
    } else if (style === 'house_garage') {
      // Concrete expansion seams + subtle oil stain
      ctx.strokeStyle = plankLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y + T);
      ctx.lineTo(x + w * 0.5, y + h - T);
      ctx.moveTo(x + T, y + h * 0.5);
      ctx.lineTo(x + w - T, y + h * 0.5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(20, 22, 24, 0.25)';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.42, y + h * 0.56, 22, 13, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'house_greenhouse') {
      // Two neat soil planter strips on sides
      ctx.fillStyle = '#3E2E21';
      ctx.fillRect(x + 14, y + 16, 28, h - 32);
      ctx.fillRect(x + w - 42, y + 16, 28, h - 32);
      ctx.fillStyle = '#4E8C44';
      for (let py = y + 24; py < y + h - 22; py += 16) {
        ctx.beginPath();
        ctx.arc(x + 28, py, 6, 0, Math.PI * 2);
        ctx.arc(x + w - 28, py, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'house_stone_keep' || style === 'house_brick') {
      ctx.strokeStyle = plankLine;
      ctx.lineWidth = 1;
      for (let sy = y + 14; sy < y + h - T; sy += 16) {
        ctx.beginPath();
        ctx.moveTo(x + T, sy);
        ctx.lineTo(x + w - T, sy);
        ctx.stroke();
        const off = (Math.floor((sy - y) / 16) % 2) * 14;
        for (let sx = x + T + off; sx < x + w - T; sx += 28) {
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, Math.min(y + h - T, sy + 16));
          ctx.stroke();
        }
      }
    } else {
      // Warm wooden floor planks
      ctx.strokeStyle = plankLine;
      ctx.lineWidth = 1;
      for (let py = y + T; py < y + h - T; py += 10) {
        ctx.beginPath();
        ctx.moveTo(x + T, py);
        ctx.lineTo(x + w - T, py);
        ctx.stroke();
      }
    }

    // Interior furniture & rugs (decorative, flat, easy to read)
    if (style === 'house_garage') {
      // Workbench along north wall
      ctx.fillStyle = '#785A3A';
      ctx.fillRect(x + 18, y + 12, w - 36, 15);
      ctx.strokeStyle = '#3B2818';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 18, y + 12, w - 36, 15);
      // Red toolbox
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(x + 24, y + 14, 18, 10);
      // Tire stack near side
      ctx.fillStyle = '#1E2428';
      ctx.beginPath();
      ctx.arc(x + w - 24, y + 48, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'house_diner') {
      // Counter along north wall
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(x + 18, y + 14, w - 36, 14);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(x + 18, y + 26, w - 36, 4);
      // Booth seats
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(x + 16, y + 44, 18, 22);
      ctx.fillRect(x + w - 34, y + 44, 18, 22);
    } else if (style !== 'house_greenhouse') {
      // Cozy center rug
      const rugColor =
        style === 'house_cabin' || style === 'house_farmhouse'
          ? 'rgba(136, 44, 34, 0.58)'
          : style === 'house_modern'
          ? 'rgba(56, 128, 148, 0.42)'
          : 'rgba(120, 62, 52, 0.5)';
      ctx.fillStyle = rugColor;
      ctx.fillRect(x + w * 0.28, y + h * 0.36, w * 0.44, h * 0.36);
      ctx.strokeStyle = 'rgba(245, 222, 179, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + w * 0.28 + 3, y + h * 0.36 + 3, w * 0.44 - 6, h * 0.36 - 6);

      // Bed tucked in top-left corner
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(x + 14, y + 14, 32, 22);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(x + 16, y + 16, 8, 18);
      ctx.fillStyle = '#3B6E8C';
      ctx.fillRect(x + 24, y + 16, 20, 18);

      // Wooden table in top-right corner
      ctx.fillStyle = '#6B4423';
      ctx.fillRect(x + w - 48, y + 14, 32, 20);
      ctx.strokeStyle = '#3A2210';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + w - 48, y + 14, 32, 20);
    }

    // Soft interior ambient vignette
    ctx.strokeStyle = 'rgba(0,0,0,0.34)';
    ctx.lineWidth = 6;
    ctx.strokeRect(x + T + 3, y + T + 3, w - T * 2 - 6, h - T * 2 - 6);

    // Subtle warm doormat threshold at open south doorway
    const doorX = x + sideW;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.fillRect(doorX, y + h - T, doorW, T + 4);
    ctx.fillStyle = '#7C5A3B';
    ctx.fillRect(doorX + 10, y + h - 7, doorW - 20, 8);

    ctx.restore();
  }

  private drawHouseCutawayWalls(ctx: CanvasRenderingContext2D, obs: Obstacle): void {
    const { x, y, w, h } = obs;
    const T = 10;
    const doorW = obs.doorWidth ?? 58;
    const sideW = Math.floor((w - doorW) / 2);
    const rightW = w - doorW - sideW;

    ctx.save();
    // Dark slate cutaway wall tops for instant architectural clarity
    ctx.fillStyle = '#1E2429';
    ctx.fillRect(x, y, w, T); // North
    ctx.fillRect(x, y + T, T, h - T * 2); // West
    ctx.fillRect(x + w - T, y + T, T, h - T * 2); // East
    ctx.fillRect(x, y + h - T, sideW, T); // South-Left
    ctx.fillRect(x + sideW + doorW, y + h - T, rightW, T); // South-Right

    // Bright top inner bevel highlight
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 1, y + 1, w - 2, T - 2);
    ctx.strokeRect(x + 1, y + T, T - 2, h - T * 2);
    ctx.strokeRect(x + w - T + 1, y + T, T - 2, h - T * 2);
    ctx.strokeRect(x + 1, y + h - T + 1, sideW - 2, T - 2);
    ctx.strokeRect(x + sideW + doorW + 1, y + h - T + 1, rightW - 2, T - 2);

    // Subtle glowing amber doorway frame markers
    ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.fillRect(x + sideW - 2, y + h - T, 2.5, T);
    ctx.fillRect(x + sideW + doorW - 0.5, y + h - T, 2.5, T);

    ctx.restore();
  }

  private drawHouse(ctx: CanvasRenderingContext2D, obs: Obstacle, player: PlayerState): void {
    // When player walks inside an enterable house, hide the roof and show crisp cutaway walls!
    if (obs.enterable && this.isPlayerInsideHouse(player, obs)) {
      this.drawHouseCutawayWalls(ctx, obs);
      return;
    }

    const { x, y, w, h, extrude, style } = obs;
    const playerBehind =
      player.x > x - 18 &&
      player.x < x + w + 18 &&
      player.y < y + 6 &&
      player.y > y - extrude - 24;

    ctx.save();
    if (playerBehind) {
      ctx.globalAlpha = 0.62;
    }

    const topY = y - extrude;
    const frontY = y + h - extrude;
    const ov = style === 'house_modern' || style === 'house_diner' || style === 'house_stone_keep' ? 2 : 5;
    const isFlatRoof =
      style === 'house_modern' || style === 'house_diner' || style === 'house_stone_keep';

    // Color palette per house architecture
    let wallMain = '#D4C5AE';
    let wallShade = '#B5A38A';
    let foundation = '#4B525A';
    let roofLight = '#A84830';
    let roofDark = '#6B2618';
    let ridgeColor = '#4D1B10';
    let doorColor = '#5B341D';
    let trimColor = '#E7DFD1';

    switch (style) {
      case 'house_cabin':
        wallMain = '#6E4528';
        wallShade = '#53321B';
        foundation = '#424745';
        roofLight = '#425949';
        roofDark = '#25342A';
        ridgeColor = '#2A1D12';
        doorColor = '#3E2212';
        trimColor = '#8C6240';
        break;
      case 'house_brick':
        wallMain = '#8C3B31';
        wallShade = '#6F2C24';
        foundation = '#393E46';
        roofLight = '#434E5C';
        roofDark = '#232A33';
        ridgeColor = '#181E26';
        doorColor = '#262C34';
        trimColor = '#C4BEB5';
        break;
      case 'house_garage':
        wallMain = '#828680';
        wallShade = '#646862';
        foundation = '#3B3F3D';
        roofLight = '#5C707A';
        roofDark = '#37444A';
        ridgeColor = '#273136';
        doorColor = '#3B4248';
        trimColor = '#9DA39E';
        break;
      case 'house_colonial':
        wallMain = '#D9B86C';
        wallShade = '#BA994F';
        foundation = '#57534E';
        roofLight = '#7C3E26';
        roofDark = '#522616';
        ridgeColor = '#38190E';
        doorColor = '#4E2A15';
        trimColor = '#F5EFE2';
        break;
      case 'house_modern':
        wallMain = '#CBD5E1';
        wallShade = '#94A3B8';
        foundation = '#334155';
        roofLight = '#475569';
        roofDark = '#334155';
        ridgeColor = '#1E293B';
        doorColor = '#0F172A';
        trimColor = '#F1F5F9';
        break;
      case 'house_farmhouse':
        wallMain = '#8B2620';
        wallShade = '#6A1B16';
        foundation = '#4B4845';
        roofLight = '#52606D';
        roofDark = '#36414C';
        ridgeColor = '#252E36';
        doorColor = '#6B1D18';
        trimColor = '#EAE2D6';
        break;
      case 'house_blue_siding':
        wallMain = '#5B7894';
        wallShade = '#435C75';
        foundation = '#454C54';
        roofLight = '#3B4754';
        roofDark = '#262F38';
        ridgeColor = '#1B222A';
        doorColor = '#7C3F23';
        trimColor = '#E2E8F0';
        break;
      case 'house_victorian':
        wallMain = '#B08998';
        wallShade = '#8C6876';
        foundation = '#3D3740';
        roofLight = '#4D3B59';
        roofDark = '#31243B';
        ridgeColor = '#1F1726';
        doorColor = '#3A232D';
        trimColor = '#EDE4E8';
        break;
      case 'house_greenhouse':
        wallMain = '#6A8F82';
        wallShade = '#4B6B60';
        foundation = '#4E544E';
        roofLight = 'rgba(118, 198, 178, 0.72)';
        roofDark = 'rgba(72, 146, 128, 0.78)';
        ridgeColor = '#29403A';
        doorColor = '#334E46';
        trimColor = '#2A3D37';
        break;
      case 'house_diner':
        wallMain = '#C9BDAE';
        wallShade = '#A39685';
        foundation = '#3E3A36';
        roofLight = '#5A5E63';
        roofDark = '#404448';
        ridgeColor = '#292C30';
        doorColor = '#4B5563';
        trimColor = '#F3EFEA';
        break;
      case 'house_stone_keep':
        wallMain = '#6E7370';
        wallShade = '#515653';
        foundation = '#383C3A';
        roofLight = '#5B605D';
        roofDark = '#424744';
        ridgeColor = '#2E3230';
        doorColor = '#34383B';
        trimColor = '#8C918E';
        break;
    }

    // ─── Helper for crisp windows ───
    const drawWindow = (wx: number, wy: number, ww: number, wh: number, glow = true) => {
      ctx.fillStyle = trimColor;
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      ctx.fillStyle = glow ? '#D8A24A' : '#253445';
      ctx.fillRect(wx, wy, ww, wh);
      if (glow) {
        ctx.fillStyle = 'rgba(255, 240, 180, 0.48)';
        ctx.fillRect(wx + 2, wy + 2, ww * 0.45, wh * 0.42);
      } else {
        ctx.fillStyle = 'rgba(148, 197, 255, 0.22)';
        ctx.fillRect(wx + 2, wy + 2, ww * 0.42, wh * 0.42);
      }
      ctx.strokeStyle = '#2B241C';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.52);
      ctx.lineTo(wx + ww, wy + wh * 0.52);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(wx - 3, wy + wh + 2, ww + 6, 2);
    };

    // ─── 1. Front Extruded Wall (drawn BEFORE roof so overhang never glitches) ───
    ctx.fillStyle = wallMain;
    ctx.fillRect(x, frontY, w, extrude);

    // Side edge ambient shade
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x + w - 7, frontY, 7, extrude);

    // Stone/concrete foundation base
    const baseH = style === 'house_stone_keep' ? 9 : 7;
    ctx.fillStyle = foundation;
    ctx.fillRect(x, frontY + extrude - baseH, w, baseH);

    // Wall-specific siding / masonry texture
    if (style === 'house_cabin') {
      ctx.strokeStyle = wallShade;
      ctx.lineWidth = 1.4;
      for (let ly = frontY + ov + 4; ly < frontY + extrude - baseH; ly += 6) {
        ctx.beginPath();
        ctx.moveTo(x, ly);
        ctx.lineTo(x + w, ly);
        ctx.stroke();
      }
      ctx.fillStyle = '#4A2B16';
      ctx.fillRect(x, frontY, 5, extrude - baseH);
      ctx.fillRect(x + w - 5, frontY, 5, extrude - baseH);
    } else if (style === 'house_blue_siding') {
      ctx.strokeStyle = wallShade;
      ctx.lineWidth = 1.1;
      for (let ly = frontY + ov + 3; ly < frontY + extrude - baseH; ly += 5) {
        ctx.beginPath();
        ctx.moveTo(x, ly);
        ctx.lineTo(x + w, ly);
        ctx.stroke();
      }
    } else if (style === 'house_farmhouse') {
      ctx.strokeStyle = wallShade;
      ctx.lineWidth = 1.3;
      for (let lx = x + 8; lx < x + w - 4; lx += 8) {
        ctx.beginPath();
        ctx.moveTo(lx, frontY + ov);
        ctx.lineTo(lx, frontY + extrude - baseH);
        ctx.stroke();
      }
    } else if (style === 'house_brick') {
      ctx.strokeStyle = 'rgba(220, 208, 195, 0.22)';
      ctx.lineWidth = 1;
      for (let by = frontY + ov + 4; by < frontY + extrude - baseH; by += 7) {
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.lineTo(x + w, by);
        ctx.stroke();
      }
      ctx.fillStyle = trimColor;
      ctx.fillRect(x, frontY + extrude * 0.5, w, 3);
    } else if (style === 'house_stone_keep') {
      ctx.strokeStyle = 'rgba(28, 32, 30, 0.38)';
      ctx.lineWidth = 1.2;
      for (let sy = frontY + 8; sy < frontY + extrude - baseH; sy += 9) {
        ctx.beginPath();
        ctx.moveTo(x, sy);
        ctx.lineTo(x + w, sy);
        ctx.stroke();
        const shift = (Math.floor(sy / 9) % 2) * 10;
        for (let sx = x + 12 + shift; sx < x + w - 4; sx += 20) {
          ctx.beginPath();
          ctx.moveTo(sx, sy - 9);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
      }
    } else if (style === 'house_cottage') {
      ctx.fillStyle = wallShade;
      ctx.fillRect(x, frontY + extrude - baseH - 7, w, 7);
    } else if (style === 'house_greenhouse') {
      // Lush interior plants silhouette behind glass
      ctx.fillStyle = '#1E4631';
      ctx.fillRect(x + 4, frontY + ov, w - 8, extrude - baseH - ov);
      ctx.fillStyle = '#2F6F47';
      for (let px = x + 16; px < x + w - 18; px += 22) {
        ctx.beginPath();
        ctx.arc(px, frontY + extrude - baseH - 9, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      // Translucent glass panels
      ctx.fillStyle = 'rgba(130, 210, 194, 0.32)';
      ctx.fillRect(x + 3, frontY + ov, w - 6, extrude - baseH - ov);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2;
      for (let gx = x + 22; gx < x + w - 8; gx += 22) {
        ctx.beginPath();
        ctx.moveTo(gx, frontY + ov);
        ctx.lineTo(gx, frontY + extrude - baseH);
        ctx.stroke();
      }
    }

    // ─── Doors & Windows per style (spaced cleanly below roof overhang) ───
    const facadeTop = frontY + ov + 2;

    if (style === 'house_garage') {
      const gw = Math.round(w * 0.52);
      const gh = extrude - ov - 8;
      const gx = x + 16;
      const gy = frontY + extrude - gh;
      ctx.fillStyle = '#3E464D';
      ctx.fillRect(gx - 3, gy - 2, gw + 6, gh + 2);
      ctx.fillStyle = '#5B656E';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(20, 26, 32, 0.48)';
      ctx.lineWidth = 1.5;
      for (let ry = gy + 4; ry < gy + gh; ry += 5) {
        ctx.beginPath();
        ctx.moveTo(gx, ry);
        ctx.lineTo(gx + gw, ry);
        ctx.stroke();
      }
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(gx - 2, gy - 4, gw + 4, 2.5);
      ctx.fillStyle = doorColor;
      ctx.fillRect(x + w - 46, frontY + extrude - 22, 16, 22);
      drawWindow(x + w - 24, facadeTop + 7, 12, 10, false);
    } else if (style === 'house_farmhouse') {
      // Classic wide white X-braced barn doors
      const bw = 44;
      const bh = extrude - ov - 9;
      const bx = x + w * 0.5 - bw * 0.5;
      const by = frontY + extrude - bh;
      ctx.fillStyle = trimColor;
      ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 3);
      ctx.fillStyle = '#6E1E19';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.5, by);
      ctx.lineTo(bx + bw * 0.5, by + bh);
      ctx.moveTo(bx + 2, by + 2);
      ctx.lineTo(bx + bw * 0.5 - 2, by + bh - 2);
      ctx.moveTo(bx + bw * 0.5 - 2, by + 2);
      ctx.lineTo(bx + 2, by + bh - 2);
      ctx.moveTo(bx + bw * 0.5 + 2, by + 2);
      ctx.lineTo(bx + bw - 2, by + bh - 2);
      ctx.moveTo(bx + bw - 2, by + 2);
      ctx.lineTo(bx + bw * 0.5 + 2, by + bh - 2);
      ctx.stroke();
      drawWindow(x + 18, facadeTop + 7, 18, 13, true);
      drawWindow(x + w - 36, facadeTop + 7, 18, 13, true);
    } else if (style === 'house_modern') {
      // Floor-to-ceiling tinted glass window + recessed walnut entry door
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x + 16, facadeTop + 5, 76, extrude - ov - 14);
      ctx.fillStyle = '#38BDF8';
      ctx.globalAlpha *= 0.42;
      ctx.fillRect(x + 18, facadeTop + 7, 72, extrude - ov - 18);
      ctx.globalAlpha = playerBehind ? 0.62 : 1;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 42, facadeTop + 5);
      ctx.lineTo(x + 42, frontY + extrude - 7);
      ctx.moveTo(x + 68, facadeTop + 5);
      ctx.lineTo(x + 68, frontY + extrude - 7);
      ctx.stroke();
      // Warm accent strip & modern front door
      ctx.fillStyle = '#854D27';
      ctx.fillRect(x + w - 52, frontY + extrude - 28, 22, 28);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(x + w - 48, frontY + extrude - 18, 2, 9);
      drawWindow(x + w - 22, facadeTop + 8, 12, 18, true);
    } else if (style === 'house_diner') {
      // Striped red & white storefront awning
      const awningY = facadeTop + 2;
      const awningH = 10;
      const stripeW = 11;
      for (let ax = x + 6; ax < x + w - 6; ax += stripeW) {
        ctx.fillStyle = Math.floor((ax - x) / stripeW) % 2 === 0 ? '#B91C1C' : '#F8FAFC';
        ctx.fillRect(ax, awningY, Math.min(stripeW, x + w - 6 - ax), awningH);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x + 6, awningY + awningH, w - 12, 3);
      // Wide glowing diner storefront windows + glass door
      drawWindow(x + 14, awningY + awningH + 5, 42, 16, true);
      drawWindow(x + w - 56, awningY + awningH + 5, 42, 16, true);
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(x + w * 0.5 - 11, frontY + extrude - 23, 22, 23);
      ctx.fillStyle = '#FCD34D';
      ctx.fillRect(x + w * 0.5 - 8, frontY + extrude - 19, 16, 11);
    } else if (style === 'house_colonial') {
      // Centered double wooden door with white portico columns
      const dx = x + w * 0.5 - 15;
      ctx.fillStyle = trimColor;
      ctx.fillRect(dx - 3, frontY + extrude - 26, 36, 26);
      ctx.fillStyle = doorColor;
      ctx.fillRect(dx, frontY + extrude - 24, 14, 24);
      ctx.fillRect(dx + 16, frontY + extrude - 24, 14, 24);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(dx + 11, frontY + extrude - 12, 2, 2);
      ctx.fillRect(dx + 17, frontY + extrude - 12, 2, 2);
      // 4 white colonial porch columns
      ctx.fillStyle = trimColor;
      ctx.fillRect(x + 10, frontY + ov, 5, extrude - ov);
      ctx.fillRect(dx - 11, frontY + ov, 5, extrude - ov);
      ctx.fillRect(dx + 36, frontY + ov, 5, extrude - ov);
      ctx.fillRect(x + w - 15, frontY + ov, 5, extrude - ov);
      drawWindow(x + 24, facadeTop + 7, 20, 15, true);
      drawWindow(x + w - 44, facadeTop + 7, 20, 15, true);
    } else if (style === 'house_stone_keep') {
      // Reinforced steel bunker door + narrow slit windows
      const dx = x + w * 0.5 - 12;
      ctx.fillStyle = '#272A2D';
      ctx.fillRect(dx - 3, frontY + extrude - 27, 30, 27);
      ctx.fillStyle = '#4B5257';
      ctx.fillRect(dx, frontY + extrude - 25, 24, 25);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(dx + 3, frontY + extrude - 20, 18, 2);
      ctx.fillRect(dx + 3, frontY + extrude - 10, 18, 2);
      // Narrow fortress slit windows
      ctx.fillStyle = '#14171A';
      ctx.fillRect(x + 22, facadeTop + 10, 16, 7);
      ctx.fillRect(x + w - 38, facadeTop + 10, 16, 7);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(x + 24, facadeTop + 12, 12, 3);
      ctx.fillRect(x + w - 36, facadeTop + 12, 12, 3);
    } else if (style === 'house_greenhouse') {
      // Framed glass garden door
      const dx = x + w * 0.5 - 10;
      ctx.fillStyle = trimColor;
      ctx.fillRect(dx - 2, frontY + extrude - 25, 24, 25);
      ctx.fillStyle = 'rgba(130, 210, 194, 0.45)';
      ctx.fillRect(dx, frontY + extrude - 23, 20, 23);
    } else {
      // Cottage, Cabin, Brick, Blue Siding, Victorian
      const dw = 18;
      const dh = 23;
      const dx =
        style === 'house_cottage' || style === 'house_blue_siding'
          ? x + w * 0.5 - dw * 0.5
          : x + w * 0.24;
      const dy = frontY + extrude - dh;
      ctx.fillStyle = trimColor;
      ctx.fillRect(dx - 2, dy - 2, dw + 4, dh + 2);
      ctx.fillStyle = doorColor;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(dx + dw - 4, dy + dh * 0.56, 1.8, 0, Math.PI * 2);
      ctx.fill();

      if (style === 'house_cottage' || style === 'house_blue_siding') {
        drawWindow(x + 20, facadeTop + 8, 22, 15, true);
        drawWindow(x + w - 42, facadeTop + 8, 22, 15, true);
      } else if (style === 'house_cabin') {
        drawWindow(x + w - 48, facadeTop + 7, 26, 15, true);
        ctx.fillStyle = '#2B3B2E';
        ctx.fillRect(x + w - 53, facadeTop + 6, 4, 17);
        ctx.fillRect(x + w - 21, facadeTop + 6, 4, 17);
      } else if (style === 'house_brick' || style === 'house_victorian') {
        drawWindow(x + 18, facadeTop + 4, 19, 13, true);
        drawWindow(x + w * 0.5 - 9.5, facadeTop + 4, 19, 13, style === 'house_victorian');
        drawWindow(x + w - 37, facadeTop + 4, 19, 13, true);
        drawWindow(x + w - 44, frontY + extrude - 19, 22, 12, true);
      }
    }

    // Crisp wall side/bottom border (skip top edge since roof covers it cleanly)
    ctx.strokeStyle = 'rgba(10, 14, 12, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, frontY);
    ctx.lineTo(x, frontY + extrude);
    ctx.lineTo(x + w, frontY + extrude);
    ctx.lineTo(x + w, frontY);
    ctx.stroke();

    // ─── 2. Eave Drop Shadow (cleanly BELOW the roof overhang, never crossing facade trim) ───
    const rx = x - ov;
    const ry = topY - ov;
    const rw = w + ov * 2;
    const rh = h + ov * 2;
    if (!isFlatRoof) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(x, ry + rh, w, 4);
    }

    // ─── 3. Roof (Top Surface) ───
    if (style === 'house_garage') {
      ctx.fillStyle = roofLight;
      ctx.fillRect(rx, ry, rw, rh * 0.45);
      ctx.fillStyle = roofDark;
      ctx.fillRect(rx, ry + rh * 0.45, rw, rh * 0.55);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let sx = rx + 10; sx < rx + rw - 4; sx += 12) {
        ctx.fillRect(sx, ry + 3, 2, rh - 6);
      }
      // Rooftop AC unit
      ctx.fillStyle = '#9BA4A8';
      ctx.fillRect(x + w * 0.62, topY + h * 0.26, 28, 22);
      ctx.fillStyle = '#333C42';
      ctx.beginPath();
      ctx.arc(x + w * 0.62 + 14, topY + h * 0.26 + 11, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6B767C';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.62 + 7, topY + h * 0.26 + 11);
      ctx.lineTo(x + w * 0.62 + 21, topY + h * 0.26 + 11);
      ctx.moveTo(x + w * 0.62 + 14, topY + h * 0.26 + 4);
      ctx.lineTo(x + w * 0.62 + 14, topY + h * 0.26 + 18);
      ctx.stroke();
    } else if (style === 'house_modern') {
      // Flat minimalist roof with parapet lip, cedar deck & glass skylight
      ctx.fillStyle = roofDark;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(rx + 6, ry + 6, rw - 12, rh - 12);
      // Warm timber rooftop deck
      ctx.fillStyle = '#85583A';
      ctx.fillRect(rx + 14, ry + 14, rw * 0.44, rh - 28);
      ctx.strokeStyle = 'rgba(40, 22, 10, 0.4)';
      ctx.lineWidth = 1;
      for (let py = ry + 20; py < ry + rh - 14; py += 6) {
        ctx.beginPath();
        ctx.moveTo(rx + 14, py);
        ctx.lineTo(rx + 14 + rw * 0.44, py);
        ctx.stroke();
      }
      // Sleek recessed skylight panel
      ctx.fillStyle = '#1E3A5F';
      ctx.fillRect(rx + rw * 0.62, ry + 18, rw * 0.26, rh - 36);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.3)';
      ctx.fillRect(rx + rw * 0.62 + 3, ry + 21, rw * 0.12, rh - 42);
    } else if (style === 'house_diner') {
      // Flat tar-gravel commercial roof with parapet wall & twin exhaust vents
      ctx.fillStyle = '#33373B';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = '#4B5056';
      ctx.fillRect(rx + 6, ry + 6, rw - 12, rh - 12);
      // Parapet highlight edge
      ctx.strokeStyle = '#9CA3AF';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx + 3, ry + 3, rw - 6, rh - 6);
      // HVAC / exhaust boxes
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(x + 22, topY + 20, 32, 24);
      ctx.fillRect(x + w - 62, topY + 26, 26, 22);
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.arc(x + 38, topY + 32, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'house_stone_keep') {
      // Fortified flat rooftop terrace with crenellated battlements & spotlight crate
      ctx.fillStyle = roofDark;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = roofLight;
      ctx.fillRect(rx + 8, ry + 8, rw - 16, rh - 16);
      // Battlement blocks along north & south parapet
      ctx.fillStyle = trimColor;
      for (let bx = rx + 6; bx < rx + rw - 14; bx += 22) {
        ctx.fillRect(bx, ry - 2, 12, 8);
        ctx.fillRect(bx, ry + rh - 6, 12, 8);
      }
      // Rooftop radio dish / supply box
      ctx.fillStyle = '#374151';
      ctx.fillRect(x + 24, topY + 22, 26, 20);
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(x + w - 34, topY + 34, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.arc(x + w - 34, topY + 34, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'house_greenhouse') {
      // Translucent glass gabled roof showing foliage beneath
      ctx.fillStyle = '#1B4332';
      ctx.fillRect(rx, ry, rw, rh);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#2D6A4F' : '#40916C';
        ctx.beginPath();
        ctx.arc(rx + 26 + i * 24, ry + rh * 0.5 + (i % 2 === 0 ? -12 : 12), 14, 0, Math.PI * 2);
        ctx.fill();
      }
      const midY = ry + rh * 0.5;
      ctx.fillStyle = roofLight;
      ctx.fillRect(rx, ry, rw, rh * 0.5);
      ctx.fillStyle = roofDark;
      ctx.fillRect(rx, midY, rw, rh * 0.5);
      // Dark iron glass mullions
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      for (let gx = rx + 22; gx < rx + rw - 6; gx += 22) {
        ctx.beginPath();
        ctx.moveTo(gx, ry);
        ctx.lineTo(gx, ry + rh);
        ctx.stroke();
      }
      ctx.fillStyle = ridgeColor;
      ctx.fillRect(rx - 1, midY - 2.5, rw + 2, 5);
    } else {
      // Gabled pitched shingle roof (Cottage, Cabin, Brick, Colonial, Farmhouse, Blue Siding, Victorian)
      const midY = ry + rh * 0.5;
      ctx.fillStyle = roofLight;
      ctx.fillRect(rx, ry, rw, rh * 0.5);
      ctx.fillStyle = roofDark;
      ctx.fillRect(rx, midY, rw, rh * 0.5);

      // Shingle rows
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1.2;
      for (let sy = ry + 9; sy < ry + rh - 3; sy += 9) {
        if (Math.abs(sy - midY) < 4) continue;
        ctx.beginPath();
        ctx.moveTo(rx + 2, sy);
        ctx.lineTo(rx + rw - 2, sy);
        ctx.stroke();
      }
      // Subtle vertical shingle seams
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      for (let sy = ry + 9; sy < ry + rh - 3; sy += 9) {
        const shift = (Math.floor(sy / 9) % 2) * 8;
        for (let sx = rx + 10 + shift; sx < rx + rw - 4; sx += 16) {
          ctx.beginPath();
          ctx.moveTo(sx, sy - 9);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
      }

      // Ridge cap
      ctx.fillStyle = ridgeColor;
      ctx.fillRect(rx - 1, midY - 3, rw + 2, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(rx, midY - 3, rw, 1.5);

      // Signature rooftop details per house style
      if (style === 'house_cottage' || style === 'house_cabin' || style === 'house_colonial') {
        const chx = style === 'house_cabin' ? x + w - 42 : x + 24;
        const chy = topY + 14;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(chx + 3, chy + 3, 18, 16);
        ctx.fillStyle = style === 'house_cabin' ? '#575B58' : '#7D3225';
        ctx.fillRect(chx, chy, 18, 16);
        ctx.fillStyle = '#2B2B2B';
        ctx.fillRect(chx + 3, chy + 3, 12, 10);
      } else if (style === 'house_brick') {
        ctx.fillStyle = '#4B5563';
        ctx.fillRect(x + w * 0.56, topY + 14, 28, 18);
        ctx.fillStyle = '#25394D';
        ctx.fillRect(x + w * 0.56 + 3, topY + 17, 22, 12);
        ctx.fillStyle = 'rgba(147, 197, 253, 0.25)';
        ctx.fillRect(x + w * 0.56 + 3, topY + 17, 10, 5);
      } else if (style === 'house_farmhouse') {
        // Twin galvanized barn roof cupolas/vents
        for (const vx of [x + w * 0.28, x + w * 0.68]) {
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(vx - 8, midY - 9, 16, 16);
          ctx.fillStyle = '#334155';
          ctx.fillRect(vx - 5, midY - 6, 10, 10);
        }
      } else if (style === 'house_blue_siding') {
        // Small dormer gable peak on front slope
        const dgx = x + w * 0.5 - 18;
        ctx.fillStyle = trimColor;
        ctx.fillRect(dgx, midY + 8, 36, 22);
        ctx.fillStyle = roofLight;
        ctx.fillRect(dgx - 3, midY + 6, 42, 10);
      } else if (style === 'house_victorian') {
        // Corner conical turret cap
        const tx = x + 26;
        const ty = topY + 28;
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.arc(tx + 4, ty + 4, 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3A2A45';
        ctx.beginPath();
        ctx.arc(tx, ty, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5F4670';
        ctx.beginPath();
        ctx.arc(tx - 3, ty - 3, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D4AF37';
        ctx.beginPath();
        ctx.arc(tx, ty, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp outer roof outline
    ctx.strokeStyle = 'rgba(10, 14, 12, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(rx, ry, rw, rh);

    // Subtle open doorway indicator on enterable houses so players immediately notice they can enter!
    if (obs.enterable) {
      const doorW = obs.doorWidth ?? 58;
      const doorX = x + (w - doorW) * 0.5;
      const openH = 12;
      const openY = y + h - openH;
      // Warm interior glow peeking out of doorway
      const glowG = ctx.createLinearGradient(0, openY, 0, y + h + 10);
      glowG.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
      glowG.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glowG;
      ctx.fillRect(doorX, openY, doorW, openH + 10);
      // Dark open doorway recess
      ctx.fillStyle = 'rgba(18, 12, 8, 0.86)';
      ctx.fillRect(doorX + 3, y + h - 8, doorW - 6, 8);
      // Crisp doorway jamb trim
      ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.fillRect(doorX + 1, y + h - 10, 2.5, 10);
      ctx.fillRect(doorX + doorW - 3.5, y + h - 10, 2.5, 10);
    }

    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, player: PlayerState): void {
    if (obs.isWall) return;
    if (this.isHouseStyle(obs.style)) {
      this.drawHouse(ctx, obs, player);
      return;
    }
    const { x, y, w, h, extrude, style } = obs;

    const playerBehind =
      player.x > x - 18 &&
      player.x < x + w + 18 &&
      player.y < y + 4 &&
      player.y > y - extrude - 20;

    const isPrisonStruct = style === 'prison_wall' || style === 'prison_tower';
    ctx.save();
    if (playerBehind) {
      ctx.globalAlpha = isPrisonStruct ? 0.84 : 0.68;
    }

    const topY = y - extrude;
    const frontY = y + h - extrude;

    let topColor = '#7C3AED';
    let frontColor = '#5B21B6';
    let strokeColor = 'rgba(0,0,0,0.4)';
    let ribColor = 'rgba(0,0,0,0.22)';
    let highlightColor = 'rgba(255,255,255,0.08)';

    switch (style) {
      case 'crate_orange':
        topColor = '#A85212';
        frontColor = '#7D3B0B';
        strokeColor = '#3E1C04';
        ribColor = '#4D2206';
        highlightColor = 'rgba(251, 191, 36, 0.14)';
        break;
      case 'container_blue':
        topColor = '#1E40AF';
        frontColor = '#172554';
        strokeColor = '#0B132B';
        ribColor = 'rgba(9, 15, 38, 0.45)';
        highlightColor = 'rgba(96, 165, 250, 0.18)';
        break;
      case 'container_green':
        topColor = '#285A3F';
        frontColor = '#173A27';
        strokeColor = '#0B1F14';
        ribColor = 'rgba(5, 20, 12, 0.48)';
        highlightColor = 'rgba(74, 222, 128, 0.1)';
        break;
      case 'block_slate':
        topColor = '#495042';
        frontColor = '#32382E';
        strokeColor = '#171A15';
        ribColor = 'rgba(0,0,0,0.28)';
        highlightColor = 'rgba(226, 232, 240, 0.08)';
        break;
      case 'prison_wall':
        topColor = '#5E6772';
        frontColor = '#3A414B';
        strokeColor = '#181C22';
        ribColor = 'rgba(15, 23, 42, 0.34)';
        highlightColor = 'rgba(203, 213, 225, 0.16)';
        break;
      case 'prison_tower':
        topColor = '#4B5563';
        frontColor = '#2E3540';
        strokeColor = '#111827';
        ribColor = 'rgba(15, 23, 42, 0.42)';
        highlightColor = 'rgba(52, 211, 153, 0.18)';
        break;
    }

    ctx.fillStyle = frontColor;
    ctx.fillRect(x, frontY, w, extrude);

    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + w - 5, frontY, 5, extrude);

    ctx.fillStyle = topColor;
    ctx.fillRect(x, topY, w, h);

    if (style === 'crate_orange') {
      ctx.strokeStyle = ribColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 4, frontY + 4, w - 8, extrude - 8);
      ctx.beginPath();
      ctx.moveTo(x + 5, frontY + 5);
      ctx.lineTo(x + w - 5, frontY + extrude - 5);
      ctx.moveTo(x + w - 5, frontY + 5);
      ctx.lineTo(x + 5, frontY + extrude - 5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(62, 28, 4, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 5, topY + 5, w - 10, h - 10);
      ctx.beginPath();
      ctx.moveTo(x + 6, topY + 6);
      ctx.lineTo(x + w - 6, topY + h - 6);
      ctx.moveTo(x + w - 6, topY + 6);
      ctx.lineTo(x + 6, topY + h - 6);
      ctx.stroke();
    } else if (style === 'container_blue' || style === 'container_green') {
      const step = 11;
      ctx.fillStyle = ribColor;
      for (let rx = x + 7; rx < x + w - 6; rx += step) {
        ctx.fillRect(rx, frontY + 3, 3, extrude - 6);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      if (w >= h) {
        for (let rx = x + 10; rx < x + w - 8; rx += 14) {
          ctx.fillRect(rx, topY + 4, 2, h - 8);
        }
      } else {
        for (let ry = topY + 10; ry < topY + h - 8; ry += 14) {
          ctx.fillRect(x + 4, ry, w - 8, 2);
        }
      }
    } else if (style === 'prison_wall') {
      // Heavy precast reinforced concrete fortress wall with buttresses, security stripe & double razor wire
      ctx.fillStyle = ribColor;
      if (w >= h) {
        for (let rx = x + 32; rx < x + w - 8; rx += 34) {
          ctx.fillRect(rx, frontY + 2, 3, extrude - 4);
        }
        // Lower reinforced concrete plinth & mid horizontal tie-beam
        ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
        ctx.fillRect(x, frontY + extrude - 18, w, 18);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.fillRect(x, frontY + 12, w, 3);
        ctx.fillStyle = 'rgba(52, 211, 153, 0.45)';
        ctx.fillRect(x, frontY + extrude - 8, w, 3);
        // Parapet bevel border on top face
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, topY + 2, w - 4, h - 4);
        // Double-row metallic barbed-wire coil along wall crest
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let wx = x + 4; wx < x + w - 4; wx += 9) {
          const midY = topY + h * 0.5;
          ctx.moveTo(wx, midY + 7);
          ctx.lineTo(wx + 4.5, midY - 7);
          ctx.lineTo(wx + 9, midY + 7);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 2, topY + h * 0.3);
        ctx.lineTo(x + w - 2, topY + h * 0.3);
        ctx.moveTo(x + 2, topY + h * 0.7);
        ctx.lineTo(x + w - 2, topY + h * 0.7);
        ctx.stroke();
      } else {
        // Vertical fortress wall ribs & horizontal concrete courses
        ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
        for (let ry = frontY + 18; ry < frontY + extrude - 6; ry += 18) {
          ctx.fillRect(x, ry, w, 2);
        }
        ctx.fillStyle = 'rgba(52, 211, 153, 0.45)';
        ctx.fillRect(x + 2, frontY + extrude - 8, w - 4, 3);
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, topY + 2, w - 4, h - 4);
        // Double-row metallic barbed-wire coil along vertical wall crest
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let wy = topY + 4; wy < topY + h - 4; wy += 9) {
          const midX = x + w * 0.5;
          ctx.moveTo(midX - 7, wy);
          ctx.lineTo(midX + 7, wy + 4.5);
          ctx.lineTo(midX - 7, wy + 9);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.3, topY + 2);
        ctx.lineTo(x + w * 0.3, topY + h - 2);
        ctx.moveTo(x + w * 0.7, topY + 2);
        ctx.lineTo(x + w * 0.7, topY + h - 2);
        ctx.stroke();
      }
    } else if (style === 'prison_tower') {
      // Tall reinforced concrete guard watchtower with steel catwalk & amber observation deck
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.fillRect(x + 8, frontY + 24, w - 16, extrude - 28);
      // Horizontal steel catwalk collar under guard cabin
      ctx.fillStyle = '#64748B';
      ctx.fillRect(x - 2, frontY + 18, w + 4, 4);
      // Horizontal observation cabin windows (lit warm amber inside)
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(x + 4, frontY + 4, w - 8, 13);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.fillRect(x + 7, frontY + 6, 14, 9);
      ctx.fillRect(x + 27, frontY + 6, 14, 9);
      ctx.fillRect(x + 47, frontY + 6, 14, 9);
      // Emerald perimeter stripe near tower base
      ctx.fillStyle = 'rgba(52, 211, 153, 0.5)';
      ctx.fillRect(x + 2, frontY + extrude - 8, w - 4, 3);
      // Roof railing trim & recessed hatch
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x + 3, topY + 3, w - 6, h - 6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 14, topY + 14, w - 28, h - 28);
      // Emerald roof safety beacon
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, topY + h * 0.5, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(209, 250, 229, 0.9)';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, topY + h * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x + 4, topY + 4, w - 8, h - 8);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 4, topY + 4, w - 8, h - 8);
    }

    ctx.fillStyle = highlightColor;
    ctx.fillRect(x, topY, w, 2);
    ctx.fillRect(x, topY + h - 2, w, 2);

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, topY, w, h);
    ctx.strokeRect(x, frontY, w, extrude);

    ctx.restore();
  }

  private drawPrisonGround(ctx: CanvasRenderingContext2D, time: number): void {
    const p = PRISON_SAFEZONE;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.4);
    ctx.save();

    // Outer concrete apron border
    ctx.fillStyle = '#252B33';
    ctx.fillRect(p.x - 10, p.y - 10, p.w + 20, p.h + 20);

    // Main reinforced concrete courtyard floor
    ctx.fillStyle = '#363D46';
    ctx.fillRect(p.x, p.y, p.w, p.h);

    // Subtle concrete slab grid seams
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let gx = p.x + 96; gx < p.x + p.w; gx += 96) {
      ctx.moveTo(gx, p.y);
      ctx.lineTo(gx, p.y + p.h);
    }
    for (let gy = p.y + 96; gy < p.y + p.h; gy += 96) {
      ctx.moveTo(p.x, gy);
      ctx.lineTo(p.x + p.w, gy);
    }
    ctx.stroke();

    // Interior emerald safezone floor rim
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.26 + pulse * 0.16})`;
    ctx.lineWidth = 5;
    ctx.strokeRect(p.x + p.wallThick + 6, p.y + p.wallThick + 6, p.w - (p.wallThick + 6) * 2, p.h - (p.wallThick + 6) * 2);

    // Walkable concrete lanes leading from West and South gates toward center
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.fillRect(p.x + p.wallThick, -62, p.cx - (p.x + p.wallThick), 124);
    ctx.fillRect(p.southGateX1 + 6, 40, p.gateWidth - 12, p.y + p.h - p.wallThick - 40);

    // Subtle painted exercise-yard rectangle in the south-west quadrant
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.12)';
    ctx.lineWidth = 3;
    const yardW = 680;
    const yardH = 480;
    const yardY = p.cy + 260;
    ctx.strokeRect(p.x + 180, yardY, yardW, yardH);
    ctx.beginPath();
    ctx.arc(p.x + 180 + yardW * 0.5, yardY + yardH * 0.5, 86, 0, Math.PI * 2);
    ctx.stroke();

    // Dashed amber walkway trail leading from center emblem straight to the SE Armory Vendor
    const v = PRISON_VENDOR;
    ctx.save();
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.28 + pulse * 0.16})`;
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 12]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath();
    ctx.moveTo(p.cx + 96, p.cy + 108);
    ctx.lineTo(v.interactX - 180, v.interactY - 60);
    ctx.lineTo(v.interactX - 40, v.interactY - 24);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(253, 224, 71, ${0.52 + pulse * 0.24})`;
    ctx.fillText('ARSENAL ↘', p.cx + 260, p.cy + 206);
    ctx.fillText('LOJA DE ARMAS ↘', v.interactX - 240, v.interactY - 110);
    ctx.restore();

    // Two grand North Cell Blocks (8 cells each wing: C-01..C-16)
    const drawCellWing = (startX: number, labelStart: number) => {
      const cellW = 108;
      const cellH = 140;
      const cellsPerWing = 8;
      const topY = p.y + p.wallThick + 4;
      for (let i = 0; i < cellsPerWing; i++) {
        const cx = startX + i * cellW;
        // Darker cell interior tile
        ctx.fillStyle = i % 2 === 0 ? '#272E36' : '#2C343D';
        ctx.fillRect(cx, topY, cellW, cellH);

        // Cell cot / bunk bed
        ctx.fillStyle = '#475569';
        ctx.fillRect(cx + 12, topY + 16, 32, 62);
        ctx.fillStyle = '#1E3A5F';
        ctx.fillRect(cx + 14, topY + 30, 28, 46);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(cx + 16, topY + 18, 24, 11);

        // Stainless sink / bench
        ctx.fillStyle = '#64748B';
        ctx.fillRect(cx + cellW - 28, topY + 18, 16, 22);
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx + cellW - 24, topY + 22, 8, 10);

        // Painted cell number on floor
        const num = labelStart + i;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(203, 213, 225, 0.36)';
        ctx.fillText(`C-${num < 10 ? `0${num}` : num}`, cx + cellW * 0.5, topY + 108);

        // Thick side divider walls
        ctx.fillStyle = '#4B5563';
        ctx.fillRect(cx, topY, 4, cellH);
        ctx.fillRect(cx + cellW - 4, topY, 4, cellH);

        // Painted iron-bar cell threshold along south side (open gap in middle)
        ctx.fillStyle = '#94A3B8';
        for (let bx = cx + 6; bx < cx + cellW - 6; bx += 10) {
          if (bx > cx + 40 && bx < cx + 68) continue;
          ctx.fillRect(bx, topY + cellH - 4, 3, 6);
        }
      }
      // Yellow walkway stripe in front of cell block
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.fillRect(startX, topY + cellH + 10, cellW * cellsPerWing, 4);
    };

    drawCellWing(p.x + p.wallThick + 68, 1);
    drawCellWing(p.x + p.w - p.wallThick - 68 - 108 * 8, 9);

    // Center courtyard Safezone emblem & label
    const emblemY = p.cy + 40;
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.42 + pulse * 0.2})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.cx, emblemY, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(p.cx, emblemY, 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.beginPath();
    ctx.arc(p.cx, emblemY, 88, 0, Math.PI * 2);
    ctx.fill();

    // Crisp shield cross inside emblem
    ctx.fillStyle = 'rgba(110, 231, 183, 0.42)';
    ctx.fillRect(p.cx - 6, emblemY - 26, 12, 38);
    ctx.fillRect(p.cx - 19, emblemY - 13, 38, 12);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(167, 243, 208, 0.76)';
    ctx.fillText('PRISÃO', p.cx, emblemY - 50);
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(52, 211, 153, 0.8)';
    ctx.fillText('ZONA SEGURA', p.cx, emblemY + 34);
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.48)';
    ctx.fillText('ZUMBIS BLOQUEADOS', p.cx, emblemY + 52);

    // Hazard yellow caution bars at West & South gates
    const drawHazardStrip = (hx: number, hy: number, hw: number, hh: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(hx, hy, hw, hh);
      ctx.clip();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      ctx.fillRect(hx, hy, hw, hh);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      const step = 14;
      for (let d = -Math.max(hw, hh); d < hw + hh; d += step) {
        ctx.beginPath();
        ctx.moveTo(hx + d, hy);
        ctx.lineTo(hx + d + 7, hy);
        ctx.lineTo(hx + d - hh + 7, hy + hh);
        ctx.lineTo(hx + d - hh, hy + hh);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };
    drawHazardStrip(p.x - 10, p.westGateY1, p.wallThick + 20, p.gateWidth);
    drawHazardStrip(p.southGateX1, p.y + p.h - p.wallThick - 10, p.gateWidth, p.wallThick + 20);

    // Glowing animated anti-zombie laser barriers across both gates
    const gateAlpha = 0.55 + pulse * 0.32;
    // West gate barrier
    const wgX = p.x + p.wallThick * 0.5;
    const wgGlow = ctx.createLinearGradient(wgX - 24, 0, wgX + 24, 0);
    wgGlow.addColorStop(0, 'rgba(16, 185, 129, 0)');
    wgGlow.addColorStop(0.5, `rgba(52, 211, 153, ${gateAlpha * 0.52})`);
    wgGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = wgGlow;
    ctx.fillRect(wgX - 24, p.westGateY1, 48, p.gateWidth);
    ctx.strokeStyle = `rgba(110, 231, 183, ${gateAlpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wgX, p.westGateY1);
    ctx.lineTo(wgX, p.westGateY2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${gateAlpha * 0.7})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 28;
    ctx.beginPath();
    ctx.moveTo(wgX, p.westGateY1);
    ctx.lineTo(wgX, p.westGateY2);
    ctx.stroke();
    ctx.setLineDash([]);

    // South gate barrier
    const sgY = p.y + p.h - p.wallThick * 0.5;
    const sgGlow = ctx.createLinearGradient(0, sgY - 24, 0, sgY + 24);
    sgGlow.addColorStop(0, 'rgba(16, 185, 129, 0)');
    sgGlow.addColorStop(0.5, `rgba(52, 211, 153, ${gateAlpha * 0.52})`);
    sgGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = sgGlow;
    ctx.fillRect(p.southGateX1, sgY - 24, p.gateWidth, 48);
    ctx.strokeStyle = `rgba(110, 231, 183, ${gateAlpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.southGateX1, sgY);
    ctx.lineTo(p.southGateX2, sgY);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${gateAlpha * 0.7})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 28;
    ctx.beginPath();
    ctx.moveTo(p.southGateX1, sgY);
    ctx.lineTo(p.southGateX2, sgY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Steel gate pillar caps
    ctx.fillStyle = '#0F172A';
    const pillars = [
      { x: wgX, y: p.westGateY1 },
      { x: wgX, y: p.westGateY2 },
      { x: p.southGateX1, y: sgY },
      { x: p.southGateX2, y: sgY },
    ];
    for (const pl of pillars) {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(52, 211, 153, ${0.7 + pulse * 0.3})`;
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawPrisonFloodlights(ctx: CanvasRenderingContext2D, time: number): void {
    const p = PRISON_SAFEZONE;
    const pulse = 0.92 + 0.08 * Math.sin(time * 2.6);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Central courtyard illumination so the entire 4x giant prison stays readable through the night veil
    const centerLight = ctx.createRadialGradient(p.cx, p.cy + 16, 120, p.cx, p.cy + 16, 1220);
    centerLight.addColorStop(0, `rgba(110, 231, 183, ${0.26 * pulse})`);
    centerLight.addColorStop(0.55, `rgba(52, 211, 153, ${0.13 * pulse})`);
    centerLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = centerLight;
    ctx.beginPath();
    ctx.arc(p.cx, p.cy + 16, 1220, 0, Math.PI * 2);
    ctx.fill();

    // 4 watchtower corner floodlight pools
    const corners = [
      { x: p.x + 14, y: p.y + 14 },
      { x: p.x + p.w - 14, y: p.y + 14 },
      { x: p.x + 14, y: p.y + p.h - 14 },
      { x: p.x + p.w - 14, y: p.y + p.h - 14 },
    ];
    for (const c of corners) {
      const g = ctx.createRadialGradient(c.x, c.y, 20, c.x, c.y, 420);
      g.addColorStop(0, `rgba(253, 230, 138, ${0.36 * pulse})`);
      g.addColorStop(0.45, `rgba(251, 191, 36, ${0.14 * pulse})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 420, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm glowing spotlight over the South-East Weapon Vendor booth
    const v = PRISON_VENDOR;
    const vendorGlow = ctx.createRadialGradient(v.npcX, v.interactY + 40, 18, v.npcX, v.interactY + 40, 320);
    vendorGlow.addColorStop(0, `rgba(253, 224, 71, ${0.42 * pulse})`);
    vendorGlow.addColorStop(0.45, `rgba(245, 158, 11, ${0.2 * pulse})`);
    vendorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = vendorGlow;
    ctx.beginPath();
    ctx.arc(v.npcX, v.interactY + 40, 320, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPrisonVendorBooth(
    ctx: CanvasRenderingContext2D,
    time: number,
    playerX: number,
    playerY: number,
    mapTheme: MapTheme
  ): void {
    const v = PRISON_VENDOR;
    const c = v.counter;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
    const near = isNearPrisonVendor(playerX, playerY, mapTheme);

    ctx.save();

    // Floor bay shadow + reinforced dark gunmetal floor apron
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(v.boothX + 8, v.boothY + 8, v.boothW, v.boothH);
    ctx.fillStyle = '#181E27';
    ctx.fillRect(v.boothX, v.boothY, v.boothW, v.boothH);

    // Subtle diamond-plate steel floor grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = v.boothX + 26; x < v.boothX + v.boothW; x += 26) {
      ctx.moveTo(x, v.boothY);
      ctx.lineTo(x, v.boothY + v.boothH);
    }
    for (let y = v.boothY + 26; y < v.boothY + v.boothH; y += 26) {
      ctx.moveTo(v.boothX, y);
      ctx.lineTo(v.boothX + v.boothW, y);
    }
    ctx.stroke();

    // Glowing amber perimeter frame + corner bolts
    ctx.strokeStyle = near ? `rgba(253, 224, 71, ${0.85 + pulse * 0.15})` : `rgba(245, 158, 11, ${0.46 + pulse * 0.2})`;
    ctx.lineWidth = near ? 3.5 : 2.5;
    ctx.strokeRect(v.boothX + 2, v.boothY + 2, v.boothW - 4, v.boothH - 4);
    const bolts = [
      [v.boothX + 10, v.boothY + 10],
      [v.boothX + v.boothW - 10, v.boothY + 10],
      [v.boothX + 10, v.boothY + v.boothH - 10],
      [v.boothX + v.boothW - 10, v.boothY + v.boothH - 10],
    ];
    for (const [bx, by] of bolts) {
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pulsing interaction pad in front of the counter
    const padAlpha = near ? 0.3 + pulse * 0.2 : 0.12 + pulse * 0.08;
    ctx.fillStyle = `rgba(251, 191, 36, ${padAlpha})`;
    ctx.beginPath();
    ctx.roundRect(c.x + 10, v.boothY + 14, c.w - 20, 62, 10);
    ctx.fill();
    ctx.strokeStyle = `rgba(253, 224, 71, ${near ? 0.92 : 0.44})`;
    ctx.lineWidth = near ? 2.5 : 1.5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 18;
    ctx.stroke();
    ctx.setLineDash([]);

    // Floor label on welcome pad
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = near ? '#FEF08A' : 'rgba(253, 224, 71, 0.72)';
    ctx.fillText(near ? 'LOJA PRONTA · [E]' : 'ATENDIMENTO', c.x + c.w * 0.5, v.boothY + 45);

    // Side tactical supply crates & oil drum props flanking the booth
    ctx.fillStyle = '#3F4A2E';
    ctx.fillRect(v.boothX + 12, v.boothY + 102, 34, 48);
    ctx.strokeStyle = '#6B7C4B';
    ctx.lineWidth = 2;
    ctx.strokeRect(v.boothX + 12, v.boothY + 102, 34, 48);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(v.boothX + 18, v.boothY + 122, 22, 5);

    ctx.fillStyle = '#2E3A46';
    ctx.fillRect(v.boothX + v.boothW - 48, v.boothY + 106, 36, 44);
    ctx.strokeStyle = '#64748B';
    ctx.strokeRect(v.boothX + v.boothW - 48, v.boothY + 106, 36, 44);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(v.boothX + v.boothW - 40, v.boothY + 125, 20, 4);

    // Back armory weapon rack wall
    const rackX = v.boothX + 20;
    const rackY = v.boothY + v.boothH - 36;
    const rackW = v.boothW - 40;
    ctx.fillStyle = '#2A3340';
    ctx.fillRect(rackX, rackY, rackW, 24);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(rackX, rackY, rackW, 24);
    // Miniature weapon silhouettes mounted along back rack
    ctx.fillStyle = '#94A3B8';
    const gunSpots = [rackX + 22, rackX + 86, rackX + 150, rackX + 214];
    for (let i = 0; i < gunSpots.length; i++) {
      const gx = gunSpots[i];
      ctx.fillRect(gx, rackY + 10, 44 - (i % 2) * 8, 4);
      ctx.fillRect(gx + 6, rackY + 14, 7, 6);
      ctx.fillStyle = i % 2 === 0 ? '#D97706' : '#64748B';
      ctx.fillRect(gx + 16, rackY + 8, 12, 3);
      ctx.fillStyle = '#94A3B8';
    }

    // Animated Arms Dealer NPC behind the counter
    const bob = Math.sin(time * 2.8) * 1.4;
    const lookAngle =
      Math.hypot(playerX - v.npcX, playerY - v.npcY) < 320
        ? Math.atan2(playerY - v.npcY, playerX - v.npcX)
        : -Math.PI * 0.5;
    ctx.save();
    ctx.translate(v.npcX, v.npcY + bob);
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shoulders / olive tactical vest
    ctx.rotate(lookAngle);
    ctx.fillStyle = '#365314';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 12, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(4, -12);
    ctx.moveTo(-6, 12);
    ctx.lineTo(4, 12);
    ctx.stroke();
    // Arms resting toward counter
    ctx.fillStyle = '#D6A583';
    ctx.beginPath();
    ctx.arc(9, -11, 5, 0, Math.PI * 2);
    ctx.arc(9, 11, 5, 0, Math.PI * 2);
    ctx.fill();
    // Head + dark cap with amber visor brim
    ctx.fillStyle = '#D6A583';
    ctx.beginPath();
    ctx.arc(1, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-1, 0, 10, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(5, -6, 6, 12);
    ctx.restore();

    // Dealer name badge behind head
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE68A';
    ctx.fillText('ARMEIRO', v.npcX, v.npcY + 26);

    // Solid Gunmetal Armory Counter with glass weapon showcase bays
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(c.x + 5, c.y + 6, c.w, c.h);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x, c.y, c.w, c.h);

    // Front brass/amber armored trim bar
    ctx.fillStyle = '#D97706';
    ctx.fillRect(c.x + 2, c.y + 2, c.w - 4, 5);

    // 3 illuminated glass display cases inside the counter top
    const caseW = 60;
    const caseY = c.y + 11;
    const caseH = 26;
    const cases = [
      { x: c.x + 12, accent: '#38BDF8', label: 'ARMAS' },
      { x: c.x + 81, accent: '#FBBF24', label: 'MUNI' },
      { x: c.x + 150, accent: '#4ADE80', label: 'TÁTICO' },
    ];
    for (const cs of cases) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cs.x, caseY, caseW, caseH);
      ctx.strokeStyle = cs.accent;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cs.x, caseY, caseW, caseH);
      ctx.globalAlpha = 1;
      // Display sheen & item icons
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(cs.x + 2, caseY + 2, caseW - 4, 8);
      if (cs.label === 'ARMAS') {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(cs.x + 10, caseY + 11, 36, 4);
        ctx.fillRect(cs.x + 16, caseY + 15, 6, 6);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(cs.x + 28, caseY + 15, 10, 4);
      } else if (cs.label === 'MUNI') {
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(cs.x + 10, caseY + 10, 12, 10);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(cs.x + 26, caseY + 10, 10, 10);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(cs.x + 40, caseY + 10, 10, 10);
      } else {
        ctx.fillStyle = '#4ADE80';
        ctx.fillRect(cs.x + 14, caseY + 9, 14, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(cs.x + 19, caseY + 11, 4, 8);
        ctx.fillRect(cs.x + 17, caseY + 13, 8, 4);
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(cs.x + 42, caseY + 15, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Overhead striped tactical awning over the back half of the booth
    const awnX = v.boothX + 8;
    const awnY = v.boothY + v.boothH - 22;
    const awnW = v.boothW - 16;
    const awnH = 22;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(awnX, awnY, awnW, awnH, 4);
    ctx.clip();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(awnX, awnY, awnW, awnH);
    ctx.fillStyle = '#D97706';
    for (let sx = awnX - 18; sx < awnX + awnW + 18; sx += 28) {
      ctx.beginPath();
      ctx.moveTo(sx, awnY);
      ctx.lineTo(sx + 12, awnY);
      ctx.lineTo(sx + 2, awnY + awnH);
      ctx.lineTo(sx - 10, awnY + awnH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glowing overhead neon sign plaque
    const signW = 196;
    const signH = 28;
    const signX = v.npcX - signW * 0.5;
    const signY = c.y - 44 + (near ? Math.sin(time * 5) * 2 : 0);
    ctx.fillStyle = 'rgba(11, 16, 27, 0.94)';
    ctx.beginPath();
    ctx.roundRect(signX, signY, signW, signH, 7);
    ctx.fill();
    ctx.strokeStyle = near ? '#FEF08A' : '#F59E0B';
    ctx.lineWidth = near ? 2.2 : 1.6;
    ctx.stroke();
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = near ? '#FEF08A' : '#FBBF24';
    ctx.fillText(near ? '[E] ABRIR ARSENAL' : '★ ARSENAL · LOJA ★', v.npcX, signY + signH * 0.5);

    ctx.restore();
  }

  private drawObstacleShadow(ctx: CanvasRenderingContext2D, obs: Obstacle, player?: PlayerState): void {
    if (obs.isWall) return;
    if (obs.enterable && player && this.isPlayerInsideHouse(player, obs)) return;
    const { x, y, w, h } = obs;
    if (this.isHouseStyle(obs.style)) {
      // Connected diagonal cast shadow polygon (zero floating gap under bottom-left corner!)
      const dx = 18;
      const dy = 14;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.beginPath();
      ctx.moveTo(x - 4, y + h);
      ctx.lineTo(x + dx - 3, y + h + dy + 3);
      ctx.lineTo(x + w + dx + 4, y + h + dy + 3);
      ctx.lineTo(x + w + dx + 4, y + dy - 16);
      ctx.lineTo(x + w, y - 16);
      ctx.lineTo(x - 4, y + h);
      ctx.closePath();
      ctx.fill();

      // Tight inner grounded contact shadow hugging the house perimeter
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x - 1, y + h);
      ctx.lineTo(x + dx * 0.55, y + h + dy * 0.62);
      ctx.lineTo(x + w + dx * 0.65, y + h + dy * 0.62);
      ctx.lineTo(x + w + dx * 0.65, y - 10);
      ctx.lineTo(x + w, y - 10);
      ctx.lineTo(x - 1, y + h);
      ctx.closePath();
      ctx.fill();

      // Direct base contact darkening right beneath the foundation edge
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(x - 2, y + h - 2, w + 6, 5);
      ctx.restore();
      return;
    }
    if (obs.style === 'prison_wall' || obs.style === 'prison_tower') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.fillRect(x + 14, y + 16, w + 4, h + 4);
      return;
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x + 12, y + 12, w, h);
  }

  private drawNaturePropGround(ctx: CanvasRenderingContext2D, prop: SectorProp): void {
    ctx.save();
    if (prop.kind === 'dirt_path') {
      const w = prop.w ?? 48;
      const h = prop.h ?? 64;
      const x = prop.x;
      const y = prop.y;
      ctx.fillStyle = 'rgba(108, 84, 54, 0.52)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, [6, 6, 16, 16]);
      ctx.fill();
      ctx.fillStyle = 'rgba(138, 108, 70, 0.36)';
      ctx.beginPath();
      ctx.roundRect(x + 5, y + 3, w - 10, h - 9, [4, 4, 12, 12]);
      ctx.fill();
      // Subtle pebbles
      ctx.fillStyle = 'rgba(82, 66, 46, 0.45)';
      for (let i = 0; i < 4; i++) {
        const px = x + 9 + ((i * 17 + (prop.variant ?? 0) * 9) % Math.max(8, w - 18));
        const py = y + 10 + ((i * 23) % Math.max(8, h - 20));
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prop.kind === 'puddle') {
      const r = prop.radius ?? 26;
      ctx.translate(prop.x, prop.y);
      ctx.rotate(prop.angle ?? 0);
      ctx.fillStyle = 'rgba(20, 46, 62, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.15, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 118, 152, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.16, -r * 0.12, r * 0.7, r * 0.36, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.2, r * 0.28, r * 0.1, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'fence') {
      const w = prop.w ?? 34;
      const h = prop.h ?? 10;
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(prop.x + 2, prop.y + 4, w + 2, h - 1);
      // Rails
      ctx.fillStyle = '#6E4C2E';
      ctx.fillRect(prop.x, prop.y + 2, w, 3);
      ctx.fillRect(prop.x, prop.y + 6, w, 2.5);
      // Posts
      ctx.fillStyle = '#8A623D';
      for (let px = prop.x; px <= prop.x + w - 4; px += 10) {
        ctx.fillRect(px, prop.y - 2, 4, h + 2);
      }
    }
    ctx.restore();
  }

  private drawNaturePropCanopy(
    ctx: CanvasRenderingContext2D,
    prop: SectorProp,
    player: PlayerState,
    time: number
  ): void {
    const r = prop.radius ?? 28;
    const sway = Math.sin(time * 1.15 + prop.x * 0.03 + prop.y * 0.02) * 1.4;
    ctx.save();

    if (prop.kind === 'lamp') {
      // Base shadow + metal streetlamp post
      ctx.fillStyle = 'rgba(0,0,0,0.46)';
      ctx.beginPath();
      ctx.ellipse(prop.x + 3, prop.y + 5, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2A3138';
      ctx.fillRect(prop.x - 2, prop.y - 18, 4, 21);
      ctx.fillStyle = '#1C2228';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      // Warm amber bulb cap
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 19, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (prop.kind === 'bush') {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(prop.x + 4, prop.y + 6, r * 1.04, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      const dark = prop.variant === 1 ? '#1A4224' : '#1E4C29';
      const mid = prop.variant === 2 ? '#2B6834' : '#266131';
      const hi = prop.variant === 0 ? '#448E48' : '#3A7F3E';

      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.arc(prop.x - r * 0.25 + sway * 0.3, prop.y - r * 0.18, r * 0.68, 0, Math.PI * 2);
      ctx.arc(prop.x + r * 0.28 + sway * 0.3, prop.y - r * 0.1, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.arc(prop.x - r * 0.15 + sway * 0.4, prop.y - r * 0.32, r * 0.38, 0, Math.PI * 2);
      ctx.fill();

      if (prop.variant === 2) {
        // Tiny red berries for visual charm
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(prop.x + 4, prop.y - 2, 1.8, 0, Math.PI * 2);
        ctx.arc(prop.x - 5, prop.y + 2, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Trees (oak / pine): smoothly fade canopy when player walks underneath
    const distToPlayer = Math.hypot(player.x - prop.x, player.y - prop.y);
    const underCanopy = distToPlayer < r + 14;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(prop.x + 12, prop.y + 11, r * 1.05, r * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#4E3422';
    ctx.beginPath();
    ctx.arc(prop.x, prop.y + 2, Math.max(5, r * 0.2), 0, Math.PI * 2);
    ctx.fill();

    if (underCanopy) {
      ctx.globalAlpha = 0.38;
    }

    if (prop.kind === 'tree_pine') {
      const tiers = [
        { rad: r * 1.02, col: '#173A26', offY: -3 },
        { rad: r * 0.78, col: '#1F4E32', offY: -10 },
        { rad: r * 0.5, col: '#2D6B43', offY: -17 },
      ];
      for (const tier of tiers) {
        ctx.fillStyle = tier.col;
        ctx.beginPath();
        const spikes = 7;
        for (let i = 0; i < spikes * 2; i++) {
          const ang = (i * Math.PI) / spikes + (prop.angle ?? 0);
          const rad = i % 2 === 0 ? tier.rad : tier.rad * 0.62;
          const px = prop.x + sway * (tier.offY / -12) + Math.cos(ang) * rad;
          const py = prop.y + tier.offY + Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Lush layered oak canopy
      ctx.fillStyle = '#183C22';
      ctx.beginPath();
      ctx.arc(prop.x + sway * 0.4, prop.y - 6, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = prop.variant === 1 ? '#296535' : '#23592E';
      ctx.beginPath();
      ctx.arc(prop.x - r * 0.32 + sway * 0.6, prop.y - 10, r * 0.62, 0, Math.PI * 2);
      ctx.arc(prop.x + r * 0.3 + sway * 0.6, prop.y - 8, r * 0.58, 0, Math.PI * 2);
      ctx.arc(prop.x + sway * 0.6, prop.y - r * 0.34, r * 0.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = prop.variant === 2 ? '#4D964B' : '#3C8542';
      ctx.beginPath();
      ctx.arc(prop.x - r * 0.16 + sway * 0.8, prop.y - 16, r * 0.42, 0, Math.PI * 2);
      ctx.arc(prop.x + r * 0.18 + sway * 0.8, prop.y - 13, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawLampLightPool(ctx: CanvasRenderingContext2D, prop: SectorProp, time: number): void {
    const flicker = 0.92 + Math.sin(time * 4.5 + prop.x) * 0.08;
    const rad = (prop.radius ?? 120) * flicker;
    const g = ctx.createRadialGradient(prop.x, prop.y - 14, 4, prop.x, prop.y - 14, rad);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
    g.addColorStop(0.38, 'rgba(251, 191, 36, 0.16)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(prop.x, prop.y - 14, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBarrel(ctx: CanvasRenderingContext2D, b: ExplosiveBarrel, time: number): void {
    const r = b.radius;
    const h = 22;
    const flash = b.hitFlash > 0 || (b.fuseTimer > 0 && Math.floor(time * 28) % 2 === 0);

    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(b.x + 6, b.y + 6, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warning pulse if about to chain-detonate
    if (b.fuseTimer > 0) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cylinder body (front extruded wall)
    ctx.fillStyle = flash ? '#FEF08A' : '#991B1B';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI);
    ctx.lineTo(b.x - r, b.y - h);
    ctx.lineTo(b.x + r, b.y - h);
    ctx.closePath();
    ctx.fill();

    // Yellow hazard band across middle
    if (!flash) {
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(b.x - r, b.y - h * 0.58, r * 2, 5);
      // Dark steel rib rims
      ctx.fillStyle = '#450A0A';
      ctx.fillRect(b.x - r, b.y - h + 3, r * 2, 2.5);
      ctx.fillRect(b.x - r, b.y - 4, r * 2, 2.5);
    }

    // Top lid ellipse
    ctx.fillStyle = flash ? '#FFFFFF' : '#DC2626';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y - h, r, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cap plug & hazard diamond hint
    if (!flash) {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(b.x - 5, b.y - h - 1, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thin damage bar only when damaged
    if (b.hp < b.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(b.x - 14, b.y - h - 16, 28, 3.5);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(b.x - 14, b.y - h - 16, 28 * Math.max(0, b.hp / b.maxHp), 3.5);
    }

    ctx.restore();
  }

  private drawHenchman(ctx: CanvasRenderingContext2D, h: Henchman, alphaScale = 1): void {
    const sway = Math.sin(h.walkPhase) * 2;
    ctx.save();
    ctx.globalAlpha = alphaScale;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(h.x + 2, h.y + 5, 13, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle friendly ring
    ctx.strokeStyle = h.hitFlash > 0 ? 'rgba(248, 113, 113, 0.85)' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 17, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    // Slate-blue tactical shoulders / vest
    ctx.fillStyle = h.hitFlash > 0 ? '#FCA5A5' : '#334155';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-9, -11, 18, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Golden shoulder chevron so allies stand out from zombies and player
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(-5, -9.5, 4, 4);
    ctx.fillRect(-5, 5.5, 4, 4);

    // Arms & carbine barrel
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(4, -7 + sway * 0.2, 8, 4);
    ctx.fillRect(4, 3 - sway * 0.2, 8, 4);

    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(10, -2, 13, 4);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(12, -1.2, 6, 2.4);

    // Muzzle flash
    if (h.muzzleFlash > 0) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.95)';
      ctx.beginPath();
      ctx.arc(24, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // White/slate tactical helmet
    ctx.fillStyle = h.hitFlash > 0 ? '#FEE2E2' : '#E2E8F0';
    ctx.beginPath();
    ctx.arc(-1, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();

    // Visor strip
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.roundRect(2, -4.5, 4.2, 9, 2);
    ctx.fill();

    ctx.restore();

    // Compact badge C1..C4 above head
    if (alphaScale >= 0.7) {
      ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(h.x - 11, h.y - 31, 22, 12, 3);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillStyle = '#7DD3FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`C${h.slotIndex + 1}`, h.x, h.y - 25);

      // Slim HP bar when damaged
      if (h.hp < h.maxHp) {
        const bw = 26;
        const pct = Math.max(0, h.hp / Math.max(1, h.maxHp));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(h.x - bw * 0.5, h.y - 18, bw, 3.2);
        ctx.fillStyle = pct > 0.45 ? '#38BDF8' : '#F87171';
        ctx.fillRect(h.x - bw * 0.5, h.y - 18, bw * pct, 3.2);
      }
    }

    ctx.restore();
  }

  private drawTurret(ctx: CanvasRenderingContext2D, t: Turret): void {
    const pct = Math.max(0, t.life / t.maxLife);
    ctx.save();

    // Faint range ring
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(t.x + 2, t.y + 4, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tripod legs
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI * 0.5;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x + Math.cos(a) * 14, t.y + Math.sin(a) * 12);
      ctx.stroke();
    }

    // Remaining life arc
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 17, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
    ctx.stroke();

    // Rotating gun head
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);

    // Subtle targeting laser
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(95, 0);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-8, -7, 18, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Barrel
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(8, -2.5, 12, 5);

    if (t.muzzleFlash > 0) {
      ctx.fillStyle = 'rgba(103, 232, 249, 0.9)';
      ctx.beginPath();
      ctx.arc(22, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }

  private drawMine(ctx: CanvasRenderingContext2D, m: ProximityMine, time: number): void {
    const armed = m.armTimer <= 0;
    const blink = armed ? Math.sin(time * 10) > 0 : Math.sin(time * 4) > 0;
    ctx.save();

    // Subtle dashed trigger radius when armed
    if (armed) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.triggerRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = armed ? (blink ? '#EF4444' : '#7F1D1D') : '#F59E0B';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawAirdrop(ctx: CanvasRenderingContext2D, drop: Airdrop, time: number): void {
    const falling = drop.fallTimer > 0;
    const fallPct = falling ? drop.fallTimer / drop.fallDuration : 0;
    const zOffset = fallPct * 260;

    ctx.save();

    // Golden ground beacon aura
    const pulse = 0.7 + 0.3 * Math.sin(time * 5);
    const beaconR = falling ? 42 + fallPct * 20 : 54 * pulse;
    const g = ctx.createRadialGradient(drop.x, drop.y, 4, drop.x, drop.y, beaconR);
    g.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, beaconR, 0, Math.PI * 2);
    ctx.fill();

    // Target landing ring
    ctx.strokeStyle = falling ? 'rgba(253, 224, 71, 0.75)' : 'rgba(251, 191, 36, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Soft vertical beacon beam when landed
    if (!falling) {
      const beamG = ctx.createLinearGradient(drop.x, drop.y - 120, drop.x, drop.y);
      beamG.addColorStop(0, 'rgba(251, 191, 36, 0)');
      beamG.addColorStop(1, 'rgba(251, 191, 36, 0.2)');
      ctx.fillStyle = beamG;
      ctx.fillRect(drop.x - 16, drop.y - 120, 32, 120);
    }

    // Crate shadow
    ctx.fillStyle = `rgba(0,0,0,${falling ? 0.28 : 0.55})`;
    ctx.beginPath();
    ctx.ellipse(drop.x + 4, drop.y + 8, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2.5D golden supply crate
    const cx = drop.x - 17;
    const cy = drop.y - 12 - zOffset;
    ctx.fillStyle = '#B45309';
    ctx.fillRect(cx, cy, 34, 24);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(cx, cy - 12, 34, 20);
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx, cy - 12, 34, 20);

    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0F172A';
    ctx.fillText('DROP', drop.x, cy - 2);

    // Remaining time arc when landed
    if (!falling) {
      const pct = Math.max(0, drop.life / drop.maxLife);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 32, -Math.PI * 0.5, -Math.PI * 0.5 + pct * Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawLoot(ctx: CanvasRenderingContext2D, item: LootItem, time: number, alphaScale = 1): void {
    const meta = LOOT_META[item.kind];
    const bob = Math.sin(time * 3.1 + item.bobOffset) * 2.2;
    const w = 22;
    const h = 16;
    const extrude = 9;
    const x = item.x - w * 0.5;
    const y = item.y - h * 0.5 + bob;

    ctx.save();
    ctx.globalAlpha = alphaScale;

    const auraRadius = 30;
    const grad = ctx.createRadialGradient(item.x, item.y + 4, 2, item.x, item.y + 4, auraRadius);
    grad.addColorStop(0, meta.glow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(item.x, item.y + 4, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(item.x + 2, item.y + 10, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = meta.dark;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = meta.top;
    ctx.fillRect(x, y - extrude * 0.55, w, h - 2);

    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y - extrude * 0.55, w, h - 2);

    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(meta.label, item.x, y - extrude * 0.55 + (h - 2) * 0.5 + 0.5);

    ctx.restore();
  }

  private drawZombie(ctx: CanvasRenderingContext2D, z: Zombie, time: number, alphaScale = 1): void {
    const arch = ZOMBIE_ARCHETYPES[Math.min(ZOMBIE_ARCHETYPES.length - 1, Math.max(0, z.level - 1))];
    const r = z.radius;
    const armSwing = Math.sin(z.walkPhase) * 3.5;

    ctx.save();
    ctx.globalAlpha = alphaScale;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(z.x + 3, z.y + 6, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    if (z.isBoss) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6);
      const charging = Boolean(z.bossChargeTimer && z.bossChargeTimer > 0);
      const auraR = r + 10 + pulse * 5;
      const bg = ctx.createRadialGradient(z.x, z.y, r * 0.4, z.x, z.y, auraR);
      bg.addColorStop(0, charging ? 'rgba(249, 115, 22, 0.42)' : 'rgba(239, 68, 68, 0.28)');
      bg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(z.x, z.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = charging
        ? `rgba(253, 186, 116, ${0.7 + pulse * 0.3})`
        : `rgba(251, 191, 36, ${0.42 + pulse * 0.35})`;
      ctx.lineWidth = charging ? 2.8 : 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r + 6 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (z.explosive) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 9);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.28 + pulse * 0.35})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r + 5 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (z.stunTimer > 0 || z.slowTimer > 0) {
      ctx.strokeStyle = z.stunTimer > 0 ? 'rgba(192, 132, 252, 0.85)' : 'rgba(168, 85, 247, 0.48)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(z.x, z.y);
    ctx.rotate(z.angle);

    const flash = z.hitFlash > 0;
    const bodyCol = flash ? '#FFFFFF' : arch.bodyColor;
    const headCol = flash ? '#F8FAFC' : arch.headColor;
    const armCol = flash ? '#E2E8F0' : arch.armColor;

    ctx.fillStyle = armCol;
    ctx.beginPath();
    ctx.roundRect(r * 0.12, -r * 0.85, r * 1.15 + armSwing * 0.4, r * 0.4, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(r * 0.12, r * 0.45, r * 1.15 - armSwing * 0.4, r * 0.4, 4);
    ctx.fill();

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, 0, r * 0.8, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!flash && (z.armorRatio > 0 || z.isBoss)) {
      ctx.fillStyle = arch.accentColor;
      ctx.fillRect(-r * 0.42, -r * 0.88, r * 0.55, r * 0.34);
      ctx.fillRect(-r * 0.42, r * 0.54, r * 0.55, r * 0.34);
    }

    ctx.fillStyle = headCol;
    ctx.beginPath();
    ctx.arc(r * 0.08, 0, r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    if (!flash) {
      ctx.fillStyle = z.isBoss || z.explosive ? '#FEF08A' : '#052E16';
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.18, Math.max(1.5, r * 0.11), 0, Math.PI * 2);
      ctx.arc(r * 0.34, r * 0.18, Math.max(1.5, r * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    if (z.hp < z.maxHp) {
      const bw = Math.max(26, r * 1.8);
      const bh = 3.5;
      const bx = z.x - bw * 0.5;
      const by = z.y - r - 10;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = z.isBoss ? '#F87171' : '#22C55E';
      ctx.fillRect(bx, by, bw * Math.max(0, z.hp / z.maxHp), bh);
    }

    const label = z.isBoss ? `CHEFE` : `Nv.${z.level}`;
    const tagY = z.y - r - (z.hp < z.maxHp ? 22 : 15);
    const tagW = z.isBoss ? 44 : 28;
    const tagH = 13;
    ctx.fillStyle = z.isBoss ? 'rgba(69, 10, 10, 0.92)' : 'rgba(5, 10, 20, 0.8)';
    ctx.fillRect(z.x - tagW * 0.5, tagY - tagH * 0.5, tagW, tagH);
    ctx.strokeStyle = z.isBoss ? 'rgba(251, 191, 36, 0.88)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = z.isBoss ? 1.2 : 0.8;
    ctx.strokeRect(z.x - tagW * 0.5, tagY - tagH * 0.5, tagW, tagH);
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = z.isBoss ? '#FDE047' : '#CBD5E1';
    ctx.fillText(label, z.x, tagY + 0.5);

    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    obstacles: Obstacle[],
    zombies: Zombie[],
    showLaser: boolean,
    skinId?: PlayerSkinId
  ): void {
    const { x, y, angle, radius } = player;
    const skin = getSkinById(skinId);

    ctx.save();
    ctx.strokeStyle = player.dashTimeLeft > 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(96, 165, 250, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.ellipse(x, y, 78, 56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const muzzleDist = radius + 16;
    const muzzleX = x + Math.cos(angle) * muzzleDist;
    const muzzleY = y + Math.sin(angle) * muzzleDist;

    if (showLaser) {
      const activeDef = WEAPON_DEFS[player.ownedWeapons[player.activeWeaponIndex].id];
      const ray = castLaserRay(muzzleX, muzzleY, angle, Math.min(820, activeDef.range), obstacles, zombies);
      const isCyan = Boolean(activeDef.laserColor);
      ctx.save();
      ctx.strokeStyle = isCyan
        ? ray.hitType === 'zombie'
          ? 'rgba(103, 232, 249, 0.95)'
          : 'rgba(34, 211, 238, 0.65)'
        : ray.hitType === 'zombie'
        ? 'rgba(248, 113, 113, 0.92)'
        : 'rgba(239, 68, 68, 0.58)';
      ctx.lineWidth = ray.hitType === 'zombie' ? 1.5 : 1.1;
      ctx.beginPath();
      ctx.moveTo(muzzleX, muzzleY);
      ctx.lineTo(ray.endX, ray.endY);
      ctx.stroke();

      if (ray.hitType !== 'none') {
        ctx.fillStyle = isCyan
          ? '#67E8F9'
          : ray.hitType === 'zombie'
          ? '#FCA5A5'
          : '#EF4444';
        ctx.beginPath();
        ctx.arc(ray.endX, ray.endY, ray.hitType === 'zombie' ? 3.2 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 6, radius, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    if (player.dashTimeLeft > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(x - player.dashDirX * 16, y - player.dashDirY * 16, radius * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (player.armor > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = player.hurtFlash > 0 ? '#FCA5A5' : skin.bodyColor;
    ctx.beginPath();
    ctx.ellipse(-2, 0, radius * 0.82, radius * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tactical vest accent stripe
    if (player.hurtFlash <= 0) {
      ctx.fillStyle = skin.vestColor;
      ctx.beginPath();
      ctx.ellipse(-3.5, 0, radius * 0.58, radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(2, 4, 15, 5, 2.5);
    ctx.fill();

    const weaponId = player.ownedWeapons[player.activeWeaponIndex].id;
    const gunLen =
      weaponId === 'sniper'
        ? 29
        : weaponId === 'lmg'
        ? 25
        : weaponId === 'rifle' || weaponId === 'plasma'
        ? 22
        : weaponId === 'shotgun' || weaponId === 'autoshotgun'
        ? 20
        : weaponId === 'smg' || weaponId === 'revolver'
        ? 16
        : 13;
    const gunW =
      weaponId === 'lmg'
        ? 6
        : weaponId === 'shotgun' || weaponId === 'autoshotgun' || weaponId === 'plasma'
        ? 5
        : weaponId === 'rifle' || weaponId === 'sniper'
        ? 4
        : 3.5;
    ctx.fillStyle = weaponId === 'plasma' ? '#22D3EE' : '#94A3B8';
    ctx.fillRect(10, 4.5 - (gunW - 3.5) * 0.5, gunLen, gunW);

    if (player.muzzleFlash > 0) {
      ctx.fillStyle = weaponId === 'plasma' ? 'rgba(34, 211, 238, 0.92)' : 'rgba(253, 224, 71, 0.9)';
      ctx.beginPath();
      ctx.arc(10 + gunLen + 3, 6.2, 6 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = player.hurtFlash > 0 ? '#FFFFFF' : skin.headColor;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skin.helmetColor;
    ctx.beginPath();
    ctx.arc(radius * 0.28, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (player.reloadTimeLeft > 0 && player.reloadDuration > 0) {
      const progress = 1 - player.reloadTimeLeft / player.reloadDuration;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, radius + 10, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawNameTag(ctx: CanvasRenderingContext2D, x: number, y: number, name: string, color: string): void {
    ctx.save();
    ctx.font = '700 10px "Inter", sans-serif';
    const textW = ctx.measureText(name).width;
    const padX = 6;
    const tagW = textW + padX * 2;
    const tagH = 16;
    ctx.fillStyle = 'rgba(8, 12, 22, 0.86)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - tagW * 0.5, y - tagH * 0.5, tagW, tagH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(name, x, y + 0.5);
    ctx.restore();
  }

  private drawRemotePlayer(
    ctx: CanvasRenderingContext2D,
    rp: MpRemotePlayer,
    time: number,
    alphaScale = 1
  ): void {
    const { x, y, angle, radius, color, downed, reviveProgress, hurtFlash, muzzleFlash, name } = rp;
    ctx.save();
    ctx.globalAlpha = downed ? alphaScale * 0.65 : alphaScale;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 6, radius, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Downed / Revive ring
    if (downed) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 7);
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.5 + pulse * 0.4})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(x, y, radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (reviveProgress > 0) {
        ctx.strokeStyle = '#4ADE80';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(x, y, radius + 16, -Math.PI * 0.5, -Math.PI * 0.5 + reviveProgress * Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (!downed && rp.armor > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const rpSkin = rp.skinId ? getSkinById(rp.skinId) : null;
    ctx.fillStyle = downed ? '#7F1D1D' : hurtFlash > 0 ? '#FCA5A5' : rpSkin ? rpSkin.bodyColor : color;
    ctx.beginPath();
    ctx.ellipse(-2, 0, radius * 0.82, radius * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!downed) {
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(2, 4, 15, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = rp.weaponId === 'plasma' ? '#22D3EE' : '#94A3B8';
      ctx.fillRect(10, 4.5, 16, 4);

      if (muzzleFlash > 0) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
        ctx.beginPath();
        ctx.arc(28, 6.2, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = hurtFlash > 0 ? '#FFFFFF' : rpSkin ? rpSkin.headColor : '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = downed ? '#FCA5A5' : rpSkin ? rpSkin.helmetColor : color;
    ctx.beginPath();
    ctx.arc(radius * 0.26, 0, radius * 0.23, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // HP bar above head
    if (!downed) {
      const bw = 32;
      const pct = Math.max(0, rp.hp / Math.max(1, rp.maxHp));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(x - bw * 0.5, y - radius - 9, bw, 3.5);
      ctx.fillStyle = pct > 0.45 ? '#4ADE80' : '#F87171';
      ctx.fillRect(x - bw * 0.5, y - radius - 9, bw * pct, 3.5);
    }

    // Name tag above teammate
    this.drawNameTag(ctx, x, y - radius - (downed ? 18 : 22), downed ? `${name} (CAIU)` : name, downed ? '#F87171' : color);

    ctx.restore();
  }

  private drawEdgeArrow(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    camY: number,
    targetX: number,
    targetY: number,
    color: string,
    label?: string
  ): void {
    const sx = targetX - (camX - width * 0.5);
    const sy = targetY - (camY - height * 0.5);
    const margin = 44;

    // Skip if already visible on screen
    if (sx > margin && sx < width - margin && sy > margin && sy < height - margin) {
      return;
    }

    const cx = width * 0.5;
    const cy = height * 0.5;
    const dx = sx - cx;
    const dy = sy - cy;
    const angle = Math.atan2(dy, dx);

    const maxHalfW = width * 0.5 - 52;
    const maxHalfH = height * 0.5 - 64;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const tx = Math.abs(cos) > 0.001 ? maxHalfW / Math.abs(cos) : Infinity;
    const ty = Math.abs(sin) > 0.001 ? maxHalfH / Math.abs(sin) : Infinity;
    const dist = Math.min(tx, ty);
    const ax = cx + cos * dist;
    const ay = cy + sin * dist;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    if (label) {
      ctx.save();
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(label, ax - cos * 16, ay - sin * 16);
      ctx.restore();
    }
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number, state: RenderSceneState): void {
    const {
      player,
      localPlayerName,
      localSkinId,
      remotePlayers = [],
      obstacles,
      barrels,
      props = [],
      turrets,
      mines,
      henchmen,
      airdrop,
      zombies,
      loot,
      projectiles,
      grenades,
      explosions,
      empPulses,
      toxicClouds,
      particles,
      sectorKinds,
      waveRemaining,
      cameraX,
      cameraY,
      time,
      showLaser,
      mapTheme = 'city',
    } = state;
    const isClassic = mapTheme === 'classic';

    ctx.fillStyle = isClassic ? '#070B12' : '#0D1F13';
    ctx.fillRect(0, 0, width, height);

    const viewLeft = cameraX - width * 0.5;
    const viewTop = cameraY - height * 0.5;
    const viewRight = viewLeft + width;
    const viewBottom = viewTop + height;

    ctx.save();
    ctx.translate(Math.round(-viewLeft), Math.round(-viewTop));

    const startX = Math.floor(viewLeft / TILE_SIZE) * TILE_SIZE;
    const startY = Math.floor(viewTop / TILE_SIZE) * TILE_SIZE;
    const halfSector = SECTOR_SIZE * 0.5;

    const minSx = Math.floor((viewLeft + halfSector) / SECTOR_SIZE);
    const maxSx = Math.floor((viewRight + halfSector) / SECTOR_SIZE);
    const minSy = Math.floor((viewTop + halfSector) / SECTOR_SIZE);
    const maxSy = Math.floor((viewBottom + halfSector) / SECTOR_SIZE);

    if (isClassic) {
      // Classic dark industrial concrete/grid floor
      ctx.fillStyle = '#0E1520';
      ctx.fillRect(viewLeft - 2, viewTop - 2, width + 4, height + 4);
      // Subtle alternating floor tiles
      ctx.fillStyle = 'rgba(22, 34, 52, 0.35)';
      for (let gx = startX; gx <= viewRight + TILE_SIZE; gx += TILE_SIZE) {
        for (let gy = startY; gy <= viewBottom + TILE_SIZE; gy += TILE_SIZE) {
          if ((Math.round(gx / TILE_SIZE) + Math.round(gy / TILE_SIZE)) % 2 === 0) {
            ctx.fillRect(gx, gy, TILE_SIZE, TILE_SIZE);
          }
        }
      }
    } else {
      // Seamless procedural grass ground texture
      const grass = this.ensureGrassPattern(ctx);
      if (grass) {
        ctx.fillStyle = grass;
        ctx.fillRect(viewLeft - 2, viewTop - 2, width + 4, height + 4);
      }
    }

    // Subtle floor tint per special sector identity
    for (let sx = minSx; sx <= maxSx; sx++) {
      for (let sy = minSy; sy <= maxSy; sy++) {
        const sKind = sectorKinds.get(`${sx},${sy}`) ?? 'normal';
        if (sKind !== 'normal') {
          ctx.fillStyle = SECTOR_KIND_META[sKind].floorTint;
          ctx.fillRect(sx * SECTOR_SIZE - halfSector, sy * SECTOR_SIZE - halfSector, SECTOR_SIZE, SECTOR_SIZE);
        }
      }
    }

    // Grid lines (crisper in classic industrial mode, ultra-subtle in city grass mode)
    ctx.strokeStyle = isClassic ? 'rgba(51, 74, 102, 0.36)' : 'rgba(12, 30, 18, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = startX; gx <= viewRight + TILE_SIZE; gx += TILE_SIZE) {
      ctx.moveTo(gx, viewTop - TILE_SIZE);
      ctx.lineTo(gx, viewBottom + TILE_SIZE);
    }
    for (let gy = startY; gy <= viewBottom + TILE_SIZE; gy += TILE_SIZE) {
      ctx.moveTo(viewLeft - TILE_SIZE, gy);
      ctx.lineTo(viewRight + TILE_SIZE, gy);
    }
    ctx.stroke();

    // Major sector borders + floor labels with identity
    ctx.strokeStyle = isClassic ? 'rgba(96, 165, 250, 0.28)' : 'rgba(134, 198, 138, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let sx = minSx; sx <= maxSx + 1; sx++) {
      const bx = sx * SECTOR_SIZE - halfSector;
      ctx.moveTo(bx, viewTop - TILE_SIZE);
      ctx.lineTo(bx, viewBottom + TILE_SIZE);
    }
    for (let sy = minSy; sy <= maxSy + 1; sy++) {
      const by = sy * SECTOR_SIZE - halfSector;
      ctx.moveTo(viewLeft - TILE_SIZE, by);
      ctx.lineTo(viewRight + TILE_SIZE, by);
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let sx = minSx; sx <= maxSx; sx++) {
      for (let sy = minSy; sy <= maxSy; sy++) {
        const cx = sx * SECTOR_SIZE;
        const cy = sy * SECTOR_SIZE;
        const sKind = sectorKinds.get(`${sx},${sy}`) ?? 'normal';
        const meta = SECTOR_KIND_META[sKind];
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillStyle = isClassic ? 'rgba(148, 163, 184, 0.34)' : 'rgba(196, 232, 188, 0.36)';
        ctx.fillText(formatSectorCoord(sx, sy).toUpperCase(), cx + 52, cy + 16);
        if (meta.badge) {
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillStyle = meta.color;
          ctx.globalAlpha = 0.52;
          ctx.fillText(meta.badge, cx + 52, cy + 30);
          ctx.globalAlpha = 1;
        }
      }
    }

    // Radial flashlight illumination over the floor
    const floorGlow = ctx.createRadialGradient(player.x, player.y, 18, player.x, player.y, 350);
    if (isClassic) {
      floorGlow.addColorStop(0, 'rgba(148, 197, 255, 0.16)');
      floorGlow.addColorStop(0.55, 'rgba(56, 98, 148, 0.08)');
    } else {
      floorGlow.addColorStop(0, 'rgba(218, 244, 182, 0.16)');
      floorGlow.addColorStop(0.55, 'rgba(92, 152, 88, 0.08)');
    }
    floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 350, 0, Math.PI * 2);
    ctx.fill();

    // Toxic clouds
    for (const cloud of toxicClouds) {
      const lifeRatio = 1 - cloud.elapsed / cloud.duration;
      const alpha = Math.min(1, lifeRatio * 1.4) * 0.36;
      const g = ctx.createRadialGradient(cloud.x, cloud.y, 6, cloud.x, cloud.y, cloud.radius);
      g.addColorStop(0, `rgba(139, 92, 246, ${alpha})`);
      g.addColorStop(0.65, `rgba(88, 28, 135, ${alpha * 0.65})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cloud.x, cloud.y, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // EMP rings
    for (const emp of empPulses) {
      const p = emp.elapsed / emp.duration;
      const curR = emp.maxRadius * p;
      const alpha = (1 - p) * 0.85;
      ctx.save();
      ctx.strokeStyle = `rgba(192, 132, 252, ${alpha})`;
      ctx.lineWidth = 4 * (1 - p * 0.6);
      ctx.beginPath();
      ctx.arc(emp.x, emp.y, curR, 0, Math.PI * 2);
      ctx.stroke();

      const fillG = ctx.createRadialGradient(emp.x, emp.y, curR * 0.65, emp.x, emp.y, curR);
      fillG.addColorStop(0, 'rgba(168, 85, 247, 0)');
      fillG.addColorStop(1, `rgba(168, 85, 247, ${alpha * 0.25})`);
      ctx.fillStyle = fillG;
      ctx.beginPath();
      ctx.arc(emp.x, emp.y, curR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ground-layer natural scenery props (dirt paths, puddles, wooden fences)
    const visProps = props.filter(
      (p) =>
        p.x + (p.w ?? p.radius ?? 40) > viewLeft - 140 &&
        p.x - (p.radius ?? 40) < viewRight + 140 &&
        p.y + (p.h ?? p.radius ?? 40) > viewTop - 140 &&
        p.y - (p.radius ?? 40) < viewBottom + 140
    );
    for (const p of visProps) {
      if (p.kind === 'dirt_path' || p.kind === 'puddle' || p.kind === 'fence') {
        this.drawNaturePropGround(ctx, p);
      }
    }

    // Large Prison Safezone courtyard, cell blocks & glowing anti-zombie gates (city map only)
    const prisonVisible =
      !isClassic &&
      PRISON_SAFEZONE.x + PRISON_SAFEZONE.w > viewLeft - 80 &&
      PRISON_SAFEZONE.x < viewRight + 80 &&
      PRISON_SAFEZONE.y + PRISON_SAFEZONE.h > viewTop - 80 &&
      PRISON_SAFEZONE.y < viewBottom + 80;
    if (prisonVisible) {
      this.drawPrisonGround(ctx, time);
      this.drawPrisonVendorBooth(ctx, time, player.x, player.y, mapTheme);
    }

    // Ground shadows + enterable house interiors (drawn BEFORE loot & entities so you walk inside!)
    const pad = 200;
    const baseVisObstacles = obstacles.filter(
      (o) =>
        o.style !== 'prison_wall' &&
        o.style !== 'prison_tower' &&
        o.x + o.w > viewLeft - pad &&
        o.x < viewRight + pad &&
        o.y + o.h > viewTop - pad &&
        o.y < viewBottom + pad
    );
    const prisonObs = prisonVisible
      ? getPrisonObstacles(mapTheme).filter(
          (o) =>
            o.x + o.w > viewLeft - pad &&
            o.x < viewRight + pad &&
            o.y + o.h > viewTop - pad &&
            o.y < viewBottom + pad
        )
      : [];
    const visObstacles = prisonObs.length > 0 ? [...baseVisObstacles, ...prisonObs] : baseVisObstacles;
    for (const obs of visObstacles) {
      this.drawObstacleShadow(ctx, obs, player);
    }
    for (const obs of visObstacles) {
      if (obs.enterable && obs.isHouseShell) {
        this.drawHouseInterior(ctx, obs);
      }
    }

    // Proximity mines on floor
    for (const m of mines) {
      this.drawMine(ctx, m, time);
    }

    // Loot crates
    const visLoot = loot.filter(
      (l) => l.x > viewLeft - 60 && l.x < viewRight + 60 && l.y > viewTop - 60 && l.y < viewBottom + 60
    );
    for (const item of visLoot) {
      this.drawLoot(ctx, item, time);
    }

    // Depth-sorted entities (obstacles, barrels, turrets, zombies, player, airdrop)
    const drawList: { sortY: number; draw: () => void }[] = [];
    for (const obs of visObstacles) {
      if (obs.isWall) continue;
      // When player is inside an enterable house, keep cutaway walls cleanly rendered
      drawList.push({
        sortY: obs.enterable && this.isPlayerInsideHouse(player, obs) ? obs.y + obs.h - 2000 : obs.y + obs.h,
        draw: () => this.drawObstacle(ctx, obs, player),
      });
    }
    const visBarrels = barrels.filter(
      (b) => b.x > viewLeft - 60 && b.x < viewRight + 60 && b.y > viewTop - 60 && b.y < viewBottom + 60
    );
    for (const b of visBarrels) {
      drawList.push({
        sortY: b.y + b.radius * 0.5,
        draw: () => this.drawBarrel(ctx, b, time),
      });
    }
    for (const t of turrets) {
      drawList.push({
        sortY: t.y + t.radius * 0.5,
        draw: () => this.drawTurret(ctx, t),
      });
    }
    for (const h of henchmen) {
      drawList.push({
        sortY: h.y + h.radius * 0.5,
        draw: () => this.drawHenchman(ctx, h),
      });
    }
    const visZombies = zombies.filter(
      (z) => z.x > viewLeft - 80 && z.x < viewRight + 80 && z.y > viewTop - 80 && z.y < viewBottom + 80
    );
    for (const z of visZombies) {
      drawList.push({
        sortY: z.y + z.radius * 0.5,
        draw: () => this.drawZombie(ctx, z, time),
      });
    }
    if (airdrop && airdrop.fallTimer <= 0) {
      drawList.push({
        sortY: airdrop.y + 12,
        draw: () => this.drawAirdrop(ctx, airdrop, time),
      });
    }
    for (const rp of remotePlayers) {
      drawList.push({
        sortY: rp.y + rp.radius * 0.5,
        draw: () => this.drawRemotePlayer(ctx, rp, time),
      });
    }
    const playerInSafezone = !isClassic && isInsidePrisonSafezone(player.x, player.y, mapTheme, -2);
    drawList.push({
      sortY: player.y + player.radius * 0.5,
      draw: () => {
        if (playerInSafezone) {
          ctx.save();
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(player.x, player.y, player.radius + 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(167, 243, 208, 0.9)';
          ctx.fillText('ARMA TRAVADA', player.x, player.y + player.radius + 18);
          ctx.restore();
        }
        this.drawPlayer(ctx, player, visObstacles, visZombies, showLaser && !playerInSafezone, localSkinId);
        if (localPlayerName) {
          this.drawNameTag(ctx, player.x, player.y - player.radius - 20, localPlayerName, '#38BDF8');
        }
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const entry of drawList) {
      entry.draw();
    }

    // Canopy layer natural scenery props (trees, bushes, streetlamp posts)
    for (const p of visProps) {
      if (p.kind === 'tree_oak' || p.kind === 'tree_pine' || p.kind === 'bush' || p.kind === 'lamp') {
        this.drawNaturePropCanopy(ctx, p, player, time);
      }
    }

    // Bullet tracers
    for (const proj of projectiles) {
      ctx.save();
      ctx.strokeStyle = proj.color;
      ctx.lineWidth = proj.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(proj.prevX, proj.prevY);
      ctx.lineTo(proj.x, proj.y);
      ctx.stroke();
      ctx.restore();
    }

    // Airborne grenades
    for (const g of grenades) {
      const p = g.elapsed / g.duration;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.25 + p * 0.45})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(g.targetX, g.targetY, g.blastRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(g.x, g.y - g.z, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(g.x - 1.5, g.y - g.z - 1.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Falling airdrop above everything
    if (airdrop && airdrop.fallTimer > 0) {
      this.drawAirdrop(ctx, airdrop, time);
    }

    // Explosions
    for (const ex of explosions) {
      const p = ex.elapsed / ex.duration;
      const curR = ex.radius * (0.25 + 0.75 * p);
      const alpha = 1 - p;
      ctx.save();
      const grad = ctx.createRadialGradient(ex.x, ex.y, curR * 0.1, ex.x, ex.y, curR);
      if (ex.kind === 'grenade') {
        grad.addColorStop(0, `rgba(254, 249, 195, ${alpha})`);
        grad.addColorStop(0.45, `rgba(251, 146, 60, ${alpha * 0.85})`);
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      } else {
        grad.addColorStop(0, `rgba(254, 240, 138, ${alpha})`);
        grad.addColorStop(0.5, `rgba(239, 68, 68, ${alpha * 0.85})`);
        grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, curR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Dark radial spotlight centered on player
    const pScreenX = player.x - viewLeft;
    const pScreenY = player.y - viewTop;
    const outerRadius = Math.max(460, Math.min(width, height) * 0.72);
    const veil = ctx.createRadialGradient(pScreenX, pScreenY, 105, pScreenX, pScreenY, outerRadius);
    if (isClassic) {
      veil.addColorStop(0, 'rgba(4, 8, 16, 0)');
      veil.addColorStop(0.34, 'rgba(4, 8, 16, 0.2)');
      veil.addColorStop(0.7, 'rgba(3, 6, 12, 0.72)');
      veil.addColorStop(1, 'rgba(2, 5, 10, 0.88)');
    } else {
      veil.addColorStop(0, 'rgba(6, 14, 8, 0)');
      veil.addColorStop(0.34, 'rgba(6, 14, 8, 0.18)');
      veil.addColorStop(0.7, 'rgba(5, 11, 6, 0.68)');
      veil.addColorStop(1, 'rgba(3, 8, 5, 0.84)');
    }

    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);

    // Warm golden streetlamp light pools shining through the night veil
    ctx.save();
    ctx.translate(Math.round(-viewLeft), Math.round(-viewTop));
    if (prisonVisible) {
      this.drawPrisonFloodlights(ctx, time);
    }
    if (!playerInSafezone) {
      for (const p of visProps) {
        if (p.kind === 'lamp') {
          this.drawLampLightPool(ctx, p, time);
        }
      }
    }
    ctx.restore();

    // Subtle readability pass outside spotlight (only when outside the Prison blackout)
    ctx.save();
    ctx.translate(Math.round(-viewLeft), Math.round(-viewTop));
    for (const item of visLoot) {
      if (playerInSafezone && !isInsidePrisonSafezone(item.x, item.y, mapTheme, 0)) continue;
      if (Math.hypot(item.x - player.x, item.y - player.y) > 220) {
        this.drawLoot(ctx, item, time, 0.34);
      }
    }
    if (!playerInSafezone) {
      for (const b of visBarrels) {
        if (Math.hypot(b.x - player.x, b.y - player.y) > 250) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          this.drawBarrel(ctx, b, time);
          ctx.restore();
        }
      }
    }
    for (const h of henchmen) {
      if (playerInSafezone && !isInsidePrisonSafezone(h.x, h.y, mapTheme, 0)) continue;
      if (Math.hypot(h.x - player.x, h.y - player.y) > 220) {
        this.drawHenchman(ctx, h, 0.55);
      }
    }
    if (!playerInSafezone) {
      for (const z of visZombies) {
        if (Math.hypot(z.x - player.x, z.y - player.y) > 260) {
          this.drawZombie(ctx, z, time, 0.22);
        }
      }
    }
    for (const rp of remotePlayers) {
      if (playerInSafezone && !isInsidePrisonSafezone(rp.x, rp.y, mapTheme, 0)) continue;
      if (Math.hypot(rp.x - player.x, rp.y - player.y) > 220) {
        this.drawRemotePlayer(ctx, rp, time, rp.downed ? 0.92 : 0.78);
      }
    }
    if (
      airdrop &&
      (!playerInSafezone || isInsidePrisonSafezone(airdrop.x, airdrop.y, mapTheme, 0)) &&
      Math.hypot(airdrop.x - player.x, airdrop.y - player.y) > 220
    ) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      this.drawAirdrop(ctx, airdrop, time);
      ctx.restore();
    }
    ctx.restore();

    // Pitch-black exterior blackout when player is inside the Prison Safezone
    if (playerInSafezone) {
      const p = PRISON_SAFEZONE;
      const inLeft = p.x - 10;
      const inRight = p.x + p.w + 10;
      const inBottom = p.y + p.h + 10;
      const towerTop = p.y - 10 - p.towerExtrude;
      const wallTop = p.y - p.wallExtrude - 10;
      const nwRight = p.x - 10 + p.towerSize;
      const neLeft = p.x + p.w + 10 - p.towerSize;
      ctx.save();
      ctx.translate(Math.round(-viewLeft), Math.round(-viewTop));
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.rect(viewLeft - 24, viewTop - 24, width + 48, height + 48);
      ctx.moveTo(inLeft, towerTop);
      ctx.lineTo(nwRight, towerTop);
      ctx.lineTo(nwRight, wallTop);
      ctx.lineTo(neLeft, wallTop);
      ctx.lineTo(neLeft, towerTop);
      ctx.lineTo(inRight, towerTop);
      ctx.lineTo(inRight, inBottom);
      ctx.lineTo(inLeft, inBottom);
      ctx.closePath();
      ctx.fill('evenodd');
      ctx.restore();
    }

    // Off-screen directional edge arrows (non-intrusive tactical navigation)
    if (showLaser) {
      // 0. Remote teammate directional arrows (color-coded, urgent red if downed)
      for (const rp of remotePlayers) {
        if (playerInSafezone && !isInsidePrisonSafezone(rp.x, rp.y, mapTheme, 0)) continue;
        this.drawEdgeArrow(
          ctx,
          width,
          height,
          cameraX,
          cameraY,
          rp.x,
          rp.y,
          rp.downed ? '#F87171' : rp.color,
          rp.downed ? 'REVIVE' : rp.name.slice(0, 6).toUpperCase()
        );
      }

      // 0.5 Prison Safezone guide arrow (emerald when outside) & Weapon Vendor guide arrow (amber when inside)
      if (!isClassic && !isInsidePrisonSafezone(player.x, player.y, mapTheme, 0)) {
        this.drawEdgeArrow(
          ctx,
          width,
          height,
          cameraX,
          cameraY,
          PRISON_SAFEZONE.cx,
          PRISON_SAFEZONE.cy,
          '#34D399',
          'PRISÃO'
        );
      } else if (playerInSafezone && !isNearPrisonVendor(player.x, player.y, mapTheme, 80)) {
        this.drawEdgeArrow(
          ctx,
          width,
          height,
          cameraX,
          cameraY,
          PRISON_VENDOR.interactX,
          PRISON_VENDOR.interactY,
          '#FBBF24',
          'LOJA'
        );
      }

      // 1. Active Airdrop arrow (amber/gold) — hidden during prison blackout
      if (airdrop && !playerInSafezone) {
        this.drawEdgeArrow(ctx, width, height, cameraX, cameraY, airdrop.x, airdrop.y, '#FBBF24', 'DROP');
      }

      // 2. Nearest +HP crate when player HP is low (<= 45%) — only inside prison if inside blackout
      if (player.hp / Math.max(1, player.maxHp) <= 0.45) {
        let bestHp: LootItem | null = null;
        let bestDist = Infinity;
        for (const item of loot) {
          if (item.kind !== 'hp') continue;
          if (playerInSafezone && !isInsidePrisonSafezone(item.x, item.y, mapTheme, 0)) continue;
          const d = Math.hypot(item.x - player.x, item.y - player.y);
          if (d < bestDist) {
            bestDist = d;
            bestHp = item;
          }
        }
        if (bestHp) {
          this.drawEdgeArrow(ctx, width, height, cameraX, cameraY, bestHp.x, bestHp.y, '#4ADE80', '+HP');
        }
      }

      // 3. Arrows toward last remaining zombies of the wave (when <= 6 remain) — hidden during prison blackout
      if (!playerInSafezone && waveRemaining <= 6 && zombies.length > 0) {
        const sorted = [...zombies]
          .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))
          .slice(0, 4);
        for (const z of sorted) {
          this.drawEdgeArrow(ctx, width, height, cameraX, cameraY, z.x, z.y, '#F87171');
        }
      }
    }
  }
}
