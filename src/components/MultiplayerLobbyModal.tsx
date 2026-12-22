import { ArrowRight, Check, Copy, Link2, Radio, Shuffle, Users, X } from 'lucide-react';
import { useState } from 'react';
import { MP_DEFAULT_ROOM, type MpTransportMode } from '../game/mpTypes';

interface MultiplayerLobbyModalProps {
  initialName: string;
  onJoin: (name: string, roomCode: string, transport: MpTransportMode) => void;
  onCancel: () => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'Z';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function MultiplayerLobbyModal({ initialName, onJoin, onCancel }: MultiplayerLobbyModalProps) {
  const [transport, setTransport] = useState<MpTransportMode>('p2p-host');
  const [name, setName] = useState(initialName);
  const [roomCode, setRoomCode] = useState(() => generateRoomCode());
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSwitchTransport = (next: MpTransportMode) => {
    setTransport(next);
    setError(null);
    if (next === 'p2p-host' && (roomCode === MP_DEFAULT_ROOM || roomCode.trim().length < 2)) {
      setRoomCode(generateRoomCode());
    }
  };

  const handleCopyInvite = (kind: 'code' | 'link') => {
    const clean = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || generateRoomCode();
    const text =
      kind === 'code'
        ? clean
        : `${window.location.origin}${window.location.pathname}?sala=${encodeURIComponent(clean)}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(kind);
    window.setTimeout(() => setCopied((cur) => (cur === kind ? null : cur)), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim().slice(0, 18);
    if (clean.length < 1) {
      setError('Digite seu nome para entrar na partida.');
      return;
    }
    const cleanRoom = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    if (cleanRoom.length < 2) {
      setError('Digite um código de sala com pelo menos 2 letras/números.');
      return;
    }
    setError(null);
    onJoin(clean, cleanRoom, transport);
  };

  return (
    <div className="shop-scroll fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-[#04060E]/82 backdrop-blur-sm p-3 sm:p-4">
      <div className="animate-modal-reveal my-auto w-full max-w-md rounded-2xl border border-emerald-500/35 bg-[#0B101B]/95 p-5 sm:p-7 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                MODO MULTIPLAYER
              </h2>
              <p className="text-xs text-slate-400">
                Crie uma sala no seu aparelho ou entre com o código.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Room Action Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSwitchTransport('p2p-host')}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2.5 text-center transition-colors cursor-pointer ${
                transport === 'p2p-host'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-800 bg-[#0F1625] text-slate-400 hover:border-slate-600'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold">Criar Sala</span>
              <span className="text-[9px] opacity-80">Você é o Host</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTransport('p2p-guest')}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2.5 text-center transition-colors cursor-pointer ${
                transport === 'p2p-guest'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-slate-800 bg-[#0F1625] text-slate-400 hover:border-slate-600'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold">Entrar</span>
              <span className="text-[9px] opacity-80">Usar código</span>
            </button>
          </div>

          {/* Player Name */}
          <div>
            <label htmlFor="mp-name-input" className="block text-[11px] font-bold tracking-wider text-slate-300 mb-1.5">
              SEU NOME
            </label>
            <input
              id="mp-name-input"
              type="text"
              autoFocus
              maxLength={18}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex: Lucas"
              className="w-full rounded-xl border border-slate-700 bg-[#0F1625] px-4 py-3 text-sm font-semibold text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
          </div>

          {/* Room Code */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="mp-room-input" className="text-[11px] font-bold tracking-wider text-slate-300">
                {transport === 'p2p-guest' ? 'CÓDIGO DO HOST' : 'CÓDIGO DA SALA'}
              </label>
              {transport !== 'p2p-guest' && (
                <button
                  type="button"
                  onClick={() => setRoomCode(generateRoomCode())}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  <Shuffle className="h-3 w-3" />
                  Nova sala
                </button>
              )}
            </div>
            <input
              id="mp-room-input"
              type="text"
              maxLength={10}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder={transport === 'p2p-guest' ? 'EX: Z4K9P' : 'GERAL'}
              className="w-full rounded-xl border border-slate-700 bg-[#0F1625] px-4 py-2.5 font-mono-num text-sm font-bold tracking-widest text-amber-300 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/25"
            />
          </div>

          {transport === 'p2p-host' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3 py-2">
              <span className="text-[11px] text-emerald-200/90">Se você sair, a sala fecha. Convide:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyInvite('code')}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                >
                  {copied === 'code' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied === 'code' ? 'Copiado!' : 'Código'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyInvite('link')}
                  className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                >
                  {copied === 'link' ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                  {copied === 'link' ? 'Link copiado!' : 'Link'}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 py-3.5 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors cursor-pointer"
          >
            <span>{transport === 'p2p-host' ? 'CRIAR SALA' : 'ENTRAR'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
