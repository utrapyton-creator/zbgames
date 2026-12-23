export interface MpSocketLike {
  send(data: string): void;
  isOpen(): boolean;
}
import { circleIntersectsRect, resolveCircleRect, segmentCircleIntersect } from './collision';
import {
  AIRDROP_DURATION_SEC,
  AIRDROP_FALL_SEC,
  AIRDROP_FIRST_SEC,
  AIRDROP_INTERVAL_SEC,
  ARMOR_REPAIR_PRICE,
  ARMOR_TIERS,
  BARREL_BLAST_RADIUS,
  BARREL_CHAIN_FUSE_SEC,
  BARREL_DAMAGE,
  COMBO_DECAY_SEC,
  COMBO_MAX_MULTIPLIER,
  EMP_COOLDOWNS,
  EMP_RADII,
  EMP_SLOW_DURATIONS,
  EMP_STUN_DURATIONS,
  EMP_UPGRADE_COSTS,
  formatSectorCoord,
  getHenchmanDamage,
  getHenchmanFireRateSec,
  getHenchmanMaxHp,
  getHenchmanRange,
  getHenchmanRecruitCost,
  getHenchmanUpgradeCost,
  getThreatLevelForScore,
  getUpgradedDamage,
  getUpgradedFireRateMs,
  getUpgradedMagSize,
  getUpgradedReloadMs,
  getWeaponUpgradeCost,
  GRENADE_DAMAGE,
  GRENADE_FLIGHT_SEC,
  GRENADE_MAX_RANGE,
  GRENADE_PACK_COUNT,
  GRENADE_PACK_PRICE,
  GRENADE_RADIUS,
  HENCHMAN_FOLLOW_SPEED,
  HENCHMAN_HEAL_PRICE,
  HENCHMAN_MAX_UPGRADE_LEVEL,
  HENCHMAN_RADIUS,
  INITIAL_GRENADES,
  INITIAL_MINES,
  INITIAL_MONEY,
  INITIAL_TURRETS,
  JUMP_COOLDOWNS,
  JUMP_DURATIONS,
  JUMP_SPEED_MULT,
  JUMP_UPGRADE_COSTS,
  LOOT_META,
  MAX_GRENADES,
  MAX_HENCHMEN,
  MAX_JUMP_LEVEL,
  MAX_MINES,
  MAX_TURRETS,
  MAX_UPGRADE_LEVEL,
  MAX_WEAPON_UPGRADE_LEVEL,
  MEDKIT_HEAL,
  MEDKIT_PRICE,
  MINE_ARM_SEC,
  MINE_BLAST_RADIUS,
  MINE_DAMAGE,
  MINE_PACK_COUNT,
  MINE_PRICE,
  MINE_TRIGGER_RADIUS,
  PICKUP_RADIUS,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SECTOR_KIND_META,
  SECTOR_SIZE,
  SHOP_AMMO_PACKS,
  TURRET_DAMAGE,
  TURRET_DURATION_SEC,
  TURRET_FIRE_RATE_SEC,
  TURRET_PRICE,
  TURRET_RANGE,
  WEAPON_DEFS,
  WEAPON_KNOCKBACK,
  WEAPON_ORDER,
  ZOMBIE_ARCHETYPES,
} from './constants';
import {
  generateSector,
  getPrisonObstacles,
  getSectorKey,
  isInsidePrisonSafezone,
  isNearPrisonVendor,
  PRISON_SAFEZONE,
  PRISON_SPEED_MULT,
  PRISON_VENDOR,
  pushOutOfPrisonSafezone,
  worldToSector,
} from './mapGenerator';
import {
  MP_DEFAULT_ROOM,
  MP_MAX_PLAYERS,
  MP_PLAYER_COLORS,
  type MpActionPayload,
  type MpClientMessage,
  type MpRoomSummary,
  type MpServerMessage,
  type MpSnapshotPayload,
  type MpSoundEvent,
} from './mpTypes';
import { isValidSkinId, type PlayerSkinId } from './progression';
import type {
  Airdrop,
  AmmoType,
  EmpPulseFX,
  ExplosionFX,
  ExplosiveBarrel,
  Grenade,
  Henchman,
  LootItem,
  LootKind,
  MapTheme,
  MatchStats,
  Obstacle,
  Projectile,
  ProximityMine,
  SectorData,
  SectorKind,
  ToxicCloudFX,
  Turret,
  WeaponId,
  WeaponState,
  Zombie,
} from './types';

interface ServerPlayer {
  id: string;
  socket: MpSocketLike;
  name: string;
  color: string;
  colorIndex: number;
  skinId: PlayerSkinId;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorTier: number;
  money: number;
  score: number;
  kills: number;
  grenades: number;
  maxGrenades: number;
  turrets: number;
  maxTurrets: number;
  mines: number;
  maxMines: number;
  jumpLevel: number;
  jumpCooldown: number;
  jumpMaxCooldown: number;
  dashTimeLeft: number;
  dashDirX: number;
  dashDirY: number;
  empLevel: number;
  empCooldown: number;
  empMaxCooldown: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  comboMaxTimer: number;
  ownedWeapons: WeaponState[];
  activeWeaponIndex: number;
  pendingAmmoStash: Partial<Record<AmmoType, number>>;
  fireCooldown: number;
  reloadTimeLeft: number;
  reloadDuration: number;
  hurtFlash: number;
  muzzleFlash: number;
  invulnTime: number;
  downed: boolean;
  respawnTimer: number;
  reviveProgress: number;
  activeSectorKey: string;
  // Henchmen upgrades per player
  henchmanDamageLv: number;
  henchmanFireRateLv: number;
  henchmanHpLv: number;
  henchmanRangeLv: number;
  // Input state
  moveX: number;
  moveY: number;
  firing: boolean;
  justPressedFire: boolean;
  // Stats
  stats: MatchStats;
  hitShotGroups: Set<number>;
  hurtToken: number;
  // Rate limiting
  msgWindowStart: number;
  msgCount: number;
}

interface ServerTurret extends Turret {
  ownerId: string;
}

interface ServerMine extends ProximityMine {
  ownerId: string;
}

interface ServerHenchman extends Henchman {
  ownerId: string;
}

interface ServerProjectile extends Projectile {
  ownerId: string;
}

const VALID_WEAPON_IDS = new Set<string>(WEAPON_ORDER);
const VALID_WEAPON_UPGRADE_STATS = new Set<string>(['damage', 'fireRate', 'mag', 'reload']);
const VALID_HENCHMAN_STATS = new Set<string>(['damage', 'fireRate', 'hp', 'range']);
const ROOM_CODE_REGEX = /^[A-Z0-9]{2,10}$/;

export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return cleaned.length >= 1 ? cleaned : null;
}

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return MP_DEFAULT_ROOM;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  return ROOM_CODE_REGEX.test(cleaned) ? cleaned : MP_DEFAULT_ROOM;
}

function clampFinite(val: unknown, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function sendJson(ws: MpSocketLike, msg: MpServerMessage): void {
  if (ws.isOpen()) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore closed socket errors
    }
  }
}

export class GameRoom {
  public readonly code: string;
  public readonly mapTheme: MapTheme;
  private playerInPrison = new Map<string, boolean>();
  private lastSafeFireWarn = new Map<string, number>();
  public players = new Map<string, ServerPlayer>();
  private sectors = new Map<string, SectorData>();
  private zombies: Zombie[] = [];
  private loot: LootItem[] = [];
  private barrels: ExplosiveBarrel[] = [];
  private projectiles: ServerProjectile[] = [];
  private grenades: Grenade[] = [];
  private turrets: ServerTurret[] = [];
  private mines: ServerMine[] = [];
  private henchmen: ServerHenchman[] = [];
  private explosions: ExplosionFX[] = [];
  private empPulses: EmpPulseFX[] = [];
  private toxicClouds: ToxicCloudFX[] = [];
  private airdrop: Airdrop | null = null;
  private airdropTimer = AIRDROP_FIRST_SEC;

  private wave = 1;
  private waveTotal = 25;
  private waveSpawned = 0;
  private waveKilled = 0;
  private spawnTimer = 0.6;
  private waveCooldown = 0;
  private currentThreatLevel = 1;
  private gameOver = false;
  private elapsed = 0;
  private snapshotAccum = 0;

  private nextEntityId = 1;
  private nextShotGroupId = 1;
  private nextPlayerCounter = 1;

  constructor(code: string, mapTheme: MapTheme = 'city') {
    this.code = code;
    this.mapTheme = mapTheme === 'classic' ? 'classic' : 'city';
    this.ensureSurroundingSectors(0, 0);
    this.seedStarterZombies();
  }

  public getSummary(): MpRoomSummary {
    return {
      code: this.code,
      playerCount: this.players.size,
      maxPlayers: MP_MAX_PLAYERS,
      wave: this.wave,
      mapTheme: this.mapTheme,
    };
  }

  private createLootItem = (
    x: number,
    y: number,
    kind: LootKind,
    amount: number,
    sectorKey?: string
  ): LootItem => ({
    id: this.nextEntityId++,
    x,
    y,
    kind,
    amount,
    sectorKey,
    bobOffset: Math.random() * Math.PI * 2,
    age: 0,
  });

  private ensureSurroundingSectors(cx: number, cy: number): void {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const sx = cx + dx;
        const sy = cy + dy;
        const key = getSectorKey(sx, sy);
        if (!this.sectors.has(key)) {
          const gen = generateSector(sx, sy, this.createLootItem, this.mapTheme);
          this.sectors.set(key, gen.sector);
          for (const item of gen.loot) {
            this.loot.push(item);
          }
          for (const b of gen.sector.barrels) {
            this.barrels.push(b);
          }
        }
      }
    }
  }

  private getObstaclesNear(x: number, y: number, pad = 220): Obstacle[] {
    const res: Obstacle[] = [];
    const { sx, sy } = worldToSector(x, y);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const sec = this.sectors.get(getSectorKey(sx + dx, sy + dy));
        if (!sec) continue;
        for (const o of sec.obstacles) {
          if (o.x + o.w + pad >= x && o.x - pad <= x && o.y + o.h + pad >= y && o.y - pad <= y) {
            res.push(o);
          }
        }
      }
    }
    return res;
  }

  private seedStarterZombies(): void {
    const coords = [
      { x: -240, y: -60 },
      { x: 260, y: -90 },
      { x: -160, y: 240 },
      { x: 195, y: 220 },
      { x: 280, y: -260 },
    ];
    for (const c of coords) {
      this.spawnZombieAt(c.x, c.y, 1);
    }
  }

  private findFreeSpawnPos(): { x: number; y: number } {
    const alive = [...this.players.values()].filter((p) => !p.downed);
    const anchor = alive.length > 0 ? alive[Math.floor(Math.random() * alive.length)] : { x: 0, y: 0 };
    for (let attempt = 0; attempt < 20; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = alive.length > 0 ? 48 + Math.random() * 64 : Math.random() * 55;
      let sx = anchor.x + Math.cos(ang) * dist;
      let sy = anchor.y + Math.sin(ang) * dist;
      const obsList = this.getObstaclesNear(sx, sy, 80);
      for (const o of obsList) {
        const r = resolveCircleRect(sx, sy, PLAYER_RADIUS + 4, o);
        if (r.hit) {
          sx = r.x;
          sy = r.y;
        }
      }
      if (this.zombies.every((z) => Math.hypot(z.x - sx, z.y - sy) > 52) || attempt > 12) {
        return { x: sx, y: sy };
      }
    }
    return { x: anchor.x, y: anchor.y };
  }

  private resolveUniqueName(rawName: string): string {
    const base = rawName.trim() || 'Jogador';
    const taken = new Set([...this.players.values()].map((p) => p.name.toLowerCase()));
    if (!taken.has(base.toLowerCase())) return base;
    for (let n = 2; n <= 99; n++) {
      const suffix = ` (${n})`;
      const candidate = `${base.slice(0, Math.max(1, 18 - suffix.length))}${suffix}`;
      if (!taken.has(candidate.toLowerCase())) {
        return candidate;
      }
    }
    return `${base.slice(0, 14)} (${Math.floor(Math.random() * 900 + 100)})`;
  }

  public addPlayer(socket: MpSocketLike, name: string, skinId?: unknown): ServerPlayer | null {
    if (this.players.size >= MP_MAX_PLAYERS) return null;

    const usedColors = new Set([...this.players.values()].map((p) => p.colorIndex));
    let colorIndex = 0;
    for (let i = 0; i < MP_PLAYER_COLORS.length; i++) {
      if (!usedColors.has(i)) {
        colorIndex = i;
        break;
      }
    }

    const pos = this.findFreeSpawnPos();
    const id = `p${this.nextPlayerCounter++}_${Math.random().toString(36).slice(2, 6)}`;
    const sec = worldToSector(pos.x, pos.y);
    this.ensureSurroundingSectors(sec.sx, sec.sy);
    const validSkin: PlayerSkinId = isValidSkinId(skinId) ? skinId : 'soldado';
    const uniqueName = this.resolveUniqueName(name);

    const player: ServerPlayer = {
      id,
      socket,
      name: uniqueName,
      color: MP_PLAYER_COLORS[colorIndex],
      colorIndex,
      skinId: validSkin,
      x: pos.x,
      y: pos.y,
      angle: 0,
      radius: PLAYER_RADIUS,
      hp: 100,
      maxHp: 100,
      armor: 0,
      maxArmor: 0,
      armorTier: 0,
      money: INITIAL_MONEY,
      score: 0,
      kills: 0,
      grenades: INITIAL_GRENADES,
      maxGrenades: MAX_GRENADES,
      turrets: INITIAL_TURRETS,
      maxTurrets: MAX_TURRETS,
      mines: INITIAL_MINES,
      maxMines: MAX_MINES,
      jumpLevel: 1,
      jumpCooldown: 0,
      jumpMaxCooldown: JUMP_COOLDOWNS[0],
      dashTimeLeft: 0,
      dashDirX: 0,
      dashDirY: 0,
      empLevel: 1,
      empCooldown: 0,
      empMaxCooldown: EMP_COOLDOWNS[0],
      comboCount: 0,
      comboMultiplier: 1,
      comboTimer: 0,
      comboMaxTimer: COMBO_DECAY_SEC,
      ownedWeapons: [
        {
          id: 'pistol',
          magCurrent: WEAPON_DEFS.pistol.magSize,
          reserveAmmo: WEAPON_DEFS.pistol.initialReserve,
          damageLevel: 1,
          fireRateLevel: 1,
          magLevel: 1,
          reloadLevel: 1,
        },
      ],
      activeWeaponIndex: 0,
      pendingAmmoStash: {},
      fireCooldown: 0,
      reloadTimeLeft: 0,
      reloadDuration: 0,
      hurtFlash: 0,
      muzzleFlash: 0,
      invulnTime: 1.5,
      downed: false,
      respawnTimer: 0,
      reviveProgress: 0,
      activeSectorKey: getSectorKey(sec.sx, sec.sy),
      henchmanDamageLv: 1,
      henchmanFireRateLv: 1,
      henchmanHpLv: 1,
      henchmanRangeLv: 1,
      moveX: 0,
      moveY: 0,
      firing: false,
      justPressedFire: false,
      stats: {
        wavesSurvived: this.wave,
        zombiesKilled: 0,
        shotsFired: 0,
        shotsHit: 0,
        itemsCollected: 0,
        survivalSeconds: 0,
        totalScore: 0,
      },
      hitShotGroups: new Set(),
      hurtToken: 0,
      msgWindowStart: Date.now(),
      msgCount: 0,
    };

    this.players.set(id, player);
    sendJson(socket, {
      type: 'welcome',
      playerId: id,
      roomCode: this.code,
      color: player.color,
      name: player.name,
      mapTheme: this.mapTheme,
    });
    this.broadcastToast(`${player.name} entrou na sala!`, player.color);
    sendJson(socket, { type: 'waveStart', wave: this.wave });
    this.sendSnapshot(player);
    return player;
  }

  public removePlayer(id: string): void {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this.henchmen = this.henchmen.filter((h) => h.ownerId !== id);
    this.broadcastToast(`${p.name} saiu da sala.`, '#94A3B8');
  }

  private restartRoom(): void {
    this.sectors.clear();
    this.zombies = [];
    this.loot = [];
    this.barrels = [];
    this.projectiles = [];
    this.grenades = [];
    this.turrets = [];
    this.mines = [];
    this.henchmen = [];
    this.explosions = [];
    this.empPulses = [];
    this.toxicClouds = [];
    this.airdrop = null;
    this.airdropTimer = AIRDROP_FIRST_SEC;

    this.wave = 1;
    this.waveTotal = 25;
    this.waveSpawned = 0;
    this.waveKilled = 0;
    this.spawnTimer = 0.4;
    this.waveCooldown = 0;
    this.currentThreatLevel = 1;
    this.gameOver = false;
    this.ensureSurroundingSectors(0, 0);
    this.seedStarterZombies();

    let idx = 0;
    for (const p of this.players.values()) {
      const ang = (idx / Math.max(1, this.players.size)) * Math.PI * 2;
      p.x = Math.cos(ang) * 40;
      p.y = Math.sin(ang) * 40;
      idx++;
      p.hp = 100;
      p.maxHp = 100;
      p.armor = 0;
      p.maxArmor = 0;
      p.armorTier = 0;
      p.money = INITIAL_MONEY;
      p.score = 0;
      p.kills = 0;
      p.grenades = INITIAL_GRENADES;
      p.turrets = INITIAL_TURRETS;
      p.mines = INITIAL_MINES;
      p.jumpLevel = 1;
      p.jumpCooldown = 0;
      p.jumpMaxCooldown = JUMP_COOLDOWNS[0];
      p.empLevel = 1;
      p.empCooldown = 0;
      p.empMaxCooldown = EMP_COOLDOWNS[0];
      p.dashTimeLeft = 0;
      p.comboCount = 0;
      p.comboMultiplier = 1;
      p.comboTimer = 0;
      p.ownedWeapons = [
        {
          id: 'pistol',
          magCurrent: WEAPON_DEFS.pistol.magSize,
          reserveAmmo: WEAPON_DEFS.pistol.initialReserve,
          damageLevel: 1,
          fireRateLevel: 1,
          magLevel: 1,
          reloadLevel: 1,
        },
      ];
      p.activeWeaponIndex = 0;
      p.pendingAmmoStash = {};
      p.reloadTimeLeft = 0;
      p.reloadDuration = 0;
      p.fireCooldown = 0;
      p.downed = false;
      p.respawnTimer = 0;
      p.reviveProgress = 0;
      p.invulnTime = 1.5;
      p.henchmanDamageLv = 1;
      p.henchmanFireRateLv = 1;
      p.henchmanHpLv = 1;
      p.henchmanRangeLv = 1;
      p.hitShotGroups.clear();
      p.stats = {
        wavesSurvived: 1,
        zombiesKilled: 0,
        shotsFired: 0,
        shotsHit: 0,
        itemsCollected: 0,
        survivalSeconds: 0,
        totalScore: 0,
      };
      sendJson(p.socket, { type: 'waveStart', wave: 1 });
      sendJson(p.socket, { type: 'sfx', sound: 'waveStart' });
    }
    this.broadcastToast('PARTIDA REINICIADA!', '#38BDF8');
  }

  public handleInput(p: ServerPlayer, moveX: number, moveY: number, angle: number, firing: boolean, justPressedFire: boolean): void {
    const mx = clampFinite(moveX, -1, 1, 0);
    const my = clampFinite(moveY, -1, 1, 0);
    const len = Math.hypot(mx, my);
    p.moveX = len > 1 ? mx / len : mx;
    p.moveY = len > 1 ? my / len : my;
    p.angle = clampFinite(angle, -Math.PI * 4, Math.PI * 4, p.angle);
    p.firing = Boolean(firing);
    if (justPressedFire) p.justPressedFire = true;
  }

  public handleAction(p: ServerPlayer, action: MpActionPayload): void {
    if (!action || typeof action !== 'object' || typeof action.kind !== 'string') return;
    if (action.kind === 'restartRoom') {
      if (this.gameOver) this.restartRoom();
      return;
    }
    if (this.gameOver) return;

    switch (action.kind) {
      case 'jump': {
        if (p.downed || p.jumpCooldown > 0 || p.dashTimeLeft > 0) return;
        let dx = p.moveX;
        let dy = p.moveY;
        if (Math.hypot(dx, dy) < 0.05) {
          dx = Math.cos(p.angle);
          dy = Math.sin(p.angle);
        } else {
          const l = Math.hypot(dx, dy);
          dx /= l;
          dy /= l;
        }
        const idx = Math.min(JUMP_COOLDOWNS.length - 1, p.jumpLevel - 1);
        p.dashDirX = dx;
        p.dashDirY = dy;
        p.dashTimeLeft = JUMP_DURATIONS[idx];
        p.invulnTime = Math.max(p.invulnTime, JUMP_DURATIONS[idx] + 0.08);
        p.jumpMaxCooldown = JUMP_COOLDOWNS[idx];
        p.jumpCooldown = JUMP_COOLDOWNS[idx];
        sendJson(p.socket, { type: 'sfx', sound: 'jump' });
        break;
      }
      case 'emp': {
        if (p.downed || p.empCooldown > 0) return;
        const idx = Math.min(EMP_COOLDOWNS.length - 1, p.empLevel - 1);
        const radius = EMP_RADII[idx];
        const stunDur = EMP_STUN_DURATIONS[idx];
        const slowDur = EMP_SLOW_DURATIONS[idx];
        p.empMaxCooldown = EMP_COOLDOWNS[idx];
        p.empCooldown = EMP_COOLDOWNS[idx];
        this.empPulses.push({
          id: this.nextEntityId++,
          x: p.x,
          y: p.y,
          maxRadius: radius,
          elapsed: 0,
          duration: 0.45,
        });
        for (const z of this.zombies) {
          if (Math.hypot(z.x - p.x, z.y - p.y) <= radius + z.radius) {
            z.stunTimer = Math.max(z.stunTimer, z.isBoss ? stunDur * 0.5 : stunDur);
            z.slowTimer = Math.max(z.slowTimer, slowDur);
            z.hitFlash = 0.14;
          }
        }
        this.broadcastSfx('emp');
        break;
      }
      case 'grenade': {
        if (p.downed || p.grenades <= 0) return;
        if (isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -2)) {
          const last = this.lastSafeFireWarn.get(p.id) ?? -10;
          if (this.elapsed - last > 1.2) {
            this.lastSafeFireWarn.set(p.id, this.elapsed);
            sendJson(p.socket, { type: 'toast', label: 'ZONA SEGURA · ARMA TRAVADA', color: '#34D399' });
          }
          return;
        }
        p.grenades -= 1;
        let tx = clampFinite(action.targetX, p.x - GRENADE_MAX_RANGE, p.x + GRENADE_MAX_RANGE, p.x + Math.cos(p.angle) * 200);
        let ty = clampFinite(action.targetY, p.y - GRENADE_MAX_RANGE, p.y + GRENADE_MAX_RANGE, p.y + Math.sin(p.angle) * 200);
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > GRENADE_MAX_RANGE) {
          tx = p.x + (dx / dist) * GRENADE_MAX_RANGE;
          ty = p.y + (dy / dist) * GRENADE_MAX_RANGE;
        }
        this.grenades.push({
          id: this.nextEntityId++,
          startX: p.x,
          startY: p.y,
          targetX: tx,
          targetY: ty,
          x: p.x,
          y: p.y,
          z: 6,
          elapsed: 0,
          duration: GRENADE_FLIGHT_SEC,
          blastRadius: GRENADE_RADIUS,
          damage: GRENADE_DAMAGE,
        });
        sendJson(p.socket, { type: 'sfx', sound: 'grenadeThrow' });
        break;
      }
      case 'turret': {
        if (p.downed || p.turrets <= 0) return;
        let tx = p.x + Math.cos(p.angle) * 42;
        let ty = p.y + Math.sin(p.angle) * 42;
        for (const o of this.getObstaclesNear(tx, ty, 80)) {
          const r = resolveCircleRect(tx, ty, 15, o);
          if (r.hit) {
            tx = r.x;
            ty = r.y;
          }
        }
        p.turrets -= 1;
        this.turrets.push({
          id: this.nextEntityId++,
          ownerId: p.id,
          x: tx,
          y: ty,
          angle: p.angle,
          radius: 15,
          range: TURRET_RANGE,
          damage: TURRET_DAMAGE,
          fireRateSec: TURRET_FIRE_RATE_SEC,
          fireCooldown: 0.1,
          life: TURRET_DURATION_SEC,
          maxLife: TURRET_DURATION_SEC,
          muzzleFlash: 0,
        });
        sendJson(p.socket, { type: 'sfx', sound: 'turret' });
        break;
      }
      case 'mine': {
        if (p.downed || p.mines <= 0) return;
        p.mines -= 1;
        this.mines.push({
          id: this.nextEntityId++,
          ownerId: p.id,
          x: p.x + Math.cos(p.angle) * 18,
          y: p.y + Math.sin(p.angle) * 18,
          radius: 10,
          triggerRadius: MINE_TRIGGER_RADIUS,
          blastRadius: MINE_BLAST_RADIUS,
          damage: MINE_DAMAGE,
          armTimer: MINE_ARM_SEC,
          age: 0,
        });
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'reload': {
        this.triggerReload(p);
        break;
      }
      case 'selectWeapon': {
        if (!VALID_WEAPON_IDS.has(action.weaponId)) return;
        const idx = p.ownedWeapons.findIndex((w) => w.id === action.weaponId);
        if (idx !== -1 && idx !== p.activeWeaponIndex) {
          p.activeWeaponIndex = idx;
          p.reloadTimeLeft = 0;
          p.reloadDuration = 0;
        }
        break;
      }
      case 'cycleWeapon': {
        if (p.ownedWeapons.length <= 1) return;
        const dir = action.dir === -1 ? -1 : 1;
        p.activeWeaponIndex = (p.activeWeaponIndex + dir + p.ownedWeapons.length) % p.ownedWeapons.length;
        p.reloadTimeLeft = 0;
        p.reloadDuration = 0;
        break;
      }
      case 'buyWeapon': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (!VALID_WEAPON_IDS.has(action.weaponId)) return;
        const existingIdx = p.ownedWeapons.findIndex((w) => w.id === action.weaponId);
        if (existingIdx !== -1) {
          p.activeWeaponIndex = existingIdx;
          p.reloadTimeLeft = 0;
          return;
        }
        const def = WEAPON_DEFS[action.weaponId];
        if (p.money < def.price) return;
        p.money -= def.price;
        const shared = p.ownedWeapons.find((w) => WEAPON_DEFS[w.id].ammoType === def.ammoType);
        const stashed = p.pendingAmmoStash[def.ammoType] || 0;
        p.pendingAmmoStash[def.ammoType] = 0;
        const initialRes = shared ? shared.reserveAmmo + def.initialReserve + stashed : def.initialReserve + stashed;
        if (shared) {
          for (const w of p.ownedWeapons) {
            if (WEAPON_DEFS[w.id].ammoType === def.ammoType) w.reserveAmmo = initialRes;
          }
        }
        p.ownedWeapons.push({
          id: action.weaponId,
          magCurrent: def.magSize,
          reserveAmmo: initialRes,
          damageLevel: 1,
          fireRateLevel: 1,
          magLevel: 1,
          reloadLevel: 1,
        });
        p.activeWeaponIndex = p.ownedWeapons.length - 1;
        p.reloadTimeLeft = 0;
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'buyWeaponUpgrade': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (!VALID_WEAPON_IDS.has(action.weaponId) || !VALID_WEAPON_UPGRADE_STATS.has(action.stat)) return;
        const w = p.ownedWeapons.find((item) => item.id === action.weaponId);
        if (!w) return;
        const cur =
          action.stat === 'damage'
            ? w.damageLevel
            : action.stat === 'fireRate'
            ? w.fireRateLevel
            : action.stat === 'mag'
            ? w.magLevel
            : w.reloadLevel;
        if (cur >= MAX_WEAPON_UPGRADE_LEVEL) return;
        const cost = getWeaponUpgradeCost(action.weaponId, cur);
        if (p.money < cost) return;
        p.money -= cost;
        if (action.stat === 'damage') w.damageLevel += 1;
        else if (action.stat === 'fireRate') w.fireRateLevel += 1;
        else if (action.stat === 'mag') {
          const prevMax = getUpgradedMagSize(w.id, w.magLevel);
          w.magLevel += 1;
          const nextMax = getUpgradedMagSize(w.id, w.magLevel);
          w.magCurrent = Math.min(nextMax, w.magCurrent + Math.max(0, nextMax - prevMax));
        } else {
          w.reloadLevel += 1;
        }
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'buyAmmo': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        const pack = SHOP_AMMO_PACKS.find((item) => item.id === action.packId);
        if (!pack || p.money < pack.price) return;
        p.money -= pack.price;
        this.addAmmoToPlayer(p, pack.ammoType, pack.amount);
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'buyMedkit': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (p.money < MEDKIT_PRICE || p.hp >= p.maxHp) return;
        p.money -= MEDKIT_PRICE;
        p.hp = Math.min(p.maxHp, p.hp + MEDKIT_HEAL);
        sendJson(p.socket, { type: 'sfx', sound: 'pickupHp' });
        break;
      }
      case 'buyArmorTier': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        const tier = ARMOR_TIERS.find((t) => t.tier === action.tier);
        if (!tier || p.armorTier >= tier.tier || p.money < tier.price) return;
        p.money -= tier.price;
        p.armorTier = tier.tier;
        p.maxArmor = tier.maxArmor;
        p.armor = tier.maxArmor;
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'repairArmor': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (p.armorTier === 0 || p.armor >= p.maxArmor || p.money < ARMOR_REPAIR_PRICE) return;
        p.money -= ARMOR_REPAIR_PRICE;
        p.armor = p.maxArmor;
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'buyGrenades': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (p.money < GRENADE_PACK_PRICE || p.grenades >= p.maxGrenades) return;
        p.money -= GRENADE_PACK_PRICE;
        p.grenades = Math.min(p.maxGrenades, p.grenades + GRENADE_PACK_COUNT);
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'buyTurret': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (p.money < TURRET_PRICE || p.turrets >= p.maxTurrets) return;
        p.money -= TURRET_PRICE;
        p.turrets = Math.min(p.maxTurrets, p.turrets + 1);
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'buyMinePack': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (p.money < MINE_PRICE || p.mines >= p.maxMines) return;
        p.money -= MINE_PRICE;
        p.mines = Math.min(p.maxMines, p.mines + MINE_PACK_COUNT);
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'buyHenchman': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        const owned = this.henchmen.filter((h) => h.ownerId === p.id);
        if (owned.length >= MAX_HENCHMEN) return;
        const cost = getHenchmanRecruitCost(owned.length);
        if (p.money < cost) return;
        const used = new Set(owned.map((h) => h.slotIndex));
        let slotIndex = 0;
        for (let s = 0; s < MAX_HENCHMEN; s++) {
          if (!used.has(s)) {
            slotIndex = s;
            break;
          }
        }
        const off = this.getHenchmanOffset(slotIndex);
        const maxHp = getHenchmanMaxHp(p.henchmanHpLv);
        this.henchmen.push({
          id: this.nextEntityId++,
          ownerId: p.id,
          slotIndex,
          x: p.x + off.x,
          y: p.y + off.y,
          angle: p.angle,
          radius: HENCHMAN_RADIUS,
          hp: maxHp,
          maxHp,
          fireCooldown: 0.25,
          hitFlash: 0,
          muzzleFlash: 0,
          walkPhase: 0,
        });
        p.money -= cost;
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        sendJson(p.socket, { type: 'toast', label: `CAPANGA C${slotIndex + 1} RECRUTADO!`, color: '#38BDF8' });
        break;
      }
      case 'upgradeHenchman': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (!VALID_HENCHMAN_STATS.has(action.stat)) return;
        const cur =
          action.stat === 'damage'
            ? p.henchmanDamageLv
            : action.stat === 'fireRate'
            ? p.henchmanFireRateLv
            : action.stat === 'hp'
            ? p.henchmanHpLv
            : p.henchmanRangeLv;
        if (cur >= HENCHMAN_MAX_UPGRADE_LEVEL) return;
        const cost = getHenchmanUpgradeCost(cur);
        if (p.money < cost) return;
        p.money -= cost;
        if (action.stat === 'damage') p.henchmanDamageLv += 1;
        else if (action.stat === 'fireRate') p.henchmanFireRateLv += 1;
        else if (action.stat === 'hp') {
          p.henchmanHpLv += 1;
          const nextMax = getHenchmanMaxHp(p.henchmanHpLv);
          for (const h of this.henchmen) {
            if (h.ownerId === p.id) {
              const delta = nextMax - h.maxHp;
              h.maxHp = nextMax;
              h.hp = Math.min(nextMax, h.hp + Math.max(0, delta));
            }
          }
        } else {
          p.henchmanRangeLv += 1;
        }
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'healHenchmen': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        const owned = this.henchmen.filter((h) => h.ownerId === p.id);
        if (!owned.some((h) => h.hp < h.maxHp) || p.money < HENCHMAN_HEAL_PRICE) return;
        p.money -= HENCHMAN_HEAL_PRICE;
        for (const h of owned) h.hp = h.maxHp;
        sendJson(p.socket, { type: 'sfx', sound: 'pickupHp' });
        break;
      }
      case 'upgradeJump': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (p.jumpLevel >= MAX_JUMP_LEVEL) return;
        const cost = JUMP_UPGRADE_COSTS[p.jumpLevel];
        if (p.money < cost) return;
        p.money -= cost;
        p.jumpLevel += 1;
        p.jumpMaxCooldown = JUMP_COOLDOWNS[p.jumpLevel - 1];
        p.jumpCooldown = Math.min(p.jumpCooldown, p.jumpMaxCooldown);
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
      case 'upgradeEmp': {
        if (this.mapTheme === 'city' && !isNearPrisonVendor(p.x, p.y, this.mapTheme, 40)) return;
        if (p.empLevel >= MAX_UPGRADE_LEVEL) return;
        const cost = EMP_UPGRADE_COSTS[p.empLevel];
        if (p.money < cost) return;
        p.money -= cost;
        p.empLevel += 1;
        p.empMaxCooldown = EMP_COOLDOWNS[p.empLevel - 1];
        p.empCooldown = Math.min(p.empCooldown, p.empMaxCooldown);
        sendJson(p.socket, { type: 'sfx', sound: 'purchase' });
        break;
      }
    }
  }

  private getHenchmanOffset(slotIndex: number): { x: number; y: number } {
    const offsets = [
      { x: -58, y: 38 },
      { x: 58, y: 38 },
      { x: -64, y: -48 },
      { x: 64, y: -48 },
    ];
    return offsets[slotIndex % offsets.length];
  }

  private triggerReload(p: ServerPlayer): void {
    if (p.downed || p.reloadTimeLeft > 0) return;
    const w = p.ownedWeapons[p.activeWeaponIndex];
    const maxMag = getUpgradedMagSize(w.id, w.magLevel);
    if (w.magCurrent >= maxMag || w.reserveAmmo <= 0) return;
    const dur = getUpgradedReloadMs(w.id, w.reloadLevel) / 1000;
    p.reloadDuration = dur;
    p.reloadTimeLeft = dur;
    sendJson(p.socket, { type: 'sfx', sound: 'reload' });
  }

  private addAmmoToPlayer(p: ServerPlayer, ammoType: AmmoType, amount: number): void {
    let matched = false;
    for (const w of p.ownedWeapons) {
      if (WEAPON_DEFS[w.id].ammoType === ammoType) {
        w.reserveAmmo += amount;
        matched = true;
      }
    }
    if (!matched) {
      p.pendingAmmoStash[ammoType] = (p.pendingAmmoStash[ammoType] || 0) + amount;
    }
  }

  private broadcastToast(label: string, color: string): void {
    for (const p of this.players.values()) {
      sendJson(p.socket, { type: 'toast', label, color });
    }
  }

  private broadcastSfx(sound: MpSoundEvent, weaponId?: WeaponId): void {
    for (const p of this.players.values()) {
      sendJson(p.socket, { type: 'sfx', sound, weaponId });
    }
  }

  public tick(dt: number): void {
    if (this.players.size === 0 || this.gameOver) return;
    this.elapsed += dt;

    this.updatePlayers(dt);
    this.updateWaveSpawner(dt);
    this.updateAirdrop(dt);
    this.updateBarrels(dt);
    this.updateTurrets(dt);
    this.updateHenchmen(dt);
    this.updateMines(dt);
    this.updateProjectiles(dt);
    this.updateGrenades(dt);
    this.updateZombies(dt);
    this.updateLoot(dt);
    this.updateFx(dt);

    // Total wipe never ends or resets the room: downed players stay on the same wave/level
    // and automatically revive when their respawnTimer reaches 0.
    this.snapshotAccum += dt;
    if (this.snapshotAccum >= 0.05) {
      this.snapshotAccum = 0;
      for (const p of this.players.values()) {
        this.sendSnapshot(p);
      }
    }
  }

  private updatePlayers(dt: number): void {
    const list = [...this.players.values()];
    for (const p of list) {
      p.stats.survivalSeconds += dt;
      p.stats.wavesSurvived = this.wave;
      p.hurtFlash = Math.max(0, p.hurtFlash - dt);
      p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
      p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      p.jumpCooldown = Math.max(0, p.jumpCooldown - dt);
      p.empCooldown = Math.max(0, p.empCooldown - dt);
      p.invulnTime = Math.max(0, p.invulnTime - dt);

      if (p.comboTimer > 0) {
        p.comboTimer -= dt;
        if (p.comboTimer <= 0) {
          p.comboTimer = 0;
          p.comboCount = 0;
          p.comboMultiplier = 1;
        }
      }

      if (p.downed) {
        // Faster revive when an alive teammate stands close
        const helper = list.find((other) => other.id !== p.id && !other.downed && Math.hypot(other.x - p.x, other.y - p.y) <= 72);
        if (helper) {
          p.reviveProgress = Math.min(1, p.reviveProgress + dt / 2.2);
          if (p.reviveProgress >= 1) {
            this.revivePlayer(p, helper);
          }
        } else {
          p.reviveProgress = Math.max(0, p.reviveProgress - dt * 0.25);
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            this.revivePlayer(p, null);
          }
        }
        p.justPressedFire = false;
        continue;
      }

      // Reload completion
      if (p.reloadTimeLeft > 0) {
        p.reloadTimeLeft -= dt;
        if (p.reloadTimeLeft <= 0) {
          p.reloadTimeLeft = 0;
          const w = p.ownedWeapons[p.activeWeaponIndex];
          const maxMag = getUpgradedMagSize(w.id, w.magLevel);
          const take = Math.min(maxMag - w.magCurrent, w.reserveAmmo);
          w.magCurrent += take;
          w.reserveAmmo -= take;
          const at = WEAPON_DEFS[w.id].ammoType;
          for (const other of p.ownedWeapons) {
            if (other !== w && WEAPON_DEFS[other.id].ammoType === at) other.reserveAmmo = w.reserveAmmo;
          }
        }
      }

      // Movement / dash (slightly faster inside the giant Prison Safezone only)
      const inPrisonMove = isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -4);
      const effectiveSpeed = inPrisonMove ? PLAYER_SPEED * PRISON_SPEED_MULT : PLAYER_SPEED;
      if (p.dashTimeLeft > 0) {
        p.dashTimeLeft = Math.max(0, p.dashTimeLeft - dt);
        const idx = Math.min(JUMP_SPEED_MULT.length - 1, p.jumpLevel - 1);
        const spd = effectiveSpeed * JUMP_SPEED_MULT[idx];
        p.x += p.dashDirX * spd * dt;
        p.y += p.dashDirY * spd * dt;
      } else {
        p.x += p.moveX * effectiveSpeed * dt;
        p.y += p.moveY * effectiveSpeed * dt;
      }

      // Obstacle collisions
      const obsList = this.getObstaclesNear(p.x, p.y, 120);
      for (const o of obsList) {
        const res = resolveCircleRect(p.x, p.y, p.radius, o);
        if (res.hit) {
          p.x = res.x;
          p.y = res.y;
        }
      }

      // Guaranteed solid Prison Safezone perimeter wall & watchtower collision
      const prisonObs = getPrisonObstacles(this.mapTheme);
      for (const po of prisonObs) {
        const res = resolveCircleRect(p.x, p.y, p.radius, po);
        if (res.hit) {
          p.x = res.x;
          p.y = res.y;
        }
      }
      if (this.mapTheme !== 'classic') {
        const cRes = resolveCircleRect(p.x, p.y, p.radius, PRISON_VENDOR.counter);
        if (cRes.hit) {
          p.x = cRes.x;
          p.y = cRes.y;
        }
      }

      // Prison Safezone entry toast notification (city map only)
      const inPrison = isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -8);
      const wasInPrison = this.playerInPrison.get(p.id) ?? false;
      if (inPrison && !wasInPrison) {
        sendJson(p.socket, {
          type: 'toast',
          label: 'PRISÃO · ZONA SEGURA',
          color: '#34D399',
        });
      }
      this.playerInPrison.set(p.id, inPrison);

      // Barrel collisions
      for (const b of this.barrels) {
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const d = Math.hypot(dx, dy);
        const minD = p.radius + b.radius;
        if (d > 0.001 && d < minD) {
          p.x = b.x + (dx / d) * minD;
          p.y = b.y + (dy / d) * minD;
        }
      }

      // Stream sectors
      const sec = worldToSector(p.x, p.y);
      const secKey = getSectorKey(sec.sx, sec.sy);
      if (secKey !== p.activeSectorKey) {
        p.activeSectorKey = secKey;
        this.ensureSurroundingSectors(sec.sx, sec.sy);
        const kind = this.sectors.get(secKey)?.kind ?? 'normal';
        if (kind !== 'normal') {
          const meta = SECTOR_KIND_META[kind];
          sendJson(p.socket, {
            type: 'toast',
            label: `${formatSectorCoord(sec.sx, sec.sy).toUpperCase()} · ${meta.badge}`,
            color: meta.color,
          });
        }
      }

      // Firing
      const w = p.ownedWeapons[p.activeWeaponIndex];
      const def = WEAPON_DEFS[w.id];
      const wantsFire = def.fireMode === 'auto' ? p.firing : p.justPressedFire || p.firing;
      if (wantsFire && p.fireCooldown <= 0 && p.reloadTimeLeft <= 0) {
        if (isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -2)) {
          const last = this.lastSafeFireWarn.get(p.id) ?? -10;
          if (this.elapsed - last > 1.2) {
            this.lastSafeFireWarn.set(p.id, this.elapsed);
            sendJson(p.socket, { type: 'toast', label: 'ZONA SEGURA · ARMA TRAVADA', color: '#34D399' });
          }
          p.fireCooldown = 0.2;
        } else if (w.magCurrent > 0) {
          this.firePlayerWeapon(p);
        } else if (w.reserveAmmo > 0) {
          this.triggerReload(p);
        } else if (p.justPressedFire) {
          sendJson(p.socket, { type: 'sfx', sound: 'empty' });
          p.fireCooldown = 0.25;
        }
      }
      p.justPressedFire = false;
    }
  }

  private revivePlayer(p: ServerPlayer, helper: ServerPlayer | null): void {
    const anyOtherAlive = [...this.players.values()].some((other) => other.id !== p.id && !other.downed);
    if (!helper && anyOtherAlive) {
      const pos = this.findFreeSpawnPos();
      p.x = pos.x;
      p.y = pos.y;
    }
    p.downed = false;
    p.respawnTimer = 0;
    p.reviveProgress = 0;
    p.hp = p.maxHp;
    p.invulnTime = 2.5;
    this.broadcastToast(
      helper ? `${helper.name} reviveu ${p.name}!` : `${p.name} voltou à luta!`,
      '#4ADE80'
    );
  }

  private firePlayerWeapon(p: ServerPlayer): void {
    if (isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -2)) return;
    const w = p.ownedWeapons[p.activeWeaponIndex];
    const def = WEAPON_DEFS[w.id];
    const dmg = getUpgradedDamage(w.id, w.damageLevel);
    const fireRateMs = getUpgradedFireRateMs(w.id, w.fireRateLevel);

    w.magCurrent -= 1;
    p.fireCooldown = fireRateMs / 1000;
    p.muzzleFlash = 0.055;
    p.stats.shotsFired += 1;

    const groupId = this.nextShotGroupId++;
    const muzzleDist = p.radius + 16;
    const mx = p.x + Math.cos(p.angle) * muzzleDist;
    const my = p.y + Math.sin(p.angle) * muzzleDist;
    const color =
      def.id === 'plasma'
        ? '#22D3EE'
        : def.id === 'sniper'
        ? '#FEF08A'
        : def.ammoType === '12G'
        ? '#FCA5A5'
        : def.ammoType === '7.62'
        ? '#FDE047'
        : '#BAE6FD';

    for (let i = 0; i < def.pellets; i++) {
      const ang = p.angle + (Math.random() - 0.5) * def.spreadRad;
      const life = def.range / def.projectileSpeed;
      this.projectiles.push({
        id: this.nextEntityId++,
        ownerId: p.id,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx: Math.cos(ang) * def.projectileSpeed,
        vy: Math.sin(ang) * def.projectileSpeed,
        damage: dmg,
        life,
        maxLife: life,
        color,
        width: def.id === 'sniper' ? 3.2 : def.id === 'plasma' ? 3.0 : def.ammoType === '7.62' ? 2.6 : 2.1,
        weaponId: def.id,
        shotGroupId: groupId,
      });
    }

    sendJson(p.socket, { type: 'sfx', sound: 'shoot', weaponId: def.id });
    if (w.magCurrent === 0 && w.reserveAmmo > 0) this.triggerReload(p);
  }

  private updateWaveSpawner(dt: number): void {
    const alivePlayers = [...this.players.values()].filter((p) => !p.downed);
    if (alivePlayers.length === 0) return;

    const maxScore = Math.max(...[...this.players.values()].map((p) => p.score), 0);
    const threat = getThreatLevelForScore(maxScore);
    if (threat.level > this.currentThreatLevel) {
      this.currentThreatLevel = threat.level;
      this.broadcastToast(`AMEAÇA NV.${threat.level}: ${threat.archetype.name.toUpperCase()}!`, '#FBBF24');
    }

    if (this.waveSpawned < this.waveTotal) {
      const maxActive = Math.min(48, 22 + this.wave * 3 + alivePlayers.length * 4);
      if (this.zombies.length < maxActive) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          const anchor = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
          const ang = Math.random() * Math.PI * 2;
          const dist = 410 + Math.random() * 190;
          const sx = anchor.x + Math.cos(ang) * dist;
          const sy = anchor.y + Math.sin(ang) * dist;
          const lvl = this.pickZombieLevel(this.currentThreatLevel);
          this.spawnZombieAt(sx, sy, lvl);
          this.waveSpawned += 1;
          const baseInterval = Math.max(0.28, 1.05 - this.wave * 0.06);
          this.spawnTimer = baseInterval / Math.max(1, 0.8 + alivePlayers.length * 0.25);
        }
      }
    } else if (this.zombies.length === 0) {
      this.waveCooldown += dt;
      if (this.waveCooldown >= 2.1) {
        this.waveCooldown = 0;
        this.wave += 1;
        this.waveTotal = Math.round(25 + (this.wave - 1) * 10 + this.players.size * 5);
        this.waveSpawned = 0;
        this.waveKilled = 0;
        for (const p of this.players.values()) {
          p.money += 60 + this.wave * 15;
          sendJson(p.socket, { type: 'waveStart', wave: this.wave });
          sendJson(p.socket, { type: 'sfx', sound: 'waveStart' });
        }
        // Guarantee a Wave Boss every 5th wave!
        if (this.wave % 5 === 0 && alivePlayers.length > 0) {
          const anchor = alivePlayers[0];
          const ang = Math.random() * Math.PI * 2;
          const bossNames = ['TITÃ COLOSSAL', 'TIRANO ALFA', 'COLOSSO SOMBRIO', 'SENHOR DA HORDA'];
          const bossName = bossNames[Math.floor((this.wave / 5 - 1) % bossNames.length)];
          this.spawnZombieAt(anchor.x + Math.cos(ang) * 420, anchor.y + Math.sin(ang) * 420, 8, bossName);
          this.waveSpawned = Math.min(this.waveTotal, this.waveSpawned + 1);
          this.broadcastToast(`CHEFE: ${bossName} CHEGOU!`, '#F87171');
        }
      }
    }
  }

  private pickZombieLevel(maxLevel: number): number {
    const r = Math.random();
    if (maxLevel <= 1) return 1;
    if (r < 0.42) return maxLevel;
    if (r < 0.72) return Math.max(1, maxLevel - 1);
    return Math.max(1, 1 + Math.floor(Math.random() * maxLevel));
  }

  private spawnZombieAt(x: number, y: number, level: number, bossName?: string): void {
    const arch = ZOMBIE_ARCHETYPES[Math.min(ZOMBIE_ARCHETYPES.length - 1, Math.max(0, level - 1))];
    const isBoss = Boolean(arch.isBoss || bossName);
    const radius = isBoss ? Math.max(arch.radius, 28) : arch.radius;
    const safePos = pushOutOfPrisonSafezone(x, y, radius + 24, this.mapTheme);
    const scale = 1 + (this.wave - 1) * 0.07;
    const hp = Math.round(arch.hp * scale * (bossName ? 1.35 : 1));
    this.zombies.push({
      id: this.nextEntityId++,
      x: safePos.x,
      y: safePos.y,
      angle: 0,
      radius,
      hp,
      maxHp: hp,
      speed: arch.speed,
      damage: Math.round(arch.damage * (1 + (this.wave - 1) * 0.04)),
      level: arch.level,
      attackCooldown: 0.4,
      hitFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      kbX: 0,
      kbY: 0,
      armorRatio: arch.armorRatio ?? 0,
      scoreReward: isBoss ? Math.max(arch.scoreReward, 500) : arch.scoreReward,
      moneyReward: isBoss ? Math.max(arch.moneyReward, 180) : arch.moneyReward,
      toxicOnDeath: Boolean(arch.toxicOnDeath),
      explosive: Boolean(arch.explosive),
      isBoss,
      bossName: isBoss ? bossName ?? arch.name.toUpperCase() : undefined,
    });
  }

  private updateAirdrop(dt: number): void {
    const alive = [...this.players.values()].filter((p) => !p.downed);
    if (!this.airdrop) {
      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0 && alive.length > 0) {
        const outsideAlive = alive.filter((pl) => !isInsidePrisonSafezone(pl.x, pl.y, this.mapTheme, 0));
        const anchorPool = outsideAlive.length > 0 ? outsideAlive : alive;
        const anchor = anchorPool[Math.floor(Math.random() * anchorPool.length)];
        const pr = PRISON_SAFEZONE;
        let ax = anchor.x + 260;
        let ay = anchor.y - 160;
        let found = false;
        for (let attempt = 0; attempt < 40; attempt++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 240 + Math.random() * 180;
          const cx = anchor.x + Math.cos(ang) * dist;
          const cy = anchor.y + Math.sin(ang) * dist;
          if (isInsidePrisonSafezone(cx, cy, this.mapTheme, 64)) continue;
          const blocked =
            this.getObstaclesNear(cx, cy, 80).some((o) => circleIntersectsRect(cx, cy, 42, o)) ||
            this.barrels.some((b) => Math.hypot(b.x - cx, b.y - cy) < 50);
          if (!blocked) {
            ax = cx;
            ay = cy;
            found = true;
            break;
          }
        }
        if (!found && isInsidePrisonSafezone(ax, ay, this.mapTheme, 64)) {
          const gateOptions = [
            { x: pr.x - 170, y: 0 },
            { x: pr.cx, y: pr.y + pr.h + 170 },
          ];
          const chosen =
            gateOptions.find((g) => !this.getObstaclesNear(g.x, g.y, 80).some((o) => circleIntersectsRect(g.x, g.y, 42, o))) ||
            gateOptions[0];
          ax = chosen.x;
          ay = chosen.y;
        }
        this.airdrop = {
          id: this.nextEntityId++,
          x: ax,
          y: ay,
          fallTimer: AIRDROP_FALL_SEC,
          fallDuration: AIRDROP_FALL_SEC,
          life: AIRDROP_DURATION_SEC,
          maxLife: AIRDROP_DURATION_SEC,
          opened: false,
        };
        this.broadcastToast('SUPRIMENTO AÉREO A CAMINHO!', '#FBBF24');
      }
      return;
    }

    if (this.airdrop.fallTimer > 0) {
      this.airdrop.fallTimer = Math.max(0, this.airdrop.fallTimer - dt);
      return;
    }

    this.airdrop.life -= dt;
    if (this.airdrop.life <= 0) {
      this.airdrop = null;
      this.airdropTimer = AIRDROP_INTERVAL_SEC;
      return;
    }

    for (const p of alive) {
      if (Math.hypot(p.x - this.airdrop.x, p.y - this.airdrop.y) <= 46) {
        p.money += 180;
        p.grenades = Math.min(p.maxGrenades, p.grenades + 1);
        p.turrets = Math.min(p.maxTurrets, p.turrets + 1);
        p.hp = Math.min(p.maxHp, p.hp + 45);
        this.addAmmoToPlayer(p, '9mm', 40);
        this.addAmmoToPlayer(p, '12G', 14);
        this.addAmmoToPlayer(p, '7.62', 30);
        p.stats.itemsCollected += 1;
        this.broadcastToast(`${p.name} abriu o AIRDROP (+$180)!`, '#FBBF24');
        sendJson(p.socket, { type: 'sfx', sound: 'pickupHp' });
        this.airdrop = null;
        this.airdropTimer = AIRDROP_INTERVAL_SEC;
        break;
      }
    }
  }

  private updateBarrels(dt: number): void {
    const keep: ExplosiveBarrel[] = [];
    const toExplode: ExplosiveBarrel[] = [];
    for (const b of this.barrels) {
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.fuseTimer > 0) {
        b.fuseTimer -= dt;
        if (b.fuseTimer <= 0) {
          toExplode.push(b);
          continue;
        }
      }
      keep.push(b);
    }
    this.barrels = keep;
    for (const b of toExplode) {
      this.triggerExplosion(b.x, b.y, BARREL_BLAST_RADIUS, BARREL_DAMAGE, 'barrel');
    }
  }

  private findNearestZombie(ox: number, oy: number, range: number): Zombie | null {
    let best: Zombie | null = null;
    let bestD = range;
    for (const z of this.zombies) {
      const d = Math.hypot(z.x - ox, z.y - oy);
      if (d <= bestD) {
        bestD = d;
        best = z;
      }
    }
    return best;
  }

  private updateTurrets(dt: number): void {
    const keep: ServerTurret[] = [];
    for (const t of this.turrets) {
      t.life -= dt;
      if (t.life <= 0) continue;
      t.fireCooldown = Math.max(0, t.fireCooldown - dt);
      t.muzzleFlash = Math.max(0, t.muzzleFlash - dt);
      const target = this.findNearestZombie(t.x, t.y, t.range);
      if (target) {
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.fireCooldown <= 0) {
          t.fireCooldown = t.fireRateSec;
          t.muzzleFlash = 0.06;
          const mx = t.x + Math.cos(t.angle) * 18;
          const my = t.y + Math.sin(t.angle) * 18;
          this.projectiles.push({
            id: this.nextEntityId++,
            ownerId: t.ownerId,
            x: mx,
            y: my,
            prevX: mx,
            prevY: my,
            vx: Math.cos(t.angle) * 960,
            vy: Math.sin(t.angle) * 960,
            damage: t.damage,
            life: 0.36,
            maxLife: 0.36,
            color: '#22D3EE',
            width: 2.2,
            weaponId: 'smg',
            shotGroupId: -1,
          });
        }
      }
      keep.push(t);
    }
    this.turrets = keep;
  }

  private updateHenchmen(dt: number): void {
    for (const h of this.henchmen) {
      const owner = this.players.get(h.ownerId);
      if (!owner) continue;
      h.fireCooldown = Math.max(0, h.fireCooldown - dt);
      h.hitFlash = Math.max(0, h.hitFlash - dt);
      h.muzzleFlash = Math.max(0, h.muzzleFlash - dt);

      const off = this.getHenchmanOffset(h.slotIndex);
      const gx = owner.x + off.x;
      const gy = owner.y + off.y;
      const dx = gx - h.x;
      const dy = gy - h.y;
      const dist = Math.hypot(dx, dy);

      if (Math.hypot(owner.x - h.x, owner.y - h.y) > 560) {
        h.x = gx;
        h.y = gy;
      } else if (dist > 6) {
        const mult = dist > 190 ? 1.45 : dist < 24 ? 0.65 : 1;
        const step = Math.min(dist, HENCHMAN_FOLLOW_SPEED * mult * dt);
        h.x += (dx / dist) * step;
        h.y += (dy / dist) * step;
        h.walkPhase += step * 0.16;
      }

      const range = getHenchmanRange(owner.henchmanRangeLv);
      const dmg = getHenchmanDamage(owner.henchmanDamageLv);
      const fr = getHenchmanFireRateSec(owner.henchmanFireRateLv);
      const target = this.findNearestZombie(h.x, h.y, range);
      if (target) {
        h.angle = Math.atan2(target.y - h.y, target.x - h.x);
        if (h.fireCooldown <= 0) {
          h.fireCooldown = fr;
          h.muzzleFlash = 0.06;
          const mx = h.x + Math.cos(h.angle) * 18;
          const my = h.y + Math.sin(h.angle) * 18;
          this.projectiles.push({
            id: this.nextEntityId++,
            ownerId: owner.id,
            x: mx,
            y: my,
            prevX: mx,
            prevY: my,
            vx: Math.cos(h.angle) * 980,
            vy: Math.sin(h.angle) * 980,
            damage: dmg,
            life: 0.42,
            maxLife: 0.42,
            color: '#38BDF8',
            width: 2.2,
            weaponId: 'smg',
            shotGroupId: -1,
          });
        }
      } else if (dist > 14) {
        h.angle = Math.atan2(dy, dx);
      } else {
        h.angle = owner.angle;
      }
    }
  }

  private updateMines(dt: number): void {
    const keep: ServerMine[] = [];
    for (const m of this.mines) {
      m.age += dt;
      if (m.armTimer > 0) {
        m.armTimer = Math.max(0, m.armTimer - dt);
        keep.push(m);
        continue;
      }
      if (this.zombies.some((z) => Math.hypot(z.x - m.x, z.y - m.y) <= m.triggerRadius + z.radius * 0.5)) {
        this.triggerExplosion(m.x, m.y, m.blastRadius, m.damage, 'grenade', m.ownerId);
        continue;
      }
      keep.push(m);
    }
    this.mines = keep;
  }

  private updateProjectiles(dt: number): void {
    const keep: ServerProjectile[] = [];
    for (const pr of this.projectiles) {
      pr.prevX = pr.x;
      pr.prevY = pr.y;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0) continue;

      let hit = false;
      const obsList = this.getObstaclesNear(pr.x, pr.y, 60);
      for (const o of obsList) {
        if (pr.x >= o.x && pr.x <= o.x + o.w && pr.y >= o.y && pr.y <= o.y + o.h) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        const prisonObs = getPrisonObstacles(this.mapTheme);
        for (const o of prisonObs) {
          if (pr.x >= o.x && pr.x <= o.x + o.w && pr.y >= o.y && pr.y <= o.y + o.h) {
            hit = true;
            break;
          }
        }
      }
      if (hit) continue;

      for (const b of this.barrels) {
        if (segmentCircleIntersect(pr.prevX, pr.prevY, pr.x, pr.y, b.x, b.y, b.radius + 3)) {
          b.hp -= pr.damage;
          b.hitFlash = 0.08;
          if (b.hp <= 0 && b.fuseTimer <= 0) b.fuseTimer = 0.04;
          hit = true;
          break;
        }
      }
      if (hit) continue;

      for (const z of this.zombies) {
        if (segmentCircleIntersect(pr.prevX, pr.prevY, pr.x, pr.y, z.x, z.y, z.radius + 3)) {
          const owner = this.players.get(pr.ownerId);
          if (owner && pr.shotGroupId !== -1 && !owner.hitShotGroups.has(pr.shotGroupId)) {
            owner.hitShotGroups.add(pr.shotGroupId);
            owner.stats.shotsHit += 1;
          }
          const spd = Math.hypot(pr.vx, pr.vy) || 1;
          const kb = WEAPON_KNOCKBACK[pr.weaponId] || 100;
          const armorBypass = pr.weaponId === 'plasma';
          this.damageZombie(z, pr.damage, (pr.vx / spd) * kb, (pr.vy / spd) * kb, pr.ownerId, armorBypass);
          hit = true;
          break;
        }
      }
      if (!hit) keep.push(pr);
    }
    this.projectiles = keep;
  }

  private damageZombie(
    z: Zombie,
    rawDmg: number,
    kbX: number,
    kbY: number,
    killerId?: string,
    ignoreArmor = false
  ): void {
    const mult = !ignoreArmor && z.armorRatio > 0 ? 1 - z.armorRatio * 0.55 : 1;
    z.hp -= rawDmg * mult;
    z.hitFlash = 0.09;
    const kbResist = z.isBoss ? 0.18 : 1;
    z.kbX += kbX * kbResist;
    z.kbY += kbY * kbResist;
    if (z.hp <= 0) {
      this.killZombie(z, killerId);
    }
  }

  private killZombie(z: Zombie, killerId?: string): void {
    const idx = this.zombies.indexOf(z);
    if (idx === -1) return;
    this.zombies.splice(idx, 1);
    this.waveKilled += 1;

    const killer = killerId ? this.players.get(killerId) : undefined;
    if (killer) {
      killer.comboCount += 1;
      killer.comboTimer = killer.comboMaxTimer;
      killer.comboMultiplier = Math.min(COMBO_MAX_MULTIPLIER, 1 + Math.floor(killer.comboCount / 4));
      killer.kills += 1;
      killer.stats.zombiesKilled += 1;
      killer.score += z.scoreReward * killer.comboMultiplier;
      killer.money += z.moneyReward * killer.comboMultiplier;
      killer.stats.totalScore = killer.score;
      sendJson(killer.socket, { type: 'sfx', sound: 'zombieKill' });
    }

    if (z.explosive) {
      this.triggerExplosion(z.x, z.y, 118, 130, 'volatile');
    }
    if (z.toxicOnDeath) {
      this.toxicClouds.push({
        id: this.nextEntityId++,
        x: z.x,
        y: z.y,
        radius: 78,
        elapsed: 0,
        duration: 4.5,
        tickCooldown: 0.4,
      });
    }

    if (Math.random() < 0.24) {
      const r = Math.random();
      const kind: LootKind = r < 0.28 ? 'hp' : r < 0.62 ? '9mm' : r < 0.82 ? '12G' : '7.62';
      if (kind === 'hp' || !isInsidePrisonSafezone(z.x, z.y, this.mapTheme, 12)) {
        this.loot.push(this.createLootItem(z.x, z.y, kind, LOOT_META[kind].amount));
      }
    }
  }

  private updateGrenades(dt: number): void {
    const keep: Grenade[] = [];
    for (const g of this.grenades) {
      g.elapsed += dt;
      const p = Math.min(1, g.elapsed / g.duration);
      g.x = g.startX + (g.targetX - g.startX) * p;
      g.y = g.startY + (g.targetY - g.startY) * p;
      g.z = Math.sin(p * Math.PI) * 58;
      if (p >= 1) {
        this.triggerExplosion(g.targetX, g.targetY, g.blastRadius, g.damage, 'grenade');
        continue;
      }
      keep.push(g);
    }
    this.grenades = keep;
  }

  private triggerExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    kind: 'grenade' | 'volatile' | 'barrel',
    ownerId?: string
  ): void {
    this.explosions.push({
      id: this.nextEntityId++,
      x,
      y,
      radius,
      elapsed: 0,
      duration: 0.42,
      kind: kind === 'grenade' ? 'grenade' : 'volatile',
    });
    this.broadcastSfx('explosion');

    // Chain-detonate nearby barrels
    for (const b of this.barrels) {
      if (b.fuseTimer <= 0 && Math.hypot(b.x - x, b.y - y) <= radius * 0.98) {
        b.fuseTimer = BARREL_CHAIN_FUSE_SEC;
      }
    }

    const targets = [...this.zombies];
    for (const z of targets) {
      const dx = z.x - x;
      const dy = z.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= radius + z.radius) {
        const falloff = 1 - Math.min(0.55, d / (radius * 1.45));
        const inv = d > 0.1 ? 1 / d : 0;
        this.damageZombie(z, damage * falloff, dx * inv * 320 * falloff, dy * inv * 320 * falloff, ownerId, true);
      }
    }

    if (kind === 'volatile' || kind === 'barrel') {
      for (const p of this.players.values()) {
        if (!p.downed && Math.hypot(p.x - x, p.y - y) <= radius * 0.72) {
          this.damagePlayer(p, kind === 'barrel' ? 22 : 26);
        }
      }
    }
  }

  private updateZombies(dt: number): void {
    const alivePlayers = [...this.players.values()].filter((p) => !p.downed);
    const len = this.zombies.length;

    for (let i = 0; i < len; i++) {
      const z = this.zombies[i];
      if (!z) continue;
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      z.slowTimer = Math.max(0, z.slowTimer - dt);
      z.stunTimer = Math.max(0, z.stunTimer - dt);

      if (Math.abs(z.kbX) > 1 || Math.abs(z.kbY) > 1) {
        z.x += z.kbX * dt;
        z.y += z.kbY * dt;
        const damp = Math.exp(-11 * dt);
        z.kbX *= damp;
        z.kbY *= damp;
      }

      // Find nearest alive player or henchman (prefer targets outside the Prison Safezone)
      let targetPlayer: ServerPlayer | null = null;
      let targetHench: ServerHenchman | null = null;
      let bestDist = Infinity;
      let tx = z.x;
      let ty = z.y;
      let tr = 15;

      const outsideAlive = alivePlayers.filter((p) => !isInsidePrisonSafezone(p.x, p.y, this.mapTheme, 0));
      const candidatePlayers = outsideAlive.length > 0 ? outsideAlive : alivePlayers;

      for (const p of candidatePlayers) {
        const d = Math.hypot(p.x - z.x, p.y - z.y);
        if (d < bestDist) {
          bestDist = d;
          targetPlayer = p;
          targetHench = null;
          tx = p.x;
          ty = p.y;
          tr = p.radius;
        }
      }
      const outsideHench = this.henchmen.filter((h) => !isInsidePrisonSafezone(h.x, h.y, this.mapTheme, 0));
      for (const h of outsideHench) {
        const d = Math.hypot(h.x - z.x, h.y - z.y);
        if (d < bestDist - 12) {
          bestDist = d;
          targetHench = h;
          targetPlayer = null;
          tx = h.x;
          ty = h.y;
          tr = h.radius;
        }
      }

      if (targetPlayer || targetHench) {
        const dx = tx - z.x;
        const dy = ty - z.y;
        if (bestDist > 0.1) z.angle = Math.atan2(dy, dx);
        if (z.stunTimer <= 0 && bestDist > z.radius + tr - 4) {
          const speedMult = z.slowTimer > 0 ? 0.42 : 1;
          z.x += (dx / Math.max(0.1, bestDist)) * z.speed * speedMult * dt;
          z.y += (dy / Math.max(0.1, bestDist)) * z.speed * speedMult * dt;
          z.walkPhase += dt * z.speed * 0.095 * speedMult;
        }
      }

      // Separation
      for (let j = i + 1; j < len; j++) {
        const other = this.zombies[j];
        if (!other) continue;
        const sx = other.x - z.x;
        const sy = other.y - z.y;
        const sd = Math.hypot(sx, sy);
        const minD = z.radius + other.radius + 4;
        if (sd > 0.001 && sd < minD) {
          const push = (minD - sd) * 0.3;
          const nx = sx / sd;
          const ny = sy / sd;
          z.x -= nx * push;
          z.y -= ny * push;
          other.x += nx * push;
          other.y += ny * push;
        }
      }

      const obsList = this.getObstaclesNear(z.x, z.y, 80);
      for (const o of obsList) {
        const r = resolveCircleRect(z.x, z.y, z.radius, o);
        if (r.hit) {
          z.x = r.x;
          z.y = r.y;
        }
      }

      // Prison Safezone anti-zombie barrier (blocks zombies & bosses even during knockback)
      const prisonPush = pushOutOfPrisonSafezone(z.x, z.y, z.radius, this.mapTheme);
      if (prisonPush.blocked) {
        z.x = prisonPush.x;
        z.y = prisonPush.y;
        z.kbX = 0;
        z.kbY = 0;
      }

      const targetInsideSafezone = isInsidePrisonSafezone(tx, ty, this.mapTheme, 0);
      if (
        !targetInsideSafezone &&
        (targetPlayer || targetHench) &&
        bestDist <= z.radius + tr + 4 &&
        z.attackCooldown <= 0 &&
        z.stunTimer <= 0
      ) {
        if (z.explosive) {
          this.killZombie(z);
          continue;
        }
        if (targetHench) {
          targetHench.hp = Math.max(0, targetHench.hp - z.damage);
          targetHench.hitFlash = 0.14;
          if (targetHench.hp <= 0) {
            this.henchmen = this.henchmen.filter((h) => h.id !== targetHench!.id);
            const owner = this.players.get(targetHench.ownerId);
            if (owner) {
              sendJson(owner.socket, {
                type: 'toast',
                label: `CAPANGA C${targetHench.slotIndex + 1} ABATIDO!`,
                color: '#F87171',
              });
            }
          }
        } else if (targetPlayer) {
          this.damagePlayer(targetPlayer, z.damage);
        }
        z.attackCooldown = 0.72;
      }
    }
  }

  private damagePlayer(p: ServerPlayer, raw: number): void {
    if (p.invulnTime > 0 || p.downed || this.gameOver) return;
    let rem = raw;
    if (p.armor > 0) {
      const abs = Math.min(p.armor, rem);
      p.armor -= abs;
      rem -= abs;
    }
    if (rem > 0) p.hp = Math.max(0, p.hp - rem);
    p.hurtFlash = 0.22;
    p.invulnTime = 0.22;
    p.hurtToken += 1;
    sendJson(p.socket, { type: 'sfx', sound: 'hurt' });

    if (p.hp <= 0) {
      p.downed = true;
      p.respawnTimer = 6.0;
      p.reviveProgress = 0;
      p.firing = false;
      this.broadcastToast(`${p.name} caiu! Aproxime-se para reviver.`, '#F87171');
    }
  }

  private updateLoot(dt: number): void {
    const keep: LootItem[] = [];
    for (const item of this.loot) {
      if (item.kind !== 'hp' && isInsidePrisonSafezone(item.x, item.y, this.mapTheme, 0)) {
        continue;
      }
      item.age += dt;
      let picked = false;
      for (const p of this.players.values()) {
        if (p.downed) continue;
        if (Math.hypot(item.x - p.x, item.y - p.y) <= PICKUP_RADIUS) {
          if (item.kind === 'hp') {
            if (p.hp >= p.maxHp) continue;
            p.hp = Math.min(p.maxHp, p.hp + item.amount);
            sendJson(p.socket, { type: 'toast', label: `+${item.amount} HP`, color: '#4ADE80' });
            sendJson(p.socket, { type: 'sfx', sound: 'pickupHp' });
          } else {
            this.addAmmoToPlayer(p, item.kind, item.amount);
            sendJson(p.socket, { type: 'toast', label: `+${item.amount} ${item.kind}`, color: LOOT_META[item.kind].color });
            sendJson(p.socket, { type: 'sfx', sound: 'pickupAmmo' });
          }
          p.stats.itemsCollected += 1;
          picked = true;
          break;
        }
      }
      if (!picked && (item.sectorKey || item.age < 120)) {
        keep.push(item);
      }
    }
    this.loot = keep;
  }

  private updateFx(dt: number): void {
    this.explosions = this.explosions.filter((e) => {
      e.elapsed += dt;
      return e.elapsed < e.duration;
    });
    this.empPulses = this.empPulses.filter((e) => {
      e.elapsed += dt;
      return e.elapsed < e.duration;
    });
    this.toxicClouds = this.toxicClouds.filter((c) => {
      c.elapsed += dt;
      c.tickCooldown -= dt;
      if (c.tickCooldown <= 0) {
        c.tickCooldown = 0.65;
        for (const p of this.players.values()) {
          if (!p.downed && Math.hypot(p.x - c.x, p.y - c.y) <= c.radius) {
            this.damagePlayer(p, 8);
          }
        }
      }
      return c.elapsed < c.duration;
    });
  }

  private sendSnapshot(viewer: ServerPlayer): void {
    const sectorKinds: Record<string, SectorKind> = {};
    for (const [k, s] of this.sectors) sectorKinds[k] = s.kind;

    const payload: MpSnapshotPayload = {
      t: Date.now(),
      roomCode: this.code,
      wave: this.wave,
      waveTotal: this.waveTotal,
      waveRemaining: Math.max(0, this.waveTotal - this.waveKilled),
      threatLevel: this.currentThreatLevel,
      gameOver: this.gameOver,
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        angle: Math.round(p.angle * 100) / 100,
        radius: p.radius,
        hp: Math.ceil(p.hp),
        maxHp: p.maxHp,
        armor: Math.ceil(p.armor),
        maxArmor: p.maxArmor,
        armorTier: p.armorTier,
        weaponId: p.ownedWeapons[p.activeWeaponIndex].id,
        dashTimeLeft: p.dashTimeLeft,
        dashDirX: p.dashDirX,
        dashDirY: p.dashDirY,
        hurtFlash: p.hurtFlash,
        muzzleFlash: p.muzzleFlash,
        kills: p.kills,
        score: p.score,
        downed: p.downed,
        respawnTimer: Math.max(0, Math.ceil(p.respawnTimer)),
        reviveProgress: p.reviveProgress,
        skinId: p.skinId,
      })),
      self: {
        money: viewer.money,
        score: viewer.score,
        kills: viewer.kills,
        grenades: viewer.grenades,
        maxGrenades: viewer.maxGrenades,
        turrets: viewer.turrets,
        maxTurrets: viewer.maxTurrets,
        mines: viewer.mines,
        maxMines: viewer.maxMines,
        jumpLevel: viewer.jumpLevel,
        jumpCooldown: viewer.jumpCooldown,
        jumpMaxCooldown: viewer.jumpMaxCooldown,
        empLevel: viewer.empLevel,
        empCooldown: viewer.empCooldown,
        empMaxCooldown: viewer.empMaxCooldown,
        comboCount: viewer.comboCount,
        comboMultiplier: viewer.comboMultiplier,
        comboTimer: viewer.comboTimer,
        comboMaxTimer: viewer.comboMaxTimer,
        activeWeaponIndex: viewer.activeWeaponIndex,
        reloadTimeLeft: viewer.reloadTimeLeft,
        reloadDuration: viewer.reloadDuration,
        ownedWeapons: viewer.ownedWeapons.map((w) => ({ ...w })),
        henchmanDamageLv: viewer.henchmanDamageLv,
        henchmanFireRateLv: viewer.henchmanFireRateLv,
        henchmanHpLv: viewer.henchmanHpLv,
        henchmanRangeLv: viewer.henchmanRangeLv,
        stats: { ...viewer.stats },
        hurtToken: viewer.hurtToken,
      },
      zombies: this.zombies
        .filter((z) => Math.hypot(z.x - viewer.x, z.y - viewer.y) < 1100)
        .map((z) => ({
          id: z.id,
          x: Math.round(z.x),
          y: Math.round(z.y),
          angle: Math.round(z.angle * 100) / 100,
          radius: z.radius,
          hp: Math.ceil(z.hp),
          maxHp: z.maxHp,
          level: z.level,
          hitFlash: z.hitFlash,
          slowTimer: z.slowTimer,
          stunTimer: z.stunTimer,
          walkPhase: z.walkPhase,
          armorRatio: z.armorRatio,
          explosive: z.explosive,
          isBoss: z.isBoss,
          bossName: z.bossName,
          bossCharging: Boolean(z.bossChargeTimer && z.bossChargeTimer > 0),
        })),
      barrels: this.barrels
        .filter((b) => Math.hypot(b.x - viewer.x, b.y - viewer.y) < 1100)
        .map((b) => ({
          id: b.id,
          x: b.x,
          y: b.y,
          radius: b.radius,
          hp: b.hp,
          maxHp: b.maxHp,
          fuseTimer: b.fuseTimer,
          hitFlash: b.hitFlash,
          sectorKey: b.sectorKey,
        })),
      loot: this.loot
        .filter((l) => Math.hypot(l.x - viewer.x, l.y - viewer.y) < 1100)
        .map((l) => ({
          id: l.id,
          x: Math.round(l.x),
          y: Math.round(l.y),
          kind: l.kind,
          amount: l.amount,
          bobOffset: l.bobOffset,
        })),
      turrets: this.turrets.map((t) => ({
        id: t.id,
        ownerId: t.ownerId,
        x: Math.round(t.x),
        y: Math.round(t.y),
        angle: Math.round(t.angle * 100) / 100,
        radius: t.radius,
        range: t.range,
        life: t.life,
        maxLife: t.maxLife,
        muzzleFlash: t.muzzleFlash,
      })),
      mines: this.mines.map((m) => ({
        id: m.id,
        ownerId: m.ownerId,
        x: Math.round(m.x),
        y: Math.round(m.y),
        radius: m.radius,
        triggerRadius: m.triggerRadius,
        armTimer: m.armTimer,
        age: m.age,
      })),
      henchmen: this.henchmen.map((h) => ({
        id: h.id,
        ownerId: h.ownerId,
        slotIndex: h.slotIndex,
        x: Math.round(h.x),
        y: Math.round(h.y),
        angle: Math.round(h.angle * 100) / 100,
        radius: h.radius,
        hp: Math.ceil(h.hp),
        maxHp: h.maxHp,
        hitFlash: h.hitFlash,
        muzzleFlash: h.muzzleFlash,
        walkPhase: h.walkPhase,
      })),
      projectiles: this.projectiles
        .filter((pr) => Math.hypot(pr.x - viewer.x, pr.y - viewer.y) < 1100)
        .map((pr) => ({
          id: pr.id,
          x: Math.round(pr.x),
          y: Math.round(pr.y),
          prevX: Math.round(pr.prevX),
          prevY: Math.round(pr.prevY),
          color: pr.color,
          width: pr.width,
        })),
      grenades: this.grenades.map((g) => ({
        id: g.id,
        x: Math.round(g.x),
        y: Math.round(g.y),
        z: Math.round(g.z),
        targetX: Math.round(g.targetX),
        targetY: Math.round(g.targetY),
        elapsed: g.elapsed,
        duration: g.duration,
        blastRadius: g.blastRadius,
      })),
      explosions: this.explosions.map((e) => ({ ...e })),
      empPulses: this.empPulses.map((e) => ({ ...e })),
      toxicClouds: this.toxicClouds.map((c) => ({
        id: c.id,
        x: c.x,
        y: c.y,
        radius: c.radius,
        elapsed: c.elapsed,
        duration: c.duration,
      })),
      airdrop: this.airdrop ? { ...this.airdrop } : null,
      sectorKinds,
      mapTheme: this.mapTheme,
    };

    sendJson(viewer.socket, { type: 'snapshot', data: payload });
  }
}

