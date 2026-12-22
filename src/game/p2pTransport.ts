import Peer, { type DataConnection } from 'peerjs';
import { GameRoom, type MpSocketLike, sanitizeName, sanitizeRoomCode, sendJson } from './gameRoom';
import type { MpClientMessage, MpServerMessage } from './mpTypes';
import type { PlayerSkinId } from './progression';
import type { MapTheme } from './types';

const PEER_PREFIX = 'sz25d-v26-room-';

const PEER_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export function getRoomPeerId(roomCode: string): string {
  return `${PEER_PREFIX}${sanitizeRoomCode(roomCode)}`;
}

function getPeerErrorMessage(err: unknown, isHost: boolean): string {
  const type = (err as { type?: string } | null)?.type ?? '';
  if (type === 'unavailable-id' && isHost) {
    return 'Esse código de sala já está em uso por outra partida. Gere um novo código para abrir sua sala.';
  }
  if (type === 'peer-unavailable' && !isHost) {
    return 'Sala P2P não encontrada. Confira o código ou peça para o Host abrir a sala primeiro.';
  }
  if (type === 'network' || type === 'server-error' || type === 'socket-error' || type === 'socket-closed') {
    return 'Não foi possível conectar ao serviço de sinalização P2P agora. Tente novamente em instantes.';
  }
  if (type === 'webrtc') {
    return 'Falha na conexão direta WebRTC. Em redes 4G ou Wi-Fi restritos, tente outra rede.';
  }
  return isHost
    ? 'Erro ao criar a sala P2P no seu dispositivo. Tente outro código ou tente novamente.'
    : 'Não foi possível entrar na sala P2P. Verifique o código e tente novamente.';
}

export interface P2PClientHandlers {
  onOpen: () => void;
  onMessage: (msg: MpServerMessage) => void;
  onError: (message: string) => void;
  onClose: (reason?: string) => void;
}

/**
 * Runs the authoritative GameRoom simulation inside the host player's browser
 * and accepts incoming WebRTC DataConnections from guests via PeerJS signaling.
 *
 * The local simulation and host player only start AFTER PeerJS confirms the
 * room code is uniquely reserved, preventing phantom/colliding rooms.
 */
export class P2PHostTransport {
  private room: GameRoom;
  private peer: Peer | null = null;
  private intervalId: number | null = null;
  private openTimeoutId: number | null = null;
  private lastTick = Date.now();
  private closed = false;
  private roomLive = false;
  private hostPlayerId: string | null = null;
  private connToPlayerId = new Map<DataConnection, string>();
  private connLastSeen = new Map<DataConnection, number>();
  private connIceTimers = new Map<DataConnection, number>();
  private lastPruneAt = Date.now();
  private lastWakeAt = Date.now();
  private handlers: P2PClientHandlers;
  private roomCode: string;
  private hostName: string;
  private hostSkinId: PlayerSkinId;

  constructor(
    roomCode: string,
    mapTheme: MapTheme,
    hostName: string,
    hostSkinId: PlayerSkinId,
    handlers: P2PClientHandlers
  ) {
    this.roomCode = sanitizeRoomCode(roomCode);
    this.hostName = sanitizeName(hostName) || 'Host';
    this.hostSkinId = hostSkinId;
    this.handlers = handlers;
    this.room = new GameRoom(this.roomCode, mapTheme);
  }

  private handleBeforeUnload = (e: BeforeUnloadEvent): void => {
    if (!this.roomLive || this.closed) return;
    e.preventDefault();
    e.returnValue = 'Se você sair agora, a sala P2P será encerrada para todos os jogadores.';
  };

  private handlePageHide = (): void => {
    if (!this.roomLive || this.closed) return;
    this.broadcastRoomClosed();
  };

  private handleVisibilityChange = (): void => {
    if (!document.hidden) {
      const now = Date.now();
      this.lastTick = now;
      this.lastWakeAt = now;
      // Refresh grace timestamps so guests aren't kicked right as the host phone wakes up.
      for (const conn of this.connLastSeen.keys()) {
        this.connLastSeen.set(conn, now);
      }
    }
  };

  private removeGuestConnection(conn: DataConnection): void {
    const iceTimer = this.connIceTimers.get(conn);
    if (iceTimer !== undefined) {
      window.clearTimeout(iceTimer);
      this.connIceTimers.delete(conn);
    }
    this.connLastSeen.delete(conn);
    const pid = this.connToPlayerId.get(conn);
    if (pid) {
      this.connToPlayerId.delete(conn);
      this.room.removePlayer(pid);
    }
    try {
      conn.close();
    } catch {
      // Ignore
    }
  }

  private pruneStaleGuests(now: number): void {
    // Allow brief grace window right after the host device wakes from sleep.
    if (now - this.lastWakeAt < 3500) return;
    const staleTimeoutMs = 5500;
    for (const [conn, lastSeen] of [...this.connLastSeen.entries()]) {
      if (!conn.open || now - lastSeen > staleTimeoutMs) {
        this.removeGuestConnection(conn);
      }
    }
  }

  private startLocalRoom(): void {
    if (this.closed || this.roomLive) return;
    this.roomLive = true;

    const hostSocket: MpSocketLike = {
      isOpen: () => !this.closed,
      send: (data: string) => {
        if (this.closed) return;
        try {
          const parsed = JSON.parse(data) as MpServerMessage;
          this.handlers.onMessage(parsed);
        } catch {
          // Ignore
        }
      },
    };

    const hostPlayer = this.room.addPlayer(hostSocket, this.hostName, this.hostSkinId);
    if (hostPlayer) {
      this.hostPlayerId = hostPlayer.id;
    }

    this.lastTick = Date.now();
    this.lastPruneAt = this.lastTick;
    this.intervalId = window.setInterval(() => {
      if (this.closed) return;
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
      this.lastTick = now;
      if (now - this.lastPruneAt >= 1000) {
        this.lastPruneAt = now;
        this.pruneStaleGuests(now);
      }
      this.room.tick(dt);
    }, 33);

    window.addEventListener('beforeunload', this.handleBeforeUnload);
    window.addEventListener('pagehide', this.handlePageHide);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private broadcastRoomClosed(): void {
    const payload = JSON.stringify({
      type: 'error',
      message: 'O Host encerrou a sala.',
    } satisfies MpServerMessage);
    for (const conn of this.connToPlayerId.keys()) {
      if (conn.open) {
        try {
          conn.send(payload);
        } catch {
          // Ignore closed channel
        }
      }
    }
  }

  public start(): void {
    if (this.closed) return;

    let signaledReady = false;
    try {
      const peer = new Peer(getRoomPeerId(this.roomCode), {
        debug: 0,
        config: PEER_ICE_CONFIG,
      });
      this.peer = peer;

      this.openTimeoutId = window.setTimeout(() => {
        if (!signaledReady && !this.closed) {
          this.close();
          this.handlers.onError('Tempo esgotado ao abrir a sala P2P. Verifique sua internet e tente novamente.');
        }
      }, 10000);

      peer.on('open', () => {
        if (this.openTimeoutId !== null) {
          window.clearTimeout(this.openTimeoutId);
          this.openTimeoutId = null;
        }
        if (this.closed) return;
        signaledReady = true;
        this.startLocalRoom();
        this.handlers.onOpen();
      });

      peer.on('connection', (conn) => {
        if (!this.roomLive || this.closed) {
          try {
            conn.close();
          } catch {
            // Ignore
          }
          return;
        }
        this.attachGuestConnection(conn);
      });

      peer.on('error', (err) => {
        if (this.openTimeoutId !== null) {
          window.clearTimeout(this.openTimeoutId);
          this.openTimeoutId = null;
        }
        if (this.closed) return;
        if (!signaledReady) {
          const msg = getPeerErrorMessage(err, true);
          this.close();
          this.handlers.onError(msg);
        }
      });

      peer.on('disconnected', () => {
        if (this.closed) return;
        try {
          peer.reconnect();
        } catch {
          // Ignore
        }
      });
    } catch (err) {
      const msg = getPeerErrorMessage(err, true);
      this.close();
      this.handlers.onError(msg);
    }
  }

  private monitoredConns = new WeakSet<DataConnection>();

  private monitorPeerConnection(conn: DataConnection): void {
    if (this.monitoredConns.has(conn)) return;
    const pc = conn.peerConnection;
    if (!pc) return;
    this.monitoredConns.add(conn);

    const handleState = () => {
      if (this.closed) return;
      const connState = pc.connectionState;
      const iceState = pc.iceConnectionState;

      if (connState === 'failed' || connState === 'closed' || iceState === 'failed' || iceState === 'closed') {
        this.removeGuestConnection(conn);
        return;
      }

      if (connState === 'disconnected' || iceState === 'disconnected') {
        if (!this.connIceTimers.has(conn)) {
          const timer = window.setTimeout(() => {
            this.connIceTimers.delete(conn);
            if (
              !this.closed &&
              (pc.connectionState === 'disconnected' ||
                pc.connectionState === 'failed' ||
                pc.connectionState === 'closed' ||
                pc.iceConnectionState === 'disconnected' ||
                pc.iceConnectionState === 'failed' ||
                pc.iceConnectionState === 'closed')
            ) {
              this.removeGuestConnection(conn);
            }
          }, 2500);
          this.connIceTimers.set(conn, timer);
        }
        return;
      }

      // Recovered connection clears pending disconnect timer.
      if (connState === 'connected' || iceState === 'connected' || iceState === 'completed') {
        const existingTimer = this.connIceTimers.get(conn);
        if (existingTimer !== undefined) {
          window.clearTimeout(existingTimer);
          this.connIceTimers.delete(conn);
        }
        this.connLastSeen.set(conn, Date.now());
      }
    };

    pc.addEventListener('connectionstatechange', handleState);
    pc.addEventListener('iceconnectionstatechange', handleState);
  }

  private attachGuestConnection(conn: DataConnection): void {
    this.connLastSeen.set(conn, Date.now());
    this.monitorPeerConnection(conn);

    const guestSocket: MpSocketLike = {
      isOpen: () => !this.closed && conn.open,
      send: (data: string) => {
        if (!this.closed && conn.open) {
          try {
            conn.send(data);
          } catch {
            this.removeGuestConnection(conn);
          }
        }
      },
    };

    conn.on('data', (raw) => {
      if (this.closed) return;
      this.connLastSeen.set(conn, Date.now());

      let str: string;
      if (typeof raw === 'string') {
        str = raw;
      } else {
        try {
          str = JSON.stringify(raw);
        } catch {
          return;
        }
      }
      if (str.length > 4096) {
        sendJson(guestSocket, { type: 'error', message: 'Mensagem inválida.' });
        return;
      }

      let msg: MpClientMessage;
      try {
        msg = JSON.parse(str) as MpClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      if (msg.type === 'leave') {
        this.removeGuestConnection(conn);
        return;
      }

      if (msg.type === 'ping') {
        return;
      }

      const existingId = this.connToPlayerId.get(conn);

      if (msg.type === 'join') {
        const cleanName = sanitizeName(msg.name);
        if (!cleanName) {
          sendJson(guestSocket, { type: 'error', message: 'Digite um nome válido para entrar.' });
          return;
        }
        if (existingId) {
          this.room.removePlayer(existingId);
          this.connToPlayerId.delete(conn);
        }
        const player = this.room.addPlayer(guestSocket, cleanName, msg.skinId);
        if (!player) {
          sendJson(guestSocket, { type: 'error', message: 'Sala cheia (máx. 8 jogadores).' });
          return;
        }
        this.connToPlayerId.set(conn, player.id);
        this.connLastSeen.set(conn, Date.now());
        this.monitorPeerConnection(conn);
        return;
      }

      if (!existingId) return;
      const p = this.room.players.get(existingId);
      if (!p) return;

      const now = Date.now();
      if (now - p.msgWindowStart > 1000) {
        p.msgWindowStart = now;
        p.msgCount = 0;
      }
      p.msgCount += 1;
      if (p.msgCount > 90) return;

      if (msg.type === 'input') {
        this.room.handleInput(p, msg.moveX, msg.moveY, msg.angle, msg.firing, msg.justPressedFire);
      } else if (msg.type === 'action') {
        this.room.handleAction(p, msg.action);
      }
    });

    conn.on('close', () => this.removeGuestConnection(conn));
    conn.on('error', () => this.removeGuestConnection(conn));
  }

  public send(msg: MpClientMessage): void {
    if (this.closed || !this.roomLive || !this.hostPlayerId) return;
    if (msg.type === 'join' || msg.type === 'ping' || msg.type === 'leave') return;
    const p = this.room.players.get(this.hostPlayerId);
    if (!p) return;

    if (msg.type === 'input') {
      this.room.handleInput(p, msg.moveX, msg.moveY, msg.angle, msg.firing, msg.justPressedFire);
    } else if (msg.type === 'action') {
      this.room.handleAction(p, msg.action);
    }
  }

  public close(): void {
    if (this.closed) return;
    const wasLive = this.roomLive;
    this.closed = true;
    this.roomLive = false;

    if (this.openTimeoutId !== null) {
      window.clearTimeout(this.openTimeoutId);
      this.openTimeoutId = null;
    }
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    window.removeEventListener('pagehide', this.handlePageHide);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (wasLive) {
      this.broadcastRoomClosed();
    }

    for (const timer of this.connIceTimers.values()) {
      window.clearTimeout(timer);
    }
    this.connIceTimers.clear();
    this.connLastSeen.clear();

    for (const conn of this.connToPlayerId.keys()) {
      try {
        conn.close();
      } catch {
        // Ignore
      }
    }
    this.connToPlayerId.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }
  }
}

/**
 * Connects as a guest directly to a host player's browser room via WebRTC DataChannel.
 */
export class P2PGuestTransport {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private timeoutId: number | null = null;
  private heartbeatId: number | null = null;
  private closed = false;
  private openedOnce = false;
  private fatalReported = false;
  private roomCode: string;
  private handlers: P2PClientHandlers;

  constructor(roomCode: string, handlers: P2PClientHandlers) {
    this.roomCode = sanitizeRoomCode(roomCode);
    this.handlers = handlers;
  }

  private handlePageHide = (): void => {
    this.sendLeave();
  };

  private sendLeave(): void {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(JSON.stringify({ type: 'leave' } satisfies MpClientMessage));
      } catch {
        // Ignore
      }
    }
  }

  private reportFatal(message: string): void {
    if (this.closed || this.fatalReported) return;
    this.fatalReported = true;
    this.close();
    this.handlers.onError(message);
  }

  public start(): void {
    if (this.closed) return;

    this.timeoutId = window.setTimeout(() => {
      if (!this.openedOnce && !this.closed) {
        this.reportFatal(
          'Tempo esgotado ao entrar na sala P2P. Verifique o código e se o Host ainda está na partida.'
        );
      }
    }, 10000);

    try {
      const peer = new Peer({
        debug: 0,
        config: PEER_ICE_CONFIG,
      });
      this.peer = peer;

      peer.on('open', () => {
        if (this.closed) return;
        const conn = peer.connect(getRoomPeerId(this.roomCode), {
          reliable: true,
          serialization: 'raw',
        });
        this.conn = conn;

        conn.on('open', () => {
          if (this.timeoutId !== null) {
            window.clearTimeout(this.timeoutId);
            this.timeoutId = null;
          }
          if (this.closed) return;
          this.openedOnce = true;

          // Keepalive heartbeat so host distinguishes active players (even in Shop) from dropped tabs.
          this.heartbeatId = window.setInterval(() => {
            if (!this.closed && this.conn && this.conn.open) {
              try {
                this.conn.send(JSON.stringify({ type: 'ping' } satisfies MpClientMessage));
              } catch {
                // Ignore
              }
            }
          }, 1500);
          window.addEventListener('pagehide', this.handlePageHide);

          this.handlers.onOpen();
        });

        conn.on('data', (raw) => {
          if (this.closed) return;
          try {
            const msg = (typeof raw === 'string' ? JSON.parse(raw) : raw) as MpServerMessage;
            this.handlers.onMessage(msg);
          } catch {
            // Ignore malformed message
          }
        });

        conn.on('close', () => {
          if (this.timeoutId !== null) {
            window.clearTimeout(this.timeoutId);
            this.timeoutId = null;
          }
          if (this.closed || this.fatalReported) return;
          this.fatalReported = true;
          this.close();
          this.handlers.onClose(this.openedOnce ? 'O Host encerrou a sala.' : undefined);
        });

        conn.on('error', (err) => {
          if (this.closed || this.fatalReported) return;
          this.reportFatal(getPeerErrorMessage(err, false));
        });
      });

      peer.on('error', (err) => {
        if (this.closed || this.fatalReported) return;
        if (!this.openedOnce) {
          this.reportFatal(getPeerErrorMessage(err, false));
        }
      });
    } catch (err) {
      this.reportFatal(getPeerErrorMessage(err, false));
    }
  }

  public send(msg: MpClientMessage): void {
    if (this.closed || !this.conn || !this.conn.open) return;
    try {
      this.conn.send(JSON.stringify(msg));
    } catch {
      // Ignore closed channel
    }
  }

  public close(): void {
    if (this.closed) return;
    this.sendLeave();
    this.closed = true;
    window.removeEventListener('pagehide', this.handlePageHide);
    if (this.heartbeatId !== null) {
      window.clearInterval(this.heartbeatId);
      this.heartbeatId = null;
    }
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // Ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }
  }
}
