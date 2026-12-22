import { RotateCw, Skull } from 'lucide-react';
import { formatTimeMMSS } from '../game/constants';
import type { HighScores, HudSnapshot } from '../game/types';

interface GameOverModalProps {
  hud: HudSnapshot;
  highScores: HighScores;
  onRestart: () => void;
}

export function GameOverModal({ hud, highScores, onRestart }: GameOverModalProps) {
  const { stats } = hud;
  const accuracyPct =
    stats.shotsFired > 0 ? Math.min(100, Math.round((stats.shotsHit / stats.shotsFired) * 100)) : 0;

  return (
    <div className="shop-scroll fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060E]/82 backdrop-blur-sm p-3 sm:p-4">
      <div className="animate-modal-reveal my-auto w-full max-w-[460px] rounded-2xl border border-red-900/45 bg-[#0A0D10] p-5 sm:p-8 shadow-2xl">
        {/* Skull Badge */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 sm:mb-5 flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-red-500/35 bg-red-950/55 text-red-500">
            <Skull className="h-6 w-6 sm:h-8 sm:w-8" />
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
            VOCÊ FOI ELIMINADO
          </h2>
          <p className="mt-2.5 text-sm text-slate-400 max-w-xs leading-relaxed">
            A horda de zumbis foi implacável. Confira suas estatísticas de combate:
          </p>
        </div>

        {/* 2x2 Stats Grid */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-800/80 bg-[#0F1317] px-4 py-3.5">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">
              ONDAS SOBREVIVIDAS
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-rose-400">
              {stats.wavesSurvived}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F1317] px-4 py-3.5">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">
              ZUMBIS MORTOS
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-emerald-400">
              {stats.zombiesKilled}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F1317] px-4 py-3.5">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">
              PRECISÃO DE TIRO
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-amber-400">
              {accuracyPct}%
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-[#0F1317] px-4 py-3.5">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">
              ITENS COLETADOS
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-sky-400">
              {stats.itemsCollected}
            </div>
          </div>
        </div>

        {/* Summary Wide Bar */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#0F1317] px-4 py-3.5">
          <div>
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">
              TEMPO DE SOBREVIVÊNCIA
            </div>
            <div className="mt-0.5 font-mono-num text-base font-bold text-white">
              {formatTimeMMSS(stats.survivalSeconds)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">
              PONTUAÇÃO TOTAL
            </div>
            <div className="mt-0.5 font-mono-num text-2xl font-bold text-white">
              {stats.totalScore}
            </div>
          </div>
        </div>

        {/* Quiet Local Record line */}
        <div className="mt-3 flex items-center justify-center gap-2 text-[11px] font-mono-num text-slate-500">
          {hud.isNewRecord ? (
            <span className="text-amber-400 font-semibold">Novo recorde pessoal!</span>
          ) : (
            <span>Recorde: {highScores.bestScore} pts · Onda {Math.max(1, highScores.bestWave)}</span>
          )}
        </div>

        {/* Restart CTA */}
        <button
          type="button"
          onClick={onRestart}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 active:bg-red-700 py-3.5 font-display text-base font-bold tracking-wide text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <RotateCw className="h-4 w-4" />
          <span>Jogar Novamente</span>
        </button>
      </div>
    </div>
  );
}
