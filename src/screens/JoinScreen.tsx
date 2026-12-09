import { useEffect, useState } from 'react';
import { BackBar } from '../components/BackBar';
import { href, navigate } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { moduleOn } from '../data/modules';
import { useSync } from '../sync/SyncContext';
import { api } from '../sync/api';

/** Zaproszenie czekające na zalogowanie (link otwarty przed założeniem konta). */
export const PENDING_JOIN = 'spokojny-dzien:join';

/** Otwarty link do wspólnej listy zakupów. */
export function JoinScreen({ token }: { token: string }) {
  const sync = useSync();
  const { state, dispatch } = useStore();
  const [info, setInfo] = useState<{ list: string; name: string; owner: string }>();
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sync.loggedIn) {
      localStorage.setItem(PENDING_JOIN, token);
      return;
    }
    let alive = true;
    sync
      .withToken((t) => api.inviteInfo(t, token))
      .then((r) => alive && setInfo(r))
      .catch((e) => alive && setErr(e instanceof Error ? e.message : 'Nie udało się otworzyć zaproszenia.'));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync.loggedIn, token]);

  const join = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      const r = await sync.withToken((t) => api.joinList(t, token));
      localStorage.removeItem(PENDING_JOIN);
      if (!moduleOn(state, 'shopping')) dispatch({ type: 'setModule', id: 'shopping', on: true });
      localStorage.setItem('spokojny-dzien:shop-view', r.list);
      navigate({ name: 'shopping' }, { replace: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Nie udało się dołączyć.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Wspólna lista zakupów</p>
        <h1>{info?.name ? `Lista „${info.name}”` : 'Zaproszenie do listy'}</h1>
      </header>
      {!sync.loggedIn ? (
        <div className="card">
          <p>Ktoś zaprasza Cię do wspólnej listy zakupów w aplikacji Spokojny dzień.</p>
          <p className="small muted">Wspólne listy działają na koncie. Zaloguj się albo załóż bezpłatne konto – kod zaproszenia nie będzie potrzebny, ten link wystarczy.</p>
          <a className="btn primary" href={href({ name: 'account' })}>
            Zaloguj się lub załóż konto
          </a>
        </div>
      ) : err ? (
        <div className="card soft">
          <p>{err}</p>
          <a className="btn soft small" href={href({ name: 'shopping' })}>
            Przejdź do listy zakupów
          </a>
        </div>
      ) : !info ? (
        <p className="muted">Sprawdzam zaproszenie…</p>
      ) : (
        <div className="card">
          <p>
            <strong>{info.owner}</strong> zaprasza Cię do listy zakupów „{info.name || 'bez nazwy'}”.
          </p>
          <p className="small muted">Zobaczysz tylko tę listę. Możesz dopisywać i odhaczać produkty. Osoby na liście zobaczą Twój adres e-mail. Listę możesz w każdej chwili opuścić.</p>
          <div className="row gap wrap">
            <button className="btn primary" disabled={busy} onClick={join}>
              {busy ? 'Chwileczkę…' : 'Dołącz do listy'}
            </button>
            <button
              className="btn quiet"
              onClick={() => {
                localStorage.removeItem(PENDING_JOIN);
                navigate({ name: 'today' });
              }}
            >
              Nie teraz
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
