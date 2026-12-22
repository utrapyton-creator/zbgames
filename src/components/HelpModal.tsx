import { HelpCircle, X } from 'lucide-react';
import { LOOT_META, ZOMBIE_ARCHETYPES } from '../game/constants';
import type { PlatformMode } from '../game/types';

interface HelpModalProps {
  platformMode: PlatformMode;
  onClose: () => void;
}

export function HelpModal({ platformMode, onClose }: HelpModalProps) {
  const lootList: { key: keyof typeof LOOT_META; desc: string }[] = [
    { key: '9mm', desc: 'Munição para Pistola 9mm e SMG' },
    { key: '12G', desc: 'Cartuchos para Espingarda 12G' },
    { key: '7.62', desc: 'Munição pesada para Fuzil 7.62' },
    { key: 'hp', desc: 'Kit médico para recuperar vida' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060E]/78 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="animate-modal-reveal flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0B101B] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">Guia de Sobrevivência</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ajuda"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="shop-scroll flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Controls */}
          <section>
            <h3 className="text-xs font-bold tracking-wider text-sky-400 mb-2.5">
              CONTROLES — {platformMode === 'pc' ? 'COMPUTADOR (PC)' : 'CELULAR / TABLET'}
            </h3>
            {platformMode === 'pc' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  ['WASD / Setas', 'Movimentação'],
                  ['Mouse + Clique Esq.', 'Mirar 360° e atirar'],
                  ['Espaço', 'Salto / Esquiva rápida'],
                  ['Q', 'Pulso EMP (atordoa/lentidão)'],
                  ['G', 'Arremessar Granada'],
                  ['T / F', 'Torreta Portátil / Mina'],
                  ['R', 'Recarregar arma atual'],
                  ['1–9 / Scroll / B', 'Armas (NumPad) / Loja'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between rounded-lg bg-slate-900/80 px-3 py-2">
                    <span className="font-mono-num font-bold text-white">{k}</span>
                    <span className="text-slate-400 text-right">{v}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  ['Joystick Esquerdo', 'Movimentar o personagem'],
                  ['Botão ATIRAR', 'Dispara com mira automática'],
                  ['EMP / Granada', 'Habilidades táticas de área'],
                  ['Torreta / Mina', 'Defesa portátil automática'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between rounded-lg bg-slate-900/80 px-3 py-2">
                    <span className="font-bold text-white">{k}</span>
                    <span className="text-slate-400">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Loot Legend */}
          <section>
            <h3 className="text-xs font-bold tracking-wider text-emerald-400 mb-2.5">
              COLETA AUTOMÁTICA DE RECURSOS
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {lootList.map(({ key, desc }) => {
                const meta = LOOT_META[key];
                return (
                  <div key={key} className="flex items-center gap-3 rounded-lg bg-slate-900/80 px-3 py-2">
                    <span
                      className="flex h-7 w-10 items-center justify-center rounded border font-mono-num text-[10px] font-bold text-white shrink-0"
                      style={{ backgroundColor: meta.dark, borderColor: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <span className="text-slate-300">{desc}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 8 Threat Archetypes */}
          <section>
            <h3 className="text-xs font-bold tracking-wider text-amber-400 mb-2.5">
              NÍVEIS DE AMEAÇA ZUMBI (NV. 1 A 8)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {ZOMBIE_ARCHETYPES.map((arch) => (
                <div key={arch.level} className="flex items-start gap-2.5 rounded-lg bg-slate-900/75 px-3 py-2">
                  <span
                    className="mt-0.5 flex h-6 w-11 items-center justify-center rounded font-mono-num text-[10px] font-bold text-slate-950 shrink-0"
                    style={{ backgroundColor: arch.headColor }}
                  >
                    Nv.{arch.level}
                  </span>
                  <div className="leading-snug">
                    <div className="font-semibold text-white">{arch.name}</div>
                    <div className="text-[11px] text-slate-400">{arch.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="flex justify-end border-t border-slate-800 bg-[#080C15] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 hover:bg-blue-500 px-5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            ENTENDI, VOLTAR
          </button>
        </div>
      </div>
    </div>
  );
}
