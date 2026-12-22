import type { SectorKind, WeaponDef, WeaponId, WeaponUpgradeStat, ZombieArchetype, AmmoType } from './types';

export const TILE_SIZE = 64;
export const SECTOR_TILES = 14;
export const SECTOR_SIZE = TILE_SIZE * SECTOR_TILES; // 896px per modular sector

export const INITIAL_MONEY = 200;
export const INITIAL_GRENADES = 2;
export const MAX_GRENADES = 6;
export const PLAYER_RADIUS = 16;
export const PLAYER_SPEED = 240;
export const PICKUP_RADIUS = 44;

export const MAX_UPGRADE_LEVEL = 5;
export const MAX_JUMP_LEVEL = 10;

export const JUMP_COOLDOWNS = [3.6, 3.1, 2.65, 2.25, 1.9, 1.6, 1.35, 1.1, 0.9, 0.7];
export const JUMP_SPEED_MULT = [3.4, 3.7, 4.0, 4.3, 4.6, 4.9, 5.2, 5.55, 5.9, 6.3];
export const JUMP_DURATIONS = [0.22, 0.24, 0.26, 0.28, 0.3, 0.32, 0.34, 0.36, 0.38, 0.4];
export const JUMP_UPGRADE_COSTS = [0, 140, 220, 320, 440, 580, 740, 920, 1150, 1450];

export const EMP_COOLDOWNS = [10.0, 8.5, 7.2, 6.0, 5.0];
export const EMP_RADII = [260, 330, 405, 485, 580];
export const EMP_STUN_DURATIONS = [1.8, 2.3, 2.8, 3.3, 3.9];
export const EMP_SLOW_DURATIONS = [4.5, 5.5, 6.5, 7.5, 8.5];
export const EMP_UPGRADE_COSTS = [0, 160, 280, 420, 600];

export const GRENADE_RADIUS = 135;
export const GRENADE_DAMAGE = 150;
export const GRENADE_MAX_RANGE = 320;
export const GRENADE_FLIGHT_SEC = 0.58;

// New tactical gear: Portable Turret & Proximity Mine
export const INITIAL_TURRETS = 1;
export const MAX_TURRETS = 3;
export const TURRET_PRICE = 165;
export const TURRET_DURATION_SEC = 22;
export const TURRET_RANGE = 285;
export const TURRET_DAMAGE = 26;
export const TURRET_FIRE_RATE_SEC = 0.24;

export const INITIAL_MINES = 2;
export const MAX_MINES = 6;
export const MINE_PRICE = 95;
export const MINE_PACK_COUNT = 2;
export const MINE_TRIGGER_RADIUS = 38;
export const MINE_BLAST_RADIUS = 128;
export const MINE_DAMAGE = 185;
export const MINE_ARM_SEC = 0.7;

// Explosive Barrels
export const BARREL_RADIUS = 16;
export const BARREL_HP = 45;
export const BARREL_BLAST_RADIUS = 148;
export const BARREL_DAMAGE = 190;
export const BARREL_CHAIN_FUSE_SEC = 0.13;

// Combo system
export const COMBO_DECAY_SEC = 3.2;
export const COMBO_MAX_MULTIPLIER = 5;

// Knockback impulses per weapon
export const WEAPON_KNOCKBACK: Record<WeaponId, number> = {
  pistol: 90,
  smg: 75,
  shotgun: 290,
  rifle: 215,
  revolver: 245,
  autoshotgun: 240,
  lmg: 165,
  sniper: 340,
  plasma: 120,
};

// Individual Weapon Upgrades (damage, fireRate, mag, reload)
export const MAX_WEAPON_UPGRADE_LEVEL = 5;
export const WEAPON_UPGRADE_BASE_COST: Record<WeaponId, number> = {
  pistol: 75,
  smg: 100,
  shotgun: 120,
  rifle: 145,
  revolver: 135,
  autoshotgun: 165,
  lmg: 185,
  sniper: 190,
  plasma: 220,
};

export function getWeaponUpgradeCost(weaponId: WeaponId, currentLevel: number): number {
  const base = WEAPON_UPGRADE_BASE_COST[weaponId];
  return Math.round(base * (1 + (currentLevel - 1) * 0.6));
}

export function getUpgradedDamage(weaponId: WeaponId, damageLevel: number): number {
  return Math.round(WEAPON_DEFS[weaponId].damage * (1 + (damageLevel - 1) * 0.22));
}

export function getUpgradedFireRateMs(weaponId: WeaponId, fireRateLevel: number): number {
  return Math.max(42, Math.round(WEAPON_DEFS[weaponId].fireRateMs * Math.max(0.42, 1 - (fireRateLevel - 1) * 0.14)));
}

export function getUpgradedMagSize(weaponId: WeaponId, magLevel: number): number {
  const base = WEAPON_DEFS[weaponId].magSize;
  const stepPct = weaponId === 'shotgun' || weaponId === 'revolver' || weaponId === 'sniper' ? 0.34 : 0.25;
  return Math.round(base * (1 + (magLevel - 1) * stepPct));
}

export function getUpgradedReloadMs(weaponId: WeaponId, reloadLevel: number): number {
  return Math.round(WEAPON_DEFS[weaponId].reloadMs * Math.max(0.42, 1 - (reloadLevel - 1) * 0.14));
}

export const WEAPON_UPGRADE_LABELS: Record<WeaponUpgradeStat, string> = {
  damage: 'Dano',
  fireRate: 'Cadência',
  mag: 'Pente',
  reload: 'Recarga',
};

// Sector Identity Metadata
export const SECTOR_KIND_META: Record<
  SectorKind,
  { label: string; badge: string; color: string; floorTint: string; spawnMult: number; rewardMult: number }
> = {
  normal: {
    label: 'Padrão',
    badge: '',
    color: '#94A3B8',
    floorTint: 'rgba(0,0,0,0)',
    spawnMult: 1,
    rewardMult: 1,
  },
  armazem: {
    label: 'Armazém Raro',
    badge: 'ARMAZÉM RARO',
    color: '#FBBF24',
    floorTint: 'rgba(245, 158, 11, 0.045)',
    spawnMult: 1,
    rewardMult: 1.15,
  },
  corredores: {
    label: 'Corredores Estreitos',
    badge: 'CORREDORES',
    color: '#38BDF8',
    floorTint: 'rgba(56, 189, 248, 0.04)',
    spawnMult: 1.05,
    rewardMult: 1.1,
  },
  horda: {
    label: 'Zona de Horda',
    badge: 'ZONA HORDA',
    color: '#F87171',
    floorTint: 'rgba(239, 68, 68, 0.055)',
    spawnMult: 1.38,
    rewardMult: 1.35,
  },
};

// Airdrop Event
export const AIRDROP_FIRST_SEC = 28;
export const AIRDROP_INTERVAL_SEC = 42;
export const AIRDROP_FALL_SEC = 1.6;
export const AIRDROP_DURATION_SEC = 26;

// Capangas / Squad Allies (max 4, follow player, individually upgradable squad stats)
export const MAX_HENCHMEN = 4;
export const HENCHMAN_MAX_UPGRADE_LEVEL = 5;
export const HENCHMAN_RECRUIT_PRICES = [180, 260, 360, 480];
export const HENCHMAN_HEAL_PRICE = 75;
export const HENCHMAN_RADIUS = 14;
export const HENCHMAN_FOLLOW_SPEED = 232;

export function getHenchmanRecruitCost(currentCount: number): number {
  const idx = Math.max(0, Math.min(HENCHMAN_RECRUIT_PRICES.length - 1, currentCount));
  return HENCHMAN_RECRUIT_PRICES[idx];
}

export function getHenchmanUpgradeCost(currentLevel: number): number {
  return Math.round(130 * (1 + (currentLevel - 1) * 0.65));
}

export function getHenchmanDamage(level: number): number {
  return Math.round(18 * (1 + (level - 1) * 0.3));
}

export function getHenchmanFireRateSec(level: number): number {
  return Math.max(0.18, Number((0.46 * Math.max(0.42, 1 - (level - 1) * 0.14)).toFixed(2)));
}

export function getHenchmanMaxHp(level: number): number {
  return Math.round(110 * (1 + (level - 1) * 0.35));
}

export function getHenchmanRange(level: number): number {
  return Math.round(255 + (level - 1) * 45);
}

export const WEAPON_ORDER: WeaponId[] = [
  'pistol',
  'smg',
  'shotgun',
  'rifle',
  'revolver',
  'autoshotgun',
  'lmg',
  'sniper',
  'plasma',
];

export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  pistol: {
    id: 'pistol',
    slot: 1,
    name: 'Pistola 9mm',
    shortName: 'Pistola',
    ammoType: '9mm',
    fireMode: 'semi',
    damage: 34,
    fireRateMs: 215,
    magSize: 12,
    initialReserve: 48,
    reloadMs: 1050,
    spreadRad: 0.025,
    pellets: 1,
    projectileSpeed: 980,
    range: 760,
    price: 0,
    description: 'Arma lateral confiável, boa precisão e recarga rápida.',
  },
  smg: {
    id: 'smg',
    slot: 2,
    name: 'SMG 9mm',
    shortName: 'SMG',
    ammoType: '9mm',
    fireMode: 'auto',
    damage: 24,
    fireRateMs: 95,
    magSize: 30,
    initialReserve: 90,
    reloadMs: 1350,
    spreadRad: 0.085,
    pellets: 1,
    projectileSpeed: 940,
    range: 640,
    price: 220,
    description: 'Alta cadência automática para conter grupos de corredores.',
  },
  shotgun: {
    id: 'shotgun',
    slot: 3,
    name: 'Espingarda 12G',
    shortName: '12G',
    ammoType: '12G',
    fireMode: 'semi',
    damage: 24,
    fireRateMs: 680,
    magSize: 6,
    initialReserve: 24,
    reloadMs: 1650,
    spreadRad: 0.22,
    pellets: 6,
    projectileSpeed: 860,
    range: 420,
    price: 340,
    description: 'Dispara 6 projéteis por tiro. Devastadora de perto e contra blindados.',
  },
  rifle: {
    id: 'rifle',
    slot: 4,
    name: 'Fuzil 7.62',
    shortName: 'Fuzil',
    ammoType: '7.62',
    fireMode: 'auto',
    damage: 56,
    fireRateMs: 160,
    magSize: 20,
    initialReserve: 60,
    reloadMs: 1700,
    spreadRad: 0.04,
    pellets: 1,
    projectileSpeed: 1120,
    range: 840,
    price: 480,
    description: 'Alto poder de parada para abater brutamontes e Chefes Alfa.',
  },
  revolver: {
    id: 'revolver',
    slot: 5,
    name: 'Revólver .44',
    shortName: 'Magnum',
    ammoType: '7.62',
    fireMode: 'semi',
    damage: 96,
    fireRateMs: 410,
    magSize: 6,
    initialReserve: 36,
    reloadMs: 1450,
    spreadRad: 0.015,
    pellets: 1,
    projectileSpeed: 1200,
    range: 800,
    price: 410,
    description: 'Disparo cirúrgico de altíssimo impacto que perfura blindagem.',
  },
  autoshotgun: {
    id: 'autoshotgun',
    slot: 6,
    name: 'Escopeta Tática',
    shortName: 'Auto12',
    ammoType: '12G',
    fireMode: 'auto',
    damage: 22,
    fireRateMs: 360,
    magSize: 10,
    initialReserve: 30,
    reloadMs: 1900,
    spreadRad: 0.25,
    pellets: 5,
    projectileSpeed: 880,
    range: 450,
    price: 620,
    description: 'Espingarda automática capaz de varrer ondas inteiras em corredores.',
  },
  lmg: {
    id: 'lmg',
    slot: 7,
    name: 'Metralhadora Pesada',
    shortName: 'LMG',
    ammoType: '7.62',
    fireMode: 'auto',
    damage: 44,
    fireRateMs: 105,
    magSize: 60,
    initialReserve: 120,
    reloadMs: 2450,
    spreadRad: 0.07,
    pellets: 1,
    projectileSpeed: 1060,
    range: 780,
    price: 780,
    description: 'Pente gigante de 60 disparos para fogo contínuo contra hordas.',
  },
  sniper: {
    id: 'sniper',
    slot: 8,
    name: 'Rifle de Precisão',
    shortName: 'Sniper',
    ammoType: '7.62',
    fireMode: 'semi',
    damage: 185,
    fireRateMs: 760,
    magSize: 5,
    initialReserve: 25,
    reloadMs: 1850,
    spreadRad: 0.005,
    pellets: 1,
    projectileSpeed: 1500,
    range: 1080,
    price: 890,
    description: 'Alcance extremo e dano letal contra Chefes Alfa e Blindados.',
  },
  plasma: {
    id: 'plasma',
    slot: 9,
    name: 'Carabina Plasma',
    shortName: 'Plasma',
    ammoType: '9mm',
    fireMode: 'auto',
    damage: 62,
    fireRateMs: 118,
    magSize: 36,
    initialReserve: 108,
    reloadMs: 1450,
    spreadRad: 0.02,
    pellets: 1,
    projectileSpeed: 1280,
    range: 860,
    price: 1150,
    description: 'Energia concentrada: ignora armadura e combina cadência e dano.',
    laserColor: '#22D3EE',
  },
};

export const ZOMBIE_ARCHETYPES: ZombieArchetype[] = [
  {
    level: 1,
    name: 'Zumbi Errante',
    description: 'Equilibrado e persistente; ataca em pequenos grupos.',
    minScore: 0,
    hp: 62,
    speed: 78,
    damage: 12,
    radius: 15,
    scoreReward: 25,
    moneyReward: 18,
    bodyColor: '#22C55E',
    headColor: '#4ADE80',
    armColor: '#15803D',
    accentColor: '#166534',
  },
  {
    level: 2,
    name: 'Corredor',
    description: 'Mais rápido e agressivo, exige reação e esquiva.',
    minScore: 250,
    hp: 54,
    speed: 126,
    damage: 13,
    radius: 14,
    scoreReward: 35,
    moneyReward: 24,
    bodyColor: '#84CC16',
    headColor: '#A3E635',
    armColor: '#4D7C0F',
    accentColor: '#3F6212',
  },
  {
    level: 3,
    name: 'Rastejador',
    description: 'Perfil baixo e ágil; avança em enxame pelos flancos.',
    minScore: 650,
    hp: 78,
    speed: 112,
    damage: 15,
    radius: 13,
    scoreReward: 45,
    moneyReward: 30,
    bodyColor: '#14B8A6',
    headColor: '#2DD4BF',
    armColor: '#0F766E',
    accentColor: '#115E59',
  },
  {
    level: 4,
    name: 'Brutamontes',
    description: 'Corpo largo, alta resistência e golpe pesado.',
    minScore: 1200,
    hp: 195,
    speed: 68,
    damage: 24,
    radius: 21,
    scoreReward: 70,
    moneyReward: 48,
    bodyColor: '#D97706',
    headColor: '#F59E0B',
    armColor: '#92400E',
    accentColor: '#78350F',
  },
  {
    level: 5,
    name: 'Tóxico',
    description: 'Libera névoa ácida temporária ao ser eliminado.',
    minScore: 1950,
    hp: 118,
    speed: 92,
    damage: 17,
    radius: 16,
    scoreReward: 85,
    moneyReward: 56,
    bodyColor: '#8B5CF6',
    headColor: '#A78BFA',
    armColor: '#5B21B6',
    accentColor: '#4C1D95',
    toxicOnDeath: true,
  },
  {
    level: 6,
    name: 'Blindado',
    description: 'Reduz 35% do dano frontal; prefira 12G ou 7.62.',
    minScore: 2900,
    hp: 225,
    speed: 78,
    damage: 22,
    radius: 18,
    scoreReward: 110,
    moneyReward: 72,
    bodyColor: '#64748B',
    headColor: '#94A3B8',
    armColor: '#334155',
    accentColor: '#0EA5E9',
    armorRatio: 0.35,
  },
  {
    level: 7,
    name: 'Volátil',
    description: 'Instável: explode ao chegar perto ou ao morrer.',
    minScore: 4100,
    hp: 125,
    speed: 118,
    damage: 32,
    radius: 16,
    scoreReward: 135,
    moneyReward: 88,
    bodyColor: '#EF4444',
    headColor: '#FB7185',
    armColor: '#991B1B',
    accentColor: '#FDE047',
    explosive: true,
  },
  {
    level: 8,
    name: 'Chefe Alfa',
    description: 'Ameaça máxima com grande resistência e impacto devastador.',
    minScore: 5600,
    hp: 560,
    speed: 82,
    damage: 36,
    radius: 26,
    scoreReward: 260,
    moneyReward: 170,
    bodyColor: '#DC2626',
    headColor: '#F87171',
    armColor: '#7F1D1D',
    accentColor: '#FBBF24',
    armorRatio: 0.25,
    isBoss: true,
  },
];

export const LOOT_META: Record<
  AmmoType | 'hp',
  { label: string; color: string; glow: string; dark: string; top: string; amount: number }
> = {
  '9mm': {
    label: '9mm',
    color: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.36)',
    dark: '#0C4A6E',
    top: '#0284C7',
    amount: 24,
  },
  '12G': {
    label: '12G',
    color: '#F87171',
    glow: 'rgba(248, 113, 113, 0.38)',
    dark: '#7F1D1D',
    top: '#DC2626',
    amount: 10,
  },
  '7.62': {
    label: '7.62',
    color: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.38)',
    dark: '#78350F',
    top: '#D97706',
    amount: 20,
  },
  hp: {
    label: '+HP',
    color: '#4ADE80',
    glow: 'rgba(74, 222, 128, 0.42)',
    dark: '#14532D',
    top: '#16A34A',
    amount: 30,
  },
};

export const ARMOR_TIERS = [
  { tier: 1, name: 'Colete Leve', maxArmor: 50, price: 110, desc: 'Adiciona 50 de blindagem para absorver dano.' },
  { tier: 2, name: 'Colete Tático', maxArmor: 100, price: 190, desc: 'Expande a blindagem máxima para 100 e recarrega.' },
  { tier: 3, name: 'Armadura Pesada', maxArmor: 150, price: 310, desc: 'Máxima proteção balística (150 de blindagem).' },
];

export const SHOP_AMMO_PACKS = [
  { id: 'ammo_9mm', ammoType: '9mm' as AmmoType, name: 'Caixa 9mm', amount: 36, price: 45 },
  { id: 'ammo_12g', ammoType: '12G' as AmmoType, name: 'Cartuchos 12G', amount: 14, price: 65 },
  { id: 'ammo_762', ammoType: '7.62' as AmmoType, name: 'Caixa 7.62', amount: 30, price: 75 },
];

export const MEDKIT_PRICE = 65;
export const MEDKIT_HEAL = 45;
export const ARMOR_REPAIR_PRICE = 70;
export const GRENADE_PACK_PRICE = 85;
export const GRENADE_PACK_COUNT = 2;

export function getThreatLevelForScore(score: number): {
  level: number;
  archetype: ZombieArchetype;
  progressPct: number;
  pointsToNext: number;
} {
  let idx = 0;
  for (let i = 0; i < ZOMBIE_ARCHETYPES.length; i++) {
    if (score >= ZOMBIE_ARCHETYPES[i].minScore) {
      idx = i;
    }
  }
  const current = ZOMBIE_ARCHETYPES[idx];
  const next = ZOMBIE_ARCHETYPES[idx + 1];
  if (!next) {
    return { level: current.level, archetype: current, progressPct: 100, pointsToNext: 0 };
  }
  const span = next.minScore - current.minScore;
  const gained = score - current.minScore;
  const progressPct = Math.max(0, Math.min(100, Math.floor((gained / span) * 100)));
  return {
    level: current.level,
    archetype: current,
    progressPct,
    pointsToNext: Math.max(0, next.minScore - score),
  };
}

export function formatSectorCoord(sx: number, sy: number): string {
  const fx = sx >= 0 ? `+${sx}` : `${sx}`;
  const fy = sy >= 0 ? `+${sy}` : `${sy}`;
  return `Setor [${fx}, ${fy}]`;
}

export function formatTimeMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, '0')}s`;
}
