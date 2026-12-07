import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import { moduleOn } from '../data/modules';
import { addDays, formatLongDate } from '../lib/date';
import { href } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { GRATITUDE_PROMPTS, gratitudeDays, gratitudeMemory, gratitudeOn, newGratitude } from '../store/gratitude';
import { Icon } from '../components/Icon';
import { ModuleOff } from '../components/ModuleOff';

const MAX_PER_DAY = 3;

/** Pole „Dziś jestem wdzięczna za…” z dzisiejszymi wpisami. Używane na ekranie Wdzięczność i na Dzisiaj. */
export function GratitudeInput({ today, compact }: { today: string; compact?: boolean }) {
  const { state, dispatch } = useStore();
  const [text, setText] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const entries = gratitudeOn(state, today);
  const full = entries.length >= MAX_PER_DAY;

  return (
    <>
      {entries.length > 0 && (
        <ul className="gratitude-list">
          {entries.map((g) => (
            <li key={g.id}>
              <span aria-hidden="true">🙏</span>
              <span className="grow">{g.text}</span>
              {!compact && (
                <button className="icon-btn tiny" aria-label={`Usuń: ${g.text}`} onClick={() => dispatch({ type: 'remove', entity: 'gratitude', id: g.id })}>
                  <Icon name="close" size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {full ? (
        <p className="small muted">Trzy rzeczy na dziś. Wystarczy – jutro kolejne.</p>
      ) : (
        <>
          <form
            className="quick-add small"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              dispatch({ type: 'upsert', entity: 'gratitude', record: newGratitude(today, text) });
              setText('');
              setHint(null);
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={hint ? `Za ${hint}…` : entries.length ? 'I jeszcze za…' : 'Dziś jestem wdzięczna za…'}
              aria-label="Dziś jestem wdzięczna za"
              maxLength={200}
            />
            <button className="icon-btn primary" type="submit" aria-label="Zapisz" disabled={!text.trim()}>
              <Icon name="plus" size={18} />
            </button>
          </form>
          {!compact && entries.length === 0 && (
            <div className="chips wrap">
              <span className="small muted">Nie wiesz od czego zacząć? Pomyśl o:</span>
              {GRATITUDE_PROMPTS.map((p) => (
                <button key={p} type="button" className={`chip${hint === p ? ' selected' : ''}`} onClick={() => setHint(p)}>
                  {p}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

export function GratitudeScreen({ today }: { today: string }) {
  const { state } = useStore();
  const memory = gratitudeMemory(state, today);
  const days = gratitudeDays(state).filter((d) => d !== today);
  const label = (d: string) => (d === addDays(today, -1) ? 'Wczoraj' : formatLongDate(d));

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Wdzięczność</p>
        <h1>Dziś jestem wdzięczna za…</h1>
      </header>
      <ModuleOff id="gratitude" name="Wdzięczność" />
      <p className="muted">Jedna, dwie, trzy rzeczy – duże albo zupełnie małe. Nie trzeba codziennie; każdy wpis się liczy.</p>

      <section className="section">
        <GratitudeInput today={today} />
      </section>

      {memory && (
        <div className="card soft">
          <p className="eyebrow">Z Twojej listy</p>
          <p>
            {formatLongDate(memory.date)} byłaś wdzięczna za: <strong>{memory.text}</strong>
          </p>
        </div>
      )}

      {days.length > 0 && (
        <section className="section">
          <h2>Wcześniej</h2>
          {days.slice(0, 60).map((d) => (
            <div key={d} className="gratitude-day">
              <p className="day-label small">{label(d)}</p>
              <ul className="gratitude-list">
                {gratitudeOn(state, d).map((g) => (
                  <li key={g.id}>
                    <span aria-hidden="true">🙏</span>
                    <span>{g.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

/** Mała karta na ekranie Dzisiaj. */
export function GratitudeToday({ today }: { today: string }) {
  const { state } = useStore();
  if (!moduleOn(state, 'gratitude')) return null;
  return (
    <section className="section">
      <div className="section-head">
        <h2>Wdzięczność</h2>
        <a className="link-like small" href={href({ name: 'gratitude' })}>
          Wcześniejsze
        </a>
      </div>
      <GratitudeInput today={today} compact />
    </section>
  );
}
