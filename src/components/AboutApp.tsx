import { useEffect, useState } from 'react';
import { APP_VERSION, BUILD_DATE, markVersionSeen, releasesFor, seenVersion } from '../data/changelog';
import { useSync } from '../sync/SyncContext';
import { useStore } from '../store/StoreContext';
import { href } from '../lib/router';
import { Icon } from './Icon';

const fmtBuild = (iso: string) => (iso ? new Date(iso).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

function ReleaseList({ limit }: { limit?: number }) {
  const { isAdmin } = useSync();
  return (
    <div className="release-list">
      {releasesFor(isAdmin).slice(0, limit).map((r) => (
        <div key={r.version} className="release">
          <h3>
            Wersja {r.version} <span className="muted small">· {r.date}</span>
          </h3>
          <ul>
            {r.items.map((it, i) => (
              <li key={i}>{it}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Mój panel → O aplikacji: numer wersji, data zbudowania i „Co nowego”. */
export function AboutApp() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) markVersionSeen();
  }, [open]);
  return (
    <section className="section about-app" aria-labelledby="about-head">
      <h2 id="about-head">O aplikacji</h2>
      <p>
        Spokojny dzień · <strong>wersja {APP_VERSION}</strong>
        {BUILD_DATE && <span className="muted small"> · zbudowana {fmtBuild(BUILD_DATE)}</span>}
      </p>
      <button className="link-like small" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? 'Ukryj listę zmian' : 'Co nowego?'}
      </button>
      {open && <ReleaseList />}
    </section>
  );
}

/** Po aktualizacji: jedna delikatna karta „Co nowego” na ekranie Dzisiaj. Nowe osoby jej nie widzą. */
export function WhatsNewCard() {
  const { state } = useStore();
  const { isAdmin } = useSync();
  const [seen, setSeen] = useState(seenVersion);
  const [open, setOpen] = useState(false);
  const fresh = !state.settings?.onboardedAt;
  useEffect(() => {
    // Ktoś zupełnie nowy zna już najnowszą wersję – nie ma czego ogłaszać.
    if (seen === null && fresh) {
      markVersionSeen();
      setSeen(APP_VERSION);
    }
  }, [seen, fresh]);
  if (seen === APP_VERSION || (seen === null && fresh) || !releasesFor(isAdmin).some((r) => r.version === APP_VERSION)) return null;
  const close = () => {
    markVersionSeen();
    setSeen(APP_VERSION);
  };
  return (
    <section className="card whats-new" aria-labelledby="whats-new-head">
      <div className="row between">
        <h2 id="whats-new-head">
          <Icon name="star" size={16} /> Nowa wersja {APP_VERSION}
        </h2>
        <button className="icon-btn" aria-label="Zamknij informację o nowej wersji" onClick={close}>
          <Icon name="close" size={18} />
        </button>
      </div>
      {open ? (
        <ReleaseList limit={1} />
      ) : (
        <p className="muted small">Jest kilka nowych rzeczy. Zajrzysz?</p>
      )}
      <div className="row gap wrap">
        {!open && (
          <button className="btn soft small" onClick={() => setOpen(true)}>
            Co nowego?
          </button>
        )}
        <button className="btn ghost small" onClick={close}>
          {open ? 'Dzięki, zamknij' : 'Nie teraz'}
        </button>
        {open && (
          <a className="link-like small" href={href({ name: 'account' })} onClick={close}>
            Wszystkie zmiany w Moim panelu
          </a>
        )}
      </div>
    </section>
  );
}
