import { ArrowRight, Box, Building2, Lock, Monitor, RefreshCw, Shuffle, Smartphone, User, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchActiveRooms, hasCustomMpServer, isVercelHost } from '../game/mpConfig';
import { MP_DEFAULT_ROOM, type AppGameMode, type MpRoomSummary } from '../game/mpTypes';
import {
  computeLevelFromXp,
  loadProgression,
  PLAYER_SKINS,
  setSelectedSkin,
  type PlayerSkinId,
} from '../game/progression';
import type { MapTheme, PlatformMode } from '../game/types';
import { APP_VERSION } from '../game/version';

interface PlatformModalProps {
  initialMode: PlatformMode;
  initialGameMode: AppGameMode;
  initialName: string;
  initialMapTheme: MapTheme;
  onMapThemeChange: (theme: MapTheme) => void;
  onStartSolo: (platform: PlatformMode) => void;
  onStartMultiplayer: (platform: PlatformMode, name: string, roomCode: string) => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'Z';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function PlatformModal({
  initialMode,
  initialGameMode,
  initialName,
  initialMapTheme,
  onMapThemeChange,
  onStartSolo,
  onStartMultiplayer,
}: PlatformModalProps) {
  const [gameMode, setGameMode] = useState<AppGameMode>(initialGameMode);
  const [platform, setPlatform] = useState<PlatformMode>(initialMode);
  const [mapTheme, setMapTheme] = useState<MapTheme>(initialMapTheme);
  const [name, setName] = useState<string>(initialName);
  const [roomCode, setRoomCode] = useState<string>(MP_DEFAULT_ROOM);
  const [error, setError] = useState<string | null>(null);
  const [rooms, setRooms] = useState<MpRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [serverUnavailable, setServerUnavailable] = useState(false);
  const [progression, setProgression] = useState(() => loadProgression());

  useEffect(() => {
    setProgression(loadProgression());
  }, []);

  const lvlInfo = computeLevelFromXp(progression.xp);
  const xpPct = Math.max(0, Math.min(100, Math.round((lvlInfo.xpIntoLevel / Math.max(1, lvlInfo.xpForNext)) * 100)));

  const handleSelectSkin = (skinId: PlayerSkinId, unlockLevel: number) => {
    if (progression.level < unlockLevel) return;
    setProgression(setSelectedSkin(skinId));
  };

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const result = await fetchActiveRooms();
      setRooms(result.rooms);
      setServerUnavailable(result.serverUnavailable);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (gameMode !== 'multiplayer') return;
    fetchRooms();
    const timer = window.setInterval(fetchRooms, 4000);
    return () => window.clearInterval(timer);
  }, [gameMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (gameMode === 'solo') {
      setError(null);
      onStartSolo(platform);
      return;
    }
    const cleanName = name.trim().slice(0, 18);
    if (!cleanName) {
      setError('Digite seu nome para entrar no multiplayer.');
      return;
    }
    const cleanRoom = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || MP_DEFAULT_ROOM;
    setError(null);
    onStartMultiplayer(platform, cleanName, cleanRoom);
  };

  return (
    <div className="shop-scroll fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#04060E]/82 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="animate-modal-reveal my-auto w-full max-w-xl rounded-2xl border border-slate-800/90 bg-[#0B101B]/96 p-4 sm:p-7 shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-2.5 inline-flex items-center px-3 py-1 rounded-md bg-red-500/12 border border-red-500/35 text-[11px] font-bold tracking-[0.14em] text-red-400">
            SOBREVIVÊNCIA ZUMBI 2.5D
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
            ESCOLHA COMO JOGAR
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-400 max-w-md">
            Selecione entre Solo ou Multiplayer Online antes de entrar na partida.
          </p>
        </div>

        {/* Mode Selection: Single vs Multiplayer */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setGameMode('solo');
              setError(null);
            }}
            className={`text-left rounded-xl p-4 border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              gameMode === 'solo'
                ? 'border-blue-500 bg-blue-950/30 shadow-[0_0_0_1px_rgba(59,130,246,0.3)]'
                : 'border-slate-800 bg-[#0F1625]/80 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                  gameMode === 'solo'
                    ? 'border-blue-400/50 bg-blue-500/20 text-blue-300'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <User className="h-4 w-4" />
              </div>
              {gameMode === 'solo' && (
                <span className="text-[10px] font-bold tracking-wider text-blue-400">SELECIONADO</span>
              )}
            </div>
            <div className="font-display text-lg font-bold text-white">Single Player</div>
            <div className="mt-1 text-xs text-slate-400">
              Jogue sozinho com seus capangas e pause na loja.
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setGameMode('multiplayer');
              setError(null);
            }}
            className={`text-left rounded-xl p-4 border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              gameMode === 'multiplayer'
                ? 'border-emerald-500 bg-emerald-950/28 shadow-[0_0_0_1px_rgba(16,185,129,0.3)]'
                : 'border-slate-800 bg-[#0F1625]/80 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                  gameMode === 'multiplayer'
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Users className="h-4 w-4" />
              </div>
              {gameMode === 'multiplayer' && (
                <span className="text-[10px] font-bold tracking-wider text-emerald-400">SELECIONADO</span>
              )}
            </div>
            <div className="font-display text-lg font-bold text-white">Multiplayer Online</div>
            <div className="mt-1 text-xs text-slate-400">
              Co-op em tempo real (até 8 jogadores na mesma sala).
            </div>
          </button>
        </div>

        {/* Multiplayer Name + Room fields */}
        {gameMode === 'multiplayer' && (
          <div className="mt-4 space-y-3 rounded-xl border border-emerald-500/25 bg-[#080D16] p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="start-mp-name" className="block text-[10px] font-bold tracking-wider text-slate-300 mb-1">
                  SEU NOME
                </label>
                <input
                  id="start-mp-name"
                  type="text"
                  autoFocus
                  maxLength={18}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Digite seu nome (Ex: Lucas)"
                  className="w-full rounded-lg border border-slate-700 bg-[#0F1625] px-3.5 py-2.5 text-sm font-semibold text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="start-mp-room" className="text-[10px] font-bold tracking-wider text-slate-300">
                    SALA
                  </label>
                  <button
                    type="button"
                    onClick={() => setRoomCode(generateRoomCode())}
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    <Shuffle className="h-2.5 w-2.5" />
                    Nova
                  </button>
                </div>
                <input
                  id="start-mp-room"
                  type="text"
                  maxLength={10}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="GERAL"
                  className="w-full rounded-lg border border-slate-700 bg-[#0F1625] px-3 py-2.5 font-mono-num text-sm font-bold tracking-wider text-amber-300 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/25"
                />
              </div>
            </div>

            {/* Active Rooms */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold tracking-wider text-slate-400">SALAS ATIVAS</span>
                <button
                  type="button"
                  onClick={fetchRooms}
                  className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-white cursor-pointer"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </div>
              {serverUnavailable ? (
                <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
                  {isVercelHost() && !hasCustomMpServer()
                    ? 'A Vercel não executa servidor WebSocket em tempo real. Configure VITE_MP_SERVER_URL apontando para um servidor Node (ex.: Render, Railway ou Fly.io) para liberar o online aqui.'
                    : 'Servidor multiplayer indisponível neste endereço no momento. Você pode jogar normalmente no Single Player.'}
                </div>
              ) : rooms.length === 0 ? (
                <div className="rounded-lg border border-slate-800/80 bg-[#0F1625]/60 px-3 py-2 text-center text-[11px] text-slate-500">
                  Nenhuma sala aberta agora — entre na sala <strong className="text-amber-300">{roomCode || 'GERAL'}</strong> para criar!
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {rooms.map((r) => (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => setRoomCode(r.code)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono-num cursor-pointer transition-colors ${
                        roomCode === r.code
                          ? 'border-emerald-500/60 bg-emerald-950/35 text-white'
                          : 'border-slate-800 bg-[#0F1625] text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="font-bold text-amber-300">{r.code}</span>
                      <span className="text-emerald-400">
                        {r.playerCount}/{r.maxPlayers}
                      </span>
                      <span className="text-slate-500">Onda {r.wave}</span>
                      <span className="text-[10px] text-sky-400/90">
                        {r.mapTheme === 'classic' ? 'Clássico' : 'Cidade'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Character Skin & Progression Track */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-[#0F1625]/70 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-xs font-bold text-amber-300 whitespace-nowrap">
                NÍVEL {progression.level}
              </span>
              <span className="text-[10px] font-mono-num text-slate-400 whitespace-nowrap">
                {lvlInfo.xpIntoLevel}/{lvlInfo.xpForNext} XP
              </span>
            </div>
            <span className="text-[10px] font-semibold tracking-wider text-slate-400 whitespace-nowrap">
              SKIN DO PERSONAGEM
            </span>
          </div>
          <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-amber-400 transition-all duration-200"
              style={{ width: `${xpPct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {PLAYER_SKINS.map((skin) => {
              const unlocked = progression.level >= skin.unlockLevel;
              const selected = progression.selectedSkin === skin.id;
              return (
                <button
                  key={skin.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => handleSelectSkin(skin.id, skin.unlockLevel)}
                  title={unlocked ? `${skin.name} — ${skin.description}` : `Desbloqueia no Nível ${skin.unlockLevel}`}
                  className={`flex flex-col items-center gap-1 rounded-lg border px-1.5 py-2 text-center transition-all ${
                    selected
                      ? 'border-sky-400 bg-sky-500/20 shadow-[0_0_0_1px_rgba(56,189,248,0.35)] cursor-pointer'
                      : unlocked
                      ? 'border-slate-700/80 bg-[#0B101B] hover:border-slate-500 cursor-pointer'
                      : 'border-slate-800/80 bg-[#080C15]/70 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span className="relative flex h-6 w-6 items-center justify-center rounded-full border border-white/25 shadow-inner" style={{ backgroundColor: skin.bodyColor }}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: skin.helmetColor }} />
                    {!unlocked && (
                      <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-900 border border-slate-700">
                        <Lock className="h-2 w-2 text-slate-400" />
                      </span>
                    )}
                  </span>
                  <span className="w-full truncate text-[9px] font-bold text-slate-200 leading-tight">
                    {skin.name}
                  </span>
                  <span className={`font-mono-num text-[8px] leading-none ${unlocked ? 'text-emerald-400' : 'text-amber-400/90'}`}>
                    {unlocked ? (selected ? 'ATIVA' : 'OK') : `NV.${skin.unlockLevel}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Map & Platform Toggles */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0F1625]/70 px-3 py-2.5">
            <span className="text-xs font-semibold text-slate-300">Mapa:</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMapTheme('city');
                  onMapThemeChange('city');
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  mapTheme === 'city'
                    ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Cidade
              </button>
              <button
                type="button"
                onClick={() => {
                  setMapTheme('classic');
                  onMapThemeChange('classic');
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  mapTheme === 'classic'
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                Clássico
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0F1625]/70 px-3 py-2.5">
            <span className="text-xs font-semibold text-slate-300">Controles:</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlatform('pc')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  platform === 'pc'
                    ? 'border-blue-500/60 bg-blue-500/20 text-blue-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                PC
              </button>
              <button
                type="button"
                onClick={() => setPlatform('mobile')}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  platform === 'mobile'
                    ? 'border-blue-500/60 bg-blue-500/20 text-blue-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Celular
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* Primary Submit Button */}
        <button
          type="submit"
          className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-display text-sm sm:text-base font-bold tracking-wider transition-colors cursor-pointer ${
            gameMode === 'multiplayer'
              ? 'bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950'
              : 'bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white'
          }`}
        >
          <span>{gameMode === 'multiplayer' ? 'ENTRAR NA PARTIDA' : 'INICIAR SOLO'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <div
        className="pointer-events-none fixed font-mono-num text-[11px] font-medium text-slate-400/90"
        style={{
          bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          right: 'max(0.9rem, env(safe-area-inset-right))',
        }}
      >
        v{APP_VERSION}
      </div>
    </div>
  );
}
