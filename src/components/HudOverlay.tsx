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
  RotateCw,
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
import type { HudSnapshot, MapTheme, PlatformMode, WeaponId } from '../game/types';
import { AmmoCartridgeArt, AmmoMagazineRack, WeaponArt } from './ArsenalArt';

interface HudOverlayProps {
  hud: HudSnapshot;
  platformMode: PlatformMode;
  muted: boolean;
  mpSession?: MpSessionInfo | null;
  mapTheme?: MapTheme;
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
  mapTheme = 'city',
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
  const sectorBadgeColor = hud.sectorKind === 'corredores' ? '#C7B99B' : sectorMeta.color;
  const comboPct = hud.comboMaxTimer > 0 ? Math.max(0, Math.min(100, (hud.comboTimer / hud.comboMaxTimer) * 100)) : 0;

  /* ─────────────────────────── MOBILE HUD ─────────────────────────── */
  if (platformMode === 'mobile') {
    return (
      <div className="safe-hud-top pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1.5">
        {/* Top Row: Wave/Counts + Economy/Actions */}
        <div className="flex items-center justify-between gap-1.5">
          {/* Left: Compact Wave + Stats */}
          <div className="flex min-w-0 items-center gap-2 rounded-sm border border-[#35382E] bg-[#12130F]/92 px-2.5 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.45)] backdrop-blur-sm">
            <div className="leading-none">
              <div className="font-display text-sm font-bold text-red-400 whitespace-nowrap">
                ONDA {hud.wave}
              </div>
              <div className="mt-0.5 font-mono-num text-[10px] text-[#C7C1B2] whitespace-nowrap">
                <span className="text-[#E5A93B] font-bold">{hud.waveRemaining}</span>/{hud.waveTotal}
                <span className="mx-1 text-[#585A4D]">·</span>
                <span className="text-[#A3E635] font-bold">{hud.kills}</span> ab.
              </div>
            </div>
            <div className="hidden min-[430px]:block h-6 w-px bg-[#2D3026]" />
            <div className="hidden min-[430px]:block leading-none">
              <div className="font-mono-num text-[10px] font-bold text-[#E5A93B] whitespace-nowrap">
                NV.{hud.threatLevel}
              </div>
              <div className="mt-1 h-1 w-12 overflow-hidden rounded-[2px] bg-[#24261E]">
                <div className="h-full bg-[#E5A93B]" style={{ width: `${hud.threatProgressPct}%` }} />
              </div>
            </div>
          </div>

          {/* Right: Money + Compact Touch Action Buttons */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-sm border border-[#35382E] bg-[#12130F]/92 px-2 py-1 shadow-[0_2px_10px_rgba(0,0,0,0.45)] backdrop-blur-sm">
            <span className="px-1 font-mono-num text-xs font-bold text-[#E5A93B] whitespace-nowrap">
              ${hud.money}
            </span>

            {mapTheme === 'classic' && (
              <button
                type="button"
                onClick={onOpenShop}
                aria-label="Abrir loja"
                className="flex h-9 items-center gap-1 rounded-sm border border-[#E5A93B]/50 bg-[#2A2212] px-2.5 text-[11px] font-bold text-[#F5D07B] active:scale-95 transition-transform whitespace-nowrap"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>Loja</span>
              </button>
            )}

            {mpSession ? (
              <button
                type="button"
                onClick={onLeaveMultiplayer}
                aria-label="Sair do multiplayer"
                className="flex h-9 w-9 items-center justify-center rounded-sm border border-red-500/45 bg-red-950/50 text-red-300 active:scale-95 transition-transform shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenMultiplayer}
                aria-label="Multiplayer online"
                className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#84CC16]/45 bg-[#1D2814] text-[#A3E635] active:scale-95 transition-transform shrink-0"
              >
                <Users className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onTogglePlatform}
              aria-label="Alternar para controles de PC"
              className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#44473B] bg-[#1A1C16] text-[#D6C7A1] active:scale-95 transition-transform shrink-0"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="Ajuda"
              className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#44473B] bg-[#1A1C16] text-[#C7C1B2] active:scale-95 transition-transform shrink-0"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#44473B] bg-[#1A1C16] text-[#C7C1B2] active:scale-95 transition-transform shrink-0"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Second Slim Strip: HP + Armor on left, Active Weapon + Cartridge Rack on right */}
        <div className="flex items-stretch justify-between gap-1.5">
          {/* Health & Armor compact card */}
          <div className="flex flex-1 min-w-0 max-w-[205px] flex-col justify-center gap-1 rounded-sm border border-[#35382E] bg-[#12130F]/88 px-2.5 py-1.5 backdrop-blur-sm">
            <div>
              <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold leading-none">
                <span className="flex items-center gap-1 text-red-400">
                  <Heart className="h-3 w-3 fill-red-500/80 text-red-400" />
                  VIDA
                </span>
                <span className="font-mono-num text-[#F1ECE1]">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
                <div
                  className={`h-full transition-all duration-150 ${
                    hpPct > 50 ? 'bg-[#84CC16]' : hpPct > 25 ? 'bg-[#E5A93B]' : 'bg-red-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {hud.maxArmor > 0 && (
              <div>
                <div className="mb-0.5 flex items-center justify-between text-[9px] font-bold leading-none text-[#D6C7A1]">
                  <span className="flex items-center gap-1">
                    <Shield className="h-2.5 w-2.5" />
                    COLETE
                  </span>
                  <span className="font-mono-num text-[#E7DEC9]">
                    {hud.armor}/{hud.maxArmor}
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
                  <div className="h-full bg-[#D6C7A1] transition-all duration-150" style={{ width: `${armorPct}%` }} />
                </div>
              </div>
            )}
          </div>

          {/* Active Weapon & Illustrated Cartridges compact card */}
          <button
            type="button"
            onClick={onReload}
            className="pointer-events-auto flex shrink-0 items-center gap-2 rounded-sm border border-[#35382E] bg-[#12130F]/88 px-2 py-1.5 text-left backdrop-blur-sm active:scale-95 transition-transform"
          >
            <div className="hidden min-[440px]:flex flex-col leading-tight max-w-[92px]">
              <div className="truncate font-display text-xs font-bold text-[#F1ECE1]">
                {hud.activeWeapon.name}
              </div>
              <div className="font-mono-num text-[9px] text-[#A39E8F]">
                {hud.activeWeapon.fireMode === 'semi' ? 'Semi-auto' : 'Automático'}
              </div>
            </div>

            <AmmoMagazineRack
              ammoType={hud.activeWeapon.ammoType}
              weaponId={hud.activeWeapon.id}
              magCurrent={hud.activeWeapon.magCurrent}
              magSize={hud.activeWeapon.magSize}
              reserveAmmo={hud.activeWeapon.reserveAmmo}
              reloading={hud.activeWeapon.reloading}
              compact
            />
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
                className={`flex h-7 shrink-0 items-center gap-1.5 rounded-sm border px-2 text-[10px] font-mono-num whitespace-nowrap transition-colors ${
                  slot.active
                    ? 'border-[#E5A93B] bg-[#282214] text-[#F1ECE1] font-bold'
                    : 'border-[#35382E] bg-[#12130F]/85 text-[#A39E8F]'
                }`}
              >
                <span className={slot.active ? 'text-[#E5A93B]' : 'text-[#6E6B60]'}>{slot.slot}</span>
                <span className="font-sans font-semibold">{slot.shortName}</span>
                <AmmoCartridgeArt
                  ammoType={slot.ammoType}
                  weaponId={slot.id}
                  size="xs"
                  spent={slot.magCurrent === 0 && slot.reserveAmmo === 0}
                />
              </button>
            ))}
          </div>
        )}

        {/* Active Wave Boss HP Bar (Mobile) */}
        {hud.activeBoss && (
          <div className="mx-auto w-full max-w-[340px] rounded-sm border border-red-500/65 bg-[#180A0A]/92 px-3 py-1.5 shadow-lg backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
              <span className="flex items-center gap-1.5 text-red-300 truncate">
                <Skull className="h-3.5 w-3.5 text-[#E5A93B] shrink-0" />
                <span className="truncate">{hud.activeBoss.name}</span>
                {hud.activeBoss.charging && <span className="text-orange-400 shrink-0">· INVESTIDA!</span>}
              </span>
              <span className="font-mono-num text-[#F1ECE1] whitespace-nowrap">
                {hud.activeBoss.hp}/{hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-[2px] bg-[#261212]">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.activeBoss.charging ? 'bg-orange-400' : 'bg-gradient-to-r from-red-600 to-[#E5A93B]'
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
            <div className="inline-flex items-center gap-2 rounded-sm border border-[#E5A93B]/50 bg-[#1B170D]/90 px-2.5 py-1 backdrop-blur-sm">
              <span className="font-display text-xs font-bold text-[#E5A93B] whitespace-nowrap">
                x{hud.comboMultiplier}
              </span>
              <div className="h-1 w-10 overflow-hidden rounded-[2px] bg-[#2A261A]">
                <div className="h-full bg-[#E5A93B]" style={{ width: `${comboPct}%` }} />
              </div>
            </div>
          )}

          {hud.henchmen.count > 0 && (
            <div className="rounded-sm border border-[#5A5648] bg-[#12130F]/88 px-2 py-1 font-mono-num text-[10px] font-semibold text-[#D6C7A1] whitespace-nowrap backdrop-blur-sm">
              Capangas {hud.henchmen.count}/{hud.henchmen.maxCount}
            </div>
          )}

          {mpSession && (
            <div className="pointer-events-auto rounded-sm border border-[#65A30D]/45 bg-[#12130F]/90 backdrop-blur-sm">
              <div className="flex items-center gap-1.5 px-2.5 py-1">
                <button
                  type="button"
                  onClick={handleCopyRoom}
                  className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-[#A3E635] whitespace-nowrap"
                >
                  <Users className="h-3 w-3" />
                  <span>{mpSession.roomCode}</span>
                  {mpSession.transport === 'p2p-host' && (
                    <span className="rounded-[2px] bg-[#65A30D]/25 px-1 py-0.5 text-[8px] text-[#BEF264]">HOST</span>
                  )}
                  {mpSession.transport === 'p2p-guest' && (
                    <span className="rounded-[2px] bg-[#4A4637] px-1 py-0.5 text-[8px] text-[#E7DEC9]">P2P</span>
                  )}
                  {copiedCode ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5 opacity-75" />}
                </button>
                <span className="font-mono-num text-[10px] text-[#A39E8F]">
                  · {mpSession.reconnecting ? '...' : `${mpSession.members.length}`}
                </span>
                <button
                  type="button"
                  onClick={() => setSquadExpanded((v) => !v)}
                  aria-label="Mostrar jogadores da sala"
                  className="ml-0.5 text-[#A39E8F] hover:text-[#F1ECE1]"
                >
                  {squadExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
              </div>
              {squadExpanded && mpSession.members.length > 0 && (
                <div className="border-t border-[#2D3026] px-2.5 py-1.5 space-y-1 min-w-[160px]">
                  {mpSession.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-[10px] font-mono-num">
                      <span className="flex items-center gap-1.5 truncate text-[#E7DEC9]">
                        <span
                          className="inline-block h-1.5 w-1.5 rounded-[1px] shrink-0"
                          style={{ backgroundColor: m.downed ? '#EF4444' : m.color }}
                        />
                        <span className="truncate font-sans font-semibold max-w-[90px]">{m.name}</span>
                      </span>
                      <span className={m.downed ? 'text-red-400 font-bold' : 'text-[#A3E635]'}>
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
        {/* Top-Left: Horda / Setor + Combo */}
        <div className="flex flex-col gap-1.5">
          <div className="pointer-events-auto flex items-center gap-3.5 sm:gap-5 rounded-sm border border-[#35382E] bg-[#12130F]/92 px-3.5 py-2.5 shadow-[0_3px_14px_rgba(0,0,0,0.45)] backdrop-blur-sm">
            <div>
              <div className="text-[10px] font-semibold tracking-wider text-[#A39E8F]">HORDA</div>
              <div className="font-display text-lg sm:text-xl font-bold leading-none text-red-400 whitespace-nowrap">
                ONDA {hud.wave}
              </div>
            </div>

            <div className="h-7 w-px bg-[#2D3026]" />

            <div className="space-y-0.5 text-[11px] font-mono-num leading-tight">
              <div className="text-[#A39E8F] whitespace-nowrap">
                BOTS:{' '}
                <span className="font-bold text-[#E5A93B]">{hud.waveRemaining}</span>
                <span className="text-[#6E6B60]"> / {hud.waveTotal}</span>
              </div>
              <div className="text-[#A39E8F] whitespace-nowrap">
                ABATES: <span className="font-bold text-[#A3E635]">{hud.kills}</span>
              </div>
              {hud.henchmen.count > 0 && (
                <div className="text-[#A39E8F] whitespace-nowrap">
                  ESQUADRÃO:{' '}
                  <span className="font-bold text-[#D6C7A1]">
                    {hud.henchmen.count}/{hud.henchmen.maxCount}
                  </span>
                </div>
              )}
            </div>

            <div className="hidden sm:block h-7 w-px bg-[#2D3026]" />

            <div className="hidden sm:block leading-tight">
              <div className="text-[9px] font-semibold tracking-wider text-[#C7B99B] whitespace-nowrap">
                SETOR ATUAL
              </div>
              <div className="font-mono-num text-[11px] font-semibold text-[#F1ECE1] whitespace-nowrap">
                {formatSectorCoord(hud.sectorX, hud.sectorY)}
              </div>
              {sectorMeta.badge && (
                <div
                  className="font-mono-num text-[9px] font-bold tracking-wider whitespace-nowrap"
                  style={{ color: sectorBadgeColor }}
                >
                  {sectorMeta.badge}
                </div>
              )}
            </div>
          </div>

          {/* Active Combo badge */}
          {hud.comboMultiplier >= 2 && (
            <div className="inline-flex w-fit items-center gap-2.5 rounded-sm border border-[#E5A93B]/50 bg-[#1B170D]/92 px-3 py-1 backdrop-blur-sm">
              <span className="font-display text-sm font-bold text-[#E5A93B] whitespace-nowrap">
                COMBO x{hud.comboMultiplier}
              </span>
              <span className="font-mono-num text-[10px] text-[#E7DEC9]/85 whitespace-nowrap">
                {hud.comboCount} abates
              </span>
              <div className="h-1.5 w-14 overflow-hidden rounded-[2px] bg-[#2B2618]">
                <div
                  className="h-full bg-[#E5A93B] transition-all duration-75"
                  style={{ width: `${comboPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Live Multiplayer Room & Squad Strip */}
          {mpSession && (
            <div className="pointer-events-auto w-fit max-w-[290px] rounded-sm border border-[#65A30D]/45 bg-[#12130F]/92 px-3 py-2 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleCopyRoom}
                  title="Copiar código da sala"
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#A3E635] hover:text-[#BEF264] cursor-pointer whitespace-nowrap"
                >
                  <Users className="h-3 w-3" />
                  <span>SALA {mpSession.roomCode}</span>
                  {mpSession.transport === 'p2p-host' && (
                    <span className="rounded-[2px] bg-[#65A30D]/25 px-1 py-0.5 text-[8px] text-[#BEF264]">HOST</span>
                  )}
                  {mpSession.transport === 'p2p-guest' && (
                    <span className="rounded-[2px] bg-[#4A4637] px-1 py-0.5 text-[8px] text-[#E7DEC9]">P2P</span>
                  )}
                  {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3 opacity-75" />}
                </button>
                <span className="font-mono-num text-[10px] text-[#A39E8F] whitespace-nowrap">
                  {mpSession.reconnecting ? 'Reconectando...' : `${mpSession.members.length} online`}
                </span>
              </div>
              {mpSession.members.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  {mpSession.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between gap-3 text-[10px] font-mono-num">
                      <span className="flex items-center gap-1.5 truncate text-[#E7DEC9]">
                        <span
                          className="inline-block h-2 w-2 rounded-[1px] shrink-0"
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
                          <span className="text-[#A39E8F]">
                            <span className="text-[#A3E635]">{m.hp}HP</span> · {m.kills}⚡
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
        <div className="order-3 w-full md:order-2 md:w-auto flex items-center justify-between md:justify-start gap-3 rounded-sm border border-[#35382E] bg-[#12130F]/92 px-3.5 py-2 shadow-[0_3px_14px_rgba(0,0,0,0.45)] backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#E5A93B]" />
            <div className="leading-tight">
              <div className="flex items-center gap-2 text-[10px] font-semibold tracking-wider text-[#A39E8F] whitespace-nowrap">
                <span>AMEAÇA ZUMBI:</span>
                <span className="font-mono-num font-bold text-[#E5A93B]">
                  NV. {hud.threatLevel} / {hud.threatMaxLevel}
                </span>
              </div>
              <div className="flex items-baseline gap-2 whitespace-nowrap">
                <span className="font-display text-sm font-bold text-[#A3E635]">{hud.threatName}</span>
                {hud.pointsToNextThreat > 0 ? (
                  <span className="text-[10px] text-[#A39E8F] font-mono-num">
                    (faltam <span className="text-[#E5A93B] font-semibold">{hud.pointsToNextThreat} pts</span> p/ Nv.
                    {hud.threatLevel + 1})
                  </span>
                ) : (
                  <span className="text-[10px] text-red-400 font-semibold">(nível máximo)</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="h-2 w-16 sm:w-20 overflow-hidden rounded-[2px] bg-[#24261E]">
              <div
                className="h-full bg-[#E5A93B] transition-all duration-200"
                style={{ width: `${hud.threatProgressPct}%` }}
              />
            </div>
            <span className="font-mono-num text-[10px] font-bold text-[#D6C7A1] w-7 text-right">
              {hud.threatProgressPct}%
            </span>
          </div>
        </div>

        {/* Top-Right: Economy & Actions */}
        <div className="order-2 md:order-3 pointer-events-auto flex items-center gap-1.5 sm:gap-2 rounded-sm border border-[#35382E] bg-[#12130F]/92 px-2.5 sm:px-3 py-2 shadow-[0_3px_14px_rgba(0,0,0,0.45)] backdrop-blur-sm">
          <div className="pr-1.5 sm:pr-2 font-mono-num text-sm font-bold text-[#E5A93B] whitespace-nowrap">
            $ {hud.money}
          </div>

          {mapTheme === 'classic' && (
            <button
              type="button"
              onClick={onOpenShop}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#E5A93B]/50 bg-[#2A2212] hover:bg-[#382D16] px-2.5 py-1.5 text-[11px] font-bold tracking-wide text-[#F5D07B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>LOJA [B]</span>
            </button>
          )}

          {mpSession ? (
            <button
              type="button"
              onClick={onLeaveMultiplayer}
              title="Sair do Multiplayer e voltar ao Solo"
              className="inline-flex items-center gap-1 rounded-sm border border-red-500/45 bg-red-950/40 hover:bg-red-900/50 px-2 py-1.5 text-[11px] font-semibold text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenMultiplayer}
              title="Entrar no Multiplayer Online"
              className="inline-flex items-center gap-1 rounded-sm border border-[#84CC16]/45 bg-[#1D2814] hover:bg-[#27361B] px-2 py-1.5 text-[11px] font-bold text-[#A3E635] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ONLINE</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePlatform}
            title="Alternar plataforma (PC / Mobile)"
            className="inline-flex items-center gap-1 rounded-sm border border-[#44473B] bg-[#1A1C16] hover:border-[#D6C7A1] px-2 py-1.5 text-[11px] font-semibold text-[#D6C7A1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">PC</span>
          </button>

          <div className="hidden lg:block px-1.5 text-[11px] font-mono-num text-[#A39E8F] whitespace-nowrap">
            PONTOS: <span className="font-bold text-[#F1ECE1]">{hud.score}</span>
          </div>

          <button
            type="button"
            onClick={onOpenHelp}
            title="Ajuda e controles"
            aria-label="Ajuda"
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-[#44473B] bg-[#1A1C16] hover:border-[#D6C7A1] text-[#C7C1B2] hover:text-[#F1ECE1] transition-colors cursor-pointer shrink-0"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-[#44473B] bg-[#1A1C16] hover:border-[#D6C7A1] text-[#C7C1B2] hover:text-[#F1ECE1] transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Active Wave Boss HP Bar (Desktop) */}
      {hud.activeBoss && (
        <div className="pointer-events-none mx-auto -mt-auto mb-auto pt-2 w-full max-w-md px-3">
          <div className="rounded-sm border border-red-500/65 bg-[#180A0A]/92 px-4 py-2 shadow-2xl backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3 text-xs font-bold tracking-wide">
              <span className="flex items-center gap-2 text-red-200 truncate">
                <Skull className="h-4 w-4 text-[#E5A93B] shrink-0" />
                <span className="font-display truncate">{hud.activeBoss.name}</span>
                {hud.activeBoss.charging && (
                  <span className="font-mono-num text-[10px] text-orange-300 shrink-0">INVESTIDA!</span>
                )}
              </span>
              <span className="font-mono-num text-[#F1ECE1] whitespace-nowrap">
                {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-[2px] bg-[#261212] border border-red-950">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.activeBoss.charging ? 'bg-orange-400' : 'bg-gradient-to-r from-red-600 via-red-500 to-[#E5A93B]'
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
        <div className="pointer-events-auto w-full sm:w-[348px] rounded-sm border border-[#35382E] bg-[#12130F]/92 p-3 shadow-[0_3px_14px_rgba(0,0,0,0.45)] backdrop-blur-sm">
          {/* VIDA */}
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wide mb-1">
            <span className="flex items-center gap-1.5 text-red-400 whitespace-nowrap">
              <Heart className="h-3.5 w-3.5 fill-red-500/80 text-red-400" />
              <span>VIDA</span>
            </span>
            <span className="font-mono-num text-[#F1ECE1] whitespace-nowrap">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
            <div
              className={`h-full transition-all duration-150 ${
                hpPct > 50 ? 'bg-[#84CC16]' : hpPct > 25 ? 'bg-[#E5A93B]' : 'bg-red-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          {/* BLINDAGEM */}
          <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold tracking-wide mb-1">
            <span className="flex items-center gap-1.5 text-[#D6C7A1] whitespace-nowrap">
              <Shield className="h-3.5 w-3.5" />
              <span>{armorLabel}</span>
            </span>
            <span className="font-mono-num text-[#E7DEC9] whitespace-nowrap">
              {hud.armor} / {hud.maxArmor}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
            <div className="h-full bg-[#D6C7A1] transition-all duration-150" style={{ width: `${armorPct}%` }} />
          </div>

          {/* PC Abilities + Tactical Row */}
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onJump}
              className={`flex flex-col justify-between rounded-sm border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                jumpReady
                  ? 'border-[#84CC16]/50 bg-[#1B2413] hover:bg-[#243019]'
                  : 'border-[#2E3027] bg-[#171813] opacity-80'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold whitespace-nowrap">
                <span className="flex items-center gap-1 text-[#A3E635]">
                  <Zap className="h-3 w-3" />
                  SALTO
                </span>
                <span className="font-mono-num text-[9px] text-[#BEF264]">NV.{hud.jumpLevel}</span>
              </div>
              <div className="mt-0.5 text-[9px] font-mono-num text-[#C7C1B2] whitespace-nowrap">
                [ESPAÇO] {jumpReady ? <span className="text-[#A3E635] font-bold">OK</span> : `${hud.jumpCooldown.toFixed(1)}s`}
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
                <div className="h-full bg-[#A3E635] transition-all duration-100" style={{ width: `${jumpPct}%` }} />
              </div>
            </button>

            <button
              type="button"
              onClick={onEmp}
              className={`flex flex-col justify-between rounded-sm border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                empReady
                  ? 'border-[#FB923C]/50 bg-[#26180F] hover:bg-[#332014]'
                  : 'border-[#2E3027] bg-[#171813] opacity-80'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold whitespace-nowrap">
                <span className="flex items-center gap-1 text-[#FB923C]">
                  <Radio className="h-3 w-3" />
                  EMP
                </span>
                <span className="font-mono-num text-[9px] text-[#FDBA74]">NV.{hud.empLevel}</span>
              </div>
              <div className="mt-0.5 text-[9px] font-mono-num text-[#C7C1B2] whitespace-nowrap">
                [Q] {empReady ? <span className="text-[#FB923C] font-bold">PRONTO</span> : `${hud.empCooldown.toFixed(1)}s`}
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
                <div className="h-full bg-[#FB923C] transition-all duration-100" style={{ width: `${empPct}%` }} />
              </div>
            </button>

            <button
              type="button"
              onClick={onGrenade}
              className={`flex flex-col justify-between rounded-sm border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                hud.grenades > 0
                  ? 'border-[#E5A93B]/50 bg-[#251E10] hover:bg-[#312815]'
                  : 'border-[#2E3027] bg-[#171813] opacity-60'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold whitespace-nowrap">
                <span className="flex items-center gap-1 text-[#E5A93B]">
                  <Bomb className="h-3 w-3" />
                  GRAN.
                </span>
                <span className="font-mono-num text-xs text-[#F5D07B]">{hud.grenades}</span>
              </div>
              <div className="mt-0.5 text-[9px] font-mono-num text-[#A39E8F] whitespace-nowrap">
                Tecla: <span className="text-[#E5A93B]">[G]</span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
                <div
                  className="h-full bg-[#E5A93B] transition-all duration-150"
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
              className={`flex items-center justify-between rounded-sm border px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                hud.turrets > 0
                  ? 'border-[#A3B882]/45 bg-[#1C2216] text-[#D7E3BE] hover:bg-[#252E1D]'
                  : 'border-[#2E3027] bg-[#171813] text-[#6E6B60]'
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
              className={`flex items-center justify-between rounded-sm border px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                hud.mines > 0
                  ? 'border-red-500/45 bg-[#241312] text-red-200 hover:bg-[#311816]'
                  : 'border-[#2E3027] bg-[#171813] text-[#6E6B60]'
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

        {/* Bottom-Right: Equipped Weapon Silhouette + Illustrated Cartridges + Slots */}
        <div className="pointer-events-auto w-full sm:w-auto sm:min-w-[332px] rounded-sm border border-[#35382E] bg-[#12130F]/92 p-3 shadow-[0_3px_14px_rgba(0,0,0,0.45)] backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="hidden sm:flex items-center justify-center rounded-sm border border-[#2D3026] bg-[#181A14] px-2 py-1">
                <WeaponArt weaponId={hud.activeWeapon.id} className="h-8 w-auto" />
              </div>
              <div className="leading-tight min-w-0">
                <div className="truncate font-display text-base sm:text-lg font-bold text-[#F1ECE1] whitespace-nowrap">
                  {hud.activeWeapon.name}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#A39E8F] whitespace-nowrap">
                  <span>{hud.activeWeapon.fireMode === 'semi' ? 'Semi-automático' : 'Automático'}</span>
                  <button
                    type="button"
                    onClick={onReload}
                    className="inline-flex items-center gap-1 rounded-sm border border-[#44473B] bg-[#1C1E18] px-1.5 py-0.5 font-mono-num text-[9px] text-[#E5A93B] hover:border-[#E5A93B] cursor-pointer"
                  >
                    <RotateCw className={`h-2.5 w-2.5 ${hud.activeWeapon.reloading ? 'animate-spin' : ''}`} />
                    {hud.activeWeapon.reloading ? 'REC...' : '[R]'}
                  </button>
                </div>
              </div>
            </div>

            <AmmoMagazineRack
              ammoType={hud.activeWeapon.ammoType}
              weaponId={hud.activeWeapon.id}
              magCurrent={hud.activeWeapon.magCurrent}
              magSize={hud.activeWeapon.magSize}
              reserveAmmo={hud.activeWeapon.reserveAmmo}
              reloading={hud.activeWeapon.reloading}
            />
          </div>

          {hud.activeWeapon.reloading && (
            <div className="mt-2 h-1 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
              <div
                className="h-full bg-[#E5A93B] transition-all duration-75"
                style={{ width: `${hud.activeWeapon.reloadProgress * 100}%` }}
              />
            </div>
          )}

          <div className="mt-2.5 flex max-w-full sm:max-w-[460px] flex-wrap items-center justify-end gap-1">
            {hud.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => onSelectWeapon(slot.id)}
                title={`${slot.name} (${slot.magCurrent}/${slot.reserveAmmo})`}
                className={`flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[10px] font-mono-num whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  slot.active
                    ? 'border-[#E5A93B] bg-[#282214] text-[#F1ECE1]'
                    : 'border-[#32352B] bg-[#181A15] text-[#A39E8F] hover:border-[#585B4C] hover:text-[#F1ECE1]'
                }`}
              >
                <span className={slot.active ? 'text-[#E5A93B] font-bold' : 'text-[#6E6B60]'}>
                  [{slot.slot}]
                </span>
                <span className="font-sans font-semibold">{slot.shortName}</span>
                <AmmoCartridgeArt
                  ammoType={slot.ammoType}
                  weaponId={slot.id}
                  size="xs"
                  spent={slot.magCurrent === 0 && slot.reserveAmmo === 0}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
