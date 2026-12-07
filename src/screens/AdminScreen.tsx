import { BackBar } from '../components/BackBar';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type AdminUser, type Role } from '../sync/api';
import { useSync } from '../sync/SyncContext';
import { useToast } from '../components/Toast';

const fmt = (s: string | null) =>
  s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Panel admina: lista kont i nadawanie uprawnień administratora. Dane pochodzą z serwera, nie z urządzenia. */
export function AdminScreen() {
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

  if (!sync.isAdmin) {
    return (
      <main className="screen">
        <BackBar />
        <p className="empty">Ta część jest tylko dla administratorów.</p>
      </main>
    );
  }

  const admins = (users ?? []).filter((u) => u.role === 'admin').length;

  return (
    <main className="screen wide">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Panel admina</p>
        <h1>Użytkownicy</h1>
      </header>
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
    </main>
  );
}
