import type { AmmoType, WeaponId } from '../game/types';

export type AmmoVisualKind = '9mm' | '12G' | '7.62' | 'revolver' | 'sniper' | 'plasma';

export function resolveAmmoVisualKind(ammoType: AmmoType, weaponId?: WeaponId): AmmoVisualKind {
  if (weaponId === 'plasma') return 'plasma';
  if (weaponId === 'sniper') return 'sniper';
  if (weaponId === 'revolver') return 'revolver';
  if (ammoType === '12G') return '12G';
  if (ammoType === '7.62') return '7.62';
  return '9mm';
}

interface AmmoCartridgeArtProps {
  ammoType: AmmoType;
  weaponId?: WeaponId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  spent?: boolean;
  className?: string;
}

/**
 * Proportional cartridge / shell illustration scaled by caliber and weapon context.
 * 9mm is short & compact, 12G is wide & chunky red shell, 7.62 is tall bottleneck rifle round,
 * sniper is extra-long anti-materiel cartridge, revolver is heavy rimmed .44 magnum, plasma is energy cell.
 */
export function AmmoCartridgeArt({
  ammoType,
  weaponId,
  size = 'md',
  spent = false,
  className = '',
}: AmmoCartridgeArtProps) {
  const kind = resolveAmmoVisualKind(ammoType, weaponId);
  const scale = size === 'xs' ? 0.42 : size === 'sm' ? 0.62 : size === 'md' ? 0.92 : 1.32;

  // Base pixel proportions (at scale 1.0) visibly distinguish every caliber & type
  const dims: Record<AmmoVisualKind, { w: number; h: number }> = {
    '9mm': { w: 12, h: 24 },
    plasma: { w: 14, h: 28 },
    revolver: { w: 14, h: 30 },
    '12G': { w: 17, h: 30 },
    '7.62': { w: 13, h: 36 },
    sniper: { w: 15, h: 44 },
  };
  const { w, h } = dims[kind];
  const pxW = Math.max(5, Math.round(w * scale));
  const pxH = Math.max(11, Math.round(h * scale));

  if (spent) {
    return (
      <svg
        width={pxW}
        height={pxH}
        viewBox={`0 0 ${w} ${h}`}
        fill="none"
        aria-hidden="true"
        className={`shrink-0 opacity-28 ${className}`}
      >
        <rect x={2} y={Math.round(h * 0.25)} width={w - 4} height={Math.round(h * 0.7)} rx={1.5} stroke="#78716C" strokeWidth={1.2} />
        <rect x={1} y={h - 3.5} width={w - 2} height={3} rx={0.8} fill="#44403C" />
      </svg>
    );
  }

  if (kind === '9mm') {
    return (
      <svg width={pxW} height={pxH} viewBox="0 0 12 24" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
        {/* Rounded copper 9mm Parabellum bullet */}
        <path d="M3 8.5C3 3.4 4.3 1.2 6 1.2C7.7 1.2 9 3.4 9 8.5H3Z" fill="#D97706" />
        <path d="M4.2 8.5C4.2 4.6 4.9 2.4 6 2C5.2 3.2 5 5.4 5 8.5H4.2Z" fill="#FCD34D" opacity="0.65" />
        {/* Straight brass case */}
        <rect x="2.6" y="8.5" width="6.8" height="12" rx="0.6" fill="#E5A93B" />
        <rect x="3.5" y="8.5" width="1.8" height="12" fill="#FDE68A" opacity="0.45" />
        {/* Extractor groove & rim */}
        <rect x="3" y="20.2" width="6" height="1.3" fill="#92400E" />
        <rect x="2.2" y="21.4" width="7.6" height="2" rx="0.6" fill="#B45309" />
      </svg>
    );
  }

  if (kind === '12G') {
    return (
      <svg width={pxW} height={pxH} viewBox="0 0 17 30" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
        {/* Crimped red hull */}
        <rect x="2.5" y="2" width="12" height="18" rx="1.4" fill="#DC2626" />
        {/* Hull ribs */}
        <line x1="2.5" y1="6" x2="14.5" y2="6" stroke="#991B1B" strokeWidth="1" />
        <line x1="2.5" y1="10" x2="14.5" y2="10" stroke="#991B1B" strokeWidth="1" />
        <line x1="2.5" y1="14" x2="14.5" y2="14" stroke="#991B1B" strokeWidth="1" />
        <rect x="4" y="2.5" width="2.4" height="17" fill="#FCA5A5" opacity="0.28" />
        {/* Tall brass base + wide rim */}
        <rect x="2.3" y="20" width="12.4" height="6.8" fill="#E5A93B" />
        <rect x="3.6" y="20" width="2.2" height="6.8" fill="#FEF08A" opacity="0.5" />
        <rect x="1.2" y="26.6" width="14.6" height="2.6" rx="0.8" fill="#B45309" />
      </svg>
    );
  }

  if (kind === 'revolver') {
    return (
      <svg width={pxW} height={pxH} viewBox="0 0 14 30" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
        {/* Heavy flat-nose jacketed hollow point .44 */}
        <path d="M4.2 2.2H9.8L10.6 9.5H3.4L4.2 2.2Z" fill="#B45309" />
        <rect x="4.5" y="2.2" width="5" height="2.2" fill="#FDE68A" opacity="0.7" />
        {/* Long heavy magnum brass cylinder case */}
        <rect x="3.1" y="9.5" width="7.8" height="16.8" rx="0.6" fill="#E5A93B" />
        <rect x="4.1" y="9.5" width="1.8" height="16.8" fill="#FEF08A" opacity="0.48" />
        {/* Wide pronounced revolver rim */}
        <rect x="1.5" y="26.2" width="11" height="2.8" rx="0.8" fill="#92400E" />
      </svg>
    );
  }

  if (kind === 'sniper') {
    return (
      <svg width={pxW} height={pxH} viewBox="0 0 15 44" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
        {/* Sharp precision spitzer projectile */}
        <path d="M7.5 1.2C8.9 5 10.2 9.5 10.3 14.5H4.7C4.8 9.5 6.1 5 7.5 1.2Z" fill="#D97706" />
        <path d="M7.5 1.2L8.4 4.8H6.6L7.5 1.2Z" fill="#FDE68A" />
        {/* Neck & shoulder */}
        <rect x="4.6" y="14.5" width="5.8" height="4" fill="#D99B26" />
        <path d="M4.6 18.5L2.8 22H12.2L10.4 18.5H4.6Z" fill="#C4861C" />
        {/* Long anti-materiel brass body */}
        <rect x="2.8" y="22" width="9.4" height="17.2" fill="#E5A93B" />
        <rect x="4" y="22" width="2" height="17.2" fill="#FEF08A" opacity="0.45" />
        <rect x="3.5" y="39.2" width="8" height="1.5" fill="#78350F" />
        <rect x="2" y="40.6" width="11" height="2.6" rx="0.7" fill="#B45309" />
      </svg>
    );
  }

  if (kind === 'plasma') {
    return (
      <svg width={pxW} height={pxH} viewBox="0 0 14 28" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
        {/* Top brass contact cap */}
        <rect x="4" y="1.5" width="6" height="3" rx="0.8" fill="#D4D4D8" />
        {/* Dark titanium capacitor body */}
        <rect x="2.5" y="4.5" width="9" height="19.5" rx="1.6" fill="#292524" stroke="#A3E635" strokeWidth="1.2" />
        {/* Glowing amber-lime plasma core */}
        <rect x="4.5" y="7.5" width="5" height="13.5" rx="1" fill="#A3E635" />
        <rect x="5.5" y="8.5" width="1.6" height="11.5" fill="#ECFCCB" opacity="0.8" />
        {/* Bottom terminal */}
        <rect x="3" y="24" width="8" height="2.6" rx="0.6" fill="#E5A93B" />
      </svg>
    );
  }

  // Default 7.62 rifle cartridge
  return (
    <svg width={pxW} height={pxH} viewBox="0 0 13 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      {/* Pointed copper spitzer bullet */}
      <path d="M6.5 1.2C7.8 4.4 8.9 8.2 9 12.2H4C4.1 8.2 5.2 4.4 6.5 1.2Z" fill="#C2410C" />
      <path d="M5.2 12.2C5.2 8.4 5.7 5.2 6.5 2.4C6 5.2 5.8 8.4 5.8 12.2H5.2Z" fill="#FDBA74" opacity="0.6" />
      {/* Neck & bottleneck shoulder */}
      <rect x="4" y="12.2" width="5" height="3.2" fill="#D99B26" />
      <path d="M4 15.4L2.5 18.2H10.5L9 15.4H4Z" fill="#B45309" />
      {/* Brass case */}
      <rect x="2.5" y="18.2" width="8" height="13.6" fill="#E5A93B" />
      <rect x="3.5" y="18.2" width="1.8" height="13.6" fill="#FEF08A" opacity="0.45" />
      <rect x="3.1" y="31.8" width="6.8" height="1.3" fill="#78350F" />
      <rect x="2" y="33" width="9" height="2.2" rx="0.6" fill="#B45309" />
    </svg>
  );
}

interface AmmoCrateIconProps {
  ammoType: AmmoType;
  weaponId?: WeaponId;
}

/** Small tactical reserve crate/magazine object matching caliber context */
export function AmmoCrateIcon({ ammoType, weaponId }: AmmoCrateIconProps) {
  const kind = resolveAmmoVisualKind(ammoType, weaponId);
  const accent =
    kind === '12G' ? '#EF4444' : kind === 'plasma' ? '#A3E635' : kind === '7.62' || kind === 'sniper' || kind === 'revolver' ? '#E5A93B' : '#D99B26';
  return (
    <svg width="24" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="1.5" y="4" width="21" height="12.5" rx="1.5" fill="#262821" stroke={accent} strokeWidth="1.2" />
      <path d="M4 4V2.5C4 1.9 4.4 1.5 5 1.5H19C19.6 1.5 20 1.9 20 2.5V4" stroke="#78716C" strokeWidth="1.2" />
      <line x1="1.5" y1="7.5" x2="22.5" y2="7.5" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      {/* Mini caliber silhouettes inside crate */}
      <rect x="5" y="9.5" width="2.4" height="4.5" rx="0.6" fill={accent} />
      <rect x="9" y="9.5" width="2.4" height="4.5" rx="0.6" fill={accent} />
      <rect x="13" y="9.5" width="2.4" height="4.5" rx="0.6" fill={accent} />
      <rect x="17" y="9.5" width="2.4" height="4.5" rx="0.6" fill={accent} opacity="0.6" />
    </svg>
  );
}

interface AmmoMagazineRackProps {
  ammoType: AmmoType;
  weaponId?: WeaponId;
  magCurrent: number;
  magSize: number;
  reserveAmmo: number;
  reloading?: boolean;
  compact?: boolean;
}

/**
 * Replaces the large raw numeric ammo display with live proportional cartridge illustrations.
 */
export function AmmoMagazineRack({
  ammoType,
  weaponId,
  magCurrent,
  magSize,
  reserveAmmo,
  reloading = false,
  compact = false,
}: AmmoMagazineRackProps) {
  const safeMax = Math.max(1, magSize);
  const ratio = Math.max(0, Math.min(1, magCurrent / safeMax));
  const maxVisualSlots = compact ? 10 : safeMax <= 16 ? safeMax : 15;
  const activeCount = magCurrent <= 0 ? 0 : Math.max(1, Math.round(ratio * maxVisualSlots));
  const emptyMag = magCurrent === 0;

  return (
    <div className="flex items-center gap-2.5">
      {/* Hero caliber cartridge illustration */}
      <div className="flex flex-col items-center justify-center rounded-sm border border-[#383B30] bg-[#141511] px-2 py-1.5">
        <AmmoCartridgeArt
          ammoType={ammoType}
          weaponId={weaponId}
          size={compact ? 'sm' : 'md'}
          spent={emptyMag && reserveAmmo === 0}
        />
        <span className="mt-0.5 font-mono-num text-[9px] font-bold tracking-wider text-[#C7B99B]">
          {weaponId === 'plasma' ? 'CÉL.' : ammoType}
        </span>
      </div>

      {/* Live cartridge rack + reserve crate */}
      <div className="flex flex-col items-end justify-center gap-1">
        <div
          className="flex flex-wrap items-end justify-end gap-[3px] max-w-[175px]"
          title={`${magCurrent} / ${magSize} no pente · ${reserveAmmo} na reserva`}
        >
          {Array.from({ length: maxVisualSlots }).map((_, idx) => (
            <AmmoCartridgeArt
              key={idx}
              ammoType={ammoType}
              weaponId={weaponId}
              size={compact ? 'xs' : 'sm'}
              spent={idx >= activeCount}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5 font-mono-num text-[10px]">
          <AmmoCrateIcon ammoType={ammoType} weaponId={weaponId} />
          <span className={reserveAmmo > 0 ? 'font-bold text-[#E7DEC9]' : 'font-bold text-red-400'}>
            {reloading ? 'REC...' : reserveAmmo > 0 ? `×${reserveAmmo}` : 'SEM RES.'}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Custom contextual weapon side-profile illustrations for all 9 weapons */
export function WeaponArt({ weaponId, className = '' }: { weaponId: WeaponId; className?: string }) {
  switch (weaponId) {
    case 'pistol':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Slide & frame */}
          <rect x="14" y="8" width="44" height="9" rx="1.5" fill="#78716C" />
          <rect x="14" y="8" width="44" height="3" fill="#A8A29E" />
          <rect x="58" y="10" width="4" height="4" fill="#D6D3D1" />
          <rect x="18" y="17" width="32" height="3.5" fill="#44403C" />
          {/* Trigger guard & trigger */}
          <path d="M29 20.5V26H38V20.5" stroke="#57534E" strokeWidth="2" />
          <path d="M33 21L35 24" stroke="#E5A93B" strokeWidth="1.5" />
          {/* Textured grip */}
          <path d="M16 19L11 33H23L27 19H16Z" fill="#292524" stroke="#57534E" strokeWidth="1.2" />
          {/* Front sight */}
          <rect x="53" y="6" width="3" height="2" fill="#E5A93B" />
        </svg>
      );
    case 'smg':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Folding wire stock */}
          <path d="M4 13H15M4 13L7 21L15 19" stroke="#78716C" strokeWidth="2" />
          {/* Compact upper receiver + barrel */}
          <rect x="15" y="9" width="38" height="10" rx="1.5" fill="#57534E" />
          <rect x="53" y="12" width="17" height="4" fill="#A8A29E" />
          <rect x="66" y="11" width="5" height="6" rx="1" fill="#44403C" />
          {/* Rail & optic */}
          <rect x="24" y="6" width="16" height="3" fill="#292524" />
          <circle cx="32" cy="7.5" r="1.2" fill="#EF4444" />
          {/* Extended stick mag */}
          <path d="M39 19L43 34H50L46 19H39Z" fill="#292524" stroke="#E5A93B" strokeWidth="1" />
          {/* Pistol grip */}
          <path d="M18 19L14 31H22L25 19H18Z" fill="#1C1917" stroke="#57534E" strokeWidth="1" />
        </svg>
      );
    case 'shotgun':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Classic wood stock */}
          <path d="M4 16L22 14V21L6 29L4 16Z" fill="#7C2D12" stroke="#9A3412" strokeWidth="1" />
          {/* Receiver */}
          <rect x="22" y="12" width="22" height="9" rx="1.5" fill="#44403C" />
          <rect x="29" y="14" width="9" height="4" fill="#DC2626" opacity="0.85" />
          {/* Barrel & tube mag */}
          <rect x="44" y="12.5" width="28" height="3.2" fill="#A8A29E" />
          <rect x="44" y="17" width="22" height="2.8" fill="#57534E" />
          {/* Ribbed pump forend */}
          <rect x="47" y="16" width="14" height="5.5" rx="1" fill="#7C2D12" />
          <line x1="50" y1="16" x2="50" y2="21.5" stroke="#431407" strokeWidth="1.2" />
          <line x1="54" y1="16" x2="54" y2="21.5" stroke="#431407" strokeWidth="1.2" />
          <line x1="58" y1="16" x2="58" y2="21.5" stroke="#431407" strokeWidth="1.2" />
        </svg>
      );
    case 'rifle':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Buttstock */}
          <path d="M4 12H19V20L6 23L4 12Z" fill="#3F3F36" />
          {/* Upper/Lower receiver */}
          <rect x="19" y="11" width="27" height="9" rx="1" fill="#57534E" />
          <rect x="26" y="7" width="14" height="4" rx="1" fill="#292524" />
          <circle cx="33" cy="9" r="1.4" fill="#E5A93B" />
          {/* Handguard & barrel */}
          <rect x="46" y="11.5" width="16" height="6.5" rx="1" fill="#4D543D" />
          <rect x="62" y="13" width="12" height="3" fill="#A8A29E" />
          {/* Curved 7.62 magazine */}
          <path d="M35 20L38 33H45L42 20H35Z" fill="#292524" stroke="#78716C" strokeWidth="1" />
          {/* Grip */}
          <path d="M21 20L17 31H24L27 20H21Z" fill="#1C1917" />
        </svg>
      );
    case 'revolver':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Heavy vented rib barrel */}
          <rect x="38" y="8" width="31" height="7" rx="1" fill="#A8A29E" />
          <line x1="42" y1="9.5" x2="64" y2="9.5" stroke="#44403C" strokeWidth="1.2" />
          <rect x="65" y="6" width="3" height="2" fill="#E5A93B" />
          {/* 6-shot cylinder */}
          <rect x="24" y="9.5" width="14" height="11" rx="2" fill="#78716C" stroke="#D6D3D1" strokeWidth="1" />
          <line x1="25" y1="13" x2="37" y2="13" stroke="#292524" strokeWidth="1.4" />
          <line x1="25" y1="17" x2="37" y2="17" stroke="#292524" strokeWidth="1.4" />
          {/* Frame & curved walnut grip */}
          <rect x="19" y="11" width="6" height="8" fill="#A8A29E" />
          <path d="M19 18C14 21 10 27 11 33H20C21 28 22 23 25 20H19Z" fill="#78350F" stroke="#B45309" strokeWidth="1" />
        </svg>
      );
    case 'autoshotgun':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Tactical buttstock */}
          <path d="M4 12H18V21L5 24V12Z" fill="#292524" />
          {/* Heavy receiver + heatshield */}
          <rect x="18" y="10" width="36" height="10" rx="1" fill="#44403C" />
          <rect x="54" y="11.5" width="18" height="5" fill="#78716C" />
          <circle cx="58" cy="14" r="1" fill="#1C1917" />
          <circle cx="62" cy="14" r="1" fill="#1C1917" />
          <circle cx="66" cy="14" r="1" fill="#1C1917" />
          {/* Drum magazine */}
          <circle cx="42" cy="25" r="8.5" fill="#1C1917" stroke="#DC2626" strokeWidth="1.5" />
          <circle cx="42" cy="25" r="3" fill="#E5A93B" />
          {/* Grip */}
          <path d="M21 20L17 31H24L27 20H21Z" fill="#292524" />
        </svg>
      );
    case 'lmg':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Stock */}
          <path d="M3 13H17V21L5 23V13Z" fill="#3F3F36" />
          {/* Heavy LMG body & perforated shroud */}
          <rect x="17" y="10" width="31" height="10" rx="1" fill="#4D543D" />
          <rect x="48" y="11" width="16" height="6" fill="#78716C" />
          <rect x="64" y="12.5" width="10" height="3" fill="#D6D3D1" />
          {/* Top carry handle */}
          <path d="M24 10V6H38V10" stroke="#78716C" strokeWidth="2" />
          {/* Ammo box & brass belt */}
          <rect x="29" y="20" width="16" height="12" rx="1.5" fill="#365314" stroke="#E5A93B" strokeWidth="1.2" />
          <line x1="34" y1="16" x2="34" y2="20" stroke="#E5A93B" strokeWidth="2" strokeDasharray="1.5 1" />
          {/* Bipod legs */}
          <path d="M58 17L65 32M56 17L52 32" stroke="#78716C" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'sniper':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Adjustable cheek-rest stock */}
          <path d="M3 15H19V22L4 25V15Z" fill="#3F3F36" />
          <rect x="6" y="12" width="10" height="3" rx="1" fill="#57534E" />
          {/* Long precision receiver + fluted barrel + muzzle brake */}
          <rect x="19" y="13" width="24" height="7" fill="#57534E" />
          <rect x="43" y="14" width="26" height="3.2" fill="#A8A29E" />
          <rect x="69" y="12.8" width="5" height="5.6" rx="0.8" fill="#44403C" />
          {/* Magnified scope */}
          <rect x="21" y="6" width="24" height="5" rx="1.5" fill="#1C1917" stroke="#E5A93B" strokeWidth="1" />
          <line x1="25" y1="11" x2="25" y2="13" stroke="#78716C" strokeWidth="2" />
          <line x1="39" y1="11" x2="39" y2="13" stroke="#78716C" strokeWidth="2" />
          {/* Bipod & grip */}
          <path d="M53 17L59 31M51 17L47 31" stroke="#78716C" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M21 20L18 30H24L26 20H21Z" fill="#292524" />
        </svg>
      );
    case 'plasma':
      return (
        <svg width="76" height="36" viewBox="0 0 76 36" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Futuristic polymer stock & frame */}
          <path d="M5 13H19V22L7 25V13Z" fill="#292524" />
          <rect x="19" y="10" width="34" height="11" rx="2" fill="#3F3F36" stroke="#84CC16" strokeWidth="1" />
          {/* Glowing plasma energy chamber */}
          <rect x="26" y="13" width="18" height="5" rx="1.5" fill="#A3E635" />
          <rect x="28" y="14.5" width="14" height="2" fill="#ECFCCB" />
          {/* Twin coil rails */}
          <rect x="53" y="11" width="18" height="3" rx="1" fill="#78716C" />
          <rect x="53" y="16.5" width="18" height="3" rx="1" fill="#78716C" />
          <circle cx="69" cy="15.2" r="2.2" fill="#A3E635" />
          {/* Energy battery pack */}
          <rect x="36" y="21" width="10" height="10" rx="1.5" fill="#1C1917" stroke="#A3E635" strokeWidth="1.2" />
          <path d="M20 21L17 31H24L26 21H20Z" fill="#1C1917" />
        </svg>
      );
  }
}

export type ShopItemArtKind =
  | 'armor_repair'
  | 'armor_1'
  | 'armor_2'
  | 'armor_3'
  | 'ammo_9mm'
  | 'ammo_12g'
  | 'ammo_762'
  | 'medkit'
  | 'grenades'
  | 'turret'
  | 'mines'
  | 'henchman_recruit'
  | 'henchman_damage'
  | 'henchman_fireRate'
  | 'henchman_hp'
  | 'henchman_range'
  | 'skill_jump'
  | 'skill_emp';

/** Bespoke contextual SVG artwork for every non-weapon Shop item */
export function ShopItemArt({ kind, className = '' }: { kind: ShopItemArtKind; className?: string }) {
  switch (kind) {
    case 'armor_repair':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <path d="M12 8H36L39 24L24 40L9 24L12 8Z" fill="#292524" stroke="#D6C7A1" strokeWidth="2" />
          <path d="M15 12H33L35 23L24 35L13 23L15 12Z" fill="#3F3F36" />
          {/* Tactical repair wrench + spark */}
          <path d="M19 29L29 19" stroke="#E5A93B" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="30" cy="18" r="3.5" fill="#1C1917" stroke="#E5A93B" strokeWidth="2" />
          <path d="M17 17L21 21M21 17L17 21" stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'armor_1':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Light concealable vest */}
          <path d="M14 9H19L24 14L29 9H34L36 20V38H12V20L14 9Z" fill="#44403C" stroke="#D6C7A1" strokeWidth="1.8" />
          <rect x="17" y="19" width="14" height="12" rx="1.5" fill="#57534E" />
          <line x1="17" y1="24" x2="31" y2="24" stroke="#D6C7A1" strokeWidth="1.2" />
        </svg>
      );
    case 'armor_2':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Modular MOLLE plate carrier */}
          <path d="M13 8H19L24 13L29 8H35L38 19V39H10V19L13 8Z" fill="#3F4A32" stroke="#D6C7A1" strokeWidth="1.8" />
          <rect x="15" y="16" width="18" height="11" rx="1" fill="#292524" stroke="#A8A29E" strokeWidth="1.2" />
          {/* 3 front mag pouches */}
          <rect x="14" y="29" width="5" height="7" rx="0.8" fill="#57534E" stroke="#E5A93B" strokeWidth="1" />
          <rect x="21.5" y="29" width="5" height="7" rx="0.8" fill="#57534E" stroke="#E5A93B" strokeWidth="1" />
          <rect x="29" y="29" width="5" height="7" rx="0.8" fill="#57534E" stroke="#E5A93B" strokeWidth="1" />
        </svg>
      );
    case 'armor_3':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Heavy juggernaut ballistic armor with shoulder pauldrons & collar */}
          <path d="M6 15L14 10H34L42 15L40 24H37V40H11V24H8L6 15Z" fill="#292524" stroke="#E5A93B" strokeWidth="2" />
          <path d="M16 10C16 7 32 7 32 10" stroke="#D6C7A1" strokeWidth="2.5" />
          <path d="M15 17H33L31 33H17L15 17Z" fill="#44403C" stroke="#D6C7A1" strokeWidth="1.4" />
          <rect x="19" y="21" width="10" height="6" fill="#E5A93B" opacity="0.85" />
        </svg>
      );
    case 'ammo_9mm':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <rect x="6" y="16" width="36" height="24" rx="2" fill="#262722" stroke="#D99B26" strokeWidth="1.8" />
          <rect x="6" y="16" width="36" height="7" fill="#3A3528" />
          <g transform="translate(10, 8)">
            <AmmoCartridgeArt ammoType="9mm" size="sm" />
          </g>
          <g transform="translate(20, 8)">
            <AmmoCartridgeArt ammoType="9mm" size="sm" />
          </g>
          <g transform="translate(30, 8)">
            <AmmoCartridgeArt ammoType="9mm" size="sm" />
          </g>
          <text x="24" y="34" textAnchor="middle" fill="#FDE68A" fontSize="8" fontWeight="700" fontFamily="monospace">
            9mm
          </text>
        </svg>
      );
    case 'ammo_12g':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <rect x="6" y="18" width="36" height="22" rx="2" fill="#2E1616" stroke="#DC2626" strokeWidth="1.8" />
          <g transform="translate(10, 7)">
            <AmmoCartridgeArt ammoType="12G" size="sm" />
          </g>
          <g transform="translate(24, 7)">
            <AmmoCartridgeArt ammoType="12G" size="sm" />
          </g>
          <text x="24" y="35" textAnchor="middle" fill="#FCA5A5" fontSize="8" fontWeight="700" fontFamily="monospace">
            12G
          </text>
        </svg>
      );
    case 'ammo_762':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <rect x="6" y="18" width="36" height="22" rx="2" fill="#262C1E" stroke="#E5A93B" strokeWidth="1.8" />
          <g transform="translate(10, 5)">
            <AmmoCartridgeArt ammoType="7.62" size="sm" />
          </g>
          <g transform="translate(20, 5)">
            <AmmoCartridgeArt ammoType="7.62" size="sm" />
          </g>
          <g transform="translate(30, 5)">
            <AmmoCartridgeArt ammoType="7.62" size="sm" />
          </g>
          <text x="24" y="35" textAnchor="middle" fill="#FDE68A" fontSize="8" fontWeight="700" fontFamily="monospace">
            7.62
          </text>
        </svg>
      );
    case 'medkit':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <path d="M17 14V10C17 8.9 17.9 8 19 8H29C30.1 8 31 8.9 31 10V14" stroke="#A8A29E" strokeWidth="2.2" />
          <rect x="7" y="14" width="34" height="26" rx="3" fill="#1F2E1E" stroke="#65A30D" strokeWidth="2" />
          <rect x="21" y="20" width="6" height="14" rx="1" fill="#ECFCCB" />
          <rect x="17" y="24" width="14" height="6" rx="1" fill="#ECFCCB" />
        </svg>
      );
    case 'grenades':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Grenade body */}
          <ellipse cx="23" cy="27" rx="11" ry="13" fill="#3F4D2B" stroke="#E5A93B" strokeWidth="1.8" />
          <line x1="13" y1="24" x2="33" y2="24" stroke="#1C1917" strokeWidth="1.5" />
          <line x1="13" y1="30" x2="33" y2="30" stroke="#1C1917" strokeWidth="1.5" />
          <line x1="23" y1="15" x2="23" y2="39" stroke="#1C1917" strokeWidth="1.5" />
          {/* Fuze & spoon */}
          <rect x="19" y="10" width="8" height="5" rx="1" fill="#78716C" />
          <path d="M27 11H34L36 22" stroke="#A8A29E" strokeWidth="2.2" strokeLinecap="round" />
          {/* Pull ring */}
          <circle cx="15" cy="12" r="3.5" stroke="#E5A93B" strokeWidth="1.8" />
        </svg>
      );
    case 'turret':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Tripod legs */}
          <path d="M24 27L10 41M24 27L38 41M24 27V42" stroke="#78716C" strokeWidth="2.6" strokeLinecap="round" />
          {/* Swivel head & twin barrels */}
          <rect x="12" y="14" width="20" height="12" rx="2" fill="#3F4A32" stroke="#A3E635" strokeWidth="1.6" />
          <rect x="32" y="16" width="12" height="3.2" fill="#D6D3D1" />
          <rect x="32" y="21" width="12" height="3.2" fill="#D6D3D1" />
          <circle cx="18" cy="19" r="3" fill="#E5A93B" />
        </svg>
      );
    case 'mines':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <ellipse cx="24" cy="29" rx="17" ry="9" fill="#292524" stroke="#EF4444" strokeWidth="1.8" />
          <ellipse cx="24" cy="25" rx="13" ry="6" fill="#44403C" stroke="#A8A29E" strokeWidth="1.2" />
          <rect x="20" y="18" width="8" height="5" rx="1" fill="#EF4444" />
          <circle cx="24" cy="20" r="1.5" fill="#FEF08A" />
        </svg>
      );
    case 'henchman_recruit':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Tactical mercenary bust */}
          <path d="M10 41C10 32 16 28 24 28C32 28 38 32 38 41H10Z" fill="#3F4A32" stroke="#D6C7A1" strokeWidth="1.6" />
          <circle cx="24" cy="18" r="8" fill="#D6A583" />
          {/* Combat helmet + amber visor */}
          <path d="M15 17C15 10.5 33 10.5 33 17H15Z" fill="#292524" stroke="#E5A93B" strokeWidth="1.4" />
          <rect x="18" y="16" width="12" height="3.5" rx="1" fill="#E5A93B" />
          <path d="M14 19L19 22" stroke="#A3E635" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'henchman_damage':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <g transform="translate(15, 7) rotate(-14 6 17)">
            <AmmoCartridgeArt ammoType="7.62" size="md" />
          </g>
          <g transform="translate(26, 9) rotate(14 6 17)">
            <AmmoCartridgeArt ammoType="7.62" size="md" />
          </g>
          <path d="M18 39L24 33L30 39" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'henchman_fireRate':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <g transform="translate(8, 12)">
            <AmmoCartridgeArt ammoType="9mm" size="md" />
          </g>
          <g transform="translate(19, 8)">
            <AmmoCartridgeArt ammoType="9mm" size="md" />
          </g>
          <g transform="translate(30, 12)">
            <AmmoCartridgeArt ammoType="9mm" size="md" />
          </g>
          <path d="M10 39H38" stroke="#E5A93B" strokeWidth="2.2" strokeDasharray="4 3" />
        </svg>
      );
    case 'henchman_hp':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <path d="M11 22C11 12 37 12 37 22V28H11V22Z" fill="#3F4A32" stroke="#D6C7A1" strokeWidth="1.8" />
          <rect x="21.5" y="15" width="5" height="10" rx="0.8" fill="#84CC16" />
          <rect x="19" y="17.5" width="10" height="5" rx="0.8" fill="#84CC16" />
          <rect x="13" y="31" width="22" height="6" rx="1.5" fill="#292524" stroke="#65A30D" strokeWidth="1.4" />
        </svg>
      );
    case 'henchman_range':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          <circle cx="24" cy="24" r="15" fill="#1C1917" stroke="#E5A93B" strokeWidth="2" />
          <circle cx="24" cy="24" r="8" stroke="#78716C" strokeWidth="1.2" />
          <line x1="24" y1="6" x2="24" y2="17" stroke="#E5A93B" strokeWidth="1.8" />
          <line x1="24" y1="31" x2="24" y2="42" stroke="#E5A93B" strokeWidth="1.8" />
          <line x1="6" y1="24" x2="17" y2="24" stroke="#E5A93B" strokeWidth="1.8" />
          <line x1="31" y1="24" x2="42" y2="24" stroke="#E5A93B" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="2.2" fill="#EF4444" />
        </svg>
      );
    case 'skill_jump':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Tactical combat boot + kinetic dash vector */}
          <path d="M14 14H24V27L37 30V37H12V14H14Z" fill="#3F4A32" stroke="#A3E635" strokeWidth="1.8" />
          <rect x="12" y="34" width="25" height="3.5" fill="#292524" />
          <path d="M7 18H12M5 24H11M7 30H12" stroke="#A3E635" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'skill_emp':
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
          {/* Copper capacitor coil + shockwave arcs */}
          <circle cx="24" cy="24" r="17" stroke="#FB923C" strokeOpacity="0.45" strokeWidth="1.6" strokeDasharray="5 4" />
          <circle cx="24" cy="24" r="11" stroke="#F97316" strokeWidth="1.8" />
          <rect x="19" y="16" width="10" height="16" rx="2" fill="#292524" stroke="#E5A93B" strokeWidth="1.6" />
          <path d="M25 18L21 24H25L23 30" stroke="#FB923C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
