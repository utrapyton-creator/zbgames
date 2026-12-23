import { SoundEngine } from './audio';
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
  ZOMBIE_ARCHETYPES,
} from './constants';
import { InputController } from './input';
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
import { addProgressionXp, loadProgression, type PlayerSkinId } from './progression';
import { GameRenderer } from './renderer';
import { loadMapTheme, saveHighScores, saveMapTheme } from './storage';
import type {
  Airdrop,
  AmmoType,
  EmpPulseFX,
  ExplosionFX,
  ExplosiveBarrel,
  GamePhase,
  Grenade,
  Henchman,
  HenchmanUpgradeStat,
  HudSnapshot,
  LootItem,
  LootKind,
  MapTheme,
  MatchStats,
  Obstacle,
  Particle,
  PlatformMode,
  PlayerState,
  Projectile,
  ProximityMine,
  SectorData,
  SectorKind,
  SectorProp,
  ToxicCloudFX,
  Turret,
  WeaponId,
  WeaponState,
  WeaponUpgradeStat,
  Zombie,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
  onToggleShop: () => void;
  onToggleHelp: () => void;
  onCloseModals: () => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: GameRenderer;
  private sound: SoundEngine;
  private input: InputController;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private hudEmitTimer = 0;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  private phase: GamePhase = 'platform_select';
  private platformMode: PlatformMode = 'pc';

  private sectors = new Map<string, SectorData>();
  private cachedObstacles: Obstacle[] = [];
  private cachedBarrels: ExplosiveBarrel[] = [];
  private cachedProps: SectorProp[] = [];
  private localSkinId: PlayerSkinId = loadProgression().selectedSkin;
  private mapTheme: MapTheme = loadMapTheme();
  private activeSectorX = 0;
  private activeSectorY = 0;
  private activeSectorKind: SectorKind = 'normal';

  private player!: PlayerState;
  private zombies: Zombie[] = [];
  private loot: LootItem[] = [];
  private projectiles: Projectile[] = [];
  private grenades: Grenade[] = [];
  private turrets: Turret[] = [];
  private mines: ProximityMine[] = [];
  private henchmen: Henchman[] = [];
  private henchmanDamageLv = 1;
  private henchmanFireRateLv = 1;
  private henchmanHpLv = 1;
  private henchmanRangeLv = 1;
  private airdrop: Airdrop | null = null;
  private airdropTimer = AIRDROP_FIRST_SEC;

  private explosions: ExplosionFX[] = [];
  private empPulses: EmpPulseFX[] = [];
  private toxicClouds: ToxicCloudFX[] = [];
  private particles: Particle[] = [];

  private nextEntityId = 1;
  private nextShotGroupId = 1;

  private wave = 1;
  private waveTotal = 25;
  private waveSpawned = 0;
  private waveKilled = 0;
  private spawnTimer = 0.6;
  private waveCooldown = 0;
  private currentThreatLevel = 1;

  private cameraX = 0;
  private cameraY = 0;

  private waveBanner: { wave: number; token: number } | null = null;
  private pickupToast: { label: string; color: string; token: number } | null = null;
  private bannerToken = 1;
  private toastToken = 1;
  private hurtToken = 0;
  private isNewRecord = false;
  private wasInPrisonSafezone = false;
  private lastSafeFireWarn = -10;

  private stats: MatchStats = {
    wavesSurvived: 1,
    zombiesKilled: 0,
    shotsFired: 0,
    shotsHit: 0,
    itemsCollected: 0,
    survivalSeconds: 0,
    totalScore: 0,
  };
  private hitShotGroups = new Set<number>();
  private pendingAmmoStash: Partial<Record<AmmoType, number>> = {};

  constructor(
    canvas: HTMLCanvasElement,
    sound: SoundEngine,
    initialPlatform: PlatformMode,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.renderer = new GameRenderer();
    this.sound = sound;
    this.platformMode = initialPlatform;
    this.callbacks = callbacks;

    this.input = new InputController(
      (code) => this.handleKeyAction(code),
      () => this.sound.unlock(),
      (dir) => this.cycleWeapon(dir)
    );

    this.resetWorldState();
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.input.attach(this.canvas);
    this.emitHud(true);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    this.input.detach();
  }

  public setPhase(phase: GamePhase): void {
    const prev = this.phase;
    this.phase = phase;
    if (phase !== 'playing') {
      this.input.resetMovement();
    }
    if (phase === 'playing' && prev === 'platform_select') {
      this.sound.playWaveStart();
      this.waveBanner = { wave: this.wave, token: this.bannerToken++ };
    }
    this.emitHud(true);
  }

  public setPlatformMode(mode: PlatformMode): void {
    this.platformMode = mode;
    this.input.resetMovement();
  }

  public startNewGame(): void {
    this.resetWorldState();
    this.phase = 'playing';
    this.sound.unlock();
    this.sound.playWaveStart();
    this.waveBanner = { wave: 1, token: this.bannerToken++ };
    this.emitHud(true);
  }

  public setVirtualMove(x: number, y: number): void {
    this.input.setVirtualMove(x, y);
  }

  public setVirtualFire(firing: boolean): void {
    this.sound.unlock();
    this.input.setVirtualFire(firing);
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.player.jumpCooldown > 0 || this.player.dashTimeLeft > 0) return;

    const move = this.input.getNormalizedMove();
    let dx = move.x;
    let dy = move.y;
    if (Math.hypot(dx, dy) < 0.05) {
      dx = Math.cos(this.player.angle);
      dy = Math.sin(this.player.angle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    const lvlIdx = Math.min(JUMP_COOLDOWNS.length - 1, this.player.jumpLevel - 1);
    this.player.dashDirX = dx;
    this.player.dashDirY = dy;
    this.player.dashTimeLeft = JUMP_DURATIONS[lvlIdx];
    this.player.invulnTime = Math.max(this.player.invulnTime, JUMP_DURATIONS[lvlIdx] + 0.08);
    this.player.jumpMaxCooldown = JUMP_COOLDOWNS[lvlIdx];
    this.player.jumpCooldown = JUMP_COOLDOWNS[lvlIdx];
    this.sound.playJump();

    for (let i = 0; i < 8; i++) {
      this.spawnParticle(
        this.player.x + (Math.random() - 0.5) * 14,
        this.player.y + (Math.random() - 0.5) * 14,
        -dx * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        -dy * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
        '#38BDF8',
        3,
        0.28
      );
    }
    this.emitHud(true);
  }

  public triggerEmp(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.player.empCooldown > 0) return;

    const lvlIdx = Math.min(EMP_COOLDOWNS.length - 1, this.player.empLevel - 1);
    const radius = EMP_RADII[lvlIdx];
    const stunDur = EMP_STUN_DURATIONS[lvlIdx];
    const slowDur = EMP_SLOW_DURATIONS[lvlIdx];

    this.player.empMaxCooldown = EMP_COOLDOWNS[lvlIdx];
    this.player.empCooldown = EMP_COOLDOWNS[lvlIdx];

    this.empPulses.push({
      id: this.nextEntityId++,
      x: this.player.x,
      y: this.player.y,
      maxRadius: radius,
      elapsed: 0,
      duration: 0.45,
    });

    for (const z of this.zombies) {
      const dist = Math.hypot(z.x - this.player.x, z.y - this.player.y);
      if (dist <= radius + z.radius) {
        z.stunTimer = Math.max(z.stunTimer, z.isBoss ? stunDur * 0.5 : stunDur);
        z.slowTimer = Math.max(z.slowTimer, slowDur);
        z.hitFlash = 0.14;
      }
    }

    this.addShake(0.14, 3.5);
    this.sound.playEmp();
    this.emitHud(true);
  }

  public triggerGrenade(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (isInsidePrisonSafezone(this.player.x, this.player.y, this.mapTheme, -2)) {
      if (this.elapsedTime - this.lastSafeFireWarn > 1.2) {
        this.lastSafeFireWarn = this.elapsedTime;
        this.pickupToast = { label: 'ZONA SEGURA · ARMA TRAVADA', color: '#34D399', token: this.toastToken++ };
        this.emitHud(true);
      }
      return;
    }
    if (this.player.grenades <= 0) return;

    this.player.grenades -= 1;

    let targetX = this.player.x + Math.cos(this.player.angle) * 210;
    let targetY = this.player.y + Math.sin(this.player.angle) * 210;

    if (this.platformMode === 'pc') {
      const worldMouseX = this.cameraX - this.width * 0.5 + this.input.state.mouseScreenX;
      const worldMouseY = this.cameraY - this.height * 0.5 + this.input.state.mouseScreenY;
      const dx = worldMouseX - this.player.x;
      const dy = worldMouseY - this.player.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(GRENADE_MAX_RANGE, Math.max(60, dist));
      const ang = dist > 1 ? Math.atan2(dy, dx) : this.player.angle;
      targetX = this.player.x + Math.cos(ang) * clamped;
      targetY = this.player.y + Math.sin(ang) * clamped;
    } else {
      const nearest = this.findNearestVisibleZombie(420);
      if (nearest) {
        targetX = nearest.x;
        targetY = nearest.y;
      }
    }

    this.grenades.push({
      id: this.nextEntityId++,
      startX: this.player.x,
      startY: this.player.y,
      targetX,
      targetY,
      x: this.player.x,
      y: this.player.y,
      z: 6,
      elapsed: 0,
      duration: GRENADE_FLIGHT_SEC,
      blastRadius: GRENADE_RADIUS,
      damage: GRENADE_DAMAGE,
    });

    this.sound.playGrenadeThrow();
    this.emitHud(true);
  }

  public triggerTurret(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.player.turrets <= 0) return;

    const placeDist = 42;
    let tx = this.player.x + Math.cos(this.player.angle) * placeDist;
    let ty = this.player.y + Math.sin(this.player.angle) * placeDist;

    // Push slightly out if overlapping an obstacle
    for (const obs of this.cachedObstacles) {
      const res = resolveCircleRect(tx, ty, 15, obs);
      if (res.hit) {
        tx = res.x;
        ty = res.y;
      }
    }

    this.player.turrets -= 1;
    this.turrets.push({
      id: this.nextEntityId++,
      x: tx,
      y: ty,
      angle: this.player.angle,
      radius: 14,
      range: TURRET_RANGE,
      damage: TURRET_DAMAGE,
      fireRateSec: TURRET_FIRE_RATE_SEC,
      fireCooldown: 0.25,
      life: TURRET_DURATION_SEC,
      maxLife: TURRET_DURATION_SEC,
      muzzleFlash: 0,
    });
    this.sound.playTurretPlace();
    this.pickupToast = {
      label: 'TORRETA POSICIONADA!',
      color: '#22D3EE',
      token: this.toastToken++,
    };
    this.emitHud(true);
  }

  public triggerMine(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.player.mines <= 0) return;

    this.player.mines -= 1;
    this.mines.push({
      id: this.nextEntityId++,
      x: this.player.x,
      y: this.player.y,
      radius: 10,
      triggerRadius: MINE_TRIGGER_RADIUS,
      blastRadius: MINE_BLAST_RADIUS,
      damage: MINE_DAMAGE,
      armTimer: MINE_ARM_SEC,
      age: 0,
    });
    this.sound.playMinePlace();
    this.pickupToast = {
      label: 'MINA ARMADA!',
      color: '#FB923C',
      token: this.toastToken++,
    };
    this.emitHud(true);
  }

  public triggerReload(): void {
    if (this.phase !== 'playing') return;
    if (this.player.reloadTimeLeft > 0) return;

    const wState = this.player.ownedWeapons[this.player.activeWeaponIndex];
    const magSize = getUpgradedMagSize(wState.id, wState.magLevel);
    if (wState.magCurrent >= magSize || wState.reserveAmmo <= 0) return;

    this.player.reloadDuration = getUpgradedReloadMs(wState.id, wState.reloadLevel) / 1000;
    this.player.reloadTimeLeft = this.player.reloadDuration;
    this.sound.playReloadStart();
    this.emitHud(true);
  }

  public selectWeaponById(id: WeaponId): void {
    const idx = this.player.ownedWeapons.findIndex((w) => w.id === id);
    if (idx === -1 || idx === this.player.activeWeaponIndex) return;
    this.player.activeWeaponIndex = idx;
    this.player.reloadTimeLeft = 0;
    this.player.reloadDuration = 0;
    this.player.fireCooldown = 0.08;
    this.emitHud(true);
  }

  public selectWeaponBySlot(slotNumber: number): void {
    const idx = this.player.ownedWeapons.findIndex((w) => WEAPON_DEFS[w.id].slot === slotNumber);
    if (idx !== -1) {
      this.selectWeaponById(this.player.ownedWeapons[idx].id);
    }
  }

  public cycleWeapon(dir: number): void {
    if (this.phase !== 'playing' || this.player.ownedWeapons.length <= 1) return;
    const len = this.player.ownedWeapons.length;
    const nextIdx = (this.player.activeWeaponIndex + dir + len) % len;
    this.selectWeaponById(this.player.ownedWeapons[nextIdx].id);
  }

  // Shop actions
  public buyWeapon(id: WeaponId): boolean {
    const def = WEAPON_DEFS[id];
    const already = this.player.ownedWeapons.find((w) => w.id === id);
    if (already) {
      this.selectWeaponById(id);
      return true;
    }
    if (this.player.money < def.price) return false;
    this.player.money -= def.price;
    const stashed = this.pendingAmmoStash[def.ammoType] || 0;
    this.pendingAmmoStash[def.ammoType] = 0;
    const existingSameCaliber = this.player.ownedWeapons.find(
      (w) => WEAPON_DEFS[w.id].ammoType === def.ammoType
    );
    const startingReserve = existingSameCaliber
      ? existingSameCaliber.reserveAmmo + def.initialReserve + stashed
      : def.initialReserve + stashed;
    if (existingSameCaliber) {
      existingSameCaliber.reserveAmmo = startingReserve;
    }
    this.player.ownedWeapons.push({
      id,
      magCurrent: def.magSize,
      reserveAmmo: startingReserve,
      damageLevel: 1,
      fireRateLevel: 1,
      magLevel: 1,
      reloadLevel: 1,
    });
    this.player.ownedWeapons.sort((a, b) => WEAPON_DEFS[a.id].slot - WEAPON_DEFS[b.id].slot);
    this.player.activeWeaponIndex = this.player.ownedWeapons.findIndex((w) => w.id === id);
    this.player.reloadTimeLeft = 0;
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyWeaponUpgrade(weaponId: WeaponId, stat: WeaponUpgradeStat): boolean {
    const wState = this.player.ownedWeapons.find((w) => w.id === weaponId);
    if (!wState) return false;
    const currentLvl =
      stat === 'damage'
        ? wState.damageLevel
        : stat === 'fireRate'
        ? wState.fireRateLevel
        : stat === 'mag'
        ? wState.magLevel
        : wState.reloadLevel;
    if (currentLvl >= MAX_WEAPON_UPGRADE_LEVEL) return false;
    const cost = getWeaponUpgradeCost(weaponId, currentLvl);
    if (this.player.money < cost) return false;

    this.player.money -= cost;
    if (stat === 'damage') {
      wState.damageLevel += 1;
    } else if (stat === 'fireRate') {
      wState.fireRateLevel += 1;
    } else if (stat === 'mag') {
      const oldMax = getUpgradedMagSize(weaponId, wState.magLevel);
      wState.magLevel += 1;
      const newMax = getUpgradedMagSize(weaponId, wState.magLevel);
      wState.magCurrent += Math.max(0, newMax - oldMax);
    } else {
      wState.reloadLevel += 1;
    }

    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyAmmoPack(packId: string): boolean {
    const pack = SHOP_AMMO_PACKS.find((p) => p.id === packId);
    if (!pack || this.player.money < pack.price) return false;
    this.player.money -= pack.price;
    this.addAmmoByType(pack.ammoType, pack.amount);
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyMedkit(): boolean {
    if (this.player.money < MEDKIT_PRICE || this.player.hp >= this.player.maxHp) return false;
    this.player.money -= MEDKIT_PRICE;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + MEDKIT_HEAL);
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyArmorTier(tier: number): boolean {
    const armorDef = ARMOR_TIERS.find((t) => t.tier === tier);
    if (!armorDef || this.player.armorTier >= tier || this.player.money < armorDef.price) return false;
    this.player.money -= armorDef.price;
    this.player.armorTier = tier;
    this.player.maxArmor = armorDef.maxArmor;
    this.player.armor = armorDef.maxArmor;
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public repairArmor(): boolean {
    if (
      this.player.armorTier === 0 ||
      this.player.armor >= this.player.maxArmor ||
      this.player.money < ARMOR_REPAIR_PRICE
    ) {
      return false;
    }
    this.player.money -= ARMOR_REPAIR_PRICE;
    this.player.armor = this.player.maxArmor;
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyGrenades(): boolean {
    if (this.player.money < GRENADE_PACK_PRICE || this.player.grenades >= this.player.maxGrenades) return false;
    this.player.money -= GRENADE_PACK_PRICE;
    this.player.grenades = Math.min(this.player.maxGrenades, this.player.grenades + GRENADE_PACK_COUNT);
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyTurret(): boolean {
    if (this.player.money < TURRET_PRICE || this.player.turrets >= this.player.maxTurrets) return false;
    this.player.money -= TURRET_PRICE;
    this.player.turrets = Math.min(this.player.maxTurrets, this.player.turrets + 1);
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyMinePack(): boolean {
    if (this.player.money < MINE_PRICE || this.player.mines >= this.player.maxMines) return false;
    this.player.money -= MINE_PRICE;
    this.player.mines = Math.min(this.player.maxMines, this.player.mines + MINE_PACK_COUNT);
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public buyHenchman(): boolean {
    if (this.henchmen.length >= MAX_HENCHMEN) return false;
    const cost = getHenchmanRecruitCost(this.henchmen.length);
    if (this.player.money < cost) return false;

    const usedSlots = new Set(this.henchmen.map((h) => h.slotIndex));
    let slotIndex = 0;
    for (let s = 0; s < MAX_HENCHMEN; s++) {
      if (!usedSlots.has(s)) {
        slotIndex = s;
        break;
      }
    }

    const offset = this.getHenchmanFormationOffset(slotIndex);
    let sx = this.player.x + offset.x;
    let sy = this.player.y + offset.y;
    for (const obs of this.cachedObstacles) {
      const res = resolveCircleRect(sx, sy, HENCHMAN_RADIUS, obs);
      if (res.hit) {
        sx = res.x;
        sy = res.y;
      }
    }

    const maxHp = getHenchmanMaxHp(this.henchmanHpLv);
    this.henchmen.push({
      id: this.nextEntityId++,
      slotIndex,
      x: sx,
      y: sy,
      angle: this.player.angle,
      radius: HENCHMAN_RADIUS,
      hp: maxHp,
      maxHp,
      fireCooldown: 0.25,
      hitFlash: 0,
      muzzleFlash: 0,
      walkPhase: 0,
    });

    this.player.money -= cost;
    this.pickupToast = {
      label: `CAPANGA C${slotIndex + 1} RECRUTADO!`,
      color: '#38BDF8',
      token: this.toastToken++,
    };
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public upgradeHenchman(stat: HenchmanUpgradeStat): boolean {
    let curLevel = 1;
    if (stat === 'damage') curLevel = this.henchmanDamageLv;
    else if (stat === 'fireRate') curLevel = this.henchmanFireRateLv;
    else if (stat === 'hp') curLevel = this.henchmanHpLv;
    else curLevel = this.henchmanRangeLv;

    if (curLevel >= HENCHMAN_MAX_UPGRADE_LEVEL) return false;
    const cost = getHenchmanUpgradeCost(curLevel);
    if (this.player.money < cost) return false;

    this.player.money -= cost;
    if (stat === 'damage') {
      this.henchmanDamageLv += 1;
    } else if (stat === 'fireRate') {
      this.henchmanFireRateLv += 1;
    } else if (stat === 'hp') {
      this.henchmanHpLv += 1;
      const newMax = getHenchmanMaxHp(this.henchmanHpLv);
      for (const h of this.henchmen) {
        const delta = newMax - h.maxHp;
        h.maxHp = newMax;
        h.hp = Math.min(newMax, h.hp + Math.max(0, delta));
      }
    } else {
      this.henchmanRangeLv += 1;
    }

    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public healHenchmen(): boolean {
    const hasDamaged = this.henchmen.some((h) => h.hp < h.maxHp);
    if (!hasDamaged || this.player.money < HENCHMAN_HEAL_PRICE) return false;
    this.player.money -= HENCHMAN_HEAL_PRICE;
    for (const h of this.henchmen) {
      h.hp = h.maxHp;
    }
    this.pickupToast = {
      label: 'ESQUADRÃO CURADO!',
      color: '#4ADE80',
      token: this.toastToken++,
    };
    this.sound.playPickup(true);
    this.emitHud(true);
    return true;
  }

  private getHenchmanFormationOffset(slotIndex: number): { x: number; y: number } {
    const offsets = [
      { x: -58, y: 38 },
      { x: 58, y: 38 },
      { x: -64, y: -48 },
      { x: 64, y: -48 },
    ];
    return offsets[slotIndex % offsets.length];
  }

  public upgradeJump(): boolean {
    if (this.player.jumpLevel >= MAX_JUMP_LEVEL) return false;
    const cost = JUMP_UPGRADE_COSTS[this.player.jumpLevel];
    if (this.player.money < cost) return false;
    this.player.money -= cost;
    this.player.jumpLevel += 1;
    this.player.jumpMaxCooldown = JUMP_COOLDOWNS[this.player.jumpLevel - 1];
    this.player.jumpCooldown = Math.min(this.player.jumpCooldown, this.player.jumpMaxCooldown);
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  public upgradeEmp(): boolean {
    if (this.player.empLevel >= MAX_UPGRADE_LEVEL) return false;
    const cost = EMP_UPGRADE_COSTS[this.player.empLevel];
    if (this.player.money < cost) return false;
    this.player.money -= cost;
    this.player.empLevel += 1;
    this.player.empMaxCooldown = EMP_COOLDOWNS[this.player.empLevel - 1];
    this.player.empCooldown = Math.min(this.player.empCooldown, this.player.empMaxCooldown);
    this.sound.playPurchase();
    this.emitHud(true);
    return true;
  }

  private addAmmoByType(ammoType: AmmoType, amount: number): void {
    let matched = false;
    for (const w of this.player.ownedWeapons) {
      if (WEAPON_DEFS[w.id].ammoType === ammoType) {
        w.reserveAmmo += amount;
        matched = true;
      }
    }
    if (!matched) {
      this.pendingAmmoStash[ammoType] = (this.pendingAmmoStash[ammoType] || 0) + amount;
    }
  }

  private createLootItem = (
    x: number,
    y: number,
    kind: LootKind,
    amount: number,
    sectorKey?: string
  ): LootItem => {
    return {
      id: this.nextEntityId++,
      x,
      y,
      kind,
      amount,
      sectorKey,
      bobOffset: Math.random() * Math.PI * 2,
      age: 0,
    };
  };

  private resetWorldState(): void {
    this.sectors.clear();
    this.cachedObstacles = [];
    this.cachedBarrels = [];
    this.zombies = [];
    this.loot = [];
    this.projectiles = [];
    this.grenades = [];
    this.turrets = [];
    this.mines = [];
    this.henchmen = [];
    this.henchmanDamageLv = 1;
    this.henchmanFireRateLv = 1;
    this.henchmanHpLv = 1;
    this.henchmanRangeLv = 1;
    this.airdrop = null;
    this.airdropTimer = AIRDROP_FIRST_SEC;
    this.explosions = [];
    this.empPulses = [];
    this.toxicClouds = [];
    this.particles = [];
    this.hitShotGroups.clear();
    this.pendingAmmoStash = {};

    this.activeSectorX = 0;
    this.activeSectorY = 0;
    this.activeSectorKind = 'normal';

    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: Math.PI * 0.62,
      radius: PLAYER_RADIUS,
      baseSpeed: PLAYER_SPEED,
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
      fireCooldown: 0,
      reloadTimeLeft: 0,
      reloadDuration: 0,
      hurtFlash: 0,
      muzzleFlash: 0,
      invulnTime: 0,
    };

    this.wave = 1;
    this.waveTotal = 25;
    this.waveSpawned = 0;
    this.waveKilled = 0;
    this.spawnTimer = 0.25;
    this.waveCooldown = 0;
    this.currentThreatLevel = 1;
    this.localSkinId = loadProgression().selectedSkin;
    this.cameraX = 0;
    this.cameraY = 0;
    this.waveBanner = null;
    this.pickupToast = null;
    this.isNewRecord = false;
    this.stats = {
      wavesSurvived: 1,
      zombiesKilled: 0,
      shotsFired: 0,
      shotsHit: 0,
      itemsCollected: 0,
      survivalSeconds: 0,
      totalScore: 0,
    };

    this.ensureSurroundingSectors(0, 0);

    const initialCoords = [
      { x: -155, y: 12 },
      { x: -125, y: 56 },
      { x: -145, y: 112 },
      { x: 96, y: 128 },
      { x: 245, y: -290 },
    ];
    for (const c of initialCoords) {
      this.spawnZombieAt(c.x, c.y, 1);
      this.waveSpawned++;
    }
  }

  private ensureSurroundingSectors(centerSx: number, centerSy: number): void {
    let added = false;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const sx = centerSx + dx;
        const sy = centerSy + dy;
        const key = getSectorKey(sx, sy);
        if (!this.sectors.has(key)) {
          const { sector, loot } = generateSector(sx, sy, this.createLootItem, this.mapTheme);
          this.sectors.set(key, sector);
          this.loot.push(...loot);
          added = true;
        }
      }
    }
    const active = this.sectors.get(getSectorKey(centerSx, centerSy));
    if (active) {
      this.activeSectorKind = active.kind;
    }
    if (added || this.cachedObstacles.length === 0) {
      this.rebuildActiveWorldLists();
    }
  }

  private rebuildActiveWorldLists(): void {
    const obs: Obstacle[] = [];
    const barrels: ExplosiveBarrel[] = [];
    const props: SectorProp[] = [];
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const key = getSectorKey(this.activeSectorX + dx, this.activeSectorY + dy);
        const s = this.sectors.get(key);
        if (s) {
          obs.push(...s.obstacles);
          barrels.push(...s.barrels);
          if (s.props) props.push(...s.props);
        }
      }
    }
    this.cachedObstacles = obs;
    this.cachedBarrels = barrels;
    this.cachedProps = props;
  }

  public refreshSkinFromStorage(): void {
    this.localSkinId = loadProgression().selectedSkin;
  }

  public setMapTheme(theme: MapTheme): void {
    if (this.mapTheme === theme) return;
    this.mapTheme = theme;
    saveMapTheme(theme);
    this.resetWorldState();
    this.emitHud(true);
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    this.width = parent ? parent.clientWidth : window.innerWidth;
    this.height = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private handleKeyAction(code: string): void {
    if (code === 'Escape') {
      if (this.phase === 'paused_shop' || this.phase === 'paused_help') {
        this.callbacks.onCloseModals();
      }
      return;
    }

    if (
      (code === 'KeyB' || (code === 'KeyE' && this.mapTheme === 'city')) &&
      (this.phase === 'playing' || this.phase === 'paused_shop')
    ) {
      if (
        this.mapTheme === 'city' &&
        this.phase === 'playing' &&
        !isNearPrisonVendor(this.player.x, this.player.y, this.mapTheme)
      ) {
        if (code === 'KeyB') {
          this.pickupToast = {
            label: 'LOJA DISPONÍVEL APENAS NO VENDEDOR DA PRISÃO',
            color: '#FBBF24',
            token: this.toastToken++,
          };
          this.emitHud(true);
        }
        return;
      }
      this.callbacks.onToggleShop();
      return;
    }

    if (code === 'KeyH' && (this.phase === 'playing' || this.phase === 'paused_help')) {
      this.callbacks.onToggleHelp();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'Space') this.triggerJump();
    else if (code === 'KeyQ') this.triggerEmp();
    else if (code === 'KeyG') this.triggerGrenade();
    else if (code === 'KeyT') this.triggerTurret();
    else if (code === 'KeyF') this.triggerMine();
    else if (code === 'KeyR') this.triggerReload();
    else if (code.startsWith('Digit') && code.length === 6) {
      const num = Number(code.charAt(5));
      if (num >= 1 && num <= 9) this.selectWeaponBySlot(num);
    } else if (code.startsWith('Numpad') && code.length === 7) {
      const num = Number(code.charAt(6));
      if (num >= 1 && num <= 9) this.selectWeaponBySlot(num);
    }
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.elapsedTime += dt;

    if (this.phase === 'playing') {
      this.update(dt);
    } else if (this.phase === 'platform_select') {
      this.player.angle = Math.PI * 0.62 + Math.sin(this.elapsedTime * 0.5) * 0.14;
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.stats.survivalSeconds += dt;

    this.updatePlayer(dt);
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

    const lerpFactor = 1 - Math.exp(-10 * dt);
    this.cameraX += (this.player.x - this.cameraX) * lerpFactor;
    this.cameraY += (this.player.y - this.cameraY) * lerpFactor;

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }

    this.input.state.justPressedFire = false;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.jumpCooldown = Math.max(0, p.jumpCooldown - dt);
    p.empCooldown = Math.max(0, p.empCooldown - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    p.muzzleFlash = Math.max(0, p.muzzleFlash - dt);
    p.invulnTime = Math.max(0, p.invulnTime - dt);

    // Combo decay timer
    if (p.comboTimer > 0) {
      p.comboTimer -= dt;
      if (p.comboTimer <= 0) {
        p.comboTimer = 0;
        p.comboCount = 0;
        p.comboMultiplier = 1;
      }
    }

    // Reload timer
    if (p.reloadTimeLeft > 0) {
      p.reloadTimeLeft -= dt;
      if (p.reloadTimeLeft <= 0) {
        p.reloadTimeLeft = 0;
        const wState = p.ownedWeapons[p.activeWeaponIndex];
        const magSize = getUpgradedMagSize(wState.id, wState.magLevel);
        const needed = magSize - wState.magCurrent;
        const take = Math.min(needed, wState.reserveAmmo);
        wState.magCurrent += take;
        wState.reserveAmmo -= take;
        const ammoType = WEAPON_DEFS[wState.id].ammoType;
        for (const other of p.ownedWeapons) {
          if (other !== wState && WEAPON_DEFS[other.id].ammoType === ammoType) {
            other.reserveAmmo = wState.reserveAmmo;
          }
        }
        this.sound.playReloadComplete();
        this.emitHud(true);
      }
    }

    // Movement / dash (slightly faster inside the giant Prison Safezone only)
    const inPrisonMove = isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -4);
    const effectiveSpeed = inPrisonMove ? p.baseSpeed * PRISON_SPEED_MULT : p.baseSpeed;
    if (p.dashTimeLeft > 0) {
      p.dashTimeLeft = Math.max(0, p.dashTimeLeft - dt);
      const lvlIdx = Math.min(JUMP_SPEED_MULT.length - 1, p.jumpLevel - 1);
      const dashSpeed = effectiveSpeed * JUMP_SPEED_MULT[lvlIdx];
      p.x += p.dashDirX * dashSpeed * dt;
      p.y += p.dashDirY * dashSpeed * dt;
    } else {
      const move = this.input.getNormalizedMove();
      p.x += move.x * effectiveSpeed * dt;
      p.y += move.y * effectiveSpeed * dt;
    }

    // Obstacle collisions
    for (let i = 0; i < this.cachedObstacles.length; i++) {
      const obs = this.cachedObstacles[i];
      if (Math.abs(p.x - (obs.x + obs.w * 0.5)) > 180 || Math.abs(p.y - (obs.y + obs.h * 0.5)) > 180) {
        continue;
      }
      const res = resolveCircleRect(p.x, p.y, p.radius, obs);
      if (res.hit) {
        p.x = res.x;
        p.y = res.y;
      }
    }

    // Guaranteed solid Prison Safezone perimeter wall & watchtower collision
    const prisonObs = getPrisonObstacles(this.mapTheme);
    for (let i = 0; i < prisonObs.length; i++) {
      const res = resolveCircleRect(p.x, p.y, p.radius, prisonObs[i]);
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

    // Barrel solid collision
    for (let i = 0; i < this.cachedBarrels.length; i++) {
      const b = this.cachedBarrels[i];
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const d = Math.hypot(dx, dy);
      const minD = p.radius + b.radius;
      if (d > 0.001 && d < minD) {
        p.x = b.x + (dx / d) * minD;
        p.y = b.y + (dy / d) * minD;
      }
    }

    // Modular sector streaming + entry notification for special sectors
    const sec = worldToSector(p.x, p.y);
    if (sec.sx !== this.activeSectorX || sec.sy !== this.activeSectorY) {
      this.activeSectorX = sec.sx;
      this.activeSectorY = sec.sy;
      this.ensureSurroundingSectors(sec.sx, sec.sy);
      if (this.activeSectorKind !== 'normal') {
        const meta = SECTOR_KIND_META[this.activeSectorKind];
        this.pickupToast = {
          label: `${formatSectorCoord(sec.sx, sec.sy).toUpperCase()} · ${meta.badge}`,
          color: meta.color,
          token: this.toastToken++,
        };
      }
      this.emitHud(true);
    }

    // Prison Safezone entry confirmation toast (city map only)
    const inPrison = isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -8);
    if (inPrison && !this.wasInPrisonSafezone) {
      this.pickupToast = {
        label: 'PRISÃO · ZONA SEGURA',
        color: '#34D399',
        token: this.toastToken++,
      };
    }
    this.wasInPrisonSafezone = inPrison;

    // Aiming
    if (this.platformMode === 'pc') {
      const worldMouseX = this.cameraX - this.width * 0.5 + this.input.state.mouseScreenX;
      const worldMouseY = this.cameraY - this.height * 0.5 + this.input.state.mouseScreenY;
      p.angle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
    } else {
      const nearest = inPrison ? null : this.findNearestVisibleZombie(470);
      if (nearest) {
        p.angle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      } else {
        const move = this.input.getNormalizedMove();
        if (Math.hypot(move.x, move.y) > 0.1) {
          p.angle = Math.atan2(move.y, move.x);
        }
      }
    }

    // Shooting
    const wState = p.ownedWeapons[p.activeWeaponIndex];
    const wDef = WEAPON_DEFS[wState.id];
    const wantsFire =
      wDef.fireMode === 'auto' || this.platformMode === 'mobile'
        ? this.input.state.firing
        : this.input.state.justPressedFire || this.input.state.firing;

    if (wantsFire && p.fireCooldown <= 0 && p.reloadTimeLeft <= 0) {
      if (isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -2)) {
        if (this.elapsedTime - this.lastSafeFireWarn > 1.2) {
          this.lastSafeFireWarn = this.elapsedTime;
          this.pickupToast = {
            label: 'ZONA SEGURA · ARMA TRAVADA',
            color: '#34D399',
            token: this.toastToken++,
          };
          this.emitHud(true);
        }
        p.fireCooldown = 0.2;
      } else if (wState.magCurrent > 0) {
        this.fireActiveWeapon();
      } else if (wState.reserveAmmo > 0) {
        this.triggerReload();
      } else if (this.input.state.justPressedFire) {
        this.sound.playEmptyClick();
        p.fireCooldown = 0.25;
      }
    }
  }

  private fireActiveWeapon(): void {
    const p = this.player;
    if (isInsidePrisonSafezone(p.x, p.y, this.mapTheme, -2)) return;
    const wState = p.ownedWeapons[p.activeWeaponIndex];
    const wDef = WEAPON_DEFS[wState.id];
    const dmg = getUpgradedDamage(wState.id, wState.damageLevel);
    const fireRateMs = getUpgradedFireRateMs(wState.id, wState.fireRateLevel);

    wState.magCurrent -= 1;
    p.fireCooldown = fireRateMs / 1000;
    p.muzzleFlash = 0.055;
    this.stats.shotsFired += 1;

    const groupId = this.nextShotGroupId++;
    const muzzleDist = p.radius + 16;
    const mx = p.x + Math.cos(p.angle) * muzzleDist;
    const my = p.y + Math.sin(p.angle) * muzzleDist;

    const projColor =
      wDef.id === 'plasma'
        ? '#22D3EE'
        : wDef.id === 'sniper'
        ? '#FEF08A'
        : wDef.ammoType === '12G'
        ? '#FCA5A5'
        : wDef.ammoType === '7.62'
        ? '#FDE047'
        : '#BAE6FD';

    for (let i = 0; i < wDef.pellets; i++) {
      const spread = (Math.random() - 0.5) * wDef.spreadRad;
      const ang = p.angle + spread;
      const vx = Math.cos(ang) * wDef.projectileSpeed;
      const vy = Math.sin(ang) * wDef.projectileSpeed;
      const maxLife = wDef.range / wDef.projectileSpeed;
      this.projectiles.push({
        id: this.nextEntityId++,
        x: mx,
        y: my,
        prevX: mx,
        prevY: my,
        vx,
        vy,
        damage: dmg,
        life: maxLife,
        maxLife,
        color: projColor,
        width: wDef.id === 'sniper' ? 3.2 : wDef.id === 'plasma' ? 3.0 : wDef.ammoType === '7.62' ? 2.6 : wDef.ammoType === '12G' ? 2.2 : 2,
        weaponId: wDef.id,
        shotGroupId: groupId,
      });
    }

    this.addShake(
      0.05,
      wDef.id === 'sniper' ? 4.2 : wDef.id === 'shotgun' || wDef.id === 'autoshotgun' ? 3.2 : wDef.id === 'revolver' ? 2.6 : wDef.id === 'rifle' || wDef.id === 'lmg' ? 1.8 : 1.0
    );
    this.sound.playShoot(wDef.id);

    if (wState.magCurrent === 0 && wState.reserveAmmo > 0) {
      this.triggerReload();
    }
  }

  private findNearestVisibleZombie(maxRange: number, ox = this.player.x, oy = this.player.y): Zombie | null {
    let best: Zombie | null = null;
    let bestDist = maxRange;
    for (const z of this.zombies) {
      const d = Math.hypot(z.x - ox, z.y - oy);
      if (d < bestDist) {
        bestDist = d;
        best = z;
      }
    }
    return best;
  }

  private updateWaveSpawner(dt: number): void {
    if (this.waveCooldown > 0) {
      this.waveCooldown -= dt;
      if (this.waveCooldown <= 0) {
        this.wave += 1;
        this.stats.wavesSurvived = this.wave;
        this.waveTotal = 25 + (this.wave - 1) * 7;
        this.waveSpawned = 0;
        this.waveKilled = 0;
        this.spawnTimer = 0.4;
        this.waveBanner = { wave: this.wave, token: this.bannerToken++ };
        this.sound.playWaveStart();
        // Guarantee a dramatic Wave Boss every 5th wave!
        if (this.wave % 5 === 0) {
          this.spawnWaveBoss();
        }
        this.emitHud(true);
      }
      return;
    }

    const sectorMult = SECTOR_KIND_META[this.activeSectorKind].spawnMult;
    const maxConcurrent = Math.min(28, Math.round((8 + this.wave * 2 + this.currentThreatLevel) * sectorMult));
    if (this.waveSpawned < this.waveTotal && this.zombies.length < maxConcurrent) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const baseInterval = Math.max(0.42, 1.45 - this.wave * 0.09 - this.currentThreatLevel * 0.05);
        this.spawnTimer = baseInterval / sectorMult;
        const batch = Math.min(
          this.waveTotal - this.waveSpawned,
          this.wave >= 3 && Math.random() < 0.45 ? 2 : 1
        );
        for (let i = 0; i < batch; i++) {
          this.spawnWaveZombie();
          this.waveSpawned += 1;
        }
      }
    }

    if (this.waveSpawned >= this.waveTotal && this.zombies.length === 0) {
      const reward = Math.round((60 + this.wave * 20) * SECTOR_KIND_META[this.activeSectorKind].rewardMult);
      this.player.money += reward;
      this.player.score += 100;
      this.stats.totalScore = this.player.score;
      this.checkThreatLevelUp();
      const xpRes = addProgressionXp(60 * this.wave);
      this.waveCooldown = 2.0;
      this.pickupToast = {
        label: xpRes.newlyUnlockedSkin
          ? `ONDA ${this.wave}! +$${reward} · SKIN ${xpRes.newlyUnlockedSkin.name.toUpperCase()}!`
          : xpRes.leveledUp
          ? `ONDA ${this.wave}! +$${reward} · NÍVEL ${xpRes.state.level}!`
          : `ONDA ${this.wave} CONCLUÍDA! +$${reward}`,
        color: xpRes.leveledUp ? '#FDE047' : '#4ADE80',
        token: this.toastToken++,
      };
      this.emitHud(true);
    }
  }

  private pickZombieLevelForThreat(): number {
    const maxLvl = Math.min(8, Math.max(1, this.currentThreatLevel));
    if (maxLvl === 1) return 1;
    const roll = Math.random();
    if (roll < 0.45) return maxLvl;
    if (roll < 0.78) return Math.max(1, maxLvl - 1);
    return 1 + Math.floor(Math.random() * maxLvl);
  }

  private spawnWaveZombie(): void {
    const level = this.pickZombieLevelForThreat();
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 360 + Math.random() * 240;
      const sx = this.player.x + Math.cos(angle) * dist;
      const sy = this.player.y + Math.sin(angle) * dist;
      const blocked =
        this.cachedObstacles.some((o) => circleIntersectsRect(sx, sy, 26, o)) ||
        this.cachedBarrels.some((b) => Math.hypot(b.x - sx, b.y - sy) < 34);
      if (!blocked) {
        this.spawnZombieAt(sx, sy, level);
        return;
      }
    }
    const angle = Math.random() * Math.PI * 2;
    this.spawnZombieAt(this.player.x + Math.cos(angle) * 520, this.player.y + Math.sin(angle) * 520, level);
  }

  private spawnWaveBoss(): void {
    const bossNames = ['TITÃ COLOSSAL', 'TIRANO ALFA', 'COLOSSO SOMBRIO', 'SENHOR DA HORDA'];
    const bossName = bossNames[Math.floor((this.wave / 5 - 1) % bossNames.length)];
    for (let attempt = 0; attempt < 16; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 380 + Math.random() * 140;
      const sx = this.player.x + Math.cos(angle) * dist;
      const sy = this.player.y + Math.sin(angle) * dist;
      const blocked = this.cachedObstacles.some((o) => circleIntersectsRect(sx, sy, 34, o));
      if (!blocked) {
        this.spawnZombieAt(sx, sy, 8, { forceBoss: true, bossName });
        this.waveSpawned = Math.min(this.waveTotal, this.waveSpawned + 1);
        this.pickupToast = {
          label: `CHEFE: ${bossName} CHEGOU!`,
          color: '#F87171',
          token: this.toastToken++,
        };
        return;
      }
    }
    const angle = Math.random() * Math.PI * 2;
    this.spawnZombieAt(this.player.x + Math.cos(angle) * 440, this.player.y + Math.sin(angle) * 440, 8, {
      forceBoss: true,
      bossName,
    });
    this.waveSpawned = Math.min(this.waveTotal, this.waveSpawned + 1);
    this.pickupToast = {
      label: `CHEFE: ${bossName} CHEGOU!`,
      color: '#F87171',
      token: this.toastToken++,
    };
  }

  private spawnZombieAt(
    x: number,
    y: number,
    level: number,
    opts?: { forceBoss?: boolean; bossName?: string }
  ): void {
    const arch = ZOMBIE_ARCHETYPES[Math.min(ZOMBIE_ARCHETYPES.length - 1, Math.max(0, level - 1))];
    const isBoss = Boolean(arch.isBoss || opts?.forceBoss);
    const radius = isBoss ? Math.max(arch.radius, 28) : arch.radius;
    const safePos = pushOutOfPrisonSafezone(x, y, radius + 24, this.mapTheme);
    const spawnX = safePos.x;
    const spawnY = safePos.y;
    const waveScale = 1 + (this.wave - 1) * 0.08;
    const bossHpBoost = opts?.forceBoss ? 1.25 : 1;
    const hp = Math.round(arch.hp * waveScale * bossHpBoost);
    this.zombies.push({
      id: this.nextEntityId++,
      x: spawnX,
      y: spawnY,
      angle: Math.atan2(this.player.y - spawnY, this.player.x - spawnX),
      radius,
      hp,
      maxHp: hp,
      speed: arch.speed * (1 + (this.wave - 1) * 0.025),
      damage: arch.damage,
      level: arch.level,
      attackCooldown: 0,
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
      bossAbilityCooldown: isBoss ? 4.5 : undefined,
      bossChargeTimer: isBoss ? 0 : undefined,
      bossChargeDirX: 0,
      bossChargeDirY: 0,
      bossSummoned: false,
      bossName: isBoss ? opts?.bossName ?? arch.name.toUpperCase() : undefined,
    });
  }

  private updateAirdrop(dt: number): void {
    if (!this.airdrop) {
      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0) {
        this.spawnAirdrop();
        this.airdropTimer = AIRDROP_INTERVAL_SEC;
      }
      return;
    }

    const drop = this.airdrop;
    if (drop.fallTimer > 0) {
      drop.fallTimer = Math.max(0, drop.fallTimer - dt);
      if (drop.fallTimer === 0) {
        this.addShake(0.18, 3.2);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this.spawnParticle(drop.x, drop.y, Math.cos(a) * 110, Math.sin(a) * 110, '#FBBF24', 3.2, 0.35);
        }
      }
      return;
    }

    drop.life -= dt;
    if (drop.life <= 0) {
      this.airdrop = null;
      return;
    }

    // Collect airdrop on proximity
    const d = Math.hypot(this.player.x - drop.x, this.player.y - drop.y);
    if (d <= PICKUP_RADIUS + 14) {
      this.airdrop = null;
      const bonusMoney = 120 + this.wave * 25;
      this.player.money += bonusMoney;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
      this.addAmmoByType('9mm', 24);
      this.addAmmoByType('12G', 10);
      this.addAmmoByType('7.62', 18);
      if (this.player.grenades < this.player.maxGrenades) {
        this.player.grenades += 1;
      }
      if (this.player.mines < this.player.maxMines) {
        this.player.mines += 1;
      }
      this.stats.itemsCollected += 1;
      this.sound.playPurchase();
      this.pickupToast = {
        label: `AIRDROP COLETADO! +$${bonusMoney} · MUNIÇÃO & +35 HP`,
        color: '#FDE047',
        token: this.toastToken++,
      };
      this.emitHud(true);
    }
  }

  private spawnAirdrop(): void {
    const p = PRISON_SAFEZONE;
    let ax = this.player.x + 260;
    let ay = this.player.y - 160;
    let found = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 210 + Math.random() * 280;
      const cx = this.player.x + Math.cos(a) * dist;
      const cy = this.player.y + Math.sin(a) * dist;
      if (isInsidePrisonSafezone(cx, cy, this.mapTheme, 64)) continue;
      const blocked =
        this.cachedObstacles.some((o) => circleIntersectsRect(cx, cy, 42, o)) ||
        this.cachedBarrels.some((b) => Math.hypot(b.x - cx, b.y - cy) < 50);
      if (!blocked) {
        ax = cx;
        ay = cy;
        found = true;
        break;
      }
    }
    if (!found && isInsidePrisonSafezone(ax, ay, this.mapTheme, 64)) {
      const gateOptions = [
        { x: p.x - 170, y: 0 },
        { x: p.cx, y: p.y + p.h + 170 },
      ];
      const chosen =
        gateOptions.find((g) => !this.cachedObstacles.some((o) => circleIntersectsRect(g.x, g.y, 42, o))) ||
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
    this.sound.playAirdropDrop();
    this.pickupToast = {
      label: 'AIRDROP DE SUPRIMENTOS A CAMINHO!',
      color: '#FBBF24',
      token: this.toastToken++,
    };
    this.emitHud(true);
  }

  private updateBarrels(dt: number): void {
    let removedAny = false;
    for (let i = this.cachedBarrels.length - 1; i >= 0; i--) {
      const b = this.cachedBarrels[i];
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.fuseTimer > 0) {
        b.fuseTimer -= dt;
        if (b.fuseTimer <= 0) {
          const sec = this.sectors.get(b.sectorKey);
          if (sec) {
            sec.barrels = sec.barrels.filter((item) => item.id !== b.id);
          }
          removedAny = true;
          this.triggerExplosion(b.x, b.y, BARREL_BLAST_RADIUS, BARREL_DAMAGE, 'barrel');
        }
      }
    }
    if (removedAny) {
      this.rebuildActiveWorldLists();
    }
  }

  private damageBarrel(b: ExplosiveBarrel, dmg: number): void {
    if (b.fuseTimer > 0) return;
    b.hp -= dmg;
    b.hitFlash = 0.08;
    this.sound.playBarrelHit();
    if (b.hp <= 0) {
      b.fuseTimer = 0.04;
    }
  }

  private updateTurrets(dt: number): void {
    const keep: Turret[] = [];
    for (const t of this.turrets) {
      t.life -= dt;
      if (t.life <= 0) continue;
      t.fireCooldown = Math.max(0, t.fireCooldown - dt);
      t.muzzleFlash = Math.max(0, t.muzzleFlash - dt);

      const target = this.findNearestVisibleZombie(t.range, t.x, t.y);
      if (target) {
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.fireCooldown <= 0) {
          t.fireCooldown = t.fireRateSec;
          t.muzzleFlash = 0.06;
          const mx = t.x + Math.cos(t.angle) * 18;
          const my = t.y + Math.sin(t.angle) * 18;
          this.projectiles.push({
            id: this.nextEntityId++,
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
            shotGroupId: -1, // Turret shots don't skew player shot accuracy
          });
          this.sound.playTurretShoot();
        }
      }
      keep.push(t);
    }
    this.turrets = keep;
  }

  private updateHenchmen(dt: number): void {
    if (this.henchmen.length === 0) return;
    const p = this.player;
    const dmg = getHenchmanDamage(this.henchmanDamageLv);
    const fireRateSec = getHenchmanFireRateSec(this.henchmanFireRateLv);
    const range = getHenchmanRange(this.henchmanRangeLv);

    for (let i = 0; i < this.henchmen.length; i++) {
      const h = this.henchmen[i];
      h.fireCooldown = Math.max(0, h.fireCooldown - dt);
      h.hitFlash = Math.max(0, h.hitFlash - dt);
      h.muzzleFlash = Math.max(0, h.muzzleFlash - dt);

      const offset = this.getHenchmanFormationOffset(h.slotIndex);
      const goalX = p.x + offset.x;
      const goalY = p.y + offset.y;
      const dx = goalX - h.x;
      const dy = goalY - h.y;
      const dist = Math.hypot(dx, dy);

      // Leash teleport if somehow trapped very far behind walls
      if (Math.hypot(p.x - h.x, p.y - h.y) > 560) {
        h.x = goalX;
        h.y = goalY;
      } else if (dist > 6) {
        const speedMult = dist > 190 ? 1.45 : dist < 24 ? 0.65 : 1;
        const step = Math.min(dist, HENCHMAN_FOLLOW_SPEED * speedMult * dt);
        h.x += (dx / dist) * step;
        h.y += (dy / dist) * step;
        h.walkPhase += step * 0.16;
      }

      // Soft separation from other capangas
      for (let j = i + 1; j < this.henchmen.length; j++) {
        const other = this.henchmen[j];
        const sx = other.x - h.x;
        const sy = other.y - h.y;
        const sd = Math.hypot(sx, sy);
        const minD = h.radius + other.radius + 10;
        if (sd > 0.001 && sd < minD) {
          const push = (minD - sd) * 0.5;
          const nx = sx / sd;
          const ny = sy / sd;
          h.x -= nx * push;
          h.y -= ny * push;
          other.x += nx * push;
          other.y += ny * push;
        }
      }

      // Keep clear of player
      const pdx = h.x - p.x;
      const pdy = h.y - p.y;
      const pdist = Math.hypot(pdx, pdy);
      const minPD = h.radius + p.radius + 14;
      if (pdist > 0.001 && pdist < minPD) {
        h.x = p.x + (pdx / pdist) * minPD;
        h.y = p.y + (pdy / pdist) * minPD;
      }

      // Obstacle collisions
      for (let k = 0; k < this.cachedObstacles.length; k++) {
        const obs = this.cachedObstacles[k];
        if (Math.abs(h.x - (obs.x + obs.w * 0.5)) > 140 || Math.abs(h.y - (obs.y + obs.h * 0.5)) > 140) {
          continue;
        }
        const res = resolveCircleRect(h.x, h.y, h.radius, obs);
        if (res.hit) {
          h.x = res.x;
          h.y = res.y;
        }
      }

      // Barrel collisions
      for (let bIdx = 0; bIdx < this.cachedBarrels.length; bIdx++) {
        const b = this.cachedBarrels[bIdx];
        const bx = h.x - b.x;
        const by = h.y - b.y;
        const bd = Math.hypot(bx, by);
        const minB = h.radius + b.radius;
        if (bd > 0.001 && bd < minB) {
          h.x = b.x + (bx / bd) * minB;
          h.y = b.y + (by / bd) * minB;
        }
      }

      // Auto-target nearest visible zombie in range
      const target = this.findNearestVisibleZombie(range, h.x, h.y);
      if (target) {
        h.angle = Math.atan2(target.y - h.y, target.x - h.x);
        if (h.fireCooldown <= 0) {
          h.fireCooldown = fireRateSec;
          h.muzzleFlash = 0.06;
          const mx = h.x + Math.cos(h.angle) * 18;
          const my = h.y + Math.sin(h.angle) * 18;
          this.projectiles.push({
            id: this.nextEntityId++,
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
          this.sound.playTurretShoot();
        }
      } else if (dist > 14) {
        h.angle = Math.atan2(dy, dx);
      } else {
        h.angle = p.angle;
      }
    }
  }

  private damageHenchman(h: Henchman, amount: number): void {
    h.hp = Math.max(0, h.hp - amount);
    h.hitFlash = 0.14;
    if (h.hp <= 0) {
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 140;
        this.spawnParticle(h.x, h.y, Math.cos(a) * spd, Math.sin(a) * spd, '#38BDF8', 2.8, 0.35);
      }
      this.henchmen = this.henchmen.filter((item) => item.id !== h.id);
      this.pickupToast = {
        label: `CAPANGA C${h.slotIndex + 1} ABATIDO!`,
        color: '#F87171',
        token: this.toastToken++,
      };
      this.emitHud(true);
    }
  }

  private updateMines(dt: number): void {
    const keep: ProximityMine[] = [];
    for (const m of this.mines) {
      m.age += dt;
      if (m.armTimer > 0) {
        m.armTimer = Math.max(0, m.armTimer - dt);
        keep.push(m);
        continue;
      }

      const triggered = this.zombies.some(
        (z) => Math.hypot(z.x - m.x, z.y - m.y) <= m.triggerRadius + z.radius * 0.5
      );
      if (triggered) {
        this.triggerExplosion(m.x, m.y, m.blastRadius, m.damage, 'grenade');
      } else {
        keep.push(m);
      }
    }
    this.mines = keep;
  }

  private updateProjectiles(dt: number): void {
    const keep: Projectile[] = [];
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      pr.prevX = pr.x;
      pr.prevY = pr.y;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0) continue;

      let hitWall = false;
      for (let j = 0; j < this.cachedObstacles.length; j++) {
        const obs = this.cachedObstacles[j];
        if (pr.x >= obs.x && pr.x <= obs.x + obs.w && pr.y >= obs.y && pr.y <= obs.y + obs.h) {
          hitWall = true;
          this.spawnParticle(pr.x, pr.y, -pr.vx * 0.12, -pr.vy * 0.12, '#94A3B8', 2.2, 0.16);
          break;
        }
      }
      if (!hitWall) {
        const prisonObs = getPrisonObstacles(this.mapTheme);
        for (let j = 0; j < prisonObs.length; j++) {
          const obs = prisonObs[j];
          if (pr.x >= obs.x && pr.x <= obs.x + obs.w && pr.y >= obs.y && pr.y <= obs.y + obs.h) {
            hitWall = true;
            this.spawnParticle(pr.x, pr.y, -pr.vx * 0.12, -pr.vy * 0.12, '#94A3B8', 2.2, 0.16);
            break;
          }
        }
      }
      if (hitWall) continue;

      // Check explosive barrels
      let hitBarrel = false;
      for (let bIdx = 0; bIdx < this.cachedBarrels.length; bIdx++) {
        const barrel = this.cachedBarrels[bIdx];
        if (segmentCircleIntersect(pr.prevX, pr.prevY, pr.x, pr.y, barrel.x, barrel.y, barrel.radius + 3)) {
          hitBarrel = true;
          this.damageBarrel(barrel, pr.damage);
          this.spawnParticle(pr.x, pr.y, -pr.vx * 0.15, -pr.vy * 0.15, '#FBBF24', 2.6, 0.18);
          break;
        }
      }
      if (hitBarrel) continue;

      // Check zombies
      let hitZombie = false;
      for (let k = this.zombies.length - 1; k >= 0; k--) {
        const z = this.zombies[k];
        if (segmentCircleIntersect(pr.prevX, pr.prevY, pr.x, pr.y, z.x, z.y, z.radius + 3)) {
          hitZombie = true;
          if (pr.shotGroupId >= 0 && !this.hitShotGroups.has(pr.shotGroupId)) {
            this.hitShotGroups.add(pr.shotGroupId);
            this.stats.shotsHit += 1;
            if (this.hitShotGroups.size > 400) {
              this.hitShotGroups.clear();
            }
          }
          const armorMult =
            pr.weaponId === 'plasma'
              ? 0
              : pr.weaponId === 'sniper' || pr.weaponId === 'revolver'
              ? z.armorRatio * 0.15
              : pr.weaponId === 'shotgun' || pr.weaponId === 'autoshotgun' || pr.weaponId === 'rifle' || pr.weaponId === 'lmg'
              ? z.armorRatio * 0.35
              : z.armorRatio;
          const dealt = pr.damage * (1 - armorMult);
          const spd = Math.hypot(pr.vx, pr.vy) || 1;
          const kbStrength = WEAPON_KNOCKBACK[pr.weaponId];
          this.damageZombie(z, dealt, pr.x, pr.y, (pr.vx / spd) * kbStrength, (pr.vy / spd) * kbStrength);
          break;
        }
      }

      if (!hitZombie) {
        keep.push(pr);
      }
    }
    this.projectiles = keep;
  }

  private damageZombie(z: Zombie, amount: number, hitX: number, hitY: number, kbX = 0, kbY = 0): void {
    z.hp -= amount;
    z.hitFlash = 0.09;

    // Knockback scaled by zombie mass (Brutamontes / Chefe Alfa resist more)
    const kbResist = z.isBoss ? 0.12 : z.level === 4 ? 0.38 : z.level === 6 ? 0.55 : 1.0;
    z.kbX += kbX * kbResist;
    z.kbY += kbY * kbResist;

    this.sound.playHit();

    for (let i = 0; i < 3; i++) {
      this.spawnParticle(
        hitX,
        hitY,
        (Math.random() - 0.5) * 110,
        (Math.random() - 0.5) * 110,
        '#4ADE80',
        2.5,
        0.2
      );
    }

    if (z.hp <= 0) {
      this.killZombie(z);
    }
  }

  private killZombie(z: Zombie): void {
    const idx = this.zombies.indexOf(z);
    if (idx === -1) return;
    this.zombies.splice(idx, 1);

    // Combo progression
    const p = this.player;
    p.comboCount += 1;
    p.comboTimer = p.comboMaxTimer;
    const prevMult = p.comboMultiplier;
    p.comboMultiplier = Math.min(COMBO_MAX_MULTIPLIER, 1 + Math.floor(p.comboCount / 3));
    if (p.comboMultiplier > prevMult) {
      this.sound.playComboUp(p.comboMultiplier);
    }

    const sectorRewardMult = SECTOR_KIND_META[this.activeSectorKind].rewardMult;
    const earnedScore = Math.round(z.scoreReward * p.comboMultiplier);
    const earnedMoney = Math.round(z.moneyReward * sectorRewardMult * (1 + (p.comboMultiplier - 1) * 0.25));

    this.waveKilled += 1;
    p.kills += 1;
    this.stats.zombiesKilled += 1;
    p.score += earnedScore;
    p.money += earnedMoney;
    this.stats.totalScore = p.score;

    this.sound.playZombieDeath();

    if (z.toxicOnDeath) {
      this.toxicClouds.push({
        id: this.nextEntityId++,
        x: z.x,
        y: z.y,
        radius: 68,
        elapsed: 0,
        duration: 4.5,
        tickCooldown: 0.4,
      });
    }
    if (z.explosive) {
      this.triggerExplosion(z.x, z.y, 110, 95, 'volatile');
    }

    const dropChance = z.isBoss ? 1.0 : this.activeSectorKind === 'armazem' ? 0.48 : 0.34;
    if (Math.random() < dropChance) {
      const roll = Math.random();
      let kind: LootKind = '9mm';
      if (roll < 0.36) kind = '9mm';
      else if (roll < 0.6) kind = '12G';
      else if (roll < 0.8) kind = '7.62';
      else kind = 'hp';
      if (kind === 'hp' || !isInsidePrisonSafezone(z.x, z.y, this.mapTheme, 12)) {
        this.loot.push(this.createLootItem(z.x, z.y, kind, LOOT_META[kind].amount));
      }
    }

    const xpReward = z.isBoss ? 130 : z.level >= 5 ? 24 : 10;
    const xpRes = addProgressionXp(xpReward);
    if (xpRes.newlyUnlockedSkin) {
      this.pickupToast = {
        label: `NOVA SKIN: ${xpRes.newlyUnlockedSkin.name.toUpperCase()}! (Nv.${xpRes.state.level})`,
        color: '#FDE047',
        token: this.toastToken++,
      };
    } else if (xpRes.leveledUp) {
      this.pickupToast = {
        label: `SUBIU PARA NÍVEL ${xpRes.state.level}!`,
        color: '#FDE047',
        token: this.toastToken++,
      };
    } else if (z.isBoss) {
      this.pickupToast = {
        label: `CHEFE DERROTADO! +$${earnedMoney} +${xpReward} XP`,
        color: '#FDE047',
        token: this.toastToken++,
      };
    }

    this.checkThreatLevelUp();
    this.emitHud(true);
  }

  private checkThreatLevelUp(): void {
    const info = getThreatLevelForScore(this.player.score);
    if (info.level > this.currentThreatLevel) {
      this.currentThreatLevel = info.level;
      this.pickupToast = {
        label: `AMEAÇA NV.${info.level}: ${info.archetype.name.toUpperCase()}`,
        color: '#FBBF24',
        token: this.toastToken++,
      };
    }
  }

  private updateGrenades(dt: number): void {
    const active: Grenade[] = [];
    for (const g of this.grenades) {
      g.elapsed += dt;
      const t = Math.min(1, g.elapsed / g.duration);
      g.x = g.startX + (g.targetX - g.startX) * t;
      g.y = g.startY + (g.targetY - g.startY) * t;
      g.z = Math.sin(t * Math.PI) * 56;
      if (t >= 1) {
        this.triggerExplosion(g.targetX, g.targetY, g.blastRadius, g.damage, 'grenade');
      } else {
        active.push(g);
      }
    }
    this.grenades = active;
  }

  private triggerExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    kind: 'grenade' | 'volatile' | 'barrel'
  ): void {
    this.explosions.push({
      id: this.nextEntityId++,
      x,
      y,
      radius,
      elapsed: 0,
      duration: 0.44,
      kind: kind === 'barrel' ? 'grenade' : kind,
    });
    this.addShake(0.25, kind === 'barrel' ? 8 : kind === 'grenade' ? 7 : 5.5);
    this.sound.playExplosion();

    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 210;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        i % 2 === 0 ? '#FBBF24' : '#EF4444',
        3.8,
        0.38
      );
    }

    // Chain-reaction nearby explosive barrels!
    for (const b of this.cachedBarrels) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d > 2 && d <= radius + 24 && b.fuseTimer <= 0) {
        b.fuseTimer = BARREL_CHAIN_FUSE_SEC;
        b.hitFlash = 0.12;
      }
    }

    // Damage & knock back zombies
    const targets = [...this.zombies];
    for (const z of targets) {
      const dx = z.x - x;
      const dy = z.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= radius + z.radius) {
        const falloff = 1 - Math.min(0.55, d / (radius * 1.45));
        const dealt = kind === 'volatile' ? damage * 0.65 * falloff : damage * falloff;
        const inv = d > 0.1 ? 1 / d : 0;
        this.damageZombie(z, dealt, z.x, z.y, dx * inv * 320 * falloff, dy * inv * 320 * falloff);
      }
    }

    // Volatile or barrel hurts player if very close
    if (kind === 'volatile' || kind === 'barrel') {
      const pd = Math.hypot(this.player.x - x, this.player.y - y);
      if (pd <= radius * 0.72) {
        this.damagePlayer(kind === 'barrel' ? 22 : 28);
      }
    }
  }

  private updateZombies(dt: number): void {
    const p = this.player;
    const len = this.zombies.length;

    for (let i = 0; i < len; i++) {
      const z = this.zombies[i];
      if (!z) continue;
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      z.slowTimer = Math.max(0, z.slowTimer - dt);
      z.stunTimer = Math.max(0, z.stunTimer - dt);

      // Apply & decay knockback velocity
      if (Math.abs(z.kbX) > 1 || Math.abs(z.kbY) > 1) {
        z.x += z.kbX * dt;
        z.y += z.kbY * dt;
        const damp = Math.exp(-11 * dt);
        z.kbX *= damp;
        z.kbY *= damp;
      }

      const pdx = p.x - z.x;
      const pdy = p.y - z.y;
      const pDist = Math.hypot(pdx, pdy);

      let targetHenchman: Henchman | null = null;
      let targetX = p.x;
      let targetY = p.y;
      let targetRadius = p.radius;
      let dist = pDist;

      for (let hi = 0; hi < this.henchmen.length; hi++) {
        const h = this.henchmen[hi];
        const hd = Math.hypot(h.x - z.x, h.y - z.y);
        if (hd < dist - 12) {
          dist = hd;
          targetHenchman = h;
          targetX = h.x;
          targetY = h.y;
          targetRadius = h.radius;
        }
      }

      const dx = targetX - z.x;
      const dy = targetY - z.y;
      if (dist > 0.1) {
        z.angle = Math.atan2(dy, dx);
      }

      if (z.isBoss && z.stunTimer <= 0) {
        // One-time summon of 2 fast minions at 50% HP
        if (!z.bossSummoned && z.hp <= z.maxHp * 0.5) {
          z.bossSummoned = true;
          for (let m = 0; m < 2; m++) {
            const ang = Math.atan2(dy, dx) + (m === 0 ? -1.1 : 1.1);
            this.spawnZombieAt(z.x + Math.cos(ang) * 44, z.y + Math.sin(ang) * 44, Math.min(3, Math.max(2, this.currentThreatLevel)));
          }
          this.pickupToast = {
            label: `${z.bossName ?? 'CHEFE'} INVOCOU 2 REFORÇOS!`,
            color: '#FB923C',
            token: this.toastToken++,
          };
        }

        // Periodic charge dash toward player
        const chargeLeft = z.bossChargeTimer ?? 0;
        if (chargeLeft > 0) {
          z.bossChargeTimer = Math.max(0, chargeLeft - dt);
          const spd = z.speed * 2.35 * (z.slowTimer > 0 ? 0.55 : 1);
          z.x += (z.bossChargeDirX ?? 0) * spd * dt;
          z.y += (z.bossChargeDirY ?? 0) * spd * dt;
          z.walkPhase += dt * spd * 0.12;
        } else {
          z.bossAbilityCooldown = (z.bossAbilityCooldown ?? 4.5) - dt;
          if (z.bossAbilityCooldown <= 0 && dist > 90 && dist < 380) {
            z.bossAbilityCooldown = 5.5;
            z.bossChargeTimer = 0.65;
            const lenD = Math.max(0.1, dist);
            z.bossChargeDirX = dx / lenD;
            z.bossChargeDirY = dy / lenD;
          } else if (dist > z.radius + targetRadius - 4) {
            const speedMult = z.slowTimer > 0 ? 0.42 : 1;
            z.x += (dx / Math.max(0.1, dist)) * z.speed * speedMult * dt;
            z.y += (dy / Math.max(0.1, dist)) * z.speed * speedMult * dt;
            z.walkPhase += dt * (z.speed * 0.095) * speedMult;
          }
        }
      } else if (z.stunTimer <= 0 && dist > z.radius + targetRadius - 4) {
        const speedMult = z.slowTimer > 0 ? 0.42 : 1;
        z.x += (dx / Math.max(0.1, dist)) * z.speed * speedMult * dt;
        z.y += (dy / Math.max(0.1, dist)) * z.speed * speedMult * dt;
        z.walkPhase += dt * (z.speed * 0.095) * speedMult;
      }

      for (let j = i + 1; j < len; j++) {
        const other = this.zombies[j];
        if (!other) continue;
        const sx = other.x - z.x;
        const sy = other.y - z.y;
        const sd = Math.hypot(sx, sy);
        const minD = z.radius + other.radius + 4;
        if (sd > 0.001 && sd < minD) {
          const push = (minD - sd) * 0.5;
          const nx = sx / sd;
          const ny = sy / sd;
          z.x -= nx * push * 0.6;
          z.y -= ny * push * 0.6;
          other.x += nx * push * 0.6;
          other.y += ny * push * 0.6;
        }
      }

      // Obstacle collisions
      for (let k = 0; k < this.cachedObstacles.length; k++) {
        const obs = this.cachedObstacles[k];
        if (Math.abs(z.x - (obs.x + obs.w * 0.5)) > 140 || Math.abs(z.y - (obs.y + obs.h * 0.5)) > 140) {
          continue;
        }
        const res = resolveCircleRect(z.x, z.y, z.radius, obs);
        if (res.hit) {
          z.x = res.x;
          z.y = res.y;
        }
      }

      // Barrel collision
      for (let bIdx = 0; bIdx < this.cachedBarrels.length; bIdx++) {
        const b = this.cachedBarrels[bIdx];
        const bx = z.x - b.x;
        const by = z.y - b.y;
        const bd = Math.hypot(bx, by);
        const minB = z.radius + b.radius;
        if (bd > 0.001 && bd < minB) {
          z.x = b.x + (bx / bd) * minB;
          z.y = b.y + (by / bd) * minB;
        }
      }

      // Prison Safezone anti-zombie barrier (blocks zombies & bosses even during dash/knockback)
      const prisonPush = pushOutOfPrisonSafezone(z.x, z.y, z.radius, this.mapTheme);
      if (prisonPush.blocked) {
        z.x = prisonPush.x;
        z.y = prisonPush.y;
        z.kbX = 0;
        z.kbY = 0;
        if (z.isBoss && (z.bossChargeTimer ?? 0) > 0) {
          z.bossChargeTimer = 0;
        }
      }

      const targetInsideSafezone = isInsidePrisonSafezone(targetX, targetY, this.mapTheme, 0);
      if (
        !targetInsideSafezone &&
        dist <= z.radius + targetRadius + 4 &&
        z.attackCooldown <= 0 &&
        z.stunTimer <= 0
      ) {
        if (z.explosive) {
          this.killZombie(z);
          continue;
        }
        if (targetHenchman) {
          this.damageHenchman(targetHenchman, z.damage);
        } else {
          this.damagePlayer(z.damage);
        }
        z.attackCooldown = 0.72;
      }
    }
  }

  private damagePlayer(rawAmount: number): void {
    const p = this.player;
    if (p.invulnTime > 0 || this.phase !== 'playing') return;

    let remaining = rawAmount;
    if (p.armor > 0) {
      const absorbed = Math.min(p.armor, remaining);
      p.armor -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      p.hp = Math.max(0, p.hp - remaining);
    }

    p.hurtFlash = 0.22;
    p.invulnTime = 0.22;
    this.hurtToken += 1;
    this.sound.playHurt();

    if (p.hp <= 0) {
      this.handleGameOver();
    } else {
      this.emitHud(true);
    }
  }

  private handleGameOver(): void {
    this.phase = 'gameover';
    this.input.resetMovement();
    this.stats.totalScore = this.player.score;
    this.stats.wavesSurvived = this.wave;
    const saved = saveHighScores(this.stats.totalScore, this.stats.wavesSurvived, this.stats.survivalSeconds);
    this.isNewRecord = saved.isNewRecord;
    this.sound.playGameOver();
    this.callbacks.onGameOver(this.buildHudSnapshot());
  }

  private updateLoot(dt: number): void {
    const p = this.player;
    const keep: LootItem[] = [];
    for (let i = 0; i < this.loot.length; i++) {
      const item = this.loot[i];
      if (item.kind !== 'hp' && isInsidePrisonSafezone(item.x, item.y, this.mapTheme, 0)) {
        continue;
      }
      item.age += dt;
      const dist = Math.hypot(item.x - p.x, item.y - p.y);
      if (dist <= PICKUP_RADIUS) {
        if (item.kind === 'hp') {
          if (p.hp >= p.maxHp) {
            keep.push(item);
            continue;
          }
          p.hp = Math.min(p.maxHp, p.hp + item.amount);
          this.pickupToast = {
            label: `+${item.amount} HP`,
            color: '#4ADE80',
            token: this.toastToken++,
          };
          this.sound.playPickup(true);
        } else {
          this.addAmmoByType(item.kind, item.amount);
          this.pickupToast = {
            label: `+${item.amount} ${item.kind}`,
            color: LOOT_META[item.kind].color,
            token: this.toastToken++,
          };
          this.sound.playPickup(false);
        }
        this.stats.itemsCollected += 1;
        addProgressionXp(5);
        this.emitHud(true);
      } else {
        if (item.sectorKey || item.age < 140) {
          keep.push(item);
        }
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
        const d = Math.hypot(this.player.x - c.x, this.player.y - c.y);
        if (d <= c.radius) {
          this.damagePlayer(8);
        }
      }
      return c.elapsed < c.duration;
    });

    const keepParticles: Particle[] = [];
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life > 0) keepParticles.push(pt);
    }
    this.particles = keepParticles;
  }

  private spawnParticle(x: number, y: number, vx: number, vy: number, color: string, size: number, life: number): void {
    if (this.particles.length > 110) return;
    this.particles.push({ x, y, vx, vy, color, size, life, maxLife: life });
  }

  private addShake(_duration: number, _intensity: number): void {
    // Screen shake disabled per user preference
  }

  private render(): void {
    const sectorKinds = new Map<string, SectorKind>();
    for (const [k, s] of this.sectors) {
      sectorKinds.set(k, s.kind);
    }

    this.renderer.render(this.ctx, this.width, this.height, {
      player: this.player,
      localSkinId: this.localSkinId,
      obstacles: this.cachedObstacles,
      barrels: this.cachedBarrels,
      props: this.cachedProps,
      turrets: this.turrets,
      mines: this.mines,
      henchmen: this.henchmen,
      airdrop: this.airdrop,
      zombies: this.zombies,
      loot: this.loot,
      projectiles: this.projectiles,
      grenades: this.grenades,
      explosions: this.explosions,
      empPulses: this.empPulses,
      toxicClouds: this.toxicClouds,
      particles: this.particles,
      sectorKinds,
      waveRemaining: Math.max(0, this.waveTotal - this.waveKilled),
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      time: this.elapsedTime,
      showLaser: this.phase === 'playing',
      mapTheme: this.mapTheme,
    });
  }

  private buildHudSnapshot(): HudSnapshot {
    const p = this.player;
    const activeState: WeaponState = p.ownedWeapons[p.activeWeaponIndex];
    const activeDef = WEAPON_DEFS[activeState.id];
    const threat = getThreatLevelForScore(p.score);
    const remaining = Math.max(0, this.waveTotal - this.waveKilled);

    return {
      wave: this.wave,
      botsAlive: this.zombies.length,
      waveTotal: this.waveTotal,
      waveRemaining: remaining,
      kills: p.kills,
      sectorX: this.activeSectorX,
      sectorY: this.activeSectorY,
      sectorKind: this.activeSectorKind,
      threatLevel: threat.level,
      threatMaxLevel: 8,
      threatName: threat.archetype.name,
      threatProgressPct: threat.progressPct,
      pointsToNextThreat: threat.pointsToNext,
      money: p.money,
      score: p.score,
      comboCount: p.comboCount,
      comboMultiplier: p.comboMultiplier,
      comboTimer: p.comboTimer,
      comboMaxTimer: p.comboMaxTimer,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      armor: Math.ceil(p.armor),
      maxArmor: p.maxArmor,
      armorTier: p.armorTier,
      jumpLevel: p.jumpLevel,
      jumpCooldown: p.jumpCooldown,
      jumpMaxCooldown: p.jumpMaxCooldown,
      empLevel: p.empLevel,
      empCooldown: p.empCooldown,
      empMaxCooldown: p.empMaxCooldown,
      grenades: p.grenades,
      maxGrenades: p.maxGrenades,
      turrets: p.turrets,
      maxTurrets: p.maxTurrets,
      mines: p.mines,
      maxMines: p.maxMines,
      henchmen: {
        count: this.henchmen.length,
        maxCount: MAX_HENCHMEN,
        damageLevel: this.henchmanDamageLv,
        fireRateLevel: this.henchmanFireRateLv,
        hpLevel: this.henchmanHpLv,
        rangeLevel: this.henchmanRangeLv,
        damagedCount: this.henchmen.filter((h) => h.hp < h.maxHp).length,
        members: this.henchmen
          .slice()
          .sort((a, b) => a.slotIndex - b.slotIndex)
          .map((h) => ({
            slotIndex: h.slotIndex,
            hp: Math.ceil(h.hp),
            maxHp: h.maxHp,
          })),
      },
      activeAirdrop: this.airdrop
        ? {
            x: this.airdrop.x,
            y: this.airdrop.y,
            falling: this.airdrop.fallTimer > 0,
            timeLeft: Math.ceil(this.airdrop.life),
          }
        : null,
      activeBoss: (() => {
        const b = this.zombies.find((z) => z.isBoss);
        if (!b) return null;
        return {
          name: b.bossName ?? 'CHEFE',
          hp: Math.max(0, Math.ceil(b.hp)),
          maxHp: b.maxHp,
          level: b.level,
          charging: Boolean(b.bossChargeTimer && b.bossChargeTimer > 0),
        };
      })(),
      activeWeapon: {
        id: activeDef.id,
        name: activeDef.name,
        fireMode: activeDef.fireMode,
        ammoType: activeDef.ammoType,
        magCurrent: activeState.magCurrent,
        magSize: getUpgradedMagSize(activeState.id, activeState.magLevel),
        reserveAmmo: activeState.reserveAmmo,
        reloading: p.reloadTimeLeft > 0,
        reloadProgress: p.reloadDuration > 0 ? Math.max(0, 1 - p.reloadTimeLeft / p.reloadDuration) : 0,
      },
      slots: p.ownedWeapons.map((w, idx) => {
        const d = WEAPON_DEFS[w.id];
        return {
          id: d.id,
          slot: d.slot,
          name: d.name,
          shortName: d.shortName,
          ammoType: d.ammoType,
          magCurrent: w.magCurrent,
          magSize: getUpgradedMagSize(w.id, w.magLevel),
          reserveAmmo: w.reserveAmmo,
          damageLevel: w.damageLevel,
          fireRateLevel: w.fireRateLevel,
          magLevel: w.magLevel,
          reloadLevel: w.reloadLevel,
          active: idx === p.activeWeaponIndex,
        };
      }),
      waveBanner: this.waveBanner,
      pickupToast: this.pickupToast,
      hurtToken: this.hurtToken,
      nearVendor: isNearPrisonVendor(p.x, p.y, this.mapTheme),
      stats: { ...this.stats },
      isNewRecord: this.isNewRecord,
    };
  }

  private emitHud(force: boolean): void {
    if (force) {
      this.hudEmitTimer = 0;
    }
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  public getSectorSize(): number {
    return SECTOR_SIZE;
  }
}
