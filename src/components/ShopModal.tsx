import { Bomb, Check, Crosshair, Disc, Heart, Radio, Shield, ShoppingBag, Users, Wrench, X, Zap } from 'lucide-react';
import { useState } from 'react';
import {
  ARMOR_REPAIR_PRICE,
  ARMOR_TIERS,
  EMP_COOLDOWNS,
  EMP_RADII,
  EMP_UPGRADE_COSTS,
  getHenchmanDamage,
  getHenchmanFireRateSec,
  getHenchmanMaxHp,
  getHenchmanRange,
  getHenchmanRecruitCost,
  getHenchmanUpgradeCost,
  getUpgradedDamage,
  getUpgradedFireRateMs,
  getUpgradedMagSize,
  getUpgradedReloadMs,
  getWeaponUpgradeCost,
  GRENADE_PACK_COUNT,
  GRENADE_PACK_PRICE,
  HENCHMAN_HEAL_PRICE,
  HENCHMAN_MAX_UPGRADE_LEVEL,
  JUMP_COOLDOWNS,
  JUMP_DURATIONS,
  JUMP_SPEED_MULT,
  JUMP_UPGRADE_COSTS,
  LOOT_META,
  MAX_JUMP_LEVEL,
  MAX_UPGRADE_LEVEL,
  MAX_WEAPON_UPGRADE_LEVEL,
  MEDKIT_HEAL,
  MEDKIT_PRICE,
  MINE_PACK_COUNT,
  MINE_PRICE,
  PLAYER_SPEED,
  SHOP_AMMO_PACKS,
  TURRET_DURATION_SEC,
  TURRET_PRICE,
  WEAPON_DEFS,
  WEAPON_ORDER,
} from '../game/constants';
import type { HenchmanUpgradeStat, HudSnapshot, ShopCategory, WeaponId, WeaponUpgradeStat } from '../game/types';

interface ShopModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyWeaponUpgrade: (id: WeaponId, stat: WeaponUpgradeStat) => void;
  onBuyAmmo: (packId: string) => void;
  onBuyMedkit: () => void;
  onBuyArmorTier: (tier: number) => void;
  onRepairArmor: () => void;
  onBuyGrenades: () => void;
  onBuyTurret: () => void;
  onBuyMinePack: () => void;
  onBuyHenchman: () => void;
  onUpgradeHenchman: (stat: HenchmanUpgradeStat) => void;
  onHealHenchmen: () => void;
  onUpgradeJump: () => void;
  onUpgradeEmp: () => void;
}

const TABS: { id: ShopCategory; label: string }[] = [
  { id: 'armas', label: 'Armas & Upgrades' },
  { id: 'defesa', label: 'Defesa' },
  { id: 'municao', label: 'Munição & Táticos' },
  { id: 'esquadrao', label: 'Esquadrão' },
  { id: 'melhorias', label: 'Habilidades' },
];

export function ShopModal({
  hud,
  onClose,
  onBuyWeapon,
  onBuyWeaponUpgrade,
  onBuyAmmo,
  onBuyMedkit,
  onBuyArmorTier,
  onRepairArmor,
  onBuyGrenades,
  onBuyTurret,
  onBuyMinePack,
  onBuyHenchman,
  onUpgradeHenchman,
  onHealHenchmen,
  onUpgradeJump,
  onUpgradeEmp,
}: ShopModalProps) {
  const [tab, setTab] = useState<ShopCategory>('armas');
  const ownedMap = new Map(hud.slots.map((s) => [s.id, s]));

  const nextJumpCost = hud.jumpLevel < MAX_JUMP_LEVEL ? JUMP_UPGRADE_COSTS[hud.jumpLevel] : 0;
  const nextEmpCost = hud.empLevel < MAX_UPGRADE_LEVEL ? EMP_UPGRADE_COSTS[hud.empLevel] : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060E]/78 backdrop-blur-sm p-2 sm:p-4">
      <div className="animate-modal-reveal flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-500/30 bg-[#0B101B] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base sm:text-xl font-bold tracking-wide text-white leading-tight">
                LOJA TÁTICA [B]
              </h2>
              <p className="hidden sm:block text-xs text-slate-400">Jogo pausado enquanto você compra equipamentos.</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 px-2.5 sm:px-3 py-1.5 font-mono-num text-xs sm:text-sm font-bold text-amber-400 whitespace-nowrap">
              $ {hud.money}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar loja"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300 hover:text-white cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="no-scrollbar flex items-center gap-1 border-b border-slate-800 bg-[#080C15] px-3 sm:px-5 py-2 overflow-x-auto touch-pan-x">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="shop-scroll flex-1 overflow-y-auto p-3 sm:p-5">
          {tab === 'armas' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {WEAPON_ORDER.map((wid) => {
                const def = WEAPON_DEFS[wid];
                const slotState = ownedMap.get(wid);
                const owned = Boolean(slotState);
                const equipped = hud.activeWeapon.id === wid;
                const canAfford = hud.money >= def.price;

                const dmgLv = slotState?.damageLevel ?? 1;
                const frLv = slotState?.fireRateLevel ?? 1;
                const magLv = slotState?.magLevel ?? 1;
                const relLv = slotState?.reloadLevel ?? 1;
                const curDmg = getUpgradedDamage(wid, dmgLv);
                const curRps = (1000 / getUpgradedFireRateMs(wid, frLv)).toFixed(1);
                const curMag = getUpgradedMagSize(wid, magLv);
                const curReloadSec = (getUpgradedReloadMs(wid, relLv) / 1000).toFixed(2);

                const upgradeRows: { stat: WeaponUpgradeStat; label: string; lvl: number; valueText: string }[] = [
                  {
                    stat: 'damage',
                    label: 'Dano',
                    lvl: dmgLv,
                    valueText: def.pellets > 1 ? `${curDmg}x${def.pellets}` : `${curDmg}`,
                  },
                  {
                    stat: 'fireRate',
                    label: 'Cadência',
                    lvl: frLv,
                    valueText: `${curRps}/s`,
                  },
                  {
                    stat: 'mag',
                    label: 'Pente',
                    lvl: magLv,
                    valueText: `${curMag}`,
                  },
                  {
                    stat: 'reload',
                    label: 'Recarga',
                    lvl: relLv,
                    valueText: `${curReloadSec}s`,
                  },
                ];

                return (
                  <div
                    key={wid}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      equipped
                        ? 'border-blue-500/60 bg-blue-950/20'
                        : 'border-slate-800 bg-[#0F1625]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Crosshair className="h-4 w-4 text-slate-400" />
                            <h3 className="font-display text-lg font-bold text-white">{def.name}</h3>
                          </div>
                          <div className="mt-0.5 text-[11px] font-mono-num text-slate-400">
                            Tecla [{def.slot}] · {def.ammoType} · {def.fireMode === 'auto' ? 'Automático' : 'Semi-auto'}
                          </div>
                        </div>
                        {owned ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                            <Check className="h-3.5 w-3.5" />
                            {equipped ? 'Equipada' : 'Obtida'}
                          </span>
                        ) : (
                          <span className="font-mono-num text-sm font-bold text-amber-400 whitespace-nowrap">
                            $ {def.price}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 text-xs text-slate-300 leading-relaxed">{def.description}</p>

                      {/* Individual 2x2 Upgrades (Dano, Cadência, Pente, Recarga) */}
                      {owned ? (
                        <div className="mt-3 grid grid-cols-2 gap-1.5">
                          {upgradeRows.map((u) => {
                            const isMax = u.lvl >= MAX_WEAPON_UPGRADE_LEVEL;
                            const cost = isMax ? 0 : getWeaponUpgradeCost(wid, u.lvl);
                            const afford = !isMax && hud.money >= cost;
                            return (
                              <button
                                key={u.stat}
                                type="button"
                                disabled={isMax || !afford}
                                onClick={() => onBuyWeaponUpgrade(wid, u.stat)}
                                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                                  isMax
                                    ? 'border-emerald-500/35 bg-emerald-950/25 cursor-default'
                                    : afford
                                    ? 'border-amber-500/40 bg-slate-900/90 hover:bg-amber-500/15'
                                    : 'border-slate-800 bg-slate-900/60 opacity-60 cursor-not-allowed'
                                }`}
                              >
                                <div className="leading-tight">
                                  <div className="text-[10px] font-semibold text-slate-300">
                                    {u.label}{' '}
                                    <span className="font-mono-num text-[9px] text-amber-400">Nv.{u.lvl}</span>
                                  </div>
                                  <div className="font-mono-num text-[11px] font-bold text-white">
                                    {u.valueText}
                                  </div>
                                </div>
                                <div className="font-mono-num text-[10px] font-bold whitespace-nowrap pl-2">
                                  {isMax ? (
                                    <span className="text-emerald-400">MÁX</span>
                                  ) : (
                                    <span className={afford ? 'text-amber-300' : 'text-slate-500'}>
                                      ${cost}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-3 flex items-center gap-4 text-[11px] font-mono-num text-slate-400">
                          <span>
                            Dano: <strong className="text-slate-100">{def.pellets > 1 ? `${def.damage}x${def.pellets}` : def.damage}</strong>
                          </span>
                          <span>
                            Cadência: <strong className="text-slate-100">{(1000 / def.fireRateMs).toFixed(1)}/s</strong>
                          </span>
                          <span>
                            Pente: <strong className="text-slate-100">{def.magSize}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => onBuyWeapon(wid)}
                      className={`mt-3.5 w-full rounded-lg py-2 text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                        equipped
                          ? 'bg-slate-800 text-slate-400 cursor-default'
                          : owned
                          ? 'bg-blue-600/80 hover:bg-blue-500 text-white'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? 'EQUIPADA' : owned ? 'EQUIPAR' : canAfford ? `COMPRAR ($ ${def.price})` : 'SALDO INSUFICIENTE'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'defesa' && (
            <div className="space-y-3.5">
              {/* Armor repair */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1625] p-4">
                <div className="flex items-start gap-3">
                  <Shield className="h-5 w-5 text-sky-400 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-display text-base font-bold text-white">Recarregar Blindagem Atual</h3>
                    <p className="text-xs text-slate-400">
                      Restaura 100% do seu colete equipado ({hud.armor} / {hud.maxArmor}).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.armorTier === 0 || hud.armor >= hud.maxArmor || hud.money < ARMOR_REPAIR_PRICE}
                  onClick={onRepairArmor}
                  className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.armorTier === 0 || hud.armor >= hud.maxArmor || hud.money < ARMOR_REPAIR_PRICE
                      ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  }`}
                >
                  {hud.armorTier === 0
                    ? 'SEM COLETE'
                    : hud.armor >= hud.maxArmor
                    ? 'BLINDAGEM CHEIA'
                    : `REPARAR ($ ${ARMOR_REPAIR_PRICE})`}
                </button>
              </div>

              {/* Armor tiers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {ARMOR_TIERS.map((tier) => {
                  const owned = hud.armorTier >= tier.tier;
                  const canAfford = hud.money >= tier.price;
                  return (
                    <div
                      key={tier.tier}
                      className={`flex flex-col justify-between rounded-xl border p-4 ${
                        owned ? 'border-sky-500/45 bg-sky-950/20' : 'border-slate-800 bg-[#0F1625]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-white">{tier.name}</h3>
                          <span className="font-mono-num text-xs font-bold text-sky-400">NV.{tier.tier}</span>
                        </div>
                        <p className="mt-2 text-xs text-slate-400">{tier.desc}</p>
                        <div className="mt-3 font-mono-num text-xs text-slate-200">
                          Proteção: <strong className="text-sky-300">{tier.maxArmor}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={owned || !canAfford}
                        onClick={() => onBuyArmorTier(tier.tier)}
                        className={`mt-4 w-full rounded-lg py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                          owned
                            ? 'bg-slate-800 text-emerald-400 cursor-default'
                            : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'OBTIDO' : `COMPRAR ($ ${tier.price})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'municao' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {SHOP_AMMO_PACKS.map((pack) => {
                const meta = LOOT_META[pack.ammoType];
                const canAfford = hud.money >= pack.price;
                return (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1625] p-4"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-lg border font-mono-num text-xs font-bold text-white shrink-0"
                        style={{
                          backgroundColor: meta.dark,
                          borderColor: meta.color,
                        }}
                      >
                        {pack.ammoType}
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-white">{pack.name}</h3>
                        <p className="text-xs text-slate-400 font-mono-num">+{pack.amount} projéteis</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyAmmo(pack.id)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      $ {pack.price}
                    </button>
                  </div>
                );
              })}

              {/* Medkit */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1625] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-400 bg-emerald-950 text-emerald-300 shrink-0">
                    <Heart className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">Kit Médico (+HP)</h3>
                    <p className="text-xs text-slate-400 font-mono-num">
                      Recupera +{MEDKIT_HEAL} vida ({hud.hp}/{hud.maxHp})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.hp >= hud.maxHp || hud.money < MEDKIT_PRICE}
                  onClick={onBuyMedkit}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.hp >= hud.maxHp || hud.money < MEDKIT_PRICE
                      ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  }`}
                >
                  {hud.hp >= hud.maxHp ? 'CHEIO' : `$ ${MEDKIT_PRICE}`}
                </button>
              </div>

              {/* Grenades */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1625] p-4 sm:col-span-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400 bg-amber-950 text-amber-300 shrink-0">
                    <Bomb className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Pacote de Granadas (+{GRENADE_PACK_COUNT})
                    </h3>
                    <p className="text-xs text-slate-400 font-mono-num">
                      Explosivo de área [G] · Em mãos: {hud.grenades} / {hud.maxGrenades}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.grenades >= hud.maxGrenades || hud.money < GRENADE_PACK_PRICE}
                  onClick={onBuyGrenades}
                  className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.grenades >= hud.maxGrenades || hud.money < GRENADE_PACK_PRICE
                      ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {hud.grenades >= hud.maxGrenades ? 'MÁXIMO' : `COMPRAR ($ ${GRENADE_PACK_PRICE})`}
                </button>
              </div>

              {/* Portable Turret */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-cyan-500/30 bg-[#0F1625] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-400 bg-cyan-950 text-cyan-300 shrink-0">
                    <Wrench className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">Torreta Portátil [T]</h3>
                    <p className="text-xs text-slate-400 font-mono-num">
                      Atira auto por {TURRET_DURATION_SEC}s · {hud.turrets}/{hud.maxTurrets}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.turrets >= hud.maxTurrets || hud.money < TURRET_PRICE}
                  onClick={onBuyTurret}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.turrets >= hud.maxTurrets || hud.money < TURRET_PRICE
                      ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                  }`}
                >
                  {hud.turrets >= hud.maxTurrets ? 'MÁXIMO' : `$ ${TURRET_PRICE}`}
                </button>
              </div>

              {/* Proximity Mines */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-orange-500/30 bg-[#0F1625] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-orange-400 bg-orange-950 text-orange-300 shrink-0">
                    <Disc className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Minas (+{MINE_PACK_COUNT}) [F]
                    </h3>
                    <p className="text-xs text-slate-400 font-mono-num">
                      Detona por proximidade · {hud.mines}/{hud.maxMines}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.mines >= hud.maxMines || hud.money < MINE_PRICE}
                  onClick={onBuyMinePack}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.mines >= hud.maxMines || hud.money < MINE_PRICE
                      ? 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                  }`}
                >
                  {hud.mines >= hud.maxMines ? 'MÁXIMO' : `$ ${MINE_PRICE}`}
                </button>
              </div>
            </div>
          )}

          {tab === 'esquadrao' && (() => {
            const squad = hud.henchmen;
            const isFull = squad.count >= squad.maxCount;
            const recruitCost = getHenchmanRecruitCost(squad.count);
            const canRecruit = !isFull && hud.money >= recruitCost;
            const canHeal = squad.damagedCount > 0 && hud.money >= HENCHMAN_HEAL_PRICE;

            const upgradeCards: {
              stat: HenchmanUpgradeStat;
              label: string;
              desc: string;
              lvl: number;
              curVal: string;
              nextVal: string | null;
            }[] = [
              {
                stat: 'damage',
                label: 'Dano dos Capangas',
                desc: 'Aumenta o dano de cada disparo do esquadrão.',
                lvl: squad.damageLevel,
                curVal: `${getHenchmanDamage(squad.damageLevel)} dmg`,
                nextVal:
                  squad.damageLevel < HENCHMAN_MAX_UPGRADE_LEVEL
                    ? `${getHenchmanDamage(squad.damageLevel + 1)} dmg`
                    : null,
              },
              {
                stat: 'fireRate',
                label: 'Cadência de Tiro',
                desc: 'Reduz o intervalo entre tiros de cada capanga.',
                lvl: squad.fireRateLevel,
                curVal: `${(1 / getHenchmanFireRateSec(squad.fireRateLevel)).toFixed(1)}/s`,
                nextVal:
                  squad.fireRateLevel < HENCHMAN_MAX_UPGRADE_LEVEL
                    ? `${(1 / getHenchmanFireRateSec(squad.fireRateLevel + 1)).toFixed(1)}/s`
                    : null,
              },
              {
                stat: 'hp',
                label: 'Vida Máxima',
                desc: 'Aumenta a resistência contra ataques da horda.',
                lvl: squad.hpLevel,
                curVal: `${getHenchmanMaxHp(squad.hpLevel)} HP`,
                nextVal:
                  squad.hpLevel < HENCHMAN_MAX_UPGRADE_LEVEL
                    ? `${getHenchmanMaxHp(squad.hpLevel + 1)} HP`
                    : null,
              },
              {
                stat: 'range',
                label: 'Alcance de Alvo',
                desc: 'Permite detectar e abater zumbis mais distantes.',
                lvl: squad.rangeLevel,
                curVal: `${getHenchmanRange(squad.rangeLevel)}px`,
                nextVal:
                  squad.rangeLevel < HENCHMAN_MAX_UPGRADE_LEVEL
                    ? `${getHenchmanRange(squad.rangeLevel + 1)}px`
                    : null,
              },
            ];

            return (
              <div className="space-y-4">
                {/* Recruit Banner */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-sky-500/35 bg-[#0F1625] p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-sky-400/50 bg-sky-950/60 text-sky-300 shrink-0">
                      <Users className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-display text-lg font-bold text-white">Recrutar Capanga</h3>
                        <span className="rounded-md border border-sky-500/40 bg-sky-950/60 px-2 py-0.5 font-mono-num text-[11px] font-bold text-sky-300">
                          {squad.count} / {squad.maxCount}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Aliados táticos que seguem você em formação e atiram nos zumbis automaticamente.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canRecruit}
                    onClick={onBuyHenchman}
                    className={`rounded-lg px-4 py-2.5 text-xs font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isFull
                        ? 'bg-slate-800 text-emerald-400 cursor-default'
                        : canRecruit
                        ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isFull ? 'ESQUADRÃO CHEIO (4/4)' : `RECRUTAR ($ ${recruitCost})`}
                  </button>
                </div>

                {/* Active Members Strip + Squad Heal */}
                {squad.count > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1220] p-3.5">
                    <div className="grid flex-1 grid-cols-2 sm:grid-cols-4 gap-2">
                      {squad.members.map((m) => {
                        const pct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
                        return (
                          <div
                            key={m.slotIndex}
                            className="rounded-lg border border-slate-800 bg-[#0F1625] px-2.5 py-2"
                          >
                            <div className="flex items-center justify-between text-[11px] font-mono-num">
                              <span className="font-bold text-sky-300">C{m.slotIndex + 1}</span>
                              <span className="text-slate-300">
                                {m.hp}/{m.maxHp}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full transition-all duration-150 ${
                                  pct > 45 ? 'bg-sky-400' : 'bg-red-400'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      disabled={!canHeal}
                      onClick={onHealHenchmen}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        squad.damagedCount === 0
                          ? 'bg-slate-800 text-emerald-400 cursor-default'
                          : canHeal
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                          : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Heart className="h-3.5 w-3.5" />
                      {squad.damagedCount === 0 ? 'VIDA CHEIA' : `CURAR ($ ${HENCHMAN_HEAL_PRICE})`}
                    </button>
                  </div>
                )}

                {/* 2x2 Squad Upgrades */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {upgradeCards.map((u) => {
                    const isMax = u.lvl >= HENCHMAN_MAX_UPGRADE_LEVEL;
                    const cost = isMax ? 0 : getHenchmanUpgradeCost(u.lvl);
                    const afford = !isMax && hud.money >= cost;
                    return (
                      <div
                        key={u.stat}
                        className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1625] p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-base font-bold text-white">{u.label}</h3>
                            <span className="font-mono-num text-xs font-bold text-amber-400">
                              NV. {u.lvl} / {HENCHMAN_MAX_UPGRADE_LEVEL}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-400">{u.desc}</p>
                          <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900/80 px-3 py-2 text-xs font-mono-num">
                            <span className="text-slate-400">Atual:</span>
                            <span className="font-bold text-white">
                              {u.curVal}
                              {u.nextVal && <span className="text-sky-400"> → {u.nextVal}</span>}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isMax || !afford}
                          onClick={() => onUpgradeHenchman(u.stat)}
                          className={`mt-3.5 w-full rounded-lg py-2 text-xs font-bold tracking-wider cursor-pointer transition-colors ${
                            isMax
                              ? 'bg-slate-800 text-emerald-400 cursor-default'
                              : afford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? 'NÍVEL MÁXIMO' : `MELHORAR P/ NV.${u.lvl + 1} ($ ${cost})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {tab === 'melhorias' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* SALTO Upgrade */}
              <div className="flex flex-col justify-between rounded-xl border border-sky-500/30 bg-[#0F1625] p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sky-300">
                      <Zap className="h-5 w-5" />
                      <h3 className="font-display text-lg font-bold text-white">SALTO / Esquiva</h3>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-sky-400">
                      NV. {hud.jumpLevel} / {MAX_JUMP_LEVEL}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    Aumenta distância, velocidade e invulnerabilidade da esquiva [ESPAÇO] e reduz o tempo de recarga.
                  </p>
                  <div className="mt-4 space-y-1.5 rounded-lg bg-slate-900/80 px-3 py-2 text-xs font-mono-num">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Alcance:</span>
                      <span className="text-white font-bold">
                        {Math.round(PLAYER_SPEED * JUMP_SPEED_MULT[hud.jumpLevel - 1] * JUMP_DURATIONS[hud.jumpLevel - 1])}px
                        {hud.jumpLevel < MAX_JUMP_LEVEL && (
                          <span className="text-sky-400">
                            {' '}
                            → {Math.round(PLAYER_SPEED * JUMP_SPEED_MULT[hud.jumpLevel] * JUMP_DURATIONS[hud.jumpLevel])}px
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Cooldown:</span>
                      <span className="text-white font-bold">
                        {JUMP_COOLDOWNS[hud.jumpLevel - 1].toFixed(2)}s
                        {hud.jumpLevel < MAX_JUMP_LEVEL && (
                          <span className="text-sky-400"> → {JUMP_COOLDOWNS[hud.jumpLevel].toFixed(2)}s</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.jumpLevel >= MAX_JUMP_LEVEL || hud.money < nextJumpCost}
                  onClick={onUpgradeJump}
                  className={`mt-4 w-full rounded-lg py-2.5 text-xs font-bold tracking-wider cursor-pointer transition-colors ${
                    hud.jumpLevel >= MAX_JUMP_LEVEL
                      ? 'bg-slate-800 text-emerald-400 cursor-default'
                      : hud.money >= nextJumpCost
                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                      : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {hud.jumpLevel >= MAX_JUMP_LEVEL
                    ? 'NÍVEL MÁXIMO'
                    : `MELHORAR P/ NV.${hud.jumpLevel + 1} ($ ${nextJumpCost})`}
                </button>
              </div>

              {/* EMP Upgrade */}
              <div className="flex flex-col justify-between rounded-xl border border-purple-500/30 bg-[#0F1625] p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-purple-300">
                      <Radio className="h-5 w-5" />
                      <h3 className="font-display text-lg font-bold text-white">Pulso EMP</h3>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-purple-300">
                      NV. {hud.empLevel} / {MAX_UPGRADE_LEVEL}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    Amplia o raio do pulso [Q], aumenta o tempo de atordoamento e reduz o tempo de recarga.
                  </p>
                  <div className="mt-4 space-y-1.5 rounded-lg bg-slate-900/80 px-3 py-2 text-xs font-mono-num">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Raio:</span>
                      <span className="text-white font-bold">
                        {EMP_RADII[hud.empLevel - 1]}px
                        {hud.empLevel < MAX_UPGRADE_LEVEL && (
                          <span className="text-purple-300"> → {EMP_RADII[hud.empLevel]}px</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Cooldown:</span>
                      <span className="text-white font-bold">
                        {EMP_COOLDOWNS[hud.empLevel - 1].toFixed(1)}s
                        {hud.empLevel < MAX_UPGRADE_LEVEL && (
                          <span className="text-purple-300"> → {EMP_COOLDOWNS[hud.empLevel].toFixed(1)}s</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.empLevel >= MAX_UPGRADE_LEVEL || hud.money < nextEmpCost}
                  onClick={onUpgradeEmp}
                  className={`mt-4 w-full rounded-lg py-2.5 text-xs font-bold tracking-wider cursor-pointer transition-colors ${
                    hud.empLevel >= MAX_UPGRADE_LEVEL
                      ? 'bg-slate-800 text-emerald-400 cursor-default'
                      : hud.money >= nextEmpCost
                      ? 'bg-purple-500 hover:bg-purple-400 text-white'
                      : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {hud.empLevel >= MAX_UPGRADE_LEVEL
                    ? 'NÍVEL MÁXIMO'
                    : `MELHORAR P/ NV.${hud.empLevel + 1} ($ ${nextEmpCost})`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-[#080C15] px-5 py-3">
          <span className="text-[11px] text-slate-400">
            Atalho rápido: pressione <strong className="text-slate-200">[B]</strong> ou{' '}
            <strong className="text-slate-200">[ESC]</strong> para voltar ao combate.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-1.5 text-xs font-bold text-white cursor-pointer transition-colors whitespace-nowrap"
          >
            VOLTAR AO JOGO
          </button>
        </div>
      </div>
    </div>
  );
}
