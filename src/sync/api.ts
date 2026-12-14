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

/** Zbiorcze statystyki dla admina – tylko liczby, bez treści. */
export interface AdminStats {
  totals: { accounts: number; active7: number; active30: number };
  /** Klucz to moduł (tasks, habits, dates…): konta z wpisami, liczba wpisów, konta z zapisem w 30 dni. */
  modules: Record<string, { users: number; records: number; active30: number }>;
  enabled: Record<string, number>;
}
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

export interface SharedMember {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'member';
  you: boolean;
}
/** Wspólna lista (sklep), do której należy zalogowana osoba. */
export interface SharedList {
  id: string;
  role: 'owner' | 'member';
  members: SharedMember[];
}

export interface SyncResult {
  cursor: number;
  more: boolean;
  changes: Change[];
  /** Kursory wspólnych list (starsza wersja serwera ich nie zwraca). */
  listCursors?: Record<string, number>;
  lists?: SharedList[];
}

export const api = {
  login: (email: string, password: string) => call<AuthResult>('POST', 'login', undefined, { email, password }),
  register: (email: string, password: string, invite: string, listInvite?: string) =>
    call<AuthResult>('POST', 'register', undefined, { email, password, invite, listInvite }),
  logout: (token: string) => call<{ ok: true }>('POST', 'logout', token),
  sync: (token: string, cursor: number, changes: Change[], lists: Record<string, number> = {}) =>
    call<SyncResult>('POST', 'sync', token, { cursor, changes, lists }),
  shareList: (token: string, list: string) => call<{ token: string; days: number }>('POST', 'lists/share', token, { list }),
  inviteInfo: (token: string, invite: string) => call<{ list: string; name: string; owner: string }>('POST', 'lists/info', token, { token: invite }),
  joinList: (token: string, invite: string) => call<{ list: string }>('POST', 'lists/join', token, { token: invite }),
  leaveList: (token: string, list: string) => call<{ ok: true }>('POST', 'lists/leave', token, { list }),
  removeMember: (token: string, list: string, user: number) => call<{ ok: true }>('POST', 'lists/remove', token, { list, user }),
  unshareList: (token: string, list: string) => call<{ ok: true }>('POST', 'lists/unshare', token, { list }),
  me: (token: string) => call<{ user: PublicUser; inbox_new?: number }>('GET', 'me', token),
  adminUsers: (token: string) => call<{ users: AdminUser[] }>('GET', 'admin/users', token),
  sendFeedback: (token: string | undefined, kind: FeedbackKind, message: string, page: string) =>
    call<{ ok: true; id: number }>('POST', 'feedback', token, { kind, message, page }),
  myFeedback: (token: string) => call<{ items: FeedbackItem[] }>('GET', 'feedback', token),
  adminStats: (token: string) => call<AdminStats>('GET', 'admin/stats', token),
  adminFeedback: (token: string) => call<{ items: FeedbackItem[] }>('GET', 'admin/feedback', token),
  setFeedback: (token: string, id: number, status: FeedbackStatus, reply?: string) =>
    call<{ ok: true }>('POST', 'admin/feedback', token, reply === undefined ? { id, status } : { id, status, reply }),
  adminCreateUser: (token: string, email: string, password: string) =>
    call<{ user: { id: number; email: string } }>('POST', 'admin/users/create', token, { email, password }),
  adminDeleteUser: (token: string, userId: number, email: string) => call<{ ok: true }>('POST', 'admin/users/delete', token, { user_id: userId, email }),
  setRole: (token: string, userId: number, role: Role) => call<{ ok: true; self: boolean }>('POST', 'admin/role', token, { user_id: userId, role }),
  deleteAccount: (token: string, password: string) =>
    call<{ ok: true }>('POST', 'account/delete', token, { password }),
};
