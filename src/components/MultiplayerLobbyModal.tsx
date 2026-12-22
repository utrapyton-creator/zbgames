import { ArrowRight, Check, Copy, Link2, Radio, RefreshCw, Server, Shuffle, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchActiveRooms, hasCustomMpServer, isVercelHost } from '../game/mpConfig';
import { MP_DEFAULT_ROOM, type MpRoomSummary, type MpTransportMode } from '../game/mpTypes';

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
  const [rooms, setRooms] = useState<MpRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [serverUnavailable, setServerUnavailable] = useState(false);

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const result = await fetchActiveRooms();
      setRooms(result.rooms);
      setServerUnavailable(result.serverUnavailable);
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (transport !== 'ws') return;
    fetchRooms();
    const timer = window.setInterval(fetchRooms, 4000);
    return () => window.clearInterval(timer);
  }, [transport]);

  const handleSwitchTransport = (next: MpTransportMode) => {
    setTransport(next);
    setError(null);
    if (next === 'p2p-host' && (roomCode === MP_DEFAULT_ROOM || roomCode.trim().length < 2)) {
      setRoomCode(generateRoomCode());
    } else if (next === 'ws' && roomCode.trim().length < 2) {
      setRoomCode(MP_DEFAULT_ROOM);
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
    if (transport !== 'ws' && cleanRoom.length < 2) {
      setError('Digite um código de sala com pelo menos 2 letras/números.');
      return;
    }
    setError(null);
    onJoin(clean, cleanRoom || MP_DEFAULT_ROOM, transport);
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
                Crie uma sala P2P grátis no seu aparelho ou entre com código.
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
          {/* Transport Selector */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchTransport('p2p-host')}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                transport === 'p2p-host'
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-800 bg-[#0F1625] text-slate-400 hover:border-slate-600'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span className="text-[10px] font-bold">Criar P2P</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTransport('p2p-guest')}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                transport === 'p2p-guest'
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-slate-800 bg-[#0F1625] text-slate-400 hover:border-slate-600'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span className="text-[10px] font-bold">Entrar P2P</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTransport('ws')}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                transport === 'ws'
                  ? 'border-amber-400 bg-amber-500/18 text-amber-200'
                  : 'border-slate-800 bg-[#0F1625] text-slate-400 hover:border-slate-600'
              }`}
            >
              <Server className="h-3.5 w-3.5" />
              <span className="text-[10px] font-bold">Servidor</span>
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
            <span>
              {transport === 'p2p-host'
                ? 'CRIAR SALA P2P'
                : transport === 'p2p-guest'
                ? 'CONECTAR À SALA'
                : 'ENTRAR NO SERVIDOR'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Active Rooms (WebSocket server mode only) */}
        {transport === 'ws' && (
          <div className="mt-5 border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold tracking-wider text-slate-400">
                SALAS ATIVAS AGORA
              </span>
              <button
                type="button"
                onClick={fetchRooms}
                className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-white cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                Atualizar
              </button>
            </div>
            {serverUnavailable ? (
              <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2.5 text-[11px] leading-relaxed text-amber-200">
                {isVercelHost() && !hasCustomMpServer()
                  ? 'Sem servidor WebSocket nesta hospedagem. Use "Criar P2P" ou "Entrar P2P" acima para jogar online grátis!'
                  : 'Servidor multiplayer indisponível neste endereço no momento. Você pode usar o modo P2P ou voltar ao Single Player.'}
              </div>
            ) : rooms.length === 0 ? (
              <div className="rounded-lg border border-slate-800/80 bg-[#0F1625]/70 px-3 py-2.5 text-center text-xs text-slate-500">
                Nenhuma sala ativa ainda — entre para criar a primeira!
              </div>
            ) : (
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {rooms.map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => setRoomCode(r.code)}
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer ${
                      roomCode === r.code
                        ? 'border-emerald-500/60 bg-emerald-950/30 text-white'
                        : 'border-slate-800 bg-[#0F1625] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-mono-num font-bold text-amber-300">{r.code}</span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      Onda {r.wave} · <strong className="text-emerald-400">{r.playerCount}/{r.maxPlayers}</strong>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
