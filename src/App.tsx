/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Loader2, ShoppingBag, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { GameOverModal } from './components/GameOverModal';
import { HelpModal } from './components/HelpModal';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { PlatformModal } from './components/PlatformModal';
import { ShopModal } from './components/ShopModal';
import { SoundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { MultiplayerEngine } from './game/mpEngine';
import type { AppGameMode, MpSessionInfo, MpTransportMode } from './game/mpTypes';
import {
  loadHighScores,
  loadMapTheme,
  loadMuted,
  loadPlatformPreference,
  loadPlayerName,
  saveMapTheme,
  saveMuted,
  savePlatformPreference,
  savePlayerName,
} from './game/storage';
import type { GamePhase, HighScores, HudSnapshot, MapTheme, PlatformMode, WeaponId } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const soloEngineRef = useRef<GameEngine | null>(null);
  const mpEngineRef = useRef<MultiplayerEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const initialPrefRef = useRef(loadPlatformPreference());
  const initialMutedRef = useRef(loadMuted());

  const inviteCodeRef = useRef<string | undefined>(undefined);
  if (inviteCodeRef.current === undefined && typeof window !== 'undefined') {
    const raw = new URLSearchParams(window.location.search).get('sala') || '';
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    inviteCodeRef.current = cleaned.length >= 2 ? cleaned : '';
  }
  const hasInviteCode = Boolean(inviteCodeRef.current);

  const [gameMode, setGameMode] = useState<AppGameMode>(() => (hasInviteCode ? 'multiplayer' : 'solo'));
  const [showMpLobby, setShowMpLobby] = useState(false);
  const [mpJoinConfig, setMpJoinConfig] = useState<{
    name: string;
    roomCode: string;
    transport: MpTransportMode;
  } | null>(null);
  const [savedName, setSavedName] = useState<string>(() => loadPlayerName());
  const [mpSession, setMpSession] = useState<MpSessionInfo | null>(null);
  const [mpConnectError, setMpConnectError] = useState<string | null>(null);
  const [mpRetryNonce, setMpRetryNonce] = useState<number>(0);

  const [platformMode, setPlatformMode] = useState<PlatformMode>(initialPrefRef.current.mode);
  const [mapTheme, setMapTheme] = useState<MapTheme>(() => loadMapTheme());
  const [phase, setPhase] = useState<GamePhase>('platform_select');
  const [muted, setMuted] = useState<boolean>(initialMutedRef.current);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [highScores, setHighScores] = useState<HighScores>(() => loadHighScores());
  const [activeToastToken, setActiveToastToken] = useState<number>(0);
  const [customToast, setCustomToast] = useState<{ label: string; color: string; token: number } | null>(null);
  const toastIdRef = useRef(1);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const gameModeRef = useRef<AppGameMode>(gameMode);
  gameModeRef.current = gameMode;

  const getActiveEngine = (): GameEngine | MultiplayerEngine | null => {
    return gameModeRef.current === 'multiplayer' ? mpEngineRef.current : soloEngineRef.current;
  };

  const pushToast = (label: string, color: string) => {
    const token = toastIdRef.current++;
    setCustomToast({ label, color, token });
    window.setTimeout(() => {
      setCustomToast((cur) => (cur?.token === token ? null : cur));
    }, 2400);
  };

  // Mount/Unmount Solo or Multiplayer engine cleanly
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!soundRef.current) {
      soundRef.current = new SoundEngine(initialMutedRef.current);
    }
    const sound = soundRef.current;

    if (gameMode === 'multiplayer' && mpJoinConfig) {
      const mpEngine = new MultiplayerEngine(
        canvas,
        sound,
        platformMode,
        mpJoinConfig.name,
        mpJoinConfig.roomCode,
        {
          onHudUpdate: (snapshot) => setHud(snapshot),
          onSessionUpdate: (info) => setMpSession(info),
          onGameOver: (snapshot) => {
            setHud(snapshot);
            setHighScores(loadHighScores());
            setPhase('gameover');
          },
          onToggleShop: () => {
            setPhase((prev) => {
              const next: GamePhase = prev === 'paused_shop' ? 'playing' : 'paused_shop';
              mpEngine.setPhase(next);
              return next;
            });
          },
          onToggleHelp: () => {
            setPhase((prev) => {
              const next: GamePhase = prev === 'paused_help' ? 'playing' : 'paused_help';
              mpEngine.setPhase(next);
              return next;
            });
          },
          onCloseModals: () => {
            setPhase('playing');
            mpEngine.setPhase('playing');
          },
          onToast: (label, color) => pushToast(label, color),
          onError: (msg) => {
            setMpConnectError(msg);
          },
        },
        mapTheme,
        mpJoinConfig.transport
      );
      mpEngineRef.current = mpEngine;
      mpEngine.setPhase('playing');
      mpEngine.startLoop();

      return () => {
        mpEngine.destroy();
        mpEngineRef.current = null;
      };
    }

    const soloEngine = new GameEngine(canvas, sound, platformMode, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onGameOver: (snapshot) => {
        setHud(snapshot);
        setHighScores(loadHighScores());
        setPhase('gameover');
      },
      onToggleShop: () => {
        setPhase((prev) => {
          const next: GamePhase = prev === 'paused_shop' ? 'playing' : 'paused_shop';
          soloEngine.setPhase(next);
          return next;
        });
      },
      onToggleHelp: () => {
        setPhase((prev) => {
          const next: GamePhase = prev === 'paused_help' ? 'playing' : 'paused_help';
          soloEngine.setPhase(next);
          return next;
        });
      },
      onCloseModals: () => {
        setPhase('playing');
        soloEngine.setPhase('playing');
      },
    });
    soloEngineRef.current = soloEngine;
    if (phaseRef.current === 'platform_select') {
      soloEngine.setPhase('platform_select');
    } else {
      soloEngine.setPhase('playing');
    }
    soloEngine.startLoop();

    return () => {
      soloEngine.destroy();
      soloEngineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode, mpJoinConfig, mpRetryNonce]);

  // Auto-dismiss compact pickup/threat notification toast after 2 seconds
  useEffect(() => {
    const tok = hud?.pickupToast?.token;
    if (!tok) return;
    setActiveToastToken(tok);
    const timer = window.setTimeout(() => {
      setActiveToastToken((cur) => (cur === tok ? 0 : cur));
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [hud?.pickupToast?.token]);

  const handleMapThemeChange = (next: MapTheme) => {
    setMapTheme(next);
    saveMapTheme(next);
    soloEngineRef.current?.setMapTheme(next);
  };

  const handleStartSolo = (mode: PlatformMode) => {
    setPlatformMode(mode);
    savePlatformPreference(mode, true);
    soundRef.current?.unlock();
    setMpConnectError(null);
    setGameMode('solo');
    setMpJoinConfig(null);
    setMpSession(null);
    soloEngineRef.current?.setMapTheme(mapTheme);
    soloEngineRef.current?.setPlatformMode(mode);
    setPhase('playing');
    soloEngineRef.current?.setPhase('playing');
  };

  const handleStartMultiplayer = (
    mode: PlatformMode,
    name: string,
    roomCode: string,
    transport: MpTransportMode
  ) => {
    setPlatformMode(mode);
    savePlatformPreference(mode, true);
    savePlayerName(name);
    setSavedName(name);
    soundRef.current?.unlock();
    setMpConnectError(null);
    setMpSession(null);
    setShowMpLobby(false);
    setPhase('playing');
    setMpJoinConfig({ name, roomCode, transport });
    setGameMode('multiplayer');
  };

  const handleOpenMultiplayer = () => {
    soundRef.current?.unlock();
    setMpConnectError(null);
    setShowMpLobby(true);
    soloEngineRef.current?.setPhase('paused_help');
  };

  const handleJoinMultiplayer = (name: string, roomCode: string, transport: MpTransportMode) => {
    savePlayerName(name);
    setSavedName(name);
    setMpConnectError(null);
    setMpSession(null);
    setShowMpLobby(false);
    setPhase('playing');
    setMpJoinConfig({ name, roomCode, transport });
    setGameMode('multiplayer');
  };

  const handleLeaveMultiplayer = () => {
    setMpConnectError(null);
    setGameMode('solo');
    setMpJoinConfig(null);
    setMpSession(null);
    setPhase('platform_select');
  };

  const handleRetryMultiplayer = () => {
    setMpConnectError(null);
    setMpSession(null);
    setMpRetryNonce((n) => n + 1);
  };

  const handleRetryNewP2PRoom = () => {
    if (!mpJoinConfig) return;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'Z';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    setMpConnectError(null);
    setMpSession(null);
    setPhase('playing');
    setMpJoinConfig({
      name: mpJoinConfig.name,
      roomCode: code,
      transport: 'p2p-host',
    });
    setMpRetryNonce((n) => n + 1);
  };

  const handleTogglePlatform = () => {
    const next: PlatformMode = platformMode === 'pc' ? 'mobile' : 'pc';
    setPlatformMode(next);
    savePlatformPreference(next, true);
    getActiveEngine()?.setPlatformMode(next);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    saveMuted(next);
    soundRef.current?.setMuted(next);
    if (!next) {
      soundRef.current?.unlock();
    }
  };

  const handleOpenShop = () => {
    if (phaseRef.current === 'gameover' || phaseRef.current === 'platform_select' || showMpLobby) return;
    if (phaseRef.current === 'playing' && mapTheme === 'city' && !hud?.nearVendor) return;
    soundRef.current?.unlock();
    const next: GamePhase = phaseRef.current === 'paused_shop' ? 'playing' : 'paused_shop';
    setPhase(next);
    getActiveEngine()?.setPhase(next);
  };

  useEffect(() => {
    if (mapTheme === 'city' && phase === 'paused_shop' && hud && !hud.nearVendor) {
      setPhase('playing');
      getActiveEngine()?.setPhase('playing');
    }
  }, [mapTheme, phase, hud]);

  const handleOpenHelp = () => {
    if (phaseRef.current === 'gameover' || phaseRef.current === 'platform_select' || showMpLobby) return;
    const next: GamePhase = phaseRef.current === 'paused_help' ? 'playing' : 'paused_help';
    setPhase(next);
    getActiveEngine()?.setPhase(next);
  };

  const handleCloseModal = () => {
    setPhase('playing');
    getActiveEngine()?.setPhase('playing');
  };

  const handleRestart = () => {
    setPhase('playing');
    if (gameMode === 'multiplayer') {
      mpEngineRef.current?.restartRoom();
    } else {
      soloEngineRef.current?.startNewGame();
    }
  };

  const handleSelectWeapon = (id: WeaponId) => {
    getActiveEngine()?.selectWeaponById(id);
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#04060E]">
      {/* Full-viewport 2.5D Game Canvas */}
      <canvas
        ref={canvasRef}
        className={`block h-full w-full touch-none ${platformMode === 'pc' && phase === 'playing' && !showMpLobby ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      {/* Subtle damage vignette flash */}
      {hud && hud.hurtToken > 0 && phase === 'playing' && (
        <div
          key={`hurt-${hud.hurtToken}`}
          className="pointer-events-none fixed inset-0 z-10 animate-damage-flash bg-[radial-gradient(circle_at_center,transparent_45%,rgba(220,38,38,0.52)_100%)]"
        />
      )}

      {/* Connecting / Error overlay in Multiplayer (always visible on fatal error, even mid-game) */}
      {gameMode === 'multiplayer' &&
        (Boolean(mpConnectError) || (!mpSession?.hasSnapshot && phase === 'playing')) &&
        phase !== 'platform_select' &&
        !showMpLobby && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060E]/92 p-4 backdrop-blur-sm">
            {mpConnectError ? (
              <div className="animate-modal-reveal w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#0B101B]/98 p-6 text-center shadow-2xl">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-400">
                  <WifiOff className="h-6 w-6" />
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight text-white">
                  {mpConnectError.includes('já está em uso')
                    ? 'Código da sala em uso'
                    : mpConnectError.includes('Host encerrou') || mpConnectError.includes('conexão com o Host')
                    ? 'Sala encerrada'
                    : 'Multiplayer indisponível'}
                </h2>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">
                  {mpConnectError}
                </p>
                {mpSession?.hasSnapshot &&
                  (mpConnectError.includes('Host encerrou') || mpConnectError.includes('conexão com o Host')) && (
                    <p className="mt-2 text-[11px] text-emerald-300/90">
                      Seu recorde até este momento foi salvo automaticamente.
                    </p>
                  )}
                <div className="mt-5 flex flex-col gap-2">
                  {mpConnectError.includes('já está em uso') && mpJoinConfig?.transport === 'p2p-host' ? (
                    <button
                      type="button"
                      onClick={handleRetryNewP2PRoom}
                      className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 py-3 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors cursor-pointer"
                    >
                      GERAR NOVO CÓDIGO E ABRIR SALA
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartSolo(platformMode)}
                      className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-3 font-display text-sm font-bold tracking-wider text-white transition-colors cursor-pointer"
                    >
                      JOGAR SINGLE PLAYER
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleRetryMultiplayer}
                      className="rounded-xl border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 py-2.5 text-xs font-bold text-emerald-300 transition-colors cursor-pointer"
                    >
                      Tentar novamente
                    </button>
                    <button
                      type="button"
                      onClick={handleLeaveMultiplayer}
                      className="rounded-xl border border-slate-700 bg-slate-900 hover:border-slate-500 py-2.5 text-xs font-bold text-slate-300 transition-colors cursor-pointer"
                    >
                      Voltar ao Início
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-sm rounded-2xl border border-emerald-500/30 bg-[#0B101B]/95 p-6 text-center shadow-2xl">
                <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-emerald-400" />
                <h2 className="font-display text-lg font-bold tracking-wide text-white">
                  {mpJoinConfig?.transport === 'p2p-host'
                    ? `Abrindo sala P2P ${mpJoinConfig?.roomCode}...`
                    : `Conectando à sala ${mpJoinConfig?.roomCode || 'GERAL'}...`}
                </h2>
                <p className="mt-1.5 text-xs text-slate-400">
                  {mpJoinConfig?.transport === 'p2p-guest'
                    ? 'Conectando diretamente ao dispositivo do Host via WebRTC.'
                    : mpJoinConfig?.transport === 'p2p-host'
                    ? 'Verificando se o código da sala está disponível.'
                    : 'Aguardando resposta do servidor multiplayer em tempo real.'}
                </p>
                <button
                  type="button"
                  onClick={handleLeaveMultiplayer}
                  className="mt-4 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 px-4 py-2 text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}

      {/* Downed / Respawning banner in Multiplayer */}
      {gameMode === 'multiplayer' && mpSession?.selfDowned && phase === 'playing' && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-red-500/55 bg-[#160D0C]/92 px-6 py-4 text-center backdrop-blur-sm">
          <div className="font-display text-2xl font-bold text-red-400">VOCÊ CAIU!</div>
          <div className="mt-1 font-mono-num text-xs text-[#E7DEC9]">
            {mpSession.selfReviveProgress > 0
              ? `Aliado revivendo... ${Math.round(mpSession.selfReviveProgress * 100)}%`
              : `Retornando em ${mpSession.selfRespawnTimer}s (ou peça para um aliado se aproximar)`}
          </div>
        </div>
      )}

      {/* Transient Wave Start Banner */}
      {hud?.waveBanner && phase === 'playing' && (
        <div
          key={`wave-${hud.waveBanner.token}`}
          className={`pointer-events-none fixed left-1/2 z-30 animate-wave-banner rounded-sm border border-red-500/50 bg-[#160E0D]/92 px-5 sm:px-6 py-2 shadow-xl backdrop-blur-sm ${
            platformMode === 'mobile' ? 'top-36 sm:top-24' : 'top-24'
          }`}
        >
          <span className="font-display text-lg sm:text-2xl font-bold tracking-[0.12em] text-red-400 whitespace-nowrap">
            ONDA {hud.waveBanner.wave} INICIADA!
          </span>
        </div>
      )}

      {/* Compact Auto-Loot / Threat Up / Multiplayer Toast */}
      {customToast ? (
        <div
          key={`mp-${customToast.token}`}
          className={`pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 rounded-sm border border-[#383B30] bg-[#141511]/92 px-3.5 py-1.5 font-mono-num text-xs font-bold shadow-lg whitespace-nowrap ${
            platformMode === 'mobile' ? 'bottom-32 sm:bottom-8' : 'bottom-8'
          }`}
          style={{ color: customToast.color }}
        >
          {customToast.label}
        </div>
      ) : (
        hud?.pickupToast && hud.pickupToast.token === activeToastToken && phase === 'playing' && (
          <div
            key={`pickup-${hud.pickupToast.token}`}
            className={`pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 rounded-sm border border-[#383B30] bg-[#141511]/92 px-3.5 py-1.5 font-mono-num text-xs font-bold shadow-lg whitespace-nowrap ${
              platformMode === 'mobile' ? 'bottom-32 sm:bottom-8' : 'bottom-8'
            }`}
            style={{ color: hud.pickupToast.color }}
          >
            {hud.pickupToast.label}
          </div>
        )
      )}

      {/* Active HUD */}
      {hud && phase !== 'platform_select' && phase !== 'gameover' && (
        <HudOverlay
          hud={hud}
          platformMode={platformMode}
          muted={muted}
          mpSession={gameMode === 'multiplayer' ? mpSession : null}
          mapTheme={mapTheme}
          onOpenShop={handleOpenShop}
          onOpenHelp={handleOpenHelp}
          onTogglePlatform={handleTogglePlatform}
          onToggleMute={handleToggleMute}
          onOpenMultiplayer={handleOpenMultiplayer}
          onLeaveMultiplayer={handleLeaveMultiplayer}
          onSelectWeapon={handleSelectWeapon}
          onReload={() => getActiveEngine()?.triggerReload()}
          onJump={() => getActiveEngine()?.triggerJump()}
          onEmp={() => getActiveEngine()?.triggerEmp()}
          onGrenade={() => getActiveEngine()?.triggerGrenade()}
          onTurret={() => getActiveEngine()?.triggerTurret()}
          onMine={() => getActiveEngine()?.triggerMine()}
        />
      )}

      {/* Floating In-World Prison Weapon Vendor Prompt (city map only, when standing by counter) */}
      {hud && mapTheme === 'city' && hud.nearVendor && phase === 'playing' && !showMpLobby && (
        <button
          type="button"
          onClick={handleOpenShop}
          className={`fixed left-1/2 z-30 -translate-x-1/2 inline-flex items-center gap-2 rounded-sm border-2 border-[#E5A93B]/80 bg-gradient-to-r from-[#1A160B]/95 via-[#261E0F]/95 to-[#1A160B]/95 px-4 py-2.5 font-display text-xs sm:text-sm font-bold tracking-wider text-[#F5D07B] shadow-[0_0_26px_rgba(229,169,59,0.32)] hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer whitespace-nowrap ${
            platformMode === 'mobile' ? 'bottom-44 sm:bottom-24' : 'bottom-24'
          }`}
        >
          <ShoppingBag className="h-4 w-4 text-[#E5A93B]" />
          <span>{platformMode === 'mobile' ? 'ABRIR ARSENAL' : '[E] ABRIR ARSENAL DO VENDEDOR'}</span>
        </button>
      )}

      {/* Mobile Virtual Controls */}
      {hud && platformMode === 'mobile' && phase === 'playing' && !showMpLobby && (
        <MobileControls
          hud={hud}
          onMove={(x, y) => getActiveEngine()?.setVirtualMove(x, y)}
          onFire={(firing) => getActiveEngine()?.setVirtualFire(firing)}
          onJump={() => getActiveEngine()?.triggerJump()}
          onReload={() => getActiveEngine()?.triggerReload()}
          onEmp={() => getActiveEngine()?.triggerEmp()}
          onGrenade={() => getActiveEngine()?.triggerGrenade()}
          onTurret={() => getActiveEngine()?.triggerTurret()}
          onMine={() => getActiveEngine()?.triggerMine()}
        />
      )}

      {/* Unified Start Screen: Single Player / Multiplayer + Name + Room + Platform */}
      {phase === 'platform_select' && !showMpLobby && (
        <PlatformModal
          initialMode={platformMode}
          initialGameMode={gameMode}
          initialName={savedName}
          initialMapTheme={mapTheme}
          initialRoomCode={inviteCodeRef.current || undefined}
          initialTransport={hasInviteCode ? 'p2p-guest' : undefined}
          onMapThemeChange={handleMapThemeChange}
          onStartSolo={handleStartSolo}
          onStartMultiplayer={handleStartMultiplayer}
        />
      )}

      {/* Multiplayer Name & Room Lobby Modal */}
      {showMpLobby && (
        <MultiplayerLobbyModal
          initialName={savedName}
          onJoin={handleJoinMultiplayer}
          onCancel={() => {
            setShowMpLobby(false);
            if (phaseRef.current !== 'platform_select') {
              setPhase('playing');
              soloEngineRef.current?.setPhase('playing');
            }
          }}
        />
      )}

      {/* Shop [B] Modal */}
      {hud && phase === 'paused_shop' && (
        <ShopModal
          hud={hud}
          vendorMode={mapTheme === 'city'}
          onClose={handleCloseModal}
          onBuyWeapon={(id) => getActiveEngine()?.buyWeapon(id)}
          onBuyWeaponUpgrade={(id, stat) => getActiveEngine()?.buyWeaponUpgrade(id, stat)}
          onBuyAmmo={(packId) => getActiveEngine()?.buyAmmoPack(packId)}
          onBuyMedkit={() => getActiveEngine()?.buyMedkit()}
          onBuyArmorTier={(tier) => getActiveEngine()?.buyArmorTier(tier)}
          onRepairArmor={() => getActiveEngine()?.repairArmor()}
          onBuyGrenades={() => getActiveEngine()?.buyGrenades()}
          onBuyTurret={() => getActiveEngine()?.buyTurret()}
          onBuyMinePack={() => getActiveEngine()?.buyMinePack()}
          onBuyHenchman={() => getActiveEngine()?.buyHenchman()}
          onUpgradeHenchman={(stat) => getActiveEngine()?.upgradeHenchman(stat)}
          onHealHenchmen={() => getActiveEngine()?.healHenchmen()}
          onUpgradeJump={() => getActiveEngine()?.upgradeJump()}
          onUpgradeEmp={() => getActiveEngine()?.upgradeEmp()}
        />
      )}

      {/* Help (?) Modal */}
      {phase === 'paused_help' && (
        <HelpModal platformMode={platformMode} onClose={handleCloseModal} />
      )}

      {/* Game Over Modal */}
      {hud && phase === 'gameover' && (
        <GameOverModal hud={hud} highScores={highScores} onRestart={handleRestart} />
      )}
    </div>
  );
}
