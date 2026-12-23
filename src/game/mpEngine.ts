import { SoundEngine } from './audio';
import {
  EMP_COOLDOWNS,
  getThreatLevelForScore,
  getUpgradedMagSize,
  JUMP_COOLDOWNS,
  MAX_HENCHMEN,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  WEAPON_DEFS,
} from './constants';
import { InputController } from './input';
import {
  generateSector,
  getSectorKey,
  isInsidePrisonSafezone,
  isNearPrisonVendor,
  worldToSector,
} from './mapGenerator';
import { getMpUnavailableMessage, getMpWebSocketUrl } from './mpConfig';
import type {
  MpActionPayload,
  MpClientMessage,
  MpRemotePlayer,
  MpServerMessage,
  MpSessionInfo,
  MpSnapshotPayload,
  MpTransportMode,
} from './mpTypes';
import { P2PGuestTransport, P2PHostTransport } from './p2pTransport';
import { GameRenderer } from './renderer';
import { loadProgression, type PlayerSkinId } from './progression';
import { saveHighScores } from './storage';
import type {
  GamePhase,
  Henchman,
  HenchmanUpgradeStat,
  HudSnapshot,
  LootItem,
  MapTheme,
  Obstacle,
  PlatformMode,
  PlayerState,
  Projectile,
  SectorData,
  SectorKind,
  SectorProp,
  Turret,
  WeaponId,
  WeaponUpgradeStat,
  Zombie,
} from './types';

export interface MpEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSessionUpdate: (info: MpSessionInfo) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
  onToggleShop: () => void;
  onToggleHelp: () => void;
  onCloseModals: () => void;
  onToast: (label: string, color: string) => void;
  onError: (message: string) => void;
}

export class MultiplayerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: GameRenderer;
  private sound: SoundEngine;
  private input: InputController;
  private callbacks: MpEngineCallbacks;

  private ws: WebSocket | null = null;
  private p2pHost: P2PHostTransport | null = null;
  private p2pGuest: P2PGuestTransport | null = null;
  private transportMode: MpTransportMode = 'ws';
  private playerName = '';
  private roomCode = 'GERAL';
  private playerId: string | null = null;
  private connected = false;
  private reconnecting = false;
  private intentionalClose = false;
  private reconnectTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;
  private hasConnectedOnce = false;
  private initialAttempts = 0;
  private failedReported = false;

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private inputAccum = 0;
  private hudAccum = 0;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  private phase: GamePhase = 'playing';
  private platformMode: PlatformMode = 'pc';

  private latestSnap: MpSnapshotPayload | null = null;
  private localObstacles = new Map<string, SectorData>();
  private cachedObstacles: Obstacle[] = [];
  private cachedProps: SectorProp[] = [];
  private localSkinId: PlayerSkinId = loadProgression().selectedSkin;
  private mapTheme: MapTheme = 'city';
  private activeSectorX = 0;
  private activeSectorY = 0;
  private activeSectorKey = '';

  // Smooth client-side interpolated positions
  private camX = 0;
  private camY = 0;
  private interpPlayers = new Map<string, { x: number; y: number; angle: number }>();
  private interpZombies = new Map<number, { x: number; y: number; angle: number }>();
  private interpHenchmen = new Map<number, { x: number; y: number; angle: number }>();

  private waveBanner: { wave: number; token: number } | null = null;
  private bannerToken = 1;
  private gameOverTriggered = false;
  private isNewRecord = false;
  private lastToast: { label: string; color: string; token: number } | null = null;
  private toastToken = 1;
  private lastSentFire = false;
  private pendingJustPressed = false;

  constructor(
    canvas: HTMLCanvasElement,
    sound: SoundEngine,
    platformMode: PlatformMode,
    playerName: string,
    roomCode: string,
    callbacks: MpEngineCallbacks,
    initialMapTheme: MapTheme = 'city',
    transportMode: MpTransportMode = 'ws'
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D context');
    this.ctx = ctx;
    this.renderer = new GameRenderer();
    this.sound = sound;
    this.platformMode = platformMode;
    this.mapTheme = initialMapTheme;
    this.transportMode = transportMode;
    this.playerName = playerName.trim().slice(0, 18);
    this.roomCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'GERAL';
    this.callbacks = callbacks;

    this.input = new InputController(
      (code) => this.handleKeyAction(code),
      () => this.sound.unlock(),
      (dir) => this.sendAction({ kind: 'cycleWeapon', dir: dir > 0 ? 1 : -1 })
    );

    this.ensureObstaclesAround(0, 0);
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.input.attach(canvas);
    this.connect();
    this.emitSession();
  }

  private handleKeyAction(code: string): void {
    if (code === 'Escape') {
      this.callbacks.onCloseModals();
      return;
    }
    if (code === 'KeyB' || (code === 'KeyE' && this.mapTheme === 'city')) {
      const me = this.latestSnap?.players.find((pl) => pl.id === this.playerId);
      if (
        this.mapTheme === 'city' &&
        this.phase === 'playing' &&
        (!me || !isNearPrisonVendor(me.x, me.y, this.mapTheme))
      ) {
        if (code === 'KeyB') {
          this.lastToast = {
            label: 'LOJA DISPONÍVEL APENAS NO VENDEDOR DA PRISÃO',
            color: '#FBBF24',
            token: this.toastToken++,
          };
          this.callbacks.onToast('LOJA DISPONÍVEL APENAS NO VENDEDOR DA PRISÃO', '#FBBF24');
        }
        return;
      }
      this.callbacks.onToggleShop();
      return;
    }
    if (code === 'KeyH' || code === 'Slash') {
      this.callbacks.onToggleHelp();
      return;
    }
    if (this.phase !== 'playing') return;
    if (code === 'Space') this.triggerJump();
    else if (code === 'KeyQ') this.triggerEmp();
    else if (code === 'KeyG') this.triggerGrenade();
    else if (code === 'KeyT') this.triggerTurret();
    else if (code === 'KeyF') this.triggerMine();
    else if (code === 'KeyR') this.triggerReload();
    else if (code.startsWith('Digit') || code.startsWith('Numpad')) {
      const n = Number(code.replace('Digit', '').replace('Numpad', ''));
      if (Number.isInteger(n) && n >= 1 && n <= 9) {
        this.selectWeaponBySlot(n);
      }
    }
  }

  private handleResize = (): void => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private getWsUrl(): string {
    return getMpWebSocketUrl();
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }

  private reportFatalConnectError(): void {
    if (this.failedReported || this.intentionalClose) return;
    this.failedReported = true;
    this.intentionalClose = true;
    this.connected = false;
    this.reconnecting = false;
    this.clearConnectTimeout();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.emitSession();
    this.callbacks.onError(getMpUnavailableMessage());
  }

  private connect(): void {
    if (this.intentionalClose || this.failedReported) return;

    if (this.transportMode === 'p2p-host') {
      this.localSkinId = loadProgression().selectedSkin;
      const host = new P2PHostTransport(
        this.roomCode,
        this.mapTheme,
        this.playerName,
        this.localSkinId,
        {
          onOpen: () => {
            if (this.intentionalClose) return;
            this.connected = true;
            this.reconnecting = false;
            this.hasConnectedOnce = true;
            this.emitSession();
            this.callbacks.onToast(`Sala ${this.roomCode} aberta! Compartilhe o código.`, '#34D399');
          },
          onMessage: (msg) => {
            this.handleServerMessage(msg);
          },
          onError: (message) => {
            if (this.intentionalClose || this.failedReported) return;
            this.failedReported = true;
            this.connected = false;
            this.emitSession();
            this.callbacks.onError(message);
          },
          onClose: () => {
            this.connected = false;
            this.emitSession();
          },
        }
      );
      this.p2pHost = host;
      host.start();
      return;
    }

    if (this.transportMode === 'p2p-guest') {
      const guest = new P2PGuestTransport(this.roomCode, {
        onOpen: () => {
          if (this.intentionalClose) return;
          this.connected = true;
          this.reconnecting = false;
          this.hasConnectedOnce = true;
          this.localSkinId = loadProgression().selectedSkin;
          this.sendRaw({
            type: 'join',
            name: this.playerName,
            roomCode: this.roomCode,
            skinId: this.localSkinId,
            mapTheme: this.mapTheme,
          });
          this.emitSession();
        },
        onMessage: (msg) => {
          this.handleServerMessage(msg);
        },
        onError: (message) => {
          if (this.intentionalClose || this.failedReported) return;
          if (this.latestSnap && !this.gameOverTriggered) {
            const stats = this.latestSnap.self.stats;
            saveHighScores(stats.totalScore, stats.wavesSurvived, stats.survivalSeconds);
          }
          this.failedReported = true;
          this.connected = false;
          this.emitSession();
          this.callbacks.onError(message);
        },
        onClose: (reason) => {
          if (this.intentionalClose || this.failedReported) return;
          if (this.latestSnap && !this.gameOverTriggered) {
            const stats = this.latestSnap.self.stats;
            saveHighScores(stats.totalScore, stats.wavesSurvived, stats.survivalSeconds);
          }
          this.failedReported = true;
          this.connected = false;
          this.emitSession();
          this.callbacks.onError(reason || 'A conexão com o Host foi encerrada.');
        },
      });
      this.p2pGuest = guest;
      guest.start();
      return;
    }

    if (!this.hasConnectedOnce) {
      this.initialAttempts += 1;
      if (this.initialAttempts > 2) {
        this.reportFatalConnectError();
        return;
      }
    }

    this.clearConnectTimeout();
    this.connectTimeoutTimer = window.setTimeout(() => {
      if (!this.hasConnectedOnce && !this.intentionalClose) {
        this.reportFatalConnectError();
      }
    }, 5500);

    try {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.connected = true;
        this.reconnecting = false;
        this.hasConnectedOnce = true;
        this.initialAttempts = 0;
        this.clearConnectTimeout();
        this.localSkinId = loadProgression().selectedSkin;
        this.sendRaw({
          type: 'join',
          name: this.playerName,
          roomCode: this.roomCode,
          skinId: this.localSkinId,
          mapTheme: this.mapTheme,
        });
        this.emitSession();
      });

      ws.addEventListener('message', (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as MpServerMessage;
          this.handleServerMessage(msg);
        } catch {
          // Ignore malformed payloads
        }
      });

      ws.addEventListener('close', () => {
        this.connected = false;
        this.clearConnectTimeout();
        if (this.intentionalClose || this.failedReported) return;
        if (!this.hasConnectedOnce && this.initialAttempts >= 2) {
          this.reportFatalConnectError();
          return;
        }
        this.reconnecting = true;
        this.emitSession();
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 1200);
      });

      ws.addEventListener('error', () => {
        // Close event handles retry or fatal error reporting
      });
    } catch {
      this.clearConnectTimeout();
      this.reportFatalConnectError();
    }
  }

  private sendRaw(msg: MpClientMessage): void {
    if (this.transportMode === 'p2p-host') {
      this.p2pHost?.send(msg);
      return;
    }
    if (this.transportMode === 'p2p-guest') {
      this.p2pGuest?.send(msg);
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(msg));
      } catch {
        // Ignore
      }
    }
  }

  private sendAction(action: MpActionPayload): void {
    this.sendRaw({ type: 'action', action });
  }

  private syncMapTheme(theme: MapTheme | undefined, notifyIfChanged = false): void {
    if (!theme || theme === this.mapTheme) return;
    this.mapTheme = theme;
    this.localObstacles.clear();
    this.cachedObstacles = [];
    this.cachedProps = [];
    this.activeSectorKey = '';
    this.ensureObstaclesAround(this.activeSectorX, this.activeSectorY);
    if (notifyIfChanged) {
      this.callbacks.onToast(
        theme === 'classic' ? 'Mapa da sala: Clássico' : 'Mapa da sala: Cidade',
        '#38BDF8'
      );
    }
  }

  private handleServerMessage(msg: MpServerMessage): void {
    switch (msg.type) {
      case 'welcome':
        this.playerId = msg.playerId;
        this.roomCode = msg.roomCode;
        this.gameOverTriggered = false;
        this.syncMapTheme(msg.mapTheme, this.transportMode === 'p2p-guest');
        this.emitSession();
        break;
      case 'snapshot': {
        this.syncMapTheme(msg.data.mapTheme, false);
        this.latestSnap = msg.data;
        const me = msg.data.players.find((p) => p.id === this.playerId);
        if (me) {
          const sec = worldToSector(me.x, me.y);
          const key = getSectorKey(sec.sx, sec.sy);
          if (key !== this.activeSectorKey) {
            this.activeSectorKey = key;
            this.activeSectorX = sec.sx;
            this.activeSectorY = sec.sy;
            this.ensureObstaclesAround(sec.sx, sec.sy);
          }
          if (this.camX === 0 && this.camY === 0 && Math.hypot(me.x, me.y) > 5) {
            this.camX = me.x;
            this.camY = me.y;
          }
        }

        if (msg.data.gameOver && !this.gameOverTriggered) {
          this.gameOverTriggered = true;
          const stats = msg.data.self.stats;
          const saved = saveHighScores(stats.totalScore, stats.wavesSurvived, stats.survivalSeconds);
          this.isNewRecord = saved.isNewRecord;
          const hud = this.buildHudSnapshot();
          if (hud) this.callbacks.onGameOver(hud);
        } else if (!msg.data.gameOver && this.gameOverTriggered) {
          this.gameOverTriggered = false;
          this.callbacks.onCloseModals();
        }
        break;
      }
      case 'toast':
        this.lastToast = { label: msg.label, color: msg.color, token: this.toastToken++ };
        this.callbacks.onToast(msg.label, msg.color);
        break;
      case 'waveStart':
        this.waveBanner = { wave: msg.wave, token: this.bannerToken++ };
        break;
      case 'sfx':
        this.playSfx(msg.sound, msg.weaponId);
        break;
      case 'error': {
        if (this.latestSnap && !this.gameOverTriggered) {
          const stats = this.latestSnap.self.stats;
          saveHighScores(stats.totalScore, stats.wavesSurvived, stats.survivalSeconds);
        }
        this.failedReported = true;
        this.connected = false;
        this.input.resetMovement();
        this.p2pHost?.close();
        this.p2pHost = null;
        this.p2pGuest?.close();
        this.p2pGuest = null;
        this.emitSession();
        this.callbacks.onError(msg.message);
        break;
      }
    }
  }

  private playSfx(sound: string, weaponId?: WeaponId): void {
    switch (sound) {
      case 'shoot':
        if (weaponId) this.sound.playShoot(weaponId);
        break;
      case 'reload':
        this.sound.playReloadComplete();
        break;
      case 'jump':
        this.sound.playJump();
        break;
      case 'emp':
        this.sound.playEmp();
        break;
      case 'grenadeThrow':
        this.sound.playGrenadeThrow();
        break;
      case 'explosion':
        this.sound.playExplosion();
        break;
      case 'hurt':
        this.sound.playHurt();
        break;
      case 'pickupAmmo':
        this.sound.playPickup(false);
        break;
      case 'pickupHp':
        this.sound.playPickup(true);
        break;
      case 'purchase':
        this.sound.playPurchase();
        break;
      case 'turret':
        this.sound.playTurretPlace();
        break;
      case 'zombieKill':
        this.sound.playZombieDeath();
        break;
      case 'waveStart':
        this.sound.playWaveStart();
        break;
      case 'gameOver':
        this.sound.playGameOver();
        break;
      case 'empty':
        this.sound.playEmptyClick();
        break;
    }
  }

  private ensureObstaclesAround(cx: number, cy: number): void {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const sx = cx + dx;
        const sy = cy + dy;
        const key = getSectorKey(sx, sy);
        if (!this.localObstacles.has(key)) {
          const gen = generateSector(
            sx,
            sy,
            (x, y, kind, amount, sk) => ({
              id: 0,
              x,
              y,
              kind,
              amount,
              sectorKey: sk,
              bobOffset: 0,
              age: 0,
            }),
            this.mapTheme
          );
          this.localObstacles.set(key, gen.sector);
        }
      }
    }
    const list: Obstacle[] = [];
    const propList: SectorProp[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const sec = this.localObstacles.get(getSectorKey(cx + dx, cy + dy));
        if (sec) {
          list.push(...sec.obstacles);
          if (sec.props) propList.push(...sec.props);
        }
      }
    }
    this.cachedObstacles = list;
    this.cachedProps = propList;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    this.intentionalClose = true;
    this.clearConnectTimeout();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.p2pHost) {
      this.p2pHost.close();
      this.p2pHost = null;
    }
    if (this.p2pGuest) {
      this.p2pGuest.close();
      this.p2pGuest = null;
    }
    window.removeEventListener('resize', this.handleResize);
    this.input.detach();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'playing') {
      this.input.resetMovement();
      this.sendRaw({ type: 'input', moveX: 0, moveY: 0, angle: 0, firing: false, justPressedFire: false });
    }
  }

  public setPlatformMode(mode: PlatformMode): void {
    this.platformMode = mode;
    this.input.resetMovement();
  }

  public setVirtualMove(x: number, y: number): void {
    this.input.setVirtualMove(x, y);
  }

  public setVirtualFire(firing: boolean): void {
    this.sound.unlock();
    this.input.setVirtualFire(firing);
  }

  public restartRoom(): void {
    this.sendAction({ kind: 'restartRoom' });
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.sendAction({ kind: 'jump' });
  }

  public triggerEmp(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.sendAction({ kind: 'emp' });
  }

  public triggerGrenade(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    const me = this.latestSnap?.players.find((p) => p.id === this.playerId);
    if (!me) return;
    let targetX = me.x + Math.cos(this.getAimAngle(me)) * 200;
    let targetY = me.y + Math.sin(this.getAimAngle(me)) * 200;
    if (this.platformMode === 'pc') {
      targetX = this.camX - this.width * 0.5 + this.input.state.mouseScreenX;
      targetY = this.camY - this.height * 0.5 + this.input.state.mouseScreenY;
    }
    this.sendAction({ kind: 'grenade', targetX, targetY });
  }

  public triggerTurret(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.sendAction({ kind: 'turret' });
  }

  public triggerMine(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.sendAction({ kind: 'mine' });
  }

  public triggerReload(): void {
    this.sendAction({ kind: 'reload' });
  }

  public selectWeaponById(id: WeaponId): void {
    this.sendAction({ kind: 'selectWeapon', weaponId: id });
  }

  public selectWeaponBySlot(slot: number): void {
    const owned = this.latestSnap?.self.ownedWeapons || [];
    const match = owned.find((w) => WEAPON_DEFS[w.id].slot === slot);
    if (match) this.selectWeaponById(match.id);
  }

  public buyWeapon(weaponId: WeaponId): void {
    this.sendAction({ kind: 'buyWeapon', weaponId });
  }

  public buyWeaponUpgrade(weaponId: WeaponId, stat: WeaponUpgradeStat): void {
    this.sendAction({ kind: 'buyWeaponUpgrade', weaponId, stat });
  }

  public buyAmmoPack(packId: string): void {
    this.sendAction({ kind: 'buyAmmo', packId });
  }

  public buyMedkit(): void {
    this.sendAction({ kind: 'buyMedkit' });
  }

  public buyArmorTier(tier: number): void {
    this.sendAction({ kind: 'buyArmorTier', tier });
  }

  public repairArmor(): void {
    this.sendAction({ kind: 'repairArmor' });
  }

  public buyGrenades(): void {
    this.sendAction({ kind: 'buyGrenades' });
  }

  public buyTurret(): void {
    this.sendAction({ kind: 'buyTurret' });
  }

  public buyMinePack(): void {
    this.sendAction({ kind: 'buyMinePack' });
  }

  public buyHenchman(): void {
    this.sendAction({ kind: 'buyHenchman' });
  }

  public upgradeHenchman(stat: HenchmanUpgradeStat): void {
    this.sendAction({ kind: 'upgradeHenchman', stat });
  }

  public healHenchmen(): void {
    this.sendAction({ kind: 'healHenchmen' });
  }

  public upgradeJump(): void {
    this.sendAction({ kind: 'upgradeJump' });
  }

  public upgradeEmp(): void {
    this.sendAction({ kind: 'upgradeEmp' });
  }

  private getAimAngle(me: MpRemotePlayer): number {
    if (this.platformMode === 'pc') {
      const worldMouseX = this.camX - this.width * 0.5 + this.input.state.mouseScreenX;
      const worldMouseY = this.camY - this.height * 0.5 + this.input.state.mouseScreenY;
      return Math.atan2(worldMouseY - me.y, worldMouseX - me.x);
    }
    if (!isInsidePrisonSafezone(me.x, me.y, this.mapTheme, -2)) {
      const zombies = this.latestSnap?.zombies || [];
      let best: { x: number; y: number } | null = null;
      let bestD = 470;
      for (const z of zombies) {
        const d = Math.hypot(z.x - me.x, z.y - me.y);
        if (d < bestD) {
          bestD = d;
          best = z;
        }
      }
      if (best) return Math.atan2(best.y - me.y, best.x - me.x);
    }
    const mv = this.input.getNormalizedMove();
    if (Math.hypot(mv.x, mv.y) > 0.1) return Math.atan2(mv.y, mv.x);
    return me.angle;
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.elapsed += dt;

    if (this.input.state.justPressedFire) {
      this.pendingJustPressed = true;
      this.input.state.justPressedFire = false;
    }

    this.inputAccum += dt;
    if (this.inputAccum >= 0.05 && this.latestSnap && this.phase === 'playing') {
      this.inputAccum = 0;
      const me = this.latestSnap.players.find((p) => p.id === this.playerId);
      if (me) {
        const mv = this.input.getNormalizedMove();
        const angle = this.getAimAngle(me);
        const firing = this.input.state.firing;
        this.sendRaw({
          type: 'input',
          moveX: mv.x,
          moveY: mv.y,
          angle,
          firing,
          justPressedFire: this.pendingJustPressed || (firing && !this.lastSentFire),
        });
        this.lastSentFire = firing;
        this.pendingJustPressed = false;
      }
    }

    this.smoothEntities(dt);
    this.render();

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      const hud = this.buildHudSnapshot();
      if (hud) this.callbacks.onHudUpdate(hud);
      this.emitSession();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private smoothEntities(dt: number): void {
    const snap = this.latestSnap;
    if (!snap) return;
    const f = 1 - Math.exp(-15 * dt);

    for (const p of snap.players) {
      const cur = this.interpPlayers.get(p.id);
      if (!cur || Math.hypot(p.x - cur.x, p.y - cur.y) > 220) {
        this.interpPlayers.set(p.id, { x: p.x, y: p.y, angle: p.angle });
      } else {
        cur.x += (p.x - cur.x) * f;
        cur.y += (p.y - cur.y) * f;
        cur.angle = this.lerpAngle(cur.angle, p.angle, f);
      }
    }
    const me = this.interpPlayers.get(this.playerId || '');
    if (me) {
      const cf = 1 - Math.exp(-10 * dt);
      this.camX += (me.x - this.camX) * cf;
      this.camY += (me.y - this.camY) * cf;
    }

    const activeZ = new Set<number>();
    for (const z of snap.zombies) {
      activeZ.add(z.id);
      const cur = this.interpZombies.get(z.id);
      if (!cur || Math.hypot(z.x - cur.x, z.y - cur.y) > 180) {
        this.interpZombies.set(z.id, { x: z.x, y: z.y, angle: z.angle });
      } else {
        cur.x += (z.x - cur.x) * f;
        cur.y += (z.y - cur.y) * f;
        cur.angle = this.lerpAngle(cur.angle, z.angle, f);
      }
    }
    for (const id of this.interpZombies.keys()) {
      if (!activeZ.has(id)) this.interpZombies.delete(id);
    }

    const activeH = new Set<number>();
    for (const h of snap.henchmen) {
      activeH.add(h.id);
      const cur = this.interpHenchmen.get(h.id);
      if (!cur || Math.hypot(h.x - cur.x, h.y - cur.y) > 180) {
        this.interpHenchmen.set(h.id, { x: h.x, y: h.y, angle: h.angle });
      } else {
        cur.x += (h.x - cur.x) * f;
        cur.y += (h.y - cur.y) * f;
        cur.angle = this.lerpAngle(cur.angle, h.angle, f);
      }
    }
    for (const id of this.interpHenchmen.keys()) {
      if (!activeH.has(id)) this.interpHenchmen.delete(id);
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  private render(): void {
    const snap = this.latestSnap;
    if (!snap) {
      this.ctx.fillStyle = '#04060E';
      this.ctx.fillRect(0, 0, this.width, this.height);
      return;
    }

    const meRaw = snap.players.find((p) => p.id === this.playerId) || snap.players[0];
    if (!meRaw) return;
    const mePos = this.interpPlayers.get(meRaw.id) || { x: meRaw.x, y: meRaw.y, angle: meRaw.angle };
    const localAngle = this.platformMode === 'pc' && this.phase === 'playing' ? this.getAimAngle(meRaw) : mePos.angle;

    const selfState = snap.self;
    const playerRender: PlayerState = {
      x: mePos.x,
      y: mePos.y,
      vx: 0,
      vy: 0,
      angle: localAngle,
      radius: PLAYER_RADIUS,
      baseSpeed: PLAYER_SPEED,
      hp: meRaw.hp,
      maxHp: meRaw.maxHp,
      armor: meRaw.armor,
      maxArmor: meRaw.maxArmor,
      armorTier: meRaw.armorTier,
      money: selfState.money,
      score: selfState.score,
      kills: selfState.kills,
      grenades: selfState.grenades,
      maxGrenades: selfState.maxGrenades,
      turrets: selfState.turrets,
      maxTurrets: selfState.maxTurrets,
      mines: selfState.mines,
      maxMines: selfState.maxMines,
      jumpLevel: selfState.jumpLevel,
      jumpCooldown: selfState.jumpCooldown,
      jumpMaxCooldown: selfState.jumpMaxCooldown,
      dashTimeLeft: meRaw.dashTimeLeft,
      dashDirX: meRaw.dashDirX,
      dashDirY: meRaw.dashDirY,
      empLevel: selfState.empLevel,
      empCooldown: selfState.empCooldown,
      empMaxCooldown: selfState.empMaxCooldown,
      comboCount: selfState.comboCount,
      comboMultiplier: selfState.comboMultiplier,
      comboTimer: selfState.comboTimer,
      comboMaxTimer: selfState.comboMaxTimer,
      ownedWeapons: selfState.ownedWeapons,
      activeWeaponIndex: selfState.activeWeaponIndex,
      fireCooldown: 0,
      reloadTimeLeft: selfState.reloadTimeLeft,
      reloadDuration: selfState.reloadDuration,
      hurtFlash: meRaw.hurtFlash,
      muzzleFlash: meRaw.muzzleFlash,
      invulnTime: 0,
    };

    const remotePlayers: MpRemotePlayer[] = snap.players
      .filter((p) => p.id !== meRaw.id)
      .map((p) => {
        const pos = this.interpPlayers.get(p.id);
        return pos ? { ...p, x: pos.x, y: pos.y, angle: pos.angle } : p;
      });

    const zombies: Zombie[] = snap.zombies.map((z) => {
      const pos = this.interpZombies.get(z.id);
      return {
        ...z,
        x: pos ? pos.x : z.x,
        y: pos ? pos.y : z.y,
        angle: pos ? pos.angle : z.angle,
        speed: 0,
        damage: 0,
        attackCooldown: 0,
        kbX: 0,
        kbY: 0,
        scoreReward: 0,
        moneyReward: 0,
        toxicOnDeath: false,
        bossName: z.bossName,
        bossChargeTimer: z.bossCharging ? 0.5 : 0,
      };
    });

    const henchmen: Henchman[] = snap.henchmen.map((h) => {
      const pos = this.interpHenchmen.get(h.id);
      return {
        id: h.id,
        slotIndex: h.slotIndex,
        x: pos ? pos.x : h.x,
        y: pos ? pos.y : h.y,
        angle: pos ? pos.angle : h.angle,
        radius: h.radius,
        hp: h.hp,
        maxHp: h.maxHp,
        fireCooldown: 0,
        hitFlash: h.hitFlash,
        muzzleFlash: h.muzzleFlash,
        walkPhase: h.walkPhase,
      };
    });

    const turrets: Turret[] = snap.turrets.map((t) => ({
      id: t.id,
      x: t.x,
      y: t.y,
      angle: t.angle,
      radius: t.radius,
      range: t.range,
      damage: 0,
      fireRateSec: 0,
      fireCooldown: 0,
      life: t.life,
      maxLife: t.maxLife,
      muzzleFlash: t.muzzleFlash,
    }));

    const mines = snap.mines.map((m) => ({
      id: m.id,
      x: m.x,
      y: m.y,
      radius: m.radius,
      triggerRadius: m.triggerRadius,
      blastRadius: 0,
      damage: 0,
      armTimer: m.armTimer,
      age: m.age,
    }));

    const loot: LootItem[] = snap.loot.map((l) => ({
      ...l,
      age: 0,
    }));

    const projectiles: Projectile[] = snap.projectiles.map((pr) => ({
      id: pr.id,
      x: pr.x,
      y: pr.y,
      prevX: pr.prevX,
      prevY: pr.prevY,
      vx: 0,
      vy: 0,
      damage: 0,
      life: 1,
      maxLife: 1,
      color: pr.color,
      width: pr.width,
      weaponId: 'pistol',
      shotGroupId: -1,
    }));

    const sectorKinds = new Map<string, SectorKind>();
    for (const [k, v] of Object.entries(snap.sectorKinds)) {
      sectorKinds.set(k, v);
    }

    this.renderer.render(this.ctx, this.width, this.height, {
      player: playerRender,
      localPlayerName: meRaw.downed ? `${meRaw.name} (CAIU)` : meRaw.name,
      localSkinId: this.localSkinId,
      remotePlayers,
      obstacles: this.cachedObstacles,
      barrels: snap.barrels,
      props: this.cachedProps,
      turrets,
      mines,
      henchmen,
      airdrop: snap.airdrop,
      zombies,
      loot,
      projectiles,
      grenades: snap.grenades.map((g) => ({
        ...g,
        startX: g.x,
        startY: g.y,
        damage: 0,
      })),
      explosions: snap.explosions,
      empPulses: snap.empPulses,
      toxicClouds: snap.toxicClouds.map((c) => ({ ...c, tickCooldown: 0 })),
      particles: [],
      sectorKinds,
      waveRemaining: snap.waveRemaining,
      cameraX: this.camX,
      cameraY: this.camY,
      time: this.elapsed,
      showLaser: this.phase === 'playing' && !meRaw.downed,
      mapTheme: this.mapTheme,
    });
  }

  private buildHudSnapshot(): HudSnapshot | null {
    const snap = this.latestSnap;
    if (!snap) return null;
    const meRaw = snap.players.find((p) => p.id === this.playerId) || snap.players[0];
    if (!meRaw) return null;
    const s = snap.self;
    const activeW = s.ownedWeapons[s.activeWeaponIndex] || s.ownedWeapons[0];
    const activeDef = WEAPON_DEFS[activeW.id];
    const threat = getThreatLevelForScore(Math.max(...snap.players.map((p) => p.score), 0));
    const myHenchmen = snap.henchmen
      .filter((h) => h.ownerId === meRaw.id)
      .sort((a, b) => a.slotIndex - b.slotIndex);

    return {
      wave: snap.wave,
      botsAlive: snap.zombies.length,
      waveTotal: snap.waveTotal,
      waveRemaining: snap.waveRemaining,
      kills: s.kills,
      sectorX: this.activeSectorX,
      sectorY: this.activeSectorY,
      sectorKind: snap.sectorKinds[this.activeSectorKey] || 'normal',
      threatLevel: threat.level,
      threatMaxLevel: 8,
      threatName: threat.archetype.name,
      threatProgressPct: threat.progressPct,
      pointsToNextThreat: threat.pointsToNext,
      money: s.money,
      score: s.score,
      comboCount: s.comboCount,
      comboMultiplier: s.comboMultiplier,
      comboTimer: s.comboTimer,
      comboMaxTimer: s.comboMaxTimer,
      hp: meRaw.hp,
      maxHp: meRaw.maxHp,
      armor: meRaw.armor,
      maxArmor: meRaw.maxArmor,
      armorTier: meRaw.armorTier,
      jumpLevel: s.jumpLevel,
      jumpCooldown: s.jumpCooldown,
      jumpMaxCooldown: s.jumpMaxCooldown || JUMP_COOLDOWNS[0],
      empLevel: s.empLevel,
      empCooldown: s.empCooldown,
      empMaxCooldown: s.empMaxCooldown || EMP_COOLDOWNS[0],
      grenades: s.grenades,
      maxGrenades: s.maxGrenades,
      turrets: s.turrets,
      maxTurrets: s.maxTurrets,
      mines: s.mines,
      maxMines: s.maxMines,
      henchmen: {
        count: myHenchmen.length,
        maxCount: MAX_HENCHMEN,
        damageLevel: s.henchmanDamageLv,
        fireRateLevel: s.henchmanFireRateLv,
        hpLevel: s.henchmanHpLv,
        rangeLevel: s.henchmanRangeLv,
        damagedCount: myHenchmen.filter((h) => h.hp < h.maxHp).length,
        members: myHenchmen.map((h) => ({
          slotIndex: h.slotIndex,
          hp: h.hp,
          maxHp: h.maxHp,
        })),
      },
      activeAirdrop: snap.airdrop
        ? {
            x: snap.airdrop.x,
            y: snap.airdrop.y,
            falling: snap.airdrop.fallTimer > 0,
            timeLeft: Math.ceil(snap.airdrop.life),
          }
        : null,
      activeBoss: (() => {
        const b = snap.zombies.find((z) => z.isBoss);
        if (!b) return null;
        return {
          name: b.bossName ?? 'CHEFE',
          hp: Math.max(0, Math.ceil(b.hp)),
          maxHp: b.maxHp,
          level: b.level,
          charging: Boolean(b.bossCharging),
        };
      })(),
      activeWeapon: {
        id: activeDef.id,
        name: activeDef.name,
        fireMode: activeDef.fireMode,
        ammoType: activeDef.ammoType,
        magCurrent: activeW.magCurrent,
        magSize: getUpgradedMagSize(activeW.id, activeW.magLevel),
        reserveAmmo: activeW.reserveAmmo,
        reloading: s.reloadTimeLeft > 0,
        reloadProgress: s.reloadDuration > 0 ? Math.max(0, 1 - s.reloadTimeLeft / s.reloadDuration) : 0,
      },
      slots: s.ownedWeapons.map((w, idx) => {
        const d = WEAPON_DEFS[w.id];
        return {
          id: d.id,
          slot: d.slot,
          name: d.name,
          shortName: d.shortName,
          ammoType: d.ammoType,
          magCurrent: w.magCurrent,
          magSize: getUpgradedMagSize(w.id, w.magLevel),
          reserveAmmo: w.reserveAmmo,
          damageLevel: w.damageLevel,
          fireRateLevel: w.fireRateLevel,
          magLevel: w.magLevel,
          reloadLevel: w.reloadLevel,
          active: idx === s.activeWeaponIndex,
        };
      }),
      waveBanner: this.waveBanner,
      pickupToast: this.lastToast,
      hurtToken: s.hurtToken,
      nearVendor: isNearPrisonVendor(meRaw.x, meRaw.y, this.mapTheme),
      stats: { ...s.stats },
      isNewRecord: this.isNewRecord,
    };
  }

  private emitSession(): void {
    const snap = this.latestSnap;
    const me = snap?.players.find((p) => p.id === this.playerId);
    this.callbacks.onSessionUpdate({
      playerName: this.playerName,
      roomCode: snap?.roomCode || this.roomCode,
      connected: this.connected,
      reconnecting: this.reconnecting,
      playerId: this.playerId,
      members: snap
        ? snap.players
            .slice()
            .sort((a, b) => b.score - a.score)
            .map((p) => ({
              id: p.id,
              name: p.name,
              color: p.color,
              hp: p.hp,
              maxHp: p.maxHp,
              kills: p.kills,
              score: p.score,
              downed: p.downed,
              respawnTimer: p.respawnTimer,
              isSelf: p.id === this.playerId,
            }))
        : [],
      selfDowned: Boolean(me?.downed),
      selfRespawnTimer: me?.respawnTimer ?? 0,
      selfReviveProgress: me?.reviveProgress ?? 0,
      hasSnapshot: Boolean(snap),
      transport: this.transportMode,
    });
  }
}
