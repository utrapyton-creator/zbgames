export type PlayerSkinId = 'soldado' | 'ranger' | 'medico' | 'operador' | 'hazmat' | 'elite';

export interface PlayerSkinDef {
  id: PlayerSkinId;
  name: string;
  unlockLevel: number;
  bodyColor: string;
  vestColor: string;
  headColor: string;
  helmetColor: string;
  accentColor: string;
  description: string;
}

export const PLAYER_SKINS: PlayerSkinDef[] = [
  {
    id: 'soldado',
    name: 'Soldado',
    unlockLevel: 1,
    bodyColor: '#0284C7',
    vestColor: '#0369A1',
    headColor: '#38BDF8',
    helmetColor: '#7DD3FC',
    accentColor: '#38BDF8',
    description: 'Uniforme tático padrão.',
  },
  {
    id: 'ranger',
    name: 'Patrulheiro',
    unlockLevel: 2,
    bodyColor: '#15803D',
    vestColor: '#14532D',
    headColor: '#4ADE80',
    helmetColor: '#86EFAC',
    accentColor: '#4ADE80',
    description: 'Camuflagem de floresta.',
  },
  {
    id: 'medico',
    name: 'Médico',
    unlockLevel: 4,
    bodyColor: '#E2E8F0',
    vestColor: '#DC2626',
    headColor: '#F8FAFC',
    helmetColor: '#FCA5A5',
    accentColor: '#EF4444',
    description: 'Equipe de resgate rápido.',
  },
  {
    id: 'operador',
    name: 'Operador',
    unlockLevel: 6,
    bodyColor: '#1E293B',
    vestColor: '#334155',
    headColor: '#64748B',
    helmetColor: '#F59E0B',
    accentColor: '#F59E0B',
    description: 'Operações noturnas.',
  },
  {
    id: 'hazmat',
    name: 'Hazmat',
    unlockLevel: 8,
    bodyColor: '#CA8A04',
    vestColor: '#854D0E',
    headColor: '#FACC15',
    helmetColor: '#38BDF8',
    accentColor: '#FACC15',
    description: 'Traje antibiológico.',
  },
  {
    id: 'elite',
    name: 'Elite',
    unlockLevel: 12,
    bodyColor: '#7E22CE',
    vestColor: '#581C87',
    headColor: '#C084FC',
    helmetColor: '#FDE047',
    accentColor: '#FDE047',
    description: 'Veterano das ondas.',
  },
];

export const VALID_SKIN_IDS: ReadonlySet<string> = new Set(PLAYER_SKINS.map((s) => s.id));

export function isValidSkinId(value: unknown): value is PlayerSkinId {
  return typeof value === 'string' && VALID_SKIN_IDS.has(value);
}

export function getSkinById(id: string | undefined | null): PlayerSkinDef {
  if (id) {
    const found = PLAYER_SKINS.find((s) => s.id === id);
    if (found) return found;
  }
  return PLAYER_SKINS[0];
}

export interface ProgressionState {
  xp: number;
  level: number;
  selectedSkin: PlayerSkinId;
}

const STORAGE_KEY = 'sz25d_progression';

export function xpForLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  return Math.round(120 + (safeLv - 1) * 90 + (safeLv - 1) * (safeLv - 1) * 20);
}

export function computeLevelFromXp(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
} {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < 50) {
    const needed = xpForLevel(level);
    if (remaining < needed) {
      return { level, xpIntoLevel: remaining, xpForNext: needed };
    }
    remaining -= needed;
    level++;
  }
  return { level: 50, xpIntoLevel: remaining, xpForNext: xpForLevel(50) };
}

export function loadProgression(): ProgressionState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { xp: 0, level: 1, selectedSkin: 'soldado' };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { xp: 0, level: 1, selectedSkin: 'soldado' };
    const parsed = JSON.parse(raw) as Partial<ProgressionState>;
    const xp = typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0;
    const { level } = computeLevelFromXp(xp);
    let selectedSkin: PlayerSkinId = isValidSkinId(parsed.selectedSkin) ? parsed.selectedSkin : 'soldado';
    const skinDef = getSkinById(selectedSkin);
    if (skinDef.unlockLevel > level) {
      selectedSkin = 'soldado';
    }
    return { xp, level, selectedSkin };
  } catch {
    return { xp: 0, level: 1, selectedSkin: 'soldado' };
  }
}

export function saveProgression(state: ProgressionState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota / private browsing errors
  }
}

export function addProgressionXp(amount: number): {
  state: ProgressionState;
  leveledUp: boolean;
  newlyUnlockedSkin: PlayerSkinDef | null;
} {
  const prev = loadProgression();
  const nextXp = Math.max(0, prev.xp + Math.max(0, Math.round(amount)));
  const { level: nextLevel } = computeLevelFromXp(nextXp);
  const leveledUp = nextLevel > prev.level;
  let newlyUnlockedSkin: PlayerSkinDef | null = null;
  if (leveledUp) {
    for (const skin of PLAYER_SKINS) {
      if (skin.unlockLevel > prev.level && skin.unlockLevel <= nextLevel) {
        newlyUnlockedSkin = skin;
        break;
      }
    }
  }
  const next: ProgressionState = {
    xp: nextXp,
    level: nextLevel,
    selectedSkin: prev.selectedSkin,
  };
  saveProgression(next);
  return { state: next, leveledUp, newlyUnlockedSkin };
}

export function setSelectedSkin(id: PlayerSkinId): ProgressionState {
  const current = loadProgression();
  const skin = getSkinById(id);
  if (skin.unlockLevel > current.level) {
    return current;
  }
  const next: ProgressionState = { ...current, selectedSkin: skin.id };
  saveProgression(next);
  return next;
}
