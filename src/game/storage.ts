import type { HighScores, MapTheme, PlatformMode } from './types';

const KEYS = {
  platform: 'sz25d_platform_pref',
  remember: 'sz25d_platform_remember',
  muted: 'sz25d_audio_muted',
  highScores: 'sz25d_high_scores',
  playerName: 'sz25d_mp_player_name',
  mapTheme: 'sz25d_map_theme',
};

export function loadMapTheme(): MapTheme {
  try {
    return localStorage.getItem(KEYS.mapTheme) === 'classic' ? 'classic' : 'city';
  } catch {
    return 'city';
  }
}

export function saveMapTheme(theme: MapTheme): void {
  try {
    localStorage.setItem(KEYS.mapTheme, theme);
  } catch {
    // Ignore
  }
}

export function loadPlayerName(): string {
  try {
    return (localStorage.getItem(KEYS.playerName) || '').slice(0, 18);
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(KEYS.playerName, name.trim().slice(0, 18));
  } catch {
    // Ignore
  }
}

export function loadPlatformPreference(): { mode: PlatformMode; remember: boolean } {
  try {
    const rememberRaw = localStorage.getItem(KEYS.remember);
    const modeRaw = localStorage.getItem(KEYS.platform);
    const remember = rememberRaw === 'true';
    const mode: PlatformMode = modeRaw === 'mobile' ? 'mobile' : 'pc';
    return { mode, remember };
  } catch {
    return { mode: 'pc', remember: false };
  }
}

export function savePlatformPreference(mode: PlatformMode, remember: boolean): void {
  try {
    localStorage.setItem(KEYS.remember, remember ? 'true' : 'false');
    if (remember) {
      localStorage.setItem(KEYS.platform, mode);
    } else {
      localStorage.removeItem(KEYS.platform);
    }
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(KEYS.muted) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(KEYS.muted, muted ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function loadHighScores(): HighScores {
  try {
    const raw = localStorage.getItem(KEYS.highScores);
    if (!raw) return { bestScore: 0, bestWave: 0, bestTimeSeconds: 0 };
    const parsed = JSON.parse(raw) as Partial<HighScores>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestWave: typeof parsed.bestWave === 'number' ? parsed.bestWave : 0,
      bestTimeSeconds: typeof parsed.bestTimeSeconds === 'number' ? parsed.bestTimeSeconds : 0,
    };
  } catch {
    return { bestScore: 0, bestWave: 0, bestTimeSeconds: 0 };
  }
}

export function saveHighScores(score: number, wave: number, timeSeconds: number): {
  highScores: HighScores;
  isNewRecord: boolean;
} {
  const prev = loadHighScores();
  const isNewRecord = score > prev.bestScore && score > 0;
  const next: HighScores = {
    bestScore: Math.max(prev.bestScore, score),
    bestWave: Math.max(prev.bestWave, wave),
    bestTimeSeconds: Math.max(prev.bestTimeSeconds, Math.floor(timeSeconds)),
  };
  try {
    localStorage.setItem(KEYS.highScores, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return { highScores: next, isNewRecord };
}
