import type { Project } from '../types/project';
import type { Client, Deal } from '../types/client';

const SYNC_TOKEN_KEY = 'antigravity_sync_token_v1';
const SYNC_LAST_AT_KEY = 'antigravity_sync_last_at_v1';

export interface SyncPayload {
  projects: Project[];
  clients: Client[];
  deals: Deal[];
  updatedAt?: string | null;
}

export const getSyncToken = (): string => {
  try {
    return localStorage.getItem(SYNC_TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const setSyncToken = (token: string): void => {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(SYNC_TOKEN_KEY, trimmed);
    } else {
      localStorage.removeItem(SYNC_TOKEN_KEY);
    }
  } catch {}
};

export const getLastSyncAt = (): string | null => {
  try {
    return localStorage.getItem(SYNC_LAST_AT_KEY);
  } catch {
    return null;
  }
};

const setLastSyncAt = (iso: string): void => {
  try {
    localStorage.setItem(SYNC_LAST_AT_KEY, iso);
  } catch {}
};

function buildHeaders(token: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

export async function testSyncConnection(token: string): Promise<{ ok: boolean; message: string; counts?: { projects: number; clients: number; deals: number } }> {
  try {
    const healthRes = await fetch('/api/health');
    if (!healthRes.ok) {
      return { ok: false, message: `Сервер недоступен (${healthRes.status})` };
    }
    const res = await fetch('/api/sync', { headers: buildHeaders(token) });
    if (res.status === 401) {
      return { ok: false, message: 'Неверный Bearer-токен (401 Unauthorized)' };
    }
    if (!res.ok) {
      return { ok: false, message: `Ошибка API: ${res.status}` };
    }
    const data = (await res.json()) as SyncPayload;
    return {
      ok: true,
      message: `Подключено! На сервере: ${data.projects.length} проектов, ${data.clients.length} клиентов, ${data.deals.length} сделок.`,
      counts: {
        projects: data.projects.length,
        clients: data.clients.length,
        deals: data.deals.length
      }
    };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Ошибка сети' };
  }
}

export async function pullSyncData(token: string): Promise<SyncPayload> {
  const res = await fetch('/api/sync', {
    method: 'GET',
    headers: buildHeaders(token)
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Ошибка загрузки (${res.status})`);
  }
  const data = (await res.json()) as SyncPayload;
  if (data.updatedAt) {
    setLastSyncAt(data.updatedAt);
  }
  return data;
}

export async function pushSyncData(
  token: string,
  payload: { projects: Project[]; clients: Client[]; deals: Deal[] }
): Promise<{ updatedAt: string }> {
  const res = await fetch('/api/sync', {
    method: 'PUT',
    headers: buildHeaders(token),
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Ошибка отправки (${res.status})`);
  }
  const data = (await res.json()) as { updatedAt: string };
  if (data.updatedAt) {
    setLastSyncAt(data.updatedAt);
  }
  return data;
}
