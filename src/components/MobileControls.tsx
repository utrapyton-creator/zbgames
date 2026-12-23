import { Bomb, Crosshair, Disc, Radio, RotateCw, Wrench, Zap } from 'lucide-react';
import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { HudSnapshot } from '../game/types';

interface MobileControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onFire: (firing: boolean) => void;
  onJump: () => void;
  onReload: () => void;
  onEmp: () => void;
  onGrenade: () => void;
  onTurret: () => void;
  onMine: () => void;
}

export function MobileControls({
  hud,
  onMove,
  onFire,
  onJump,
  onReload,
  onEmp,
  onGrenade,
  onTurret,
  onMine,
}: MobileControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const firePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [firingActive, setFiringActive] = useState(false);

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxRadius = Math.max(24, rect.width * 0.38);
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxRadius, dy / maxRadius);
  };

  const handleStickDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleFireDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    firePointerId.current = e.pointerId;
    setFiringActive(true);
    onFire(true);
  };

  const handleFireUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== null && firePointerId.current !== e.pointerId) return;
    e.preventDefault();
    firePointerId.current = null;
    setFiringActive(false);
    onFire(false);
  };

  const jumpReady = hud.jumpCooldown <= 0.05;
  const empReady = hud.empCooldown <= 0.05;

  const btnBase =
    'flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-sm border text-[9px] font-bold leading-none gap-0.5 backdrop-blur-sm active:scale-95 transition-transform touch-none';

  return (
    <div className="safe-controls-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between gap-2 select-none">
      {/* Left Virtual Joystick */}
      <div
        ref={baseRef}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        aria-label="Joystick de movimento"
        className="pointer-events-auto relative flex h-24 w-24 sm:h-28 sm:w-28 shrink-0 items-center justify-center rounded-full border-2 border-[#4E5244]/65 bg-[#12130F]/65 backdrop-blur-sm touch-none"
      >
        <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full border border-[#3C3F34]/65" />
        <div
          className="absolute h-10 w-10 sm:h-11 sm:w-11 rounded-full border border-[#E5A93B]/85 bg-[#E5A93B]/45 shadow-lg"
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Action Cluster: compact 3x2 tactical grid + Fire button */}
      <div className="pointer-events-auto flex items-end gap-2 touch-none">
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onTurret();
            }}
            aria-label="Posicionar torreta"
            className={`${btnBase} ${
              hud.turrets > 0
                ? 'border-[#A3B882]/70 bg-[#1C2216]/85 text-[#D7E3BE]'
                : 'border-[#35382E]/85 bg-[#12130F]/75 text-[#6E6B60]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span className="font-mono-num">TOR {hud.turrets}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onMine();
            }}
            aria-label="Posicionar mina"
            className={`${btnBase} ${
              hud.mines > 0
                ? 'border-red-500/70 bg-[#241312]/85 text-red-200'
                : 'border-[#35382E]/85 bg-[#12130F]/75 text-[#6E6B60]'
            }`}
          >
            <Disc className="h-3.5 w-3.5" />
            <span className="font-mono-num">MIN {hud.mines}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onEmp();
            }}
            aria-label="Ativar pulso EMP"
            className={`${btnBase} ${
              empReady
                ? 'border-[#FB923C]/70 bg-[#26180F]/85 text-[#FDBA74]'
                : 'border-[#35382E]/85 bg-[#12130F]/75 text-[#6E6B60]'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span className="font-mono-num">{empReady ? 'EMP' : `${Math.ceil(hud.empCooldown)}s`}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onGrenade();
            }}
            aria-label="Lançar granada"
            className={`${btnBase} ${
              hud.grenades > 0
                ? 'border-[#E5A93B]/75 bg-[#251E10]/85 text-[#F5D07B]'
                : 'border-[#35382E]/85 bg-[#12130F]/75 text-[#6E6B60]'
            }`}
          >
            <Bomb className="h-3.5 w-3.5" />
            <span className="font-mono-num">GRN {hud.grenades}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onJump();
            }}
            aria-label="Salto rápido"
            className={`${btnBase} ${
              jumpReady
                ? 'border-[#84CC16]/75 bg-[#1B2413]/85 text-[#BEF264]'
                : 'border-[#35382E]/85 bg-[#12130F]/75 text-[#6E6B60]'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span className="font-mono-num">{jumpReady ? 'SLT' : `${Math.ceil(hud.jumpCooldown)}s`}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onReload();
            }}
            aria-label="Recarregar arma"
            className={`${btnBase} ${
              hud.activeWeapon.reloading
                ? 'border-[#E5A93B]/75 bg-[#251E10]/85 text-[#F5D07B]'
                : 'border-[#4E5244]/75 bg-[#181A14]/85 text-[#E7DEC9]'
            }`}
          >
            <RotateCw className={`h-3.5 w-3.5 ${hud.activeWeapon.reloading ? 'animate-spin' : ''}`} />
            <span>{hud.activeWeapon.reloading ? '...' : 'REC'}</span>
          </button>
        </div>

        {/* Big Fire Button */}
        <button
          type="button"
          onPointerDown={handleFireDown}
          onPointerUp={handleFireUp}
          onPointerCancel={handleFireUp}
          aria-label="Atirar"
          className={`flex h-[82px] w-[82px] sm:h-24 sm:w-24 shrink-0 flex-col items-center justify-center gap-0.5 rounded-full border-2 text-white shadow-xl backdrop-blur-sm transition-transform touch-none ${
            firingActive
              ? 'scale-95 border-red-300 bg-red-600/90'
              : 'border-red-400/80 bg-red-700/75'
          }`}
        >
          <Crosshair className="h-7 w-7 sm:h-8 sm:w-8" />
          <span className="font-display text-[11px] sm:text-xs font-bold tracking-wider">ATIRAR</span>
        </button>
      </div>
    </div>
  );
}
