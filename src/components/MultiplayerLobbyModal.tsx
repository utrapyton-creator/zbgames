import { ArrowRight, RefreshCw, Shuffle, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchActiveRooms, hasCustomMpServer, isVercelHost } from '../game/mpConfig';
import { MP_DEFAULT_ROOM, type MpRoomSummary } from '../game/mpTypes';

interface MultiplayerLobbyModalProps {
  initialName: string;
  onJoin: (name: string, roomCode: string) => void;
  onCancel: () => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'Z';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function MultiplayerLobbyModal({ initialName, onJoin, onCancel }: MultiplayerLobbyModalProps) {
  const [name, setName] = useState(initialName);
  const [roomCode, setRoomCode] = useState(MP_DEFAULT_ROOM);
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
    fetchRooms();
    const timer = window.setInterval(fetchRooms, 4000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim().slice(0, 18);
    if (clean.length < 1) {
      setError('Digite seu nome para entrar na partida.');
      return;
    }
    const cleanRoom = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || MP_DEFAULT_ROOM;
    setError(null);
    onJoin(clean, cleanRoom);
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
                Coloque seu nome e entre na partida cooperativa online.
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
                SALA (MESMO CÓDIGO = MESMA PARTIDA)
              </label>
              <button
                type="button"
                onClick={() => setRoomCode(generateRoomCode())}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                <Shuffle className="h-3 w-3" />
                Nova sala
              </button>
            </div>
            <input
              id="mp-room-input"
              type="text"
              maxLength={10}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="GERAL"
              className="w-full rounded-xl border border-slate-700 bg-[#0F1625] px-4 py-2.5 font-mono-num text-sm font-bold tracking-widest text-amber-300 placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/25"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 py-3.5 font-display text-sm font-bold tracking-wider text-slate-950 transition-colors cursor-pointer"
          >
            <span>ENTRAR NA PARTIDA</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Active Rooms */}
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
                ? 'A Vercel não executa servidor WebSocket em tempo real. Configure VITE_MP_SERVER_URL apontando para um servidor Node (ex.: Render, Railway ou Fly.io).'
                : 'Servidor multiplayer indisponível neste endereço no momento. Você pode voltar e jogar Single Player.'}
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
      </div>
    </div>
  );
}
