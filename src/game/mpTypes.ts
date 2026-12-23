import type {
  AmmoType,
  GamePhase,
  HenchmanUpgradeStat,
  HudWeaponSlot,
  LootKind,
  MapTheme,
  MatchStats,
  PlatformMode,
  SectorKind,
  WeaponId,
  WeaponUpgradeStat,
} from './types';
import type { PlayerSkinId } from './progression';

export const MP_MAX_PLAYERS = 8;
export const MP_DEFAULT_ROOM = 'GERAL';
export const MP_PLAYER_COLORS = [
  '#0284C7', // sky blue
  '#10B981', // emerald
  '#F59E0B', // amber
  '#A855F7', // purple
  '#F43F5E', // rose
  '#06B6D4', // cyan
  '#F97316', // orange
  '#84CC16', // lime
];

export interface MpRemotePlayer {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  armorTier: number;
  weaponId: WeaponId;
  dashTimeLeft: number;
  dashDirX: number;
  dashDirY: number;
  hurtFlash: number;
  muzzleFlash: number;
  kills: number;
  score: number;
  downed: boolean;
  respawnTimer: number;
  reviveProgress: number; // 0..1
  skinId?: PlayerSkinId;
}

export interface MpSelfState {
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
  empLevel: number;
  empCooldown: number;
  empMaxCooldown: number;
  comboCount: number;
  comboMultiplier: number;
  comboTimer: number;
  comboMaxTimer: number;
  activeWeaponIndex: number;
  reloadTimeLeft: number;
  reloadDuration: number;
  ownedWeapons: {
    id: WeaponId;
    magCurrent: number;
    reserveAmmo: number;
    damageLevel: number;
    fireRateLevel: number;
    magLevel: number;
    reloadLevel: number;
  }[];
  henchmanDamageLv: number;
  henchmanFireRateLv: number;
  henchmanHpLv: number;
  henchmanRangeLv: number;
  stats: MatchStats;
  hurtToken: number;
}

export interface MpZombieSnap {
  id: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  level: number;
  hitFlash: number;
  slowTimer: number;
  stunTimer: number;
  walkPhase: number;
  armorRatio: number;
  explosive: boolean;
  isBoss: boolean;
  bossName?: string;
  bossCharging?: boolean;
}

export interface MpBarrelSnap {
  id: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  fuseTimer: number;
  hitFlash: number;
  sectorKey: string;
}

export interface MpLootSnap {
  id: number;
  x: number;
  y: number;
  kind: LootKind;
  amount: number;
  bobOffset: number;
}

export interface MpTurretSnap {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  angle: number;
  radius: number;
  range: number;
  life: number;
  maxLife: number;
  muzzleFlash: number;
}

export interface MpMineSnap {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  radius: number;
  triggerRadius: number;
  armTimer: number;
  age: number;
}

export interface MpHenchmanSnap {
  id: number;
  ownerId: string;
  slotIndex: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  muzzleFlash: number;
  walkPhase: number;
}

export interface MpProjectileSnap {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  color: string;
  width: number;
}

export interface MpGrenadeSnap {
  id: number;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  elapsed: number;
  duration: number;
  blastRadius: number;
}

export interface MpExplosionSnap {
  id: number;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
  kind: 'grenade' | 'volatile';
}

export interface MpEmpPulseSnap {
  id: number;
  x: number;
  y: number;
  maxRadius: number;
  elapsed: number;
  duration: number;
}

export interface MpToxicCloudSnap {
  id: number;
  x: number;
  y: number;
  radius: number;
  elapsed: number;
  duration: number;
}

export interface MpAirdropSnap {
  id: number;
  x: number;
  y: number;
  fallTimer: number;
  fallDuration: number;
  life: number;
  maxLife: number;
  opened: boolean;
}

export interface MpSnapshotPayload {
  t: number;
  roomCode: string;
  wave: number;
  waveTotal: number;
  waveRemaining: number;
  threatLevel: number;
  gameOver: boolean;
  players: MpRemotePlayer[];
  self: MpSelfState;
  zombies: MpZombieSnap[];
  barrels: MpBarrelSnap[];
  loot: MpLootSnap[];
  turrets: MpTurretSnap[];
  mines: MpMineSnap[];
  henchmen: MpHenchmanSnap[];
  projectiles: MpProjectileSnap[];
  grenades: MpGrenadeSnap[];
  explosions: MpExplosionSnap[];
  empPulses: MpEmpPulseSnap[];
  toxicClouds: MpToxicCloudSnap[];
  airdrop: MpAirdropSnap | null;
  sectorKinds: Record<string, SectorKind>;
  mapTheme?: MapTheme;
}

export interface MpRoomSummary {
  code: string;
  playerCount: number;
  maxPlayers: number;
  wave: number;
  mapTheme?: MapTheme;
}

export type MpSoundEvent =
  | 'shoot'
  | 'reload'
  | 'jump'
  | 'emp'
  | 'grenadeThrow'
  | 'explosion'
  | 'hurt'
  | 'pickupAmmo'
  | 'pickupHp'
  | 'purchase'
  | 'turret'
  | 'barrelHit'
  | 'zombieKill'
  | 'waveStart'
  | 'gameOver'
  | 'empty';

export type MpActionPayload =
  | { kind: 'jump' }
  | { kind: 'emp' }
  | { kind: 'grenade'; targetX?: number; targetY?: number }
  | { kind: 'turret' }
  | { kind: 'mine' }
  | { kind: 'reload' }
  | { kind: 'selectWeapon'; weaponId: WeaponId }
  | { kind: 'cycleWeapon'; dir: 1 | -1 }
  | { kind: 'buyWeapon'; weaponId: WeaponId }
  | { kind: 'buyWeaponUpgrade'; weaponId: WeaponId; stat: WeaponUpgradeStat }
  | { kind: 'buyAmmo'; packId: string }
  | { kind: 'buyMedkit' }
  | { kind: 'buyArmorTier'; tier: number }
  | { kind: 'repairArmor' }
  | { kind: 'buyGrenades' }
  | { kind: 'buyTurret' }
  | { kind: 'buyMinePack' }
  | { kind: 'buyHenchman' }
  | { kind: 'upgradeHenchman'; stat: HenchmanUpgradeStat }
  | { kind: 'healHenchmen' }
  | { kind: 'upgradeJump' }
  | { kind: 'upgradeEmp' }
  | { kind: 'restartRoom' };

export type MpClientMessage =
  | { type: 'join'; name: string; roomCode: string; skinId?: PlayerSkinId; mapTheme?: MapTheme }
  | { type: 'input'; moveX: number; moveY: number; angle: number; firing: boolean; justPressedFire: boolean }
  | { type: 'action'; action: MpActionPayload }
  | { type: 'ping' }
  | { type: 'leave' };

export type MpServerMessage =
  | { type: 'welcome'; playerId: string; roomCode: string; color: string; name: string; mapTheme?: MapTheme }
  | { type: 'snapshot'; data: MpSnapshotPayload }
  | { type: 'toast'; label: string; color: string }
  | { type: 'waveStart'; wave: number }
  | { type: 'sfx'; sound: MpSoundEvent; weaponId?: WeaponId }
  | { type: 'error'; message: string };

export interface MpSquadMemberHud {
  id: string;
  name: string;
  color: string;
  hp: number;
  maxHp: number;
  kills: number;
  score: number;
  downed: boolean;
  respawnTimer: number;
  isSelf: boolean;
}

export type MpTransportMode = 'ws' | 'p2p-host' | 'p2p-guest';

export interface MpSessionInfo {
  playerName: string;
  roomCode: string;
  connected: boolean;
  reconnecting: boolean;
  playerId: string | null;
  members: MpSquadMemberHud[];
  selfDowned: boolean;
  selfRespawnTimer: number;
  selfReviveProgress: number;
  hasSnapshot: boolean;
  transport?: MpTransportMode;
}

export type AppGameMode = 'solo' | 'multiplayer';
export type { AmmoType, GamePhase, HudWeaponSlot, PlatformMode };
