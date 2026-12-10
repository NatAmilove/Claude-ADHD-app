import { BackBar } from '../components/BackBar';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type AdminUser, type FeedbackItem, type FeedbackKind, type FeedbackStatus, type Role } from '../sync/api';
import { FEEDBACK_KINDS, FEEDBACK_STATUS, fmtDate } from './FeedbackScreen';
import { useSync } from '../sync/SyncContext';
import { useToast } from '../components/Toast';

const fmt = (s: string | null) =>
  s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Panel admina: lista kont i nadawanie uprawnień administratora. Dane pochodzą z serwera, nie z urządzenia. */
function UsersTab() {
  const sync = useSync();
  const toast = useToast();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState<{ id: number; role: Role } | null>(null);
  const token = sync.session?.token ?? null;

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setUsers((await api.adminUsers(token)).users);
      setError(undefined);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Nie udało się pobrać listy.');
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = async (u: AdminUser, role: Role) => {
    if (!token) return;
    try {
      await api.setRole(token, u.id, role);
      setConfirm(null);
      toast({ text: role === 'admin' ? `${u.email} ma teraz uprawnienia administratora.` : `${u.email} nie jest już administratorem.` });
      await load();
      if (u.email === sync.session?.email && role === 'user') window.location.reload();
    } catch (e) {
      setConfirm(null);
      toast({ text: e instanceof ApiError ? e.message : 'Nie udało się zmienić uprawnień.' });
    }
  };

  const admins = (users ?? []).filter((u) => u.role === 'admin').length;

  return (
    <>
      <p className="muted">Tu widzisz konta w aplikacji i możesz nadać komuś uprawnienia administratora. Treści użytkowników (zadania, notatki) nie są tu pokazywane.</p>

      {error && <p className="note">{error}</p>}
      {users === null && !error && <p className="muted">Wczytuję…</p>}

      {users && (
        <>
          <section className="stat-tiles" aria-label="Podsumowanie">
            <div className="stat-tile">
              <span className="stat-num">{users.length}</span>
              <span className="stat-label">kont</span>
            </div>
            <div className="stat-tile">
              <span className="stat-num">{admins}</span>
              <span className="stat-label">administratorów</span>
            </div>
            <div className="stat-tile">
              <span className="stat-num">{users.filter((u) => u.last_seen && Date.now() - new Date(u.last_seen.replace(' ', 'T') + 'Z').getTime() < 7 * 864e5).length}</span>
              <span className="stat-label">aktywnych w 7 dni</span>
            </div>
          </section>

          <div className="widget">
            <div className="widget-head">
              <h2>Konta</h2>
              <button className="link-like small" onClick={() => void load()}>
                Odśwież
              </button>
            </div>
            <div className="admin-table" role="table" aria-label="Konta">
              <div className="admin-row head" role="row">
                <span role="columnheader">E-mail</span>
                <span role="columnheader">Rola</span>
                <span role="columnheader">Założone</span>
                <span role="columnheader">Ostatnio</span>
                <span role="columnheader">Wpisów</span>
                <span role="columnheader">
                  <span className="sr-only">Akcje</span>
                </span>
              </div>
              {users.map((u) => {
                const self = u.email === sync.session?.email;
                const target: Role = u.role === 'admin' ? 'user' : 'admin';
                return (
                  <div key={u.id} className="admin-row" role="row">
                    <span role="cell" className="admin-email">
                      {u.email}
                      {self && <span className="pill">to Ty</span>}
                    </span>
                    <span role="cell">
                      <span className={`pill${u.role === 'admin' ? ' accent' : ''}`}>{u.role === 'admin' ? 'admin' : 'użytkownik'}</span>
                    </span>
                    <span role="cell" className="muted small" data-label="założone">
                      {fmt(u.created_at)}
                    </span>
                    <span role="cell" className="muted small" data-label="ostatnio">
                      {fmt(u.last_seen)}
                    </span>
                    <span role="cell" className="muted small" data-label="wpisów">
                      {u.records}
                    </span>
                    <span role="cell" className="admin-actions">
                      {confirm?.id === u.id ? (
                        <>
                          <button className="btn soft small" onClick={() => void change(u, confirm.role)}>
                            {confirm.role === 'admin' ? 'Tak, nadaj' : 'Tak, odbierz'}
                          </button>
                          <button className="btn ghost small" onClick={() => setConfirm(null)}>
                            Anuluj
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn ghost small"
                          disabled={u.role === 'admin' && admins <= 1}
                          title={u.role === 'admin' && admins <= 1 ? 'Musi zostać co najmniej jeden administrator.' : undefined}
                          onClick={() => setConfirm({ id: u.id, role: target })}
                        >
                          {target === 'admin' ? 'Nadaj admina' : 'Odbierz admina'}
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** Panel admina: skrzynka zgłoszeń i użytkownicy. */
export function AdminScreen() {
  const sync = useSync();
  const [tab, setTab] = useState<'inbox' | 'users'>('inbox');
  if (!sync.isAdmin) {
    return (
      <main className="screen">
        <BackBar />
        <p className="empty">Ta część jest tylko dla administratorów.</p>
      </main>
    );
  }
  return (
    <main className="screen wide">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Panel admina</p>
        <h1>{tab === 'inbox' ? 'Skrzynka zgłoszeń' : 'Użytkownicy'}</h1>
      </header>
      <div className="chips" role="tablist">
        <button role="tab" aria-selected={tab === 'inbox'} className={`chip${tab === 'inbox' ? ' selected' : ''}`} onClick={() => setTab('inbox')}>
          Skrzynka{sync.inboxNew > 0 ? ` · ${sync.inboxNew}` : ''}
        </button>
        <button role="tab" aria-selected={tab === 'users'} className={`chip${tab === 'users' ? ' selected' : ''}`} onClick={() => setTab('users')}>
          Użytkownicy
        </button>
      </div>
      {tab === 'inbox' ? <InboxTab /> : <UsersTab />}
    </main>
  );
}

const OPEN: FeedbackStatus[] = ['new', 'seen', 'planned'];

function InboxTab() {
  const sync = useSync();
  const token = sync.session?.token ?? null;
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState<'open' | 'all' | FeedbackKind>('open');
  const [openId, setOpenId] = useState<number | null>(null);
  const { refreshMe } = sync;

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setItems((await api.adminFeedback(token)).items);
      setError(undefined);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Nie udało się pobrać zgłoszeń.');
    }
  }, [token]);
  useEffect(() => {
    void load();
  }, [load]);

  const save = async (f: FeedbackItem, status: FeedbackStatus, reply?: string) => {
    if (!token) return;
    try {
      await api.setFeedback(token, f.id, status, reply);
      setItems((list) => list?.map((x) => (x.id === f.id ? { ...x, status, reply: reply === undefined ? x.reply : reply || null } : x)) ?? null);
      refreshMe();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Nie udało się zapisać.');
    }
  };

  const toggle = (f: FeedbackItem) => {
    const next = openId === f.id ? null : f.id;
    setOpenId(next);
    if (next !== null && f.status === 'new') void save(f, 'seen');
  };

  const shown = (items ?? []).filter((f) => (filter === 'open' ? OPEN.includes(f.status) : filter === 'all' ? true : f.kind === filter));

  return (
    <>
      <p className="muted">Zgłoszenia z „Zgłoś uwagę”. Otwarcie zgłoszenia oznacza je jako przeczytane. Odpowiedź zobaczy osoba, która je wysłała (jeśli wysłano je po zalogowaniu).</p>
      <div className="chips scroll" role="radiogroup" aria-label="Filtr">
        {(
          [
            ['open', 'Do zajęcia się'],
            ['all', 'Wszystkie'],
            ...FEEDBACK_KINDS.map((k) => [k.id, `${k.emoji} ${k.label}`]),
          ] as [typeof filter, string][]
        ).map(([id, label]) => (
          <button key={id} role="radio" aria-checked={filter === id} className={`chip${filter === id ? ' selected' : ''}`} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
      </div>
      {error && <p className="note">{error}</p>}
      {items === null && !error && <p className="muted">Wczytuję…</p>}
      {items && shown.length === 0 && <p className="empty">{filter === 'open' ? 'Wszystko obsłużone. Spokojnie.' : 'Brak zgłoszeń.'}</p>}
      <div className="list">
        {shown.map((f) => (
          <FeedbackCard key={f.id} f={f} open={openId === f.id} onToggle={() => toggle(f)} onSave={(st, r) => void save(f, st, r)} />
        ))}
      </div>
    </>
  );
}

function FeedbackCard({ f, open, onToggle, onSave }: { f: FeedbackItem; open: boolean; onToggle: () => void; onSave: (s: FeedbackStatus, reply?: string) => void }) {
  const [reply, setReply] = useState(f.reply ?? '');
  const kind = FEEDBACK_KINDS.find((k) => k.id === f.kind);
  return (
    <div className={`card feedback-item${f.status === 'new' ? ' unread' : ''}`}>
      <button className="as-button feedback-head" onClick={onToggle} aria-expanded={open}>
        <span className="row between">
          <span className="small">
            {kind?.emoji} <strong>{kind?.label}</strong> <span className="muted">· #{f.id} · {fmtDate(f.created_at)}</span>
          </span>
          <span className={`pill${f.status === 'new' ? ' accent' : ''}`}>{FEEDBACK_STATUS[f.status]}</span>
        </span>
        <span className={`feedback-msg pre-line${open ? '' : ' clamp'}`}>{f.message}</span>
        <span className="muted small">
          {f.email ?? 'anonimowo'}
          {f.page ? ` · ${f.page}` : ''}
        </span>
      </button>
      {open && (
        <div className="feedback-tools">
          <div className="chips wrap" role="radiogroup" aria-label="Status">
            {(Object.keys(FEEDBACK_STATUS) as FeedbackStatus[])
              .filter((s) => s !== 'new')
              .map((s) => (
                <button key={s} role="radio" aria-checked={f.status === s} className={`chip${f.status === s ? ' selected' : ''}`} onClick={() => onSave(s)}>
                  {FEEDBACK_STATUS[s]}
                </button>
              ))}
          </div>
          {f.email && (
            <>
              <label className="field-label" htmlFor={`r${f.id}`}>
                Odpowiedź (zobaczy ją w „Moich zgłoszeniach”)
              </label>
              <textarea id={`r${f.id}`} className="notes" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Np. Dziękuję! Dodam to w najbliższej wersji." />
              <button className="btn soft small" disabled={reply === (f.reply ?? '')} onClick={() => onSave(f.status === 'new' ? 'seen' : f.status, reply.trim())}>
                Zapisz odpowiedź
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
