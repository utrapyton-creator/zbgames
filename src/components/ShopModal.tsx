import { Check, Heart, ShoppingBag, X } from 'lucide-react';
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
import { AmmoCartridgeArt, ShopItemArt, type ShopItemArtKind, WeaponArt } from './ArsenalArt';

interface ShopModalProps {
  hud: HudSnapshot;
  vendorMode?: boolean;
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
  vendorMode = false,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090A07]/85 backdrop-blur-sm p-2 sm:p-4">
      <div
        className={`animate-modal-reveal flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-md shadow-2xl ${
          vendorMode
            ? 'border-2 border-[#E5A93B]/65 bg-gradient-to-b from-[#1A1B16] via-[#131410] to-[#0E0F0C] shadow-[0_0_55px_rgba(229,169,59,0.18)]'
            : 'border border-[#44473B] bg-[#131410]'
        }`}
      >
        {vendorMode && (
          <div
            className="h-1.5 w-full shrink-0"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #e5a93b 0px, #e5a93b 10px, #171914 10px, #171914 20px)',
            }}
          />
        )}

        {/* Header */}
        <div
          className={`flex items-center justify-between gap-2 border-b px-3.5 py-3 sm:px-5 sm:py-4 ${
            vendorMode
              ? 'border-[#E5A93B]/30 bg-gradient-to-r from-[#2A2212] via-[#181A14] to-[#131410]'
              : 'border-[#2D3026] bg-[#161713]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div
              className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-sm border text-[#E5A93B] ${
                vendorMode
                  ? 'border-[#E5A93B]/65 bg-[#2A2212]'
                  : 'border-[#E5A93B]/45 bg-[#221D12]'
              }`}
            >
              <ShoppingBag className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-base sm:text-xl font-bold tracking-wide text-[#F1ECE1] leading-tight">
                  {vendorMode ? 'ARSENAL DO VENDEDOR' : 'LOJA TÁTICA [B]'}
                </h2>
                {vendorMode && (
                  <span className="hidden sm:inline-flex items-center rounded-sm border border-[#84CC16]/45 bg-[#1D2814] px-2 py-0.5 font-mono-num text-[10px] font-bold tracking-wider text-[#A3E635] whitespace-nowrap">
                    PRISÃO · ZONA SEGURA
                  </span>
                )}
              </div>
              <p className="hidden sm:block text-xs text-[#A39E8F]">
                {vendorMode
                  ? 'Bancada do armeiro · armas, calibres e equipamento tático.'
                  : 'Jogo pausado enquanto você equipa seu arsenal.'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div
              className={`rounded-sm border px-2.5 sm:px-3 py-1.5 font-mono-num text-xs sm:text-sm font-bold whitespace-nowrap ${
                vendorMode
                  ? 'border-[#E5A93B]/55 bg-[#2A2212] text-[#F5D07B]'
                  : 'border-[#E5A93B]/40 bg-[#221D12] text-[#E5A93B]'
              }`}
            >
              $ {hud.money}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar loja"
              className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#44473B] bg-[#1C1E18] hover:border-[#E5A93B] text-[#C7C1B2] hover:text-[#F1ECE1] cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div
          className={`no-scrollbar flex items-center gap-1 border-b px-3 sm:px-5 py-2 overflow-x-auto touch-pan-x ${
            vendorMode ? 'border-[#35382E] bg-[#0F100D]' : 'border-[#2D3026] bg-[#0F100D]'
          }`}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-sm px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-[#2A2212] text-[#F5D07B] border border-[#E5A93B]/55'
                  : 'text-[#A39E8F] hover:text-[#F1ECE1] border border-transparent'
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
                    className={`flex flex-col justify-between rounded-sm border p-4 ${
                      equipped
                        ? 'border-[#E5A93B]/65 bg-[#1F1B12]'
                        : 'border-[#32352B] bg-[#181A14]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#F1ECE1]">{def.name}</h3>
                          <div className="mt-0.5 text-[11px] font-mono-num text-[#A39E8F]">
                            Tecla [{def.slot}] · {def.fireMode === 'auto' ? 'Automático' : 'Semi-auto'}
                          </div>
                        </div>
                        {owned ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A3E635] whitespace-nowrap">
                            <Check className="h-3.5 w-3.5" />
                            {equipped ? 'Equipada' : 'Obtida'}
                          </span>
                        ) : (
                          <span className="font-mono-num text-sm font-bold text-[#E5A93B] whitespace-nowrap">
                            $ {def.price}
                          </span>
                        )}
                      </div>

                      {/* Weapon + Proportional Cartridge Showcase Strip */}
                      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-sm border border-[#2D3026] bg-[#11120F] px-3 py-2">
                        <WeaponArt weaponId={wid} className="h-9 w-auto" />
                        <div className="flex items-center gap-2 border-l border-[#2B2D24] pl-3">
                          <AmmoCartridgeArt ammoType={def.ammoType} weaponId={wid} size="md" />
                          <div className="text-right leading-tight">
                            <div className="font-mono-num text-[10px] font-bold text-[#D6C7A1]">
                              {wid === 'plasma' ? 'CÉLULA' : def.ammoType}
                            </div>
                            <div className="text-[9px] text-[#787467]">Calibre</div>
                          </div>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs text-[#C7C1B2] leading-relaxed">{def.description}</p>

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
                                className={`flex items-center justify-between rounded-sm border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                                  isMax
                                    ? 'border-[#65A30D]/40 bg-[#1B2413] cursor-default'
                                    : afford
                                    ? 'border-[#E5A93B]/40 bg-[#131410] hover:bg-[#262013]'
                                    : 'border-[#2B2D24] bg-[#131410] opacity-55 cursor-not-allowed'
                                }`}
                              >
                                <div className="leading-tight">
                                  <div className="text-[10px] font-semibold text-[#C7C1B2]">
                                    {u.label}{' '}
                                    <span className="font-mono-num text-[9px] text-[#E5A93B]">Nv.{u.lvl}</span>
                                  </div>
                                  <div className="font-mono-num text-[11px] font-bold text-[#F1ECE1]">
                                    {u.valueText}
                                  </div>
                                </div>
                                <div className="font-mono-num text-[10px] font-bold whitespace-nowrap pl-2">
                                  {isMax ? (
                                    <span className="text-[#A3E635]">MÁX</span>
                                  ) : (
                                    <span className={afford ? 'text-[#F5D07B]' : 'text-[#6E6B60]'}>
                                      ${cost}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="mt-3 flex items-center gap-4 text-[11px] font-mono-num text-[#A39E8F]">
                          <span>
                            Dano: <strong className="text-[#F1ECE1]">{def.pellets > 1 ? `${def.damage}x${def.pellets}` : def.damage}</strong>
                          </span>
                          <span>
                            Cadência: <strong className="text-[#F1ECE1]">{(1000 / def.fireRateMs).toFixed(1)}/s</strong>
                          </span>
                          <span>
                            Pente: <strong className="text-[#F1ECE1]">{def.magSize}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!owned && !canAfford}
                      onClick={() => onBuyWeapon(wid)}
                      className={`mt-3.5 w-full rounded-sm py-2 text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                        equipped
                          ? 'bg-[#262820] text-[#787467] cursor-default'
                          : owned
                          ? 'bg-[#4D5A36] hover:bg-[#5E6E42] text-[#F1ECE1]'
                          : canAfford
                          ? 'bg-[#E5A93B] hover:bg-[#F2B94D] text-[#11120F]'
                          : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-sm border border-[#32352B] bg-[#181A14] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                    <ShopItemArt kind="armor_repair" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F1ECE1]">Recarregar Blindagem Atual</h3>
                    <p className="text-xs text-[#A39E8F]">
                      Restaura 100% do seu colete equipado ({hud.armor} / {hud.maxArmor}).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.armorTier === 0 || hud.armor >= hud.maxArmor || hud.money < ARMOR_REPAIR_PRICE}
                  onClick={onRepairArmor}
                  className={`rounded-sm px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.armorTier === 0 || hud.armor >= hud.maxArmor || hud.money < ARMOR_REPAIR_PRICE
                      ? 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                      : 'bg-[#D6C7A1] hover:bg-[#E7DEC9] text-[#11120F]'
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
                  const artKind = `armor_${tier.tier}` as ShopItemArtKind;
                  return (
                    <div
                      key={tier.tier}
                      className={`flex flex-col justify-between rounded-sm border p-4 ${
                        owned ? 'border-[#D6C7A1]/50 bg-[#1F1E18]' : 'border-[#32352B] bg-[#181A14]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-[#F1ECE1]">{tier.name}</h3>
                          <span className="font-mono-num text-xs font-bold text-[#D6C7A1]">NV.{tier.tier}</span>
                        </div>
                        <div className="mt-2.5 flex items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] py-2.5">
                          <ShopItemArt kind={artKind} />
                        </div>
                        <p className="mt-2.5 text-xs text-[#A39E8F]">{tier.desc}</p>
                        <div className="mt-3 font-mono-num text-xs text-[#E7DEC9]">
                          Proteção: <strong className="text-[#D6C7A1]">{tier.maxArmor}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={owned || !canAfford}
                        onClick={() => onBuyArmorTier(tier.tier)}
                        className={`mt-4 w-full rounded-sm py-2 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                          owned
                            ? 'bg-[#262820] text-[#A3E635] cursor-default'
                            : canAfford
                            ? 'bg-[#E5A93B] hover:bg-[#F2B94D] text-[#11120F]'
                            : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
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
                const canAfford = hud.money >= pack.price;
                const ammoArt: ShopItemArtKind =
                  pack.ammoType === '9mm' ? 'ammo_9mm' : pack.ammoType === '12G' ? 'ammo_12g' : 'ammo_762';
                return (
                  <div
                    key={pack.id}
                    className="flex items-center justify-between gap-3 rounded-sm border border-[#32352B] bg-[#181A14] p-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                        <ShopItemArt kind={ammoArt} />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-[#F1ECE1]">{pack.name}</h3>
                        <p className="text-xs text-[#A39E8F] font-mono-num">+{pack.amount} projéteis</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyAmmo(pack.id)}
                      className={`rounded-sm px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        canAfford
                          ? 'bg-[#E5A93B] hover:bg-[#F2B94D] text-[#11120F]'
                          : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                      }`}
                    >
                      $ {pack.price}
                    </button>
                  </div>
                );
              })}

              {/* Medkit */}
              <div className="flex items-center justify-between gap-3 rounded-sm border border-[#32352B] bg-[#181A14] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                    <ShopItemArt kind="medkit" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F1ECE1]">Kit Médico (+HP)</h3>
                    <p className="text-xs text-[#A39E8F] font-mono-num">
                      Recupera +{MEDKIT_HEAL} vida ({hud.hp}/{hud.maxHp})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.hp >= hud.maxHp || hud.money < MEDKIT_PRICE}
                  onClick={onBuyMedkit}
                  className={`rounded-sm px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.hp >= hud.maxHp || hud.money < MEDKIT_PRICE
                      ? 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                      : 'bg-[#84CC16] hover:bg-[#9AE629] text-[#11120F]'
                  }`}
                >
                  {hud.hp >= hud.maxHp ? 'CHEIO' : `$ ${MEDKIT_PRICE}`}
                </button>
              </div>

              {/* Grenades */}
              <div className="flex items-center justify-between gap-3 rounded-sm border border-[#32352B] bg-[#181A14] p-4 sm:col-span-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                    <ShopItemArt kind="grenades" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F1ECE1]">
                      Pacote de Granadas (+{GRENADE_PACK_COUNT})
                    </h3>
                    <p className="text-xs text-[#A39E8F] font-mono-num">
                      Explosivo de área [G] · Em mãos: {hud.grenades} / {hud.maxGrenades}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.grenades >= hud.maxGrenades || hud.money < GRENADE_PACK_PRICE}
                  onClick={onBuyGrenades}
                  className={`rounded-sm px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.grenades >= hud.maxGrenades || hud.money < GRENADE_PACK_PRICE
                      ? 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                      : 'bg-[#E5A93B] hover:bg-[#F2B94D] text-[#11120F]'
                  }`}
                >
                  {hud.grenades >= hud.maxGrenades ? 'MÁXIMO' : `COMPRAR ($ ${GRENADE_PACK_PRICE})`}
                </button>
              </div>

              {/* Portable Turret */}
              <div className="flex items-center justify-between gap-3 rounded-sm border border-[#A3B882]/35 bg-[#181A14] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                    <ShopItemArt kind="turret" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F1ECE1]">Torreta Portátil [T]</h3>
                    <p className="text-xs text-[#A39E8F] font-mono-num">
                      Atira auto por {TURRET_DURATION_SEC}s · {hud.turrets}/{hud.maxTurrets}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.turrets >= hud.maxTurrets || hud.money < TURRET_PRICE}
                  onClick={onBuyTurret}
                  className={`rounded-sm px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.turrets >= hud.maxTurrets || hud.money < TURRET_PRICE
                      ? 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                      : 'bg-[#A3B882] hover:bg-[#B8CC98] text-[#11120F]'
                  }`}
                >
                  {hud.turrets >= hud.maxTurrets ? 'MÁXIMO' : `$ ${TURRET_PRICE}`}
                </button>
              </div>

              {/* Proximity Mines */}
              <div className="flex items-center justify-between gap-3 rounded-sm border border-[#FB923C]/35 bg-[#181A14] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                    <ShopItemArt kind="mines" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#F1ECE1]">
                      Minas (+{MINE_PACK_COUNT}) [F]
                    </h3>
                    <p className="text-xs text-[#A39E8F] font-mono-num">
                      Detona por proximidade · {hud.mines}/{hud.maxMines}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.mines >= hud.maxMines || hud.money < MINE_PRICE}
                  onClick={onBuyMinePack}
                  className={`rounded-sm px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    hud.mines >= hud.maxMines || hud.money < MINE_PRICE
                      ? 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                      : 'bg-[#FB923C] hover:bg-[#FDBA74] text-[#11120F]'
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
              art: ShopItemArtKind;
              label: string;
              desc: string;
              lvl: number;
              curVal: string;
              nextVal: string | null;
            }[] = [
              {
                stat: 'damage',
                art: 'henchman_damage',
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
                art: 'henchman_fireRate',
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
                art: 'henchman_hp',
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
                art: 'henchman_range',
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
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-sm border border-[#D6C7A1]/40 bg-[#181A14] p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                      <ShopItemArt kind="henchman_recruit" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="font-display text-lg font-bold text-[#F1ECE1]">Recrutar Capanga</h3>
                        <span className="rounded-sm border border-[#D6C7A1]/40 bg-[#23221A] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#D6C7A1]">
                          {squad.count} / {squad.maxCount}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#A39E8F]">
                        Aliados táticos que seguem você em formação e atiram nos zumbis automaticamente.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canRecruit}
                    onClick={onBuyHenchman}
                    className={`rounded-sm px-4 py-2.5 text-xs font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isFull
                        ? 'bg-[#262820] text-[#A3E635] cursor-default'
                        : canRecruit
                        ? 'bg-[#D6C7A1] hover:bg-[#E7DEC9] text-[#11120F]'
                        : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                    }`}
                  >
                    {isFull ? 'ESQUADRÃO CHEIO (4/4)' : `RECRUTAR ($ ${recruitCost})`}
                  </button>
                </div>

                {/* Active Members Strip + Squad Heal */}
                {squad.count > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-sm border border-[#32352B] bg-[#12130F] p-3.5">
                    <div className="grid flex-1 grid-cols-2 sm:grid-cols-4 gap-2">
                      {squad.members.map((m) => {
                        const pct = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
                        return (
                          <div
                            key={m.slotIndex}
                            className="rounded-sm border border-[#2D3026] bg-[#181A14] px-2.5 py-2"
                          >
                            <div className="flex items-center justify-between text-[11px] font-mono-num">
                              <span className="font-bold text-[#D6C7A1]">C{m.slotIndex + 1}</span>
                              <span className="text-[#E7DEC9]">
                                {m.hp}/{m.maxHp}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#24261E]">
                              <div
                                className={`h-full transition-all duration-150 ${
                                  pct > 45 ? 'bg-[#84CC16]' : 'bg-red-400'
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
                      className={`inline-flex items-center justify-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        squad.damagedCount === 0
                          ? 'bg-[#262820] text-[#A3E635] cursor-default'
                          : canHeal
                          ? 'bg-[#84CC16] hover:bg-[#9AE629] text-[#11120F]'
                          : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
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
                        className="flex flex-col justify-between rounded-sm border border-[#32352B] bg-[#181A14] p-4"
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                              <ShopItemArt kind={u.art} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-display text-base font-bold text-[#F1ECE1]">{u.label}</h3>
                                <span className="font-mono-num text-xs font-bold text-[#E5A93B] shrink-0">
                                  NV. {u.lvl}/{HENCHMAN_MAX_UPGRADE_LEVEL}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-[#A39E8F]">{u.desc}</p>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center justify-between rounded-sm bg-[#11120F] border border-[#2A2D23] px-3 py-2 text-xs font-mono-num">
                            <span className="text-[#A39E8F]">Atual:</span>
                            <span className="font-bold text-[#F1ECE1]">
                              {u.curVal}
                              {u.nextVal && <span className="text-[#E5A93B]"> → {u.nextVal}</span>}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isMax || !afford}
                          onClick={() => onUpgradeHenchman(u.stat)}
                          className={`mt-3.5 w-full rounded-sm py-2 text-xs font-bold tracking-wider cursor-pointer transition-colors ${
                            isMax
                              ? 'bg-[#262820] text-[#A3E635] cursor-default'
                              : afford
                              ? 'bg-[#E5A93B] hover:bg-[#F2B94D] text-[#11120F]'
                              : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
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
              <div className="flex flex-col justify-between rounded-sm border border-[#84CC16]/35 bg-[#181A14] p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                        <ShopItemArt kind="skill_jump" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#F1ECE1]">SALTO / Esquiva</h3>
                        <span className="font-mono-num text-xs font-bold text-[#A3E635]">
                          NV. {hud.jumpLevel} / {MAX_JUMP_LEVEL}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-[#A39E8F] leading-relaxed">
                    Aumenta distância, velocidade e invulnerabilidade da esquiva [ESPAÇO] e reduz o tempo de recarga.
                  </p>
                  <div className="mt-4 space-y-1.5 rounded-sm bg-[#11120F] border border-[#2A2D23] px-3 py-2 text-xs font-mono-num">
                    <div className="flex items-center justify-between">
                      <span className="text-[#A39E8F]">Alcance:</span>
                      <span className="text-[#F1ECE1] font-bold">
                        {Math.round(PLAYER_SPEED * JUMP_SPEED_MULT[hud.jumpLevel - 1] * JUMP_DURATIONS[hud.jumpLevel - 1])}px
                        {hud.jumpLevel < MAX_JUMP_LEVEL && (
                          <span className="text-[#A3E635]">
                            {' '}
                            → {Math.round(PLAYER_SPEED * JUMP_SPEED_MULT[hud.jumpLevel] * JUMP_DURATIONS[hud.jumpLevel])}px
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#A39E8F]">Cooldown:</span>
                      <span className="text-[#F1ECE1] font-bold">
                        {JUMP_COOLDOWNS[hud.jumpLevel - 1].toFixed(2)}s
                        {hud.jumpLevel < MAX_JUMP_LEVEL && (
                          <span className="text-[#A3E635]"> → {JUMP_COOLDOWNS[hud.jumpLevel].toFixed(2)}s</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.jumpLevel >= MAX_JUMP_LEVEL || hud.money < nextJumpCost}
                  onClick={onUpgradeJump}
                  className={`mt-4 w-full rounded-sm py-2.5 text-xs font-bold tracking-wider cursor-pointer transition-colors ${
                    hud.jumpLevel >= MAX_JUMP_LEVEL
                      ? 'bg-[#262820] text-[#A3E635] cursor-default'
                      : hud.money >= nextJumpCost
                      ? 'bg-[#84CC16] hover:bg-[#9AE629] text-[#11120F]'
                      : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
                  }`}
                >
                  {hud.jumpLevel >= MAX_JUMP_LEVEL
                    ? 'NÍVEL MÁXIMO'
                    : `MELHORAR P/ NV.${hud.jumpLevel + 1} ($ ${nextJumpCost})`}
                </button>
              </div>

              {/* EMP Upgrade */}
              <div className="flex flex-col justify-between rounded-sm border border-[#FB923C]/35 bg-[#181A14] p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-13 w-13 items-center justify-center rounded-sm border border-[#2D3026] bg-[#11120F] shrink-0">
                        <ShopItemArt kind="skill_emp" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#F1ECE1]">Pulso EMP</h3>
                        <span className="font-mono-num text-xs font-bold text-[#FB923C]">
                          NV. {hud.empLevel} / {MAX_UPGRADE_LEVEL}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-[#A39E8F] leading-relaxed">
                    Amplia o raio do pulso [Q], aumenta o tempo de atordoamento e reduz o tempo de recarga.
                  </p>
                  <div className="mt-4 space-y-1.5 rounded-sm bg-[#11120F] border border-[#2A2D23] px-3 py-2 text-xs font-mono-num">
                    <div className="flex items-center justify-between">
                      <span className="text-[#A39E8F]">Raio:</span>
                      <span className="text-[#F1ECE1] font-bold">
                        {EMP_RADII[hud.empLevel - 1]}px
                        {hud.empLevel < MAX_UPGRADE_LEVEL && (
                          <span className="text-[#FB923C]"> → {EMP_RADII[hud.empLevel]}px</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#A39E8F]">Cooldown:</span>
                      <span className="text-[#F1ECE1] font-bold">
                        {EMP_COOLDOWNS[hud.empLevel - 1].toFixed(1)}s
                        {hud.empLevel < MAX_UPGRADE_LEVEL && (
                          <span className="text-[#FB923C]"> → {EMP_COOLDOWNS[hud.empLevel].toFixed(1)}s</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={hud.empLevel >= MAX_UPGRADE_LEVEL || hud.money < nextEmpCost}
                  onClick={onUpgradeEmp}
                  className={`mt-4 w-full rounded-sm py-2.5 text-xs font-bold tracking-wider cursor-pointer transition-colors ${
                    hud.empLevel >= MAX_UPGRADE_LEVEL
                      ? 'bg-[#262820] text-[#A3E635] cursor-default'
                      : hud.money >= nextEmpCost
                      ? 'bg-[#FB923C] hover:bg-[#FDBA74] text-[#11120F]'
                      : 'bg-[#22241D] text-[#6E6B60] cursor-not-allowed'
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
        <div className="flex items-center justify-between border-t border-[#2D3026] bg-[#0F100D] px-5 py-3">
          <span className="text-[11px] text-[#A39E8F]">
            Atalho rápido: pressione <strong className="text-[#F1ECE1]">[B]</strong> ou{' '}
            <strong className="text-[#F1ECE1]">[ESC]</strong> para voltar ao combate.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm bg-[#E5A93B] hover:bg-[#F2B94D] px-4 py-1.5 text-xs font-bold text-[#11120F] cursor-pointer transition-colors whitespace-nowrap"
          >
            VOLTAR AO JOGO
          </button>
        </div>
      </div>
    </div>
  );
}
