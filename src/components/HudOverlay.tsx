import {
  AlertCircle,
  Bomb,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Disc,
  Heart,
  HelpCircle,
  LogOut,
  Monitor,
  Radio,
  Shield,
  ShoppingCart,
  Skull,
  Smartphone,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { formatSectorCoord, SECTOR_KIND_META } from '../game/constants';
import type { MpSessionInfo } from '../game/mpTypes';
import type { HudSnapshot, PlatformMode, WeaponId } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  platformMode: PlatformMode;
  muted: boolean;
  mpSession?: MpSessionInfo | null;
  onOpenShop: () => void;
  onOpenHelp: () => void;
  onTogglePlatform: () => void;
  onToggleMute: () => void;
  onOpenMultiplayer: () => void;
  onLeaveMultiplayer: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onReload: () => void;
  onJump: () => void;
  onEmp: () => void;
  onGrenade: () => void;
  onTurret: () => void;
  onMine: () => void;
}

export function HudOverlay({
  hud,
  platformMode,
  muted,
  mpSession,
  onOpenShop,
  onOpenHelp,
  onTogglePlatform,
  onToggleMute,
  onOpenMultiplayer,
  onLeaveMultiplayer,
  onSelectWeapon,
  onReload,
  onJump,
  onEmp,
  onGrenade,
  onTurret,
  onMine,
}: HudOverlayProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [squadExpanded, setSquadExpanded] = useState(false);

  const handleCopyRoom = () => {
    if (!mpSession) return;
    navigator.clipboard?.writeText(mpSession.roomCode).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1500);
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const armorPct = hud.maxArmor > 0 ? Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100)) : 0;

  const jumpReady = hud.jumpCooldown <= 0.05;
  const jumpPct = jumpReady
    ? 100
    : Math.max(0, Math.min(100, ((hud.jumpMaxCooldown - hud.jumpCooldown) / Math.max(0.1, hud.jumpMaxCooldown)) * 100));

  const empReady = hud.empCooldown <= 0.05;
  const empPct = empReady
    ? 100
    : Math.max(0, Math.min(100, ((hud.empMaxCooldown - hud.empCooldown) / Math.max(0.1, hud.empMaxCooldown)) * 100));

  const armorLabel =
    hud.armorTier === 0
      ? 'BLINDAGEM [SEM COLETE]'
      : hud.armorTier === 1
      ? 'BLINDAGEM [LEVE]'
      : hud.armorTier === 2
      ? 'BLINDAGEM [TÁTICO]'
      : 'BLINDAGEM [PESADA]';

  const sectorMeta = SECTOR_KIND_META[hud.sectorKind];
  const isLowAmmo = hud.activeWeapon.magCurrent === 0 && hud.activeWeapon.reserveAmmo > 0;
  const comboPct = hud.comboMaxTimer > 0 ? Math.max(0, Math.min(100, (hud.comboTimer / hud.comboMaxTimer) * 100)) : 0;

  /* ─────────────────────────── MOBILE HUD ─────────────────────────── */
  if (platformMode === 'mobile') {
    return (
      <div className="safe-hud-top pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1.5">
        {/* Compact Single Top Row: Wave/Counts + Economy/Actions */}
        <div className="flex items-center justify-between gap-1.5">
          {/* Left: Compact Wave + Stats */}
          <div className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-800/85 bg-[#080C16]/88 px-2.5 py-1.5 backdrop-blur-sm">
            <div className="leading-none">
              <div className="font-display text-sm font-bold text-red-400 whitespace-nowrap">
                ONDA {hud.wave}
              </div>
              <div className="mt-0.5 font-mono-num text-[10px] text-slate-300 whitespace-nowrap">
                <span className="text-amber-400 font-bold">{hud.waveRemaining}</span>/{hud.waveTotal}
                <span className="mx-1 text-slate-600">·</span>
                <span className="text-emerald-400 font-bold">{hud.kills}</span> ab.
              </div>
            </div>
            <div className="hidden min-[430px]:block h-6 w-px bg-slate-800" />
            <div className="hidden min-[430px]:block leading-none">
              <div className="font-mono-num text-[10px] font-bold text-amber-400 whitespace-nowrap">
                NV.{hud.threatLevel}
              </div>
              <div className="mt-1 h-1 w-12 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-amber-400" style={{ width: `${hud.threatProgressPct}%` }} />
              </div>
            </div>
          </div>

          {/* Right: Money + Compact Touch Action Buttons */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-xl border border-slate-800/85 bg-[#080C16]/88 px-2 py-1 backdrop-blur-sm">
            <span className="px-1 font-mono-num text-xs font-bold text-amber-400 whitespace-nowrap">
              ${hud.money}
            </span>

            <button
              type="button"
              onClick={onOpenShop}
              aria-label="Abrir loja"
              className="flex h-9 items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/18 px-2.5 text-[11px] font-bold text-amber-300 active:scale-95 transition-transform whitespace-nowrap"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Loja</span>
            </button>

            {mpSession ? (
              <button
                type="button"
                onClick={onLeaveMultiplayer}
                aria-label="Sair do multiplayer"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/40 bg-red-950/40 text-red-300 active:scale-95 transition-transform shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenMultiplayer}
                aria-label="Multiplayer online"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/45 bg-emerald-500/18 text-emerald-300 active:scale-95 transition-transform shrink-0"
              >
                <Users className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onTogglePlatform}
              aria-label="Alternar para controles de PC"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-sky-300 active:scale-95 transition-transform shrink-0"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="Ajuda"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-slate-300 active:scale-95 transition-transform shrink-0"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 text-slate-300 active:scale-95 transition-transform shrink-0"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Second Slim Strip: HP + Armor on left, Active Weapon + Ammo on right */}
        <div className="flex items-stretch justify-between gap-1.5">
          {/* Health & Armor compact card */}
          <div className="flex flex-1 min-w-0 max-w-[230px] flex-col justify-center gap-1 rounded-xl border border-slate-800/80 bg-[#080C16]/82 px-2.5 py-1.5 backdrop-blur-sm">
            <div>
              <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold leading-none">
                <span className="flex items-center gap-1 text-rose-400">
                  <Heart className="h-3 w-3 fill-rose-500/80 text-rose-400" />
                  VIDA
                </span>
                <span className="font-mono-num text-white">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-400' : 'bg-red-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {hud.maxArmor > 0 && (
              <div>
                <div className="mb-0.5 flex items-center justify-between text-[9px] font-bold leading-none text-sky-400">
                  <span className="flex items-center gap-1">
                    <Shield className="h-2.5 w-2.5" />
                    COLETE
                  </span>
                  <span className="font-mono-num text-slate-200">
                    {hud.armor}/{hud.maxArmor}
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${armorPct}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Active Weapon & Ammo compact card */}
          <button
            type="button"
            onClick={onReload}
            className="pointer-events-auto flex shrink-0 items-center gap-2.5 rounded-xl border border-slate-800/80 bg-[#080C16]/82 px-2.5 py-1.5 text-left backdrop-blur-sm active:scale-95 transition-transform"
          >
            <div className="leading-tight max-w-[100px] sm:max-w-[150px]">
              <div className="truncate font-display text-xs font-bold text-white">
                {hud.activeWeapon.name}
              </div>
              <div className="font-mono-num text-[9px] text-slate-400">
                {hud.activeWeapon.reloading ? (
                  <span className="text-amber-300 font-bold">Recarregando...</span>
                ) : (
                  hud.activeWeapon.ammoType
                )}
              </div>
            </div>
            <div className="font-mono-num text-base font-bold leading-none whitespace-nowrap">
              <span className={isLowAmmo ? 'text-red-400' : 'text-white'}>{hud.activeWeapon.magCurrent}</span>
              <span className="text-slate-600 text-xs mx-0.5">/</span>
              <span className="text-slate-400 text-xs">{hud.activeWeapon.reserveAmmo}</span>
            </div>
          </button>
        </div>

        {/* Optional Weapon Quick-Switcher Row (only if owning 2+ weapons) */}
        {hud.slots.length > 1 && (
          <div className="no-scrollbar pointer-events-auto flex items-center gap-1 overflow-x-auto pb-0.5">
            {hud.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => onSelectWeapon(slot.id)}
                className={`flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-[10px] font-mono-num whitespace-nowrap transition-colors ${
                  slot.active
                    ? 'border-blue-400/80 bg-blue-500/25 text-white font-bold'
                    : 'border-slate-800/90 bg-[#080C16]/80 text-slate-400'
                }`}
              >
                <span className={slot.active ? 'text-blue-300' : 'text-slate-500'}>{slot.slot}</span>
                <span className="font-sans font-semibold">{slot.shortName}</span>
              </button>
            ))}
          </div>
        )}

        {/* Active Wave Boss HP Bar (Mobile) */}
        {hud.activeBoss && (
          <div className="mx-auto w-full max-w-[340px] rounded-xl border border-red-500/60 bg-[#140708]/92 px-3 py-1.5 shadow-lg backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
              <span className="flex items-center gap-1.5 text-red-300 truncate">
                <Skull className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{hud.activeBoss.name}</span>
                {hud.activeBoss.charging && <span className="text-orange-400 shrink-0">· INVESTIDA!</span>}
              </span>
              <span className="font-mono-num text-white whitespace-nowrap">
                {hud.activeBoss.hp}/{hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.activeBoss.charging ? 'bg-orange-400' : 'bg-gradient-to-r from-red-600 to-amber-500'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Secondary Compact Indicators: Combo & Collapsible MP Squad */}
        <div className="flex flex-wrap items-start gap-1.5">
          {hud.comboMultiplier >= 2 && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/45 bg-[#120F07]/88 px-2.5 py-1 backdrop-blur-sm">
              <span className="font-display text-xs font-bold text-amber-400 whitespace-nowrap">
                x{hud.comboMultiplier}
              </span>
              <div className="h-1 w-10 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-amber-400" style={{ width: `${comboPct}%` }} />
              </div>
            </div>
          )}

          {hud.henchmen.count > 0 && (
            <div className="rounded-lg border border-sky-500/35 bg-[#080C16]/82 px-2 py-1 font-mono-num text-[10px] font-semibold text-sky-300 whitespace-nowrap backdrop-blur-sm">
              Capangas {hud.henchmen.count}/{hud.henchmen.maxCount}
            </div>
          )}

          {mpSession && (
            <div className="pointer-events-auto rounded-lg border border-emerald-500/35 bg-[#080C16]/85 backdrop-blur-sm">
              <div className="flex items-center gap-1.5 px-2.5 py-1">
                <button
                  type="button"
                  onClick={handleCopyRoom}
                  className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-emerald-400 whitespace-nowrap"
                >
                  <Users className="h-3 w-3" />
                  <span>{mpSession.roomCode}</span>
                  {mpSession.transport === 'p2p-host' && (
                    <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[8px] text-emerald-300">HOST</span>
                  )}
                  {mpSession.transport === 'p2p-guest' && (
                    <span className="rounded bg-sky-500/20 px-1 py-0.5 text-[8px] text-sky-300">P2P</span>
                  )}
                  {copiedCode ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5 opacity-75" />}
                </button>
                <span className="font-mono-num text-[10px] text-slate-400">
                  · {mpSession.reconnecting ? '...' : `${mpSession.members.length}`}
                </span>
                <button
                  type="button"
                  onClick={() => setSquadExpanded((v) => !v)}
                  aria-label="Mostrar jogadores da sala"
                  className="ml-0.5 text-slate-400 hover:text-white"
                >
                  {squadExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>
              {squadExpanded && mpSession.members.length > 0 && (
                <div className="border-t border-slate-800/80 px-2.5 py-1.5 space-y-1 min-w-[160px]">
                  {mpSession.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                      <span className="flex items-center gap-1.5 truncate text-slate-200">
                        <span
                          className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.downed ? '#EF4444' : m.color }}
                        />
                        <span className="truncate font-sans font-semibold max-w-[90px]">{m.name}</span>
                      </span>
                      <span className={m.downed ? 'text-red-400 font-bold' : 'text-emerald-400'}>
                        {m.downed ? `${m.respawnTimer}s` : `${m.hp}HP`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ─────────────────────────── DESKTOP / PC HUD ─────────────────────────── */
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Top-Left: Horda / Mapa + Combo */}
        <div className="flex flex-col gap-1.5">
          <div className="pointer-events-auto flex items-center gap-3.5 sm:gap-5 rounded-xl border border-slate-800/85 bg-[#080C16]/88 px-3.5 py-2.5 backdrop-blur-sm">
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">HORDA</div>
              <div className="font-display text-lg sm:text-xl font-bold leading-none text-red-400 whitespace-nowrap">
                ONDA {hud.wave}
              </div>
            </div>

            <div className="h-7 w-px bg-slate-800" />

            <div className="space-y-0.5 text-[11px] font-mono-num leading-tight">
              <div className="text-slate-400 whitespace-nowrap">
                BOTS:{' '}
                <span className="font-bold text-amber-400">{hud.waveRemaining}</span>
                <span className="text-slate-500"> / {hud.waveTotal}</span>
              </div>
              <div className="text-slate-400 whitespace-nowrap">
                ABATES: <span className="font-bold text-emerald-400">{hud.kills}</span>
              </div>
              {hud.henchmen.count > 0 && (
                <div className="text-slate-400 whitespace-nowrap">
                  ESQUADRÃO:{' '}
                  <span className="font-bold text-sky-400">
                    {hud.henchmen.count}/{hud.henchmen.maxCount}
                  </span>
                </div>
              )}
            </div>

            <div className="hidden sm:block h-7 w-px bg-slate-800" />

            <div className="hidden sm:block leading-tight">
              <div className="text-[9px] font-semibold tracking-wider text-sky-400 whitespace-nowrap">
                GERAÇÃO MODULAR
              </div>
              <div className="font-mono-num text-[11px] font-semibold text-slate-200 whitespace-nowrap">
                {formatSectorCoord(hud.sectorX, hud.sectorY)}
              </div>
              {sectorMeta.badge && (
                <div
                  className="font-mono-num text-[9px] font-bold tracking-wider whitespace-nowrap"
                  style={{ color: sectorMeta.color }}
                >
                  {sectorMeta.badge}
                </div>
              )}
            </div>
          </div>

          {/* Active Combo badge */}
          {hud.comboMultiplier >= 2 && (
            <div className="inline-flex w-fit items-center gap-2.5 rounded-lg border border-amber-500/45 bg-[#120F07]/90 px-3 py-1 backdrop-blur-sm">
              <span className="font-display text-sm font-bold text-amber-400 whitespace-nowrap">
                COMBO x{hud.comboMultiplier}
              </span>
              <span className="font-mono-num text-[10px] text-amber-200/80 whitespace-nowrap">
                {hud.comboCount} abates
              </span>
              <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${comboPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Live Multiplayer Room & Squad Strip */}
          {mpSession && (
            <div className="pointer-events-auto w-fit max-w-[290px] rounded-xl border border-emerald-500/35 bg-[#080C16]/88 px-3 py-2 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleCopyRoom}
                  title="Copiar código da sala"
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-emerald-400 hover:text-emerald-300 cursor-pointer whitespace-nowrap"
                >
                  <Users className="h-3 w-3" />
                  <span>SALA {mpSession.roomCode}</span>
                  {mpSession.transport === 'p2p-host' && (
                    <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[8px] text-emerald-300">HOST</span>
                  )}
                  {mpSession.transport === 'p2p-guest' && (
                    <span className="rounded bg-sky-500/20 px-1 py-0.5 text-[8px] text-sky-300">P2P</span>
                  )}
                  {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3 opacity-75" />}
                </button>
                <span className="font-mono-num text-[10px] text-slate-400 whitespace-nowrap">
                  {mpSession.reconnecting ? 'Reconectando...' : `${mpSession.members.length} online`}
                </span>
              </div>
              {mpSession.members.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  {mpSession.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-3 text-[10px] font-mono-num">
                      <span className="flex items-center gap-1.5 truncate text-slate-200">
                        <span
                          className="inline-block h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: m.downed ? '#EF4444' : m.color }}
                        />
                        <span className="truncate font-sans font-semibold">
                          {m.name}
                          {m.isSelf ? ' (Você)' : ''}
                        </span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap">
                        {m.downed ? (
                          <span className="text-red-400 font-bold">CAIU {m.respawnTimer}s</span>
                        ) : (
                          <span className="text-slate-400">
                            <span className="text-emerald-400">{m.hp}HP</span> · {m.kills}⚡
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Ameaça Zumbi */}
        <div className="order-3 w-full md:order-2 md:w-auto flex items-center justify-between md:justify-start gap-3 rounded-xl border border-slate-800/85 bg-[#080C16]/88 px-3.5 py-2 backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <div className="leading-tight">
              <div className="flex items-center gap-2 text-[10px] font-semibold tracking-wider text-slate-400 whitespace-nowrap">
                <span>AMEAÇA ZUMBI:</span>
                <span className="font-mono-num font-bold text-amber-400">
                  NV. {hud.threatLevel} / {hud.threatMaxLevel}
                </span>
              </div>
              <div className="flex items-baseline gap-2 whitespace-nowrap">
                <span className="font-display text-sm font-bold text-emerald-400">{hud.threatName}</span>
                {hud.pointsToNextThreat > 0 ? (
                  <span className="text-[10px] text-slate-400 font-mono-num">
                    (faltam <span className="text-amber-300 font-semibold">{hud.pointsToNextThreat} pts</span> p/ Nv.
                    {hud.threatLevel + 1})
                  </span>
                ) : (
                  <span className="text-[10px] text-red-400 font-semibold">(nível máximo)</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="h-2 w-16 sm:w-20 overflow-hidden rounded-full bg-slate-800/90">
              <div
                className="h-full bg-amber-400 transition-all duration-200"
                style={{ width: `${hud.threatProgressPct}%` }}
              />
            </div>
            <span className="font-mono-num text-[10px] font-bold text-slate-300 w-7 text-right">
              {hud.threatProgressPct}%
            </span>
          </div>
        </div>

        {/* Top-Right: Economy & Actions */}
        <div className="order-2 md:order-3 pointer-events-auto flex items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-800/85 bg-[#080C16]/88 px-2.5 sm:px-3 py-2 backdrop-blur-sm">
          <div className="pr-1.5 sm:pr-2 font-mono-num text-sm font-bold text-amber-400 whitespace-nowrap">
            $ {hud.money}
          </div>

          <button
            type="button"
            onClick={onOpenShop}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 text-[11px] font-bold tracking-wide text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>LOJA [B]</span>
          </button>

          {mpSession ? (
            <button
              type="button"
              onClick={onLeaveMultiplayer}
              title="Sair do Multiplayer e voltar ao Solo"
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/35 hover:bg-red-900/45 px-2 py-1.5 text-[11px] font-semibold text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenMultiplayer}
              title="Entrar no Multiplayer Online"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 px-2 py-1.5 text-[11px] font-bold text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ONLINE</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePlatform}
            title="Alternar plataforma (PC / Mobile)"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-blue-500/60 px-2 py-1.5 text-[11px] font-semibold text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">PC</span>
          </button>

          <div className="hidden lg:block px-1.5 text-[11px] font-mono-num text-slate-400 whitespace-nowrap">
            PONTOS: <span className="font-bold text-white">{hud.score}</span>
          </div>

          <button
            type="button"
            onClick={onOpenHelp}
            title="Ajuda e controles"
            aria-label="Ajuda"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 hover:border-slate-500 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/90 hover:border-slate-500 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Active Wave Boss HP Bar (Desktop) */}
      {hud.activeBoss && (
        <div className="pointer-events-none mx-auto -mt-auto mb-auto pt-2 w-full max-w-md px-3">
          <div className="rounded-xl border border-red-500/65 bg-[#140708]/92 px-4 py-2 shadow-2xl backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3 text-xs font-bold tracking-wide">
              <span className="flex items-center gap-2 text-red-200 truncate">
                <Skull className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="font-display truncate">{hud.activeBoss.name}</span>
                {hud.activeBoss.charging && (
                  <span className="font-mono-num text-[10px] text-orange-300 shrink-0">INVESTIDA!</span>
                )}
              </span>
              <span className="font-mono-num text-white whitespace-nowrap">
                {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-900/95 border border-red-950">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.activeBoss.charging ? 'bg-orange-400' : 'bg-gradient-to-r from-red-600 via-red-500 to-amber-500'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        {/* Bottom-Left: Health, Armor & Abilities/Tactical */}
        <div className="pointer-events-auto w-full sm:w-[348px] rounded-xl border border-slate-800/85 bg-[#080C16]/88 p-3 backdrop-blur-sm">
          {/* VIDA */}
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wide mb-1">
            <span className="flex items-center gap-1.5 text-rose-400 whitespace-nowrap">
              <Heart className="h-3.5 w-3.5 fill-rose-500/80 text-rose-400" />
              <span>VIDA</span>
            </span>
            <span className="font-mono-num text-white whitespace-nowrap">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/95">
            <div
              className={`h-full transition-all duration-150 ${
                hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-400' : 'bg-red-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          {/* BLINDAGEM */}
          <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold tracking-wide mb-1">
            <span className="flex items-center gap-1.5 text-sky-400 whitespace-nowrap">
              <Shield className="h-3.5 w-3.5" />
              <span>{armorLabel}</span>
            </span>
            <span className="font-mono-num text-slate-200 whitespace-nowrap">
              {hud.armor} / {hud.maxArmor}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/95">
            <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${armorPct}%` }} />
          </div>

          {/* PC Abilities + Tactical Row */}
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onJump}
              className={`flex flex-col justify-between rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                jumpReady
                  ? 'border-sky-500/45 bg-sky-950/30 hover:bg-sky-900/35'
                  : 'border-slate-800 bg-slate-900/70 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold whitespace-nowrap">
                <span className="flex items-center gap-1 text-sky-300">
                  <Zap className="h-3 w-3" />
                  SALTO
                </span>
                <span className="font-mono-num text-[9px] text-sky-400/90">NV.{hud.jumpLevel}</span>
              </div>
              <div className="mt-0.5 text-[9px] font-mono-num text-slate-300 whitespace-nowrap">
                [ESPAÇO] {jumpReady ? <span className="text-sky-300 font-bold">OK</span> : `${hud.jumpCooldown.toFixed(1)}s`}
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-sky-400 transition-all duration-100" style={{ width: `${jumpPct}%` }} />
              </div>
            </button>

            <button
              type="button"
              onClick={onEmp}
              className={`flex flex-col justify-between rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                empReady
                  ? 'border-purple-500/45 bg-purple-950/30 hover:bg-purple-900/35'
                  : 'border-slate-800 bg-slate-900/70 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold whitespace-nowrap">
                <span className="flex items-center gap-1 text-purple-300">
                  <Radio className="h-3 w-3" />
                  EMP
                </span>
                <span className="font-mono-num text-[9px] text-purple-300/90">NV.{hud.empLevel}</span>
              </div>
              <div className="mt-0.5 text-[9px] font-mono-num text-slate-300 whitespace-nowrap">
                [Q] {empReady ? <span className="text-purple-300 font-bold">PRONTO</span> : `${hud.empCooldown.toFixed(1)}s`}
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-purple-400 transition-all duration-100" style={{ width: `${empPct}%` }} />
              </div>
            </button>

            <button
              type="button"
              onClick={onGrenade}
              className={`flex flex-col justify-between rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                hud.grenades > 0
                  ? 'border-amber-500/40 bg-amber-950/25 hover:bg-amber-900/30'
                  : 'border-slate-800 bg-slate-900/70 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold whitespace-nowrap">
                <span className="flex items-center gap-1 text-amber-300">
                  <Bomb className="h-3 w-3" />
                  GRAN.
                </span>
                <span className="font-mono-num text-xs text-amber-400">{hud.grenades}</span>
              </div>
              <div className="mt-0.5 text-[9px] font-mono-num text-slate-400 whitespace-nowrap">
                Tecla: <span className="text-amber-300">[G]</span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${(hud.grenades / Math.max(1, hud.maxGrenades)) * 100}%` }}
                />
              </div>
            </button>
          </div>

          {/* Tactical Gear compact strip: Turret [T] & Mine [F] */}
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onTurret}
              className={`flex items-center justify-between rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                hud.turrets > 0
                  ? 'border-cyan-500/40 bg-cyan-950/25 text-cyan-200 hover:bg-cyan-900/35'
                  : 'border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Wrench className="h-3 w-3" />
                TORRETA [T]
              </span>
              <span className="font-mono-num font-bold">{hud.turrets}</span>
            </button>

            <button
              type="button"
              onClick={onMine}
              className={`flex items-center justify-between rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                hud.mines > 0
                  ? 'border-orange-500/40 bg-orange-950/25 text-orange-200 hover:bg-orange-900/35'
                  : 'border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Disc className="h-3 w-3" />
                MINA [F]
              </span>
              <span className="font-mono-num font-bold">{hud.mines}</span>
            </button>
          </div>
        </div>

        {/* Bottom-Right: Equipped Weapon & Slots */}
        <div className="pointer-events-auto w-full sm:w-auto sm:min-w-[300px] rounded-xl border border-slate-800/85 bg-[#080C16]/88 p-3 backdrop-blur-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="leading-tight">
              <div className="font-display text-base sm:text-lg font-bold text-white whitespace-nowrap">
                {hud.activeWeapon.name}
              </div>
              <div className="text-[11px] text-slate-400 whitespace-nowrap">
                {hud.activeWeapon.fireMode === 'semi' ? 'Semi-automático' : 'Automático'} · {hud.activeWeapon.ammoType}
              </div>
            </div>

            <div className="text-right leading-none">
              <div className="font-mono-num text-2xl sm:text-3xl font-bold whitespace-nowrap">
                <span className={isLowAmmo ? 'text-red-400' : 'text-white'}>{hud.activeWeapon.magCurrent}</span>
                <span className="text-slate-600 text-lg mx-1">/</span>
                <span className="text-slate-400 text-lg">{hud.activeWeapon.reserveAmmo}</span>
              </div>
              <div className="mt-1 flex items-center justify-end gap-1.5 text-[9px] font-semibold tracking-wider text-slate-500">
                <span>PENTE / RESERVA</span>
                <button
                  type="button"
                  onClick={onReload}
                  className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono-num text-[9px] text-amber-300 hover:border-amber-400 cursor-pointer"
                >
                  {hud.activeWeapon.reloading ? 'REC...' : '[R]'}
                </button>
              </div>
            </div>
          </div>

          {hud.activeWeapon.reloading && (
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-400 transition-all duration-75"
                style={{ width: `${hud.activeWeapon.reloadProgress * 100}%` }}
              />
            </div>
          )}

          <div className="mt-2.5 flex max-w-full sm:max-w-[430px] flex-wrap items-center justify-end gap-1">
            {hud.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => onSelectWeapon(slot.id)}
                title={`${slot.name} (${slot.magCurrent}/${slot.reserveAmmo})`}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-mono-num whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  slot.active
                    ? 'border-blue-500/75 bg-blue-500/20 text-white'
                    : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                <span className={slot.active ? 'text-blue-400 font-bold' : 'text-slate-500'}>
                  [{slot.slot}]
                </span>
                <span className="font-sans font-semibold">{slot.shortName}</span>
                {slot.active && (
                  <span className="text-slate-300">
                    {slot.magCurrent}/{slot.reserveAmmo}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
