import { useState } from 'react';
import { href } from '../lib/router';
import { useSync } from '../sync/SyncContext';
import { api } from '../sync/api';
import { Icon } from './Icon';
import { useToast } from './Toast';

const LINKS_KEY = 'spokojny-dzien:share-links';
type SavedLink = { url: string; until: string };

function savedLinks(): Record<string, SavedLink> {
  try {
    return JSON.parse(localStorage.getItem(LINKS_KEY) || '{}');
  } catch {
    return {};
  }
}
function saveLink(id: string, link: SavedLink | null) {
  const all = savedLinks();
  if (link) all[id] = link;
  else delete all[id];
  localStorage.setItem(LINKS_KEY, JSON.stringify(all));
}

const inviteUrl = (token: string) => `${window.location.origin}${window.location.pathname}#/join/${token}`;

/** Udostępnianie jednego sklepu: link dla osoby z kontem, lista osób, wyjście z listy. */
export function ShareListPanel({ id, name, onLeft }: { id: string; name: string; onLeft: () => void }) {
  const sync = useSync();
  const toast = useToast();
  const info = sync.shared.find((l) => l.id === id);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [confirm, setConfirm] = useState<'leave' | 'unshare' | null>(null);
  const [link, setLink] = useState<SavedLink | undefined>(() => {
    const l = savedLinks()[id];
    return l && l.until > new Date().toISOString() ? l : undefined;
  });

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr(undefined);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Coś poszło nie tak. Spróbuj za chwilę.');
    } finally {
      setBusy(false);
    }
  };

  const createLink = () =>
    run(async () => {
      await sync.syncNow(); // sklep musi być na serwerze, zanim stanie się wspólny
      const res = await sync.withToken((t) => api.shareList(t, id));
      const l = { url: inviteUrl(res.token), until: new Date(Date.now() + res.days * 86_400_000).toISOString() };
      saveLink(id, l);
      setLink(l);
    });

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ text: 'Link skopiowany.' });
    } catch {
      window.prompt('Link do listy', text);
    }
  };
  const canShare = typeof navigator.share === 'function';
  const until = link ? new Date(link.until).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' }) : '';

  if (!sync.available) return null;

  if (!info) {
    if (!open)
      return (
        <button className="btn ghost small share-open" onClick={() => setOpen(true)}>
          <Icon name="people" size={16} /> Udostępnij listę
        </button>
      );
    return (
      <div className="card share-panel">
        <h2 className="share-title">Udostępnij „{name}”</h2>
        <p className="small">
          Wyślesz link. Osoba, która go otworzy, zobaczy tylko tę jedną listę – może dopisywać, odhaczać i usuwać produkty. Nazwę sklepu i
          udostępnianie zmieniasz tylko Ty.
        </p>
        <p className="small muted">Do wspólnej listy potrzebne jest konto (bezpłatne). Zaproszona osoba może je założyć od razu z linku.</p>
        {!sync.loggedIn ? (
          <a className="btn soft small" href={href({ name: 'account' })}>
            Zaloguj się, żeby udostępnić
          </a>
        ) : (
          <div className="row gap wrap">
            <button className="btn primary small" disabled={busy} onClick={createLink}>
              <Icon name="link" size={16} /> {busy ? 'Chwileczkę…' : 'Utwórz link'}
            </button>
            <button className="btn quiet small" onClick={() => setOpen(false)}>
              Anuluj
            </button>
          </div>
        )}
        {err && <p className="note">{err}</p>}
      </div>
    );
  }

  const owner = info.members.find((m) => m.role === 'owner');
  const others = info.members.filter((m) => !m.you);
  const isOwner = info.role === 'owner';

  return (
    <div className="card share-panel">
      <h2 className="share-title">
        <Icon name="people" size={18} /> Wspólna lista
      </h2>
      {!isOwner && owner && <p className="small">Udostępnia: {owner.email}</p>}
      <ul className="share-members">
        {info.members.map((m) => (
          <li key={m.id} className="row between">
            <span className="small">
              {m.email}
              {m.you ? ' (Ty)' : ''}
              {m.role === 'owner' ? ' · udostępnia' : ''}
            </span>
            {isOwner && !m.you && (
              <button
                className="btn quiet small"
                disabled={busy}
                onClick={() => run(async () => void (await sync.withToken((t) => api.removeMember(t, id, m.id))))}
                aria-label={`Usuń z listy: ${m.email}`}
              >
                Usuń
              </button>
            )}
          </li>
        ))}
      </ul>
      {isOwner && others.length === 0 && <p className="small muted">Nikt jeszcze nie dołączył.</p>}

      {isOwner && (
        <>
          {link ? (
            <div className="share-link">
              <label className="field">
                <span className="field-label">Link do listy (ważny do {until})</span>
                <input className="text-input" readOnly value={link.url} onFocus={(e) => e.currentTarget.select()} />
              </label>
              <div className="row gap wrap">
                <button className="btn primary small" onClick={() => copy(link.url)}>
                  <Icon name="copy" size={16} /> Kopiuj link
                </button>
                {canShare && (
                  <button className="btn ghost small" onClick={() => navigator.share({ title: `Lista zakupów: ${name}`, text: `Dołącz do mojej listy zakupów „${name}”:`, url: link.url }).catch(() => undefined)}>
                    <Icon name="send" size={16} /> Wyślij…
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="small muted">Link z tego urządzenia wygasł albo powstał na innym. Utwórz nowy, jeśli chcesz zaprosić kolejną osobę.</p>
          )}
          {confirm === 'unshare' ? (
            <div className="card soft">
              <p className="small">Przestać udostępniać? Inne osoby stracą dostęp, a link przestanie działać. Lista zostaje u Ciebie.</p>
              <div className="row gap">
                <button
                  className="btn soft small"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await sync.withToken((t) => api.unshareList(t, id));
                      saveLink(id, null);
                      setLink(undefined);
                      setConfirm(null);
                      toast({ text: 'Lista nie jest już udostępniana.' });
                    })
                  }
                >
                  Tak, przestań udostępniać
                </button>
                <button className="btn quiet small" onClick={() => setConfirm(null)}>
                  Zostaw
                </button>
              </div>
            </div>
          ) : (
            <div className="row gap wrap">
              <button className="btn quiet small" disabled={busy} onClick={createLink}>
                {link ? 'Nowy link (stary przestanie działać)' : 'Utwórz nowy link'}
              </button>
              {(others.length > 0 || link) && (
                <button className="btn quiet small" onClick={() => setConfirm('unshare')}>
                  Przestań udostępniać
                </button>
              )}
            </div>
          )}
        </>
      )}

      {!isOwner &&
        (confirm === 'leave' ? (
          <div className="card soft">
            <p className="small">Opuścić listę „{name}”? Zniknie z Twojej aplikacji. U innych zostaje bez zmian.</p>
            <div className="row gap">
              <button
                className="btn soft small"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await sync.withToken((t) => api.leaveList(t, id));
                    toast({ text: 'Lista opuszczona.' });
                    onLeft();
                  })
                }
              >
                Tak, opuść
              </button>
              <button className="btn quiet small" onClick={() => setConfirm(null)}>
                Zostaw
              </button>
            </div>
          </div>
        ) : (
          <button className="btn quiet small" onClick={() => setConfirm('leave')}>
            Opuść listę
          </button>
        ))}
      {err && <p className="note">{err}</p>}
    </div>
  );
}
