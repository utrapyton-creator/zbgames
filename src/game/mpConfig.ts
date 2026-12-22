import type { MpRoomSummary } from './mpTypes';

function getConfiguredBaseUrl(): URL | null {
  const raw = (import.meta.env.VITE_MP_SERVER_URL as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'wss:' ||
      parsed.protocol === 'ws:'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function hasCustomMpServer(): boolean {
  return getConfiguredBaseUrl() !== null;
}

export function isVercelHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.toLowerCase().endsWith('.vercel.app');
}

export function getMpHttpBaseUrl(): string {
  const configured = getConfiguredBaseUrl();
  if (!configured) {
    return '';
  }
  const proto =
    configured.protocol === 'wss:' || configured.protocol === 'https:' ? 'https:' : 'http:';
  return `${proto}//${configured.host}`;
}

export function getMpWebSocketUrl(): string {
  const configured = getConfiguredBaseUrl();
  if (configured) {
    const proto =
      configured.protocol === 'wss:' || configured.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${configured.host}/ws`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function getMpUnavailableMessage(): string {
  if (isVercelHost() && !hasCustomMpServer()) {
    return 'A Vercel não executa servidor WebSocket em tempo real. Para jogar online na Vercel, hospede o servidor (ex.: Render, Railway ou Fly.io) e configure VITE_MP_SERVER_URL nas variáveis da Vercel.';
  }
  if (hasCustomMpServer()) {
    return 'Não foi possível conectar ao servidor multiplayer configurado (VITE_MP_SERVER_URL). Verifique se ele está online e aceitando este domínio em ALLOWED_ORIGINS.';
  }
  return 'Não foi possível conectar ao servidor multiplayer. Verifique se o servidor Node está ativo ou jogue no modo Single Player.';
}

export async function fetchActiveRooms(): Promise<{
  rooms: MpRoomSummary[];
  serverUnavailable: boolean;
}> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  try {
    const url = `${getMpHttpBaseUrl()}/api/rooms`;
    const res = await fetch(url, { signal: controller.signal });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return { rooms: [], serverUnavailable: true };
    }
    const json = (await res.json()) as { rooms?: MpRoomSummary[] };
    if (!Array.isArray(json.rooms)) {
      return { rooms: [], serverUnavailable: true };
    }
    return { rooms: json.rooms, serverUnavailable: false };
  } catch {
    return { rooms: [], serverUnavailable: true };
  } finally {
    window.clearTimeout(timeout);
  }
}
