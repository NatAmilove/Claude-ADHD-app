import { BackBar } from '../components/BackBar';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type AdminStats, type AdminUser, type FeedbackItem, type FeedbackKind, type FeedbackStatus, type Role } from '../sync/api';
import { FEEDBACK_KINDS, FEEDBACK_STATUS, fmtDate } from './FeedbackScreen';
import { useSync } from '../sync/SyncContext';
import { useToast } from '../components/Toast';
import { Icon } from '../components/Icon';

const fmt = (s: string | null) =>
  s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Hasło startowe dla nowego konta: 12 znaków bez mylących się liter (l, I, O, 0). */
function startPassword(): string {
  const abc = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}

/** Ręczne zakładanie konta przez admina. Hasło startowe pokazujemy raz – do przekazania osobie. */
function AddUserForm({ token, onAdded }: { token: string; onAdded: () => void }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(startPassword);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [done, setDone] = useState<{ email: string; password: string } | null>(null);
  const toast = useToast();

  if (done) {
    return (
      <div className="card soft admin-added" role="status">
        <p>
          Konto <strong>{done.email}</strong> jest gotowe. Hasło startowe:
        </p>
        <p className="admin-password">
          <code>{done.password}</code>
          <button
            className="btn ghost small"
            onClick={() => {
              void navigator.clipboard?.writeText(done.password).then(
                () => toast({ text: 'Hasło skopiowane.' }),
                () => toast({ text: 'Nie udało się skopiować.' }),
              );
            }}
          >
            Kopiuj hasło
          </button>
        </p>
        <p className="muted small">Hasło widać tylko teraz. Przekaż je tej osobie osobno od adresu e-mail (np. osobiście albo w innej wiadomości).</p>
        <button
          className="btn soft small"
          onClick={() => {
            setDone(null);
            setOpen(false);
          }}
        >
          Gotowe
        </button>
      </div>
    );
  }
  if (!open) {
    return (
      <button className="btn ghost" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> Dodaj konto
      </button>
    );
  }
  return (
    <form
      className="card soft admin-add"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(undefined);
        try {
          const res = await api.adminCreateUser(token, email, password);
          setDone({ email: res.user.email, password });
          setEmail('');
          setPassword(startPassword());
          onAdded();
        } catch (x) {
          setErr(x instanceof ApiError ? x.message : 'Nie udało się założyć konta.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Nowe konto</h3>
      <label className="field">
        <span className="field-label">E-mail</span>
        <input className="text-input" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span className="field-label">Hasło startowe (min. 8 znaków)</span>
        <span className="row gap">
          <input className="text-input" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" className="btn ghost small" onClick={() => setPassword(startPassword())}>
            Wylosuj
          </button>
        </span>
      </label>
      {err && <p className="note">{err}</p>}
      <div className="row gap">
        <button type="submit" className="btn primary small" disabled={busy}>
          {busy ? 'Chwileczkę…' : 'Załóż konto'}
        </button>
        <button type="button" className="btn ghost small" onClick={() => setOpen(false)}>
          Anuluj
        </button>
      </div>
    </form>
  );
}

type Confirm = { id: number; kind: 'role'; role: Role } | { id: number; kind: 'delete' };

/** Panel admina: lista kont, nadawanie uprawnień, dodawanie i usuwanie kont. Dane pochodzą z serwera, nie z urządzenia. */
function UsersTab() {
  const sync = useSync();
  const toast = useToast();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState<Confirm | null>(null);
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

  const remove = async (u: AdminUser) => {
    if (!token) return;
    try {
      await api.adminDeleteUser(token, u.id, u.email);
      setConfirm(null);
      toast({ text: `Konto ${u.email} zostało usunięte.` });
      await load();
    } catch (e) {
      setConfirm(null);
      toast({ text: e instanceof ApiError ? e.message : 'Nie udało się usunąć konta.' });
    }
  };

  const admins = (users ?? []).filter((u) => u.role === 'admin').length;

  return (
    <>
      <p className="muted">Tu widzisz konta w aplikacji: możesz je dodawać i usuwać oraz nadawać uprawnienia administratora. Treści użytkowników (zadania, notatki) nie są tu pokazywane.</p>

      {error && <p className="note">{error}</p>}
      {users === null && !error && <p className="muted">Wczytuję…</p>}
      {token && <AddUserForm token={token} onAdded={() => void load()} />}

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
                <span role="columnheader" className="admin-role">Rola</span>
                <span role="columnheader">Założone</span>
                <span role="columnheader">Ostatnio</span>
                <span role="columnheader" className="num">
                  Wpisów
                </span>
                <span role="columnheader" className="admin-actions">
                  Akcje
                </span>
              </div>
              {users.map((u) => {
                const self = u.email === sync.session?.email;
                const target: Role = u.role === 'admin' ? 'user' : 'admin';
                const lastAdmin = u.role === 'admin' && admins <= 1;
                const asking = confirm?.id === u.id ? confirm : null;
                return (
                  <div key={u.id} className="admin-row" role="row">
                    <span role="cell" className="admin-email">
                      {u.email}
                      {self && <span className="pill">to Ty</span>}
                    </span>
                    <span role="cell" className="admin-role">
                      <span className={`pill${u.role === 'admin' ? ' accent' : ''}`}>{u.role === 'admin' ? 'admin' : 'użytkownik'}</span>
                    </span>
                    <span role="cell" className="admin-meta admin-created" data-label="założone">
                      {fmt(u.created_at)}
                    </span>
                    <span role="cell" className="admin-meta admin-seen" data-label="ostatnio">
                      {fmt(u.last_seen)}
                    </span>
                    <span role="cell" className="admin-meta admin-count num" data-label="wpisów">
                      {u.records}
                    </span>
                    <span role="cell" className="admin-actions">
                      {asking?.kind === 'role' ? (
                        <>
                          <button className="btn soft small" onClick={() => void change(u, asking.role)}>
                            {asking.role === 'admin' ? 'Tak, nadaj' : 'Tak, odbierz'}
                          </button>
                          <button className="btn ghost small" onClick={() => setConfirm(null)}>
                            Anuluj
                          </button>
                        </>
                      ) : asking?.kind === 'delete' ? null : (
                        <>
                          <button
                            className="btn ghost small"
                            disabled={lastAdmin}
                            title={lastAdmin ? 'Musi zostać co najmniej jeden administrator.' : undefined}
                            onClick={() => setConfirm({ id: u.id, kind: 'role', role: target })}
                          >
                            {target === 'admin' ? 'Nadaj admina' : 'Odbierz admina'}
                          </button>
                          {!self && (
                            <button className="btn ghost quiet small" aria-label={`Usuń konto ${u.email}`} onClick={() => setConfirm({ id: u.id, kind: 'delete' })}>
                              <Icon name="trash" size={14} /> Usuń
                            </button>
                          )}
                        </>
                      )}
                    </span>
                    {asking?.kind === 'delete' && (
                      <div className="admin-confirm" role="cell">
                        <p>
                          Usunąć konto <strong>{u.email}</strong>? Znikną z serwera wszystkie wpisy tego konta ({u.records}) i wspólne listy na nim założone. Tego nie da się cofnąć.
                        </p>
                        <div className="row gap">
                          <button className="btn soft small" onClick={() => void remove(u)}>
                            Tak, usuń na zawsze
                          </button>
                          <button className="btn ghost small" onClick={() => setConfirm(null)}>
                            Anuluj
                          </button>
                        </div>
                      </div>
                    )}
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

/** Moduły w statystykach: klucz z serwera (rodzaje wpisów) i ewentualny przełącznik w ustawieniach. */
const STAT_MODULES: { key: string; name: string; toggle?: string }[] = [
  { key: 'tasks', name: 'Skrzynka i zadania' },
  { key: 'day', name: 'Plan dnia i energia' },
  { key: 'projects', name: 'Projekty' },
  { key: 'shopping', name: 'Lista zakupów' },
  { key: 'collections', name: 'Kolekcje i własne listy' },
  { key: 'wishlist', name: 'Chcę kupić' },
  { key: 'dates', name: 'Kalendarz i ważne daty', toggle: 'dates' },
  { key: 'habits', name: 'Nawyki', toggle: 'habits' },
  { key: 'work', name: 'Czas pracy' },
  { key: 'think', name: 'Do przemyślenia', toggle: 'think' },
  { key: 'gratitude', name: 'Wdzięczność', toggle: 'gratitude' },
  { key: 'prayer', name: 'Modlitwa', toggle: 'prayer' },
  { key: 'companion', name: 'Towarzysz', toggle: 'companion' },
  { key: 'numbers', name: 'Liczby i postęp', toggle: 'numbers' },
];

const konta = (n: number) => (n === 1 ? 'konto' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'konta' : 'kont');

/** Statystyki modułów: tylko liczby z tego, co już jest na serwerze. Bez treści i bez śledzenia. */
function StatsTab() {
  const sync = useSync();
  const token = sync.session?.token ?? null;
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setStats(await api.adminStats(token));
      setError(undefined);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Nie udało się pobrać statystyk.');
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = stats
    ? STAT_MODULES.map((m) => {
        const v = stats.modules[m.key] ?? { users: 0, records: 0, active30: 0 };
        return { ...m, ...v, enabled: m.toggle ? (stats.enabled[m.toggle] ?? 0) : null };
      }).sort((a, b) => b.active30 - a.active30 || b.users - a.users || (b.enabled ?? 0) - (a.enabled ?? 0))
    : [];
  const total = stats?.totals.accounts || 1;
  const pct = (n: number) => `${Math.round((n / total) * 100)}%`;

  return (
    <>
      <p className="muted">
        Z których części aplikacji korzystają konta. Liczymy tylko to, co i tak jest zapisane na serwerze: kto coś zapisał w danym module. Same otwarcia ekranu nie są liczone, a treści nie są tu pokazywane.
      </p>
      {error && <p className="note">{error}</p>}
      {!stats && !error && <p className="muted">Wczytuję…</p>}
      {stats && (
        <>
          <section className="stat-tiles" aria-label="Podsumowanie">
            <div className="stat-tile">
              <span className="stat-num">{stats.totals.accounts}</span>
              <span className="stat-label">kont</span>
            </div>
            <div className="stat-tile">
              <span className="stat-num">{stats.totals.active7}</span>
              <span className="stat-label">aktywnych w 7 dni</span>
            </div>
            <div className="stat-tile">
              <span className="stat-num">{stats.totals.active30}</span>
              <span className="stat-label">aktywnych w 30 dni</span>
            </div>
          </section>

          <div className="widget">
            <div className="widget-head">
              <h2>Moduły</h2>
              <button className="link-like small" onClick={() => void load()}>
                Odśwież
              </button>
            </div>
            <p className="muted small stats-legend">Kolejność: najpierw moduły, w których najwięcej kont coś zapisało w ostatnich 30 dniach. Pasek pokazuje, jaka część wszystkich kont kiedykolwiek z modułu skorzystała.</p>
            <ul className="stats-list">
              {rows.map((r) => (
                <li key={r.key} className="stats-row">
                  <div className="stats-top">
                    <strong>{r.name}</strong>
                    <span className="muted small">
                      {r.users} {konta(r.users)} · {pct(r.users)}
                    </span>
                  </div>
                  <div className="stats-bar" aria-hidden="true">
                    <span style={{ width: pct(r.users) }} />
                  </div>
                  <p className="muted small stats-meta">
                    w 30 dni: {r.active30} · wpisów: {r.records}
                    {r.enabled !== null && ` · włączony u ${r.enabled}`}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  );
}

/** Panel admina: skrzynka zgłoszeń, użytkownicy i statystyki. */
export function AdminScreen() {
  const sync = useSync();
  const [tab, setTab] = useState<'inbox' | 'users' | 'stats'>('inbox');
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
        <h1>{tab === 'inbox' ? 'Skrzynka zgłoszeń' : tab === 'users' ? 'Użytkownicy' : 'Statystyki'}</h1>
      </header>
      <div className="chips" role="tablist">
        <button role="tab" aria-selected={tab === 'inbox'} className={`chip${tab === 'inbox' ? ' selected' : ''}`} onClick={() => setTab('inbox')}>
          Skrzynka{sync.inboxNew > 0 ? ` · ${sync.inboxNew}` : ''}
        </button>
        <button role="tab" aria-selected={tab === 'users'} className={`chip${tab === 'users' ? ' selected' : ''}`} onClick={() => setTab('users')}>
          Użytkownicy
        </button>
        <button role="tab" aria-selected={tab === 'stats'} className={`chip${tab === 'stats' ? ' selected' : ''}`} onClick={() => setTab('stats')}>
          Statystyki
        </button>
      </div>
      {tab === 'inbox' ? <InboxTab /> : tab === 'users' ? <UsersTab /> : <StatsTab />}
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
