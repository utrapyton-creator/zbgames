export type PlatformMode = 'pc' | 'mobile';
export type MapTheme = 'city' | 'classic';
export type AmmoType = '9mm' | '12G' | '7.62';
export type WeaponId =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'revolver'
  | 'autoshotgun'
  | 'lmg'
  | 'sniper'
  | 'plasma';
export type WeaponUpgradeStat = 'damage' | 'fireRate' | 'mag' | 'reload';
export type GamePhase = 'platform_select' | 'playing' | 'paused_shop' | 'paused_help' | 'gameover';
export type ObstacleStyle =
  | 'crate_orange'
  | 'container_blue'
  | 'container_green'
  | 'block_slate'
  | 'house_cottage'
  | 'house_cabin'
  | 'house_brick'
  | 'house_garage'
  | 'house_colonial'
  | 'house_modern'
  | 'house_farmhouse'
  | 'house_blue_siding'
  | 'house_victorian'
  | 'house_greenhouse'
  | 'house_diner'
  | 'house_stone_keep'
  | 'prison_wall'
  | 'prison_tower';
export type SectorKind = 'normal' | 'armazem' | 'corredores' | 'horda';
export type ShopCategory = 'armas' | 'defesa' | 'municao' | 'esquadrao' | 'melhorias';
export type HenchmanUpgradeStat = 'damage' | 'fireRate' | 'hp' | 'range';

export interface WeaponDef {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  ammoType: AmmoType;
  fireMode: 'semi' | 'auto';
  damage: number;
  fireRateMs: number;
  magSize: number;
  initialReserve: number;
  reloadMs: number;
  spreadRad: number;
  pellets: number;
  projectileSpeed: number;
  range: number;
  price: number;
  description: string;
  laserColor?: string;
}

export interface WeaponState {
  id: WeaponId;
  magCurrent: number;
  reserveAmmo: number;
  damageLevel: number;
  fireRateLevel: number;
  magLevel: number;
  reloadLevel: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  baseSpeed: number;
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
  fireCooldown: number;
  reloadTimeLeft: number;
  reloadDuration: number;
  hurtFlash: number;
  muzzleFlash: number;
  invulnTime: number;
}

export interface ZombieArchetype {
  level: number;
  name: string;
  description: string;
  minScore: number;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  scoreReward: number;
  moneyReward: number;
  bodyColor: string;
  headColor: string;
  armColor: string;
  accentColor: string;
  armorRatio?: number;
  toxicOnDeath?: boolean;
  explosive?: boolean;
  isBoss?: boolean;
}

export interface Zombie {
  id: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  level: number;
  attackCooldown: number;
  hitFlash: number;
  slowTimer: number;
  stunTimer: number;
  walkPhase: number;
  kbX: number;
  kbY: number;
  armorRatio: number;
  scoreReward: number;
  moneyReward: number;
  toxicOnDeath: boolean;
  explosive: boolean;
  isBoss: boolean;
  bossAbilityCooldown?: number;
  bossChargeTimer?: number;
  bossChargeDirX?: number;
  bossChargeDirY?: number;
  bossSummoned?: boolean;
  bossName?: string;
}

export interface ExplosiveBarrel {
  id: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  fuseTimer: number; // > 0 means about to explode in a chain reaction
  hitFlash: number;
  sectorKey: string;
}

export interface Turret {
  id: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  range: number;
  damage: number;
  fireRateSec: number;
  fireCooldown: number;
  life: number;
  maxLife: number;
  muzzleFlash: number;
}

export interface ProximityMine {
  id: number;
  x: number;
  y: number;
  radius: number;
  triggerRadius: number;
  blastRadius: number;
  damage: number;
  armTimer: number;
  age: number;
}

export interface Airdrop {
  id: number;
  x: number;
  y: number;
  fallTimer: number; // > 0 while parachuting down
  fallDuration: number;
  life: number;
  maxLife: number;
  opened: boolean;
}

export interface Henchman {
  id: number;
  slotIndex: number; // 0..3 -> C1..C4
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  hitFlash: number;
  muzzleFlash: number;
  walkPhase: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  extrude: number;
  style: ObstacleStyle;
  sectorKey: string;
  isHouseShell?: boolean;
  isWall?: boolean;
  enterable?: boolean;
  doorWidth?: number;
  houseGroupId?: string;
}

export type SectorPropKind = 'tree_oak' | 'tree_pine' | 'bush' | 'fence' | 'lamp' | 'puddle' | 'dirt_path';

export interface SectorProp {
  id: string;
  kind: SectorPropKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  radius?: number;
  angle?: number;
  variant?: number;
}

export type LootKind = AmmoType | 'hp';

export interface LootItem {
  id: number;
  x: number;
  y: number;
  kind: LootKind;
  amount: number;
  sectorKey?: string;
  bobOffset: number;
  age: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
  weaponId: WeaponId;
  shotGroupId: number;
}

export interface Grenade {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  z: number;
  elapsed: number;
  duration: number;
  blastRadius: number;
  damage: number;
}

export interface ExplosionFX {
  id: number;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
  kind: 'grenade' | 'volatile';
}

export interface EmpPulseFX {
  id: number;
  x: number;
  y: number;
  maxRadius: number;
  elapsed: number;
  duration: number;
}

export interface ToxicCloudFX {
  id: number;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
  tickCooldown: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface SectorData {
  sx: number;
  sy: number;
  key: string;
  kind: SectorKind;
  obstacles: Obstacle[];
  barrels: ExplosiveBarrel[];
  props: SectorProp[];
  lootSpawned: boolean;
}

export interface MatchStats {
  wavesSurvived: number;
  zombiesKilled: number;
  shotsFired: number;
  shotsHit: number;
  itemsCollected: number;
  survivalSeconds: number;
  totalScore: number;
}

export interface HighScores {
  bestScore: number;
  bestWave: number;
  bestTimeSeconds: number;
}

export interface HudWeaponSlot {
  id: WeaponId;
  slot: number;
  name: string;
  shortName: string;
  ammoType: AmmoType;
  magCurrent: number;
  magSize: number;
  reserveAmmo: number;
  damageLevel: number;
  fireRateLevel: number;
  magLevel: number;
  reloadLevel: number;
  active: boolean;
}

export interface HudSnapshot {
  wave: number;
  botsAlive: number;
  waveTotal: number;
  waveRemaining: number;
  kills: number;
  sectorX: number;
  sectorY: number;
  sectorKind: SectorKind;
  threatLevel: number;
  threatMaxLevel: number;
  threatName: string;
  threatProgressPct: number;
  pointsToNextThreat: number;
  money: number;
  score: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  comboMaxTimer: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorTier: number;
  jumpLevel: number;
  jumpCooldown: number;
  jumpMaxCooldown: number;
  empLevel: number;
  empCooldown: number;
  empMaxCooldown: number;
  grenades: number;
  maxGrenades: number;
  turrets: number;
  maxTurrets: number;
  mines: number;
  maxMines: number;
  henchmen: {
    count: number;
    maxCount: number;
    damageLevel: number;
    fireRateLevel: number;
    hpLevel: number;
    rangeLevel: number;
    damagedCount: number;
    members: { slotIndex: number; hp: number; maxHp: number }[];
  };
  activeAirdrop: { x: number; y: number; falling: boolean; timeLeft: number } | null;
  activeBoss: { name: string; hp: number; maxHp: number; level: number; charging?: boolean } | null;
  activeWeapon: {
    id: WeaponId;
    name: string;
    fireMode: 'semi' | 'auto';
    ammoType: AmmoType;
    magCurrent: number;
    magSize: number;
    reserveAmmo: number;
    reloading: boolean;
    reloadProgress: number;
  };
  slots: HudWeaponSlot[];
  waveBanner: { wave: number; token: number } | null;
  pickupToast: { label: string; color: string; token: number } | null;
  hurtToken: number;
  nearVendor?: boolean;
  stats: MatchStats;
  isNewRecord: boolean;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  moveX: number;
  moveY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  firing: boolean;
  justPressedFire: boolean;
}
