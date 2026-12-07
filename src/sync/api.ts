import type { Change } from './changes';

// Adres API. Domyślnie ten sam serwer co aplikacja (./api). VITE_API_URL=off wyłącza synchronizację (np. w podglądzie).
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? './api';
export const syncAvailable = BASE !== 'off';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(method: 'GET' | 'POST', path: string, token?: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE.replace(/\/$/, '')}/${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Auth-Token': token } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Brak połączenia z serwerem.');
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // np. strona błędu hostingu zamiast JSON
  }
  if (!res.ok) {
    const msg = (json as { error?: string } | null)?.error ?? `Błąd serwera (${res.status}).`;
    throw new ApiError(res.status, msg);
  }
  return json as T;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export type Role = 'admin' | 'user';
export interface PublicUser {
  email: string;
  plan: string;
  role?: Role;
}

export interface AdminUser {
  id: number;
  email: string;
  role: Role;
  plan: string;
  created_at: string;
  last_seen: string | null;
  records: number;
}

export type FeedbackKind = 'idea' | 'bug' | 'other';
export type FeedbackStatus = 'new' | 'seen' | 'planned' | 'done' | 'declined';
export interface FeedbackItem {
  id: number;
  kind: FeedbackKind;
  message: string;
  status: FeedbackStatus;
  reply: string | null;
  created_at: string;
  updated_at: string;
  page?: string | null;
  email?: string | null;
}

export interface SyncResult {
  cursor: number;
  more: boolean;
  changes: Change[];
}

export const api = {
  login: (email: string, password: string) => call<AuthResult>('POST', 'login', undefined, { email, password }),
  register: (email: string, password: string, invite: string) =>
    call<AuthResult>('POST', 'register', undefined, { email, password, invite }),
  logout: (token: string) => call<{ ok: true }>('POST', 'logout', token),
  sync: (token: string, cursor: number, changes: Change[]) =>
    call<SyncResult>('POST', 'sync', token, { cursor, changes }),
  me: (token: string) => call<{ user: PublicUser; inbox_new?: number }>('GET', 'me', token),
  adminUsers: (token: string) => call<{ users: AdminUser[] }>('GET', 'admin/users', token),
  sendFeedback: (token: string | undefined, kind: FeedbackKind, message: string, page: string) =>
    call<{ ok: true; id: number }>('POST', 'feedback', token, { kind, message, page }),
  myFeedback: (token: string) => call<{ items: FeedbackItem[] }>('GET', 'feedback', token),
  adminFeedback: (token: string) => call<{ items: FeedbackItem[] }>('GET', 'admin/feedback', token),
  setFeedback: (token: string, id: number, status: FeedbackStatus, reply?: string) =>
    call<{ ok: true }>('POST', 'admin/feedback', token, reply === undefined ? { id, status } : { id, status, reply }),
  setRole: (token: string, userId: number, role: Role) => call<{ ok: true; self: boolean }>('POST', 'admin/role', token, { user_id: userId, role }),
  deleteAccount: (token: string, password: string) =>
    call<{ ok: true }>('POST', 'account/delete', token, { password }),
};
