import { useCallback, useEffect, useState } from 'react';
import { BackBar } from '../components/BackBar';
import { api, ApiError, type FeedbackItem, type FeedbackKind, type FeedbackStatus } from '../sync/api';
import { useSync } from '../sync/SyncContext';

export const FEEDBACK_KINDS: { id: FeedbackKind; label: string; emoji: string; placeholder: string }[] = [
  { id: 'idea', label: 'Pomysł / wniosek', emoji: '💡', placeholder: 'Co by Ci pomogło? Czego brakuje?' },
  { id: 'bug', label: 'Coś nie działa', emoji: '🔧', placeholder: 'Co się stało i gdzie? Co chciałaś/chciałeś zrobić?' },
  { id: 'other', label: 'Inna uwaga', emoji: '💬', placeholder: 'Napisz, co chcesz przekazać.' },
];

export const FEEDBACK_STATUS: Record<FeedbackStatus, string> = {
  new: 'Nowe',
  seen: 'Przeczytane',
  planned: 'W planie',
  done: 'Zrobione',
  declined: 'Nie teraz',
};

export const fmtDate = (s: string | null | undefined) =>
  s ? new Date(s.replace(' ', 'T')).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Zgłoś uwagę: pomysł, wniosek albo błąd. Działa też bez konta; z kontem widać odpowiedzi. */
export function FeedbackScreen() {
  const sync = useSync();
  const token = sync.session?.token;
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [mine, setMine] = useState<FeedbackItem[] | null>(null);

  const loadMine = useCallback(async () => {
    if (!token) return;
    try {
      setMine((await api.myFeedback(token)).items);
    } catch {
      setMine(null);
    }
  }, [token]);
  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      await api.sendFeedback(token ?? undefined, kind, text.trim(), `ekran ${window.innerWidth}px`);
      setText('');
      setMsg({ ok: true, text: 'Dziękuję! Zgłoszenie dotarło. Każde jest czytane.' });
      void loadMine();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError ? err.message : 'Nie udało się wysłać. Spróbuj za chwilę.' });
    } finally {
      setBusy(false);
    }
  };

  const k = FEEDBACK_KINDS.find((x) => x.id === kind)!;

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Mój panel</p>
        <h1>Zgłoś uwagę</h1>
      </header>
      <p className="muted">Pomysł, wniosek, coś nie działa albo po prostu uwaga – wszystko się przyda. Aplikacja rośnie dzięki takim wiadomościom.</p>

      {!sync.available ? (
        <p className="note">W tej wersji podglądowej zgłoszenia nie są wysyłane.</p>
      ) : (
        <form className="card feedback-form" onSubmit={send}>
          <div className="chips wrap" role="radiogroup" aria-label="Rodzaj zgłoszenia">
            {FEEDBACK_KINDS.map((o) => (
              <button type="button" key={o.id} role="radio" aria-checked={kind === o.id} className={`chip${kind === o.id ? ' selected' : ''}`} onClick={() => setKind(o.id)}>
                {o.emoji} {o.label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="fb-text">
            Treść zgłoszenia
          </label>
          <textarea id="fb-text" className="notes" value={text} maxLength={4000} placeholder={k.placeholder} onChange={(e) => setText(e.target.value)} />
          {!sync.loggedIn && <p className="muted small">Wysyłasz bez logowania – zgłoszenie będzie anonimowe i nie zobaczysz odpowiedzi.</p>}
          {msg && <p className={msg.ok ? 'note' : 'note'}>{msg.text}</p>}
          <button className="btn primary" type="submit" disabled={busy || text.trim().length < 3}>
            {busy ? 'Wysyłam…' : 'Wyślij'}
          </button>
        </form>
      )}

      {mine && mine.length > 0 && (
        <section className="section">
          <h2>Moje zgłoszenia</h2>
          <div className="list">
            {mine.map((f) => (
              <div key={f.id} className="card feedback-item">
                <div className="row between">
                  <span className="muted small">
                    {FEEDBACK_KINDS.find((x) => x.id === f.kind)?.emoji} {fmtDate(f.created_at)}
                  </span>
                  <span className={`pill${f.status === 'done' || f.status === 'planned' ? ' accent' : ''}`}>{FEEDBACK_STATUS[f.status]}</span>
                </div>
                <p className="pre-line">{f.message}</p>
                {f.reply && (
                  <p className="feedback-reply pre-line">
                    <strong>Odpowiedź:</strong> {f.reply}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
