import type { WebSocket } from 'ws';
import {
  GameRoom,
  type MpSocketLike,
  sanitizeName,
  sanitizeRoomCode,
  sendJson,
} from '../src/game/gameRoom';
import type { MpClientMessage, MpRoomSummary } from '../src/game/mpTypes';
import type { MapTheme } from '../src/game/types';

function wrapWs(ws: WebSocket): MpSocketLike {
  return {
    send: (data: string) => {
      ws.send(data);
    },
    isOpen: () => ws.readyState === ws.OPEN,
  };
}

export class MultiplayerServerManager {
  private rooms = new Map<string, GameRoom>();
  private socketToSession = new Map<WebSocket, { room: GameRoom; playerId: string }>();
  private intervalId: NodeJS.Timeout | null = null;
  private lastTick = Date.now();

  public start(): void {
    if (this.intervalId) return;
    this.lastTick = Date.now();
    this.intervalId = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
      this.lastTick = now;
      for (const room of this.rooms.values()) {
        room.tick(dt);
      }
    }, 33); // ~30Hz authoritative simulation tick
  }

  public stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  public listRooms(): MpRoomSummary[] {
    return [...this.rooms.values()]
      .filter((r) => r.players.size > 0)
      .map((r) => r.getSummary())
      .sort((a, b) => b.playerCount - a.playerCount);
  }

  public handleConnection(ws: WebSocket): void {
    const sock = wrapWs(ws);

    ws.on('message', (raw) => {
      // Size cap (4KB) to prevent memory flooding
      const buf = Array.isArray(raw)
        ? Buffer.concat(raw)
        : raw instanceof ArrayBuffer
        ? Buffer.from(raw)
        : raw;
      if (buf.byteLength > 4096) {
        sendJson(sock, { type: 'error', message: 'Mensagem inválida.' });
        return;
      }

      let msg: MpClientMessage;
      try {
        msg = JSON.parse(buf.toString('utf8')) as MpClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      const session = this.socketToSession.get(ws);

      if (msg.type === 'join') {
        const cleanName = sanitizeName(msg.name);
        if (!cleanName) {
          sendJson(sock, { type: 'error', message: 'Digite um nome válido para entrar.' });
          return;
        }
        const roomCode = sanitizeRoomCode(msg.roomCode);

        // Leave previous room if rejoining
        if (session) {
          session.room.removePlayer(session.playerId);
          if (session.room.players.size === 0) this.rooms.delete(session.room.code);
          this.socketToSession.delete(ws);
        }

        let room = this.rooms.get(roomCode);
        if (!room) {
          const requestedTheme: MapTheme = msg.mapTheme === 'classic' ? 'classic' : 'city';
          room = new GameRoom(roomCode, requestedTheme);
          this.rooms.set(roomCode, room);
        }
        const player = room.addPlayer(sock, cleanName, msg.skinId);
        if (!player) {
          sendJson(sock, { type: 'error', message: 'Sala cheia (máx. 8 jogadores).' });
          return;
        }
        this.socketToSession.set(ws, { room, playerId: player.id });
        return;
      }

      if (!session) return;
      const p = session.room.players.get(session.playerId);
      if (!p) return;

      // Per-socket rate limit (max 90 msgs / sec)
      const now = Date.now();
      if (now - p.msgWindowStart > 1000) {
        p.msgWindowStart = now;
        p.msgCount = 0;
      }
      p.msgCount += 1;
      if (p.msgCount > 90) return;

      if (msg.type === 'leave') {
        session.room.removePlayer(session.playerId);
        if (session.room.players.size === 0) {
          this.rooms.delete(session.room.code);
        }
        this.socketToSession.delete(ws);
        return;
      }

      if (msg.type === 'ping') {
        return;
      }

      if (msg.type === 'input') {
        session.room.handleInput(p, msg.moveX, msg.moveY, msg.angle, msg.firing, msg.justPressedFire);
      } else if (msg.type === 'action') {
        session.room.handleAction(p, msg.action);
      }
    });

    ws.on('close', () => {
      const session = this.socketToSession.get(ws);
      if (session) {
        session.room.removePlayer(session.playerId);
        if (session.room.players.size === 0) {
          this.rooms.delete(session.room.code);
        }
        this.socketToSession.delete(ws);
      }
    });
  }
}
