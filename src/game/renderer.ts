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
import type {
  Airdrop,
  EmpPulseFX,
  ExplosionFX,
  ExplosiveBarrel,
  Grenade,
  Henchman,
  LootItem,
  Obstacle,
  Particle,
  PlayerState,
  Projectile,
  ProximityMine,
  SectorKind,
  ToxicCloudFX,
  Turret,
  Zombie,
} from './types';
import type { MpRemotePlayer } from './mpTypes';

export interface RenderSceneState {
  player: PlayerState;
  localPlayerName?: string;
  remotePlayers?: MpRemotePlayer[];
  obstacles: Obstacle[];
  barrels: ExplosiveBarrel[];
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
}

export class GameRenderer {
  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, player: PlayerState): void {
    const { x, y, w, h, extrude, style } = obs;

    const playerBehind =
      player.x > x - 18 &&
      player.x < x + w + 18 &&
      player.y < y + 4 &&
      player.y > y - extrude - 20;

    ctx.save();
    if (playerBehind) {
      ctx.globalAlpha = 0.68;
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

  private drawObstacleShadow(ctx: CanvasRenderingContext2D, obs: Obstacle): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(obs.x + 12, obs.y + 12, obs.w, obs.h);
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

    const label = `Nv.${z.level}`;
    const tagY = z.y - r - (z.hp < z.maxHp ? 22 : 15);
    const tagW = z.isBoss ? 36 : 28;
    const tagH = 13;
    ctx.fillStyle = 'rgba(5, 10, 20, 0.8)';
    ctx.fillRect(z.x - tagW * 0.5, tagY - tagH * 0.5, tagW, tagH);
    ctx.strokeStyle = z.isBoss ? 'rgba(251, 191, 36, 0.65)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 0.8;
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
    showLaser: boolean
  ): void {
    const { x, y, angle, radius } = player;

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

    ctx.fillStyle = player.hurtFlash > 0 ? '#FCA5A5' : '#0284C7';
    ctx.beginPath();
    ctx.ellipse(-2, 0, radius * 0.82, radius * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.fillStyle = player.hurtFlash > 0 ? '#FFFFFF' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E0F2FE';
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

    ctx.fillStyle = downed ? '#7F1D1D' : hurtFlash > 0 ? '#FCA5A5' : color;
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

    ctx.fillStyle = hurtFlash > 0 ? '#FFFFFF' : '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = downed ? '#FCA5A5' : color;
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
      remotePlayers = [],
      obstacles,
      barrels,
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
    } = state;

    ctx.fillStyle = '#04060E';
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

    // Floor grid lines
    ctx.strokeStyle = 'rgba(30, 58, 108, 0.28)';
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

    ctx.fillStyle = 'rgba(71, 107, 168, 0.28)';
    for (let gx = startX; gx <= viewRight + TILE_SIZE; gx += TILE_SIZE) {
      for (let gy = startY; gy <= viewBottom + TILE_SIZE; gy += TILE_SIZE) {
        ctx.fillRect(gx - 1, gy - 1, 2, 2);
      }
    }

    // Major sector borders + floor labels with identity
    ctx.strokeStyle = 'rgba(56, 98, 165, 0.36)';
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
        ctx.fillStyle = 'rgba(148, 179, 224, 0.34)';
        ctx.fillText(formatSectorCoord(sx, sy).toUpperCase(), cx + 52, cy + 16);
        if (meta.badge) {
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillStyle = meta.color;
          ctx.globalAlpha = 0.45;
          ctx.fillText(meta.badge, cx + 52, cy + 30);
          ctx.globalAlpha = 1;
        }
      }
    }

    // Radial floor illumination
    const floorGlow = ctx.createRadialGradient(player.x, player.y, 18, player.x, player.y, 340);
    floorGlow.addColorStop(0, 'rgba(37, 99, 235, 0.14)');
    floorGlow.addColorStop(0.55, 'rgba(15, 23, 42, 0.08)');
    floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 340, 0, Math.PI * 2);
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

    // Ground shadows
    const pad = 160;
    const visObstacles = obstacles.filter(
      (o) => o.x + o.w > viewLeft - pad && o.x < viewRight + pad && o.y + o.h > viewTop - pad && o.y < viewBottom + pad
    );
    for (const obs of visObstacles) {
      this.drawObstacleShadow(ctx, obs);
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
      drawList.push({
        sortY: obs.y + obs.h,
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
    drawList.push({
      sortY: player.y + player.radius * 0.5,
      draw: () => {
        this.drawPlayer(ctx, player, visObstacles, visZombies, showLaser);
        if (localPlayerName) {
          this.drawNameTag(ctx, player.x, player.y - player.radius - 20, localPlayerName, '#38BDF8');
        }
      },
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const entry of drawList) {
      entry.draw();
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
    veil.addColorStop(0, 'rgba(3, 5, 13, 0)');
    veil.addColorStop(0.32, 'rgba(3, 5, 13, 0.22)');
    veil.addColorStop(0.68, 'rgba(3, 5, 14, 0.74)');
    veil.addColorStop(1, 'rgba(2, 4, 10, 0.88)');

    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);

    // Subtle readability pass outside spotlight
    ctx.save();
    ctx.translate(Math.round(-viewLeft), Math.round(-viewTop));
    for (const item of visLoot) {
      if (Math.hypot(item.x - player.x, item.y - player.y) > 220) {
        this.drawLoot(ctx, item, time, 0.34);
      }
    }
    for (const b of visBarrels) {
      if (Math.hypot(b.x - player.x, b.y - player.y) > 250) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        this.drawBarrel(ctx, b, time);
        ctx.restore();
      }
    }
    for (const h of henchmen) {
      if (Math.hypot(h.x - player.x, h.y - player.y) > 220) {
        this.drawHenchman(ctx, h, 0.55);
      }
    }
    for (const z of visZombies) {
      if (Math.hypot(z.x - player.x, z.y - player.y) > 260) {
        this.drawZombie(ctx, z, time, 0.22);
      }
    }
    for (const rp of remotePlayers) {
      if (Math.hypot(rp.x - player.x, rp.y - player.y) > 220) {
        this.drawRemotePlayer(ctx, rp, time, rp.downed ? 0.92 : 0.78);
      }
    }
    if (airdrop && Math.hypot(airdrop.x - player.x, airdrop.y - player.y) > 220) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      this.drawAirdrop(ctx, airdrop, time);
      ctx.restore();
    }
    ctx.restore();

    // Off-screen directional edge arrows (non-intrusive tactical navigation)
    if (showLaser) {
      // 0. Remote teammate directional arrows (color-coded, urgent red if downed)
      for (const rp of remotePlayers) {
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

      // 1. Active Airdrop arrow (amber/gold)
      if (airdrop) {
        this.drawEdgeArrow(ctx, width, height, cameraX, cameraY, airdrop.x, airdrop.y, '#FBBF24', 'DROP');
      }

      // 2. Nearest +HP crate when player HP is low (<= 45%)
      if (player.hp / Math.max(1, player.maxHp) <= 0.45) {
        let bestHp: LootItem | null = null;
        let bestDist = Infinity;
        for (const item of loot) {
          if (item.kind !== 'hp') continue;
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

      // 3. Arrows toward last remaining zombies of the wave (when <= 6 remain)
      if (waveRemaining <= 6 && zombies.length > 0) {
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
