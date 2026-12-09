import { minutesLabel } from '../store/calendar';
import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { AppData, DateStr } from '../data/types';
import { addDays, formatLongDate, parseDateStr } from '../lib/date';
import { moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { plural } from '../lib/plural';
import { weekStart } from '../store/habits';
import { petMood, sparkBalance } from '../store/pet';
import { useStore } from '../store/StoreContext';
import { TadamAdd, TadamList, tadamCount } from '../components/Tadam';
import { PetArt } from '../components/Pet';

const DAYS_BACK = 30;
const WEEKS = 5;
const DAY_LETTERS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'];
type View = 'today' | 'day' | 'all';

/** Energia zaznaczona danego dnia (tryb „mało energii” liczy się jako niska). */
/** Dni, w które był włączony tryb „Mało energii”. */
const lowDay = (state: AppData, d: DateStr) => !!state.days[d]?.lowEnergy;

/** Historia ta-dam: dziś, wybrany dzień albo wszystko z 30 dni. Puste dni nie są „wyrzutem” – po prostu są spokojniejsze. */
export function TadamScreen({ today }: { today: string }) {
  const { state } = useStore();
  const [view, setView] = useState<View>('today');
  const [picked, setPicked] = useState<DateStr>(today);
  const label = (d: string) => (d === today ? 'Dziś' : d === addDays(today, -1) ? 'Wczoraj' : formatLongDate(d));
  const allDays = Array.from({ length: DAYS_BACK }, (_, i) => addDays(today, -i)).filter((d) => tadamCount(state, d) > 0);

  const pick = (d: DateStr) => {
    setPicked(d);
    setView(d === today ? 'today' : 'day');
  };

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Ta-dam</p>
        <h1>To już za Tobą</h1>
      </header>

      <PetCheer today={today} />

      <div className="chips" role="tablist" aria-label="Widok">
        {(
          [
            ['today', 'Dziś'],
            ['day', 'Wybrany dzień'],
            ['all', 'Wszystko'],
          ] as const
        ).map(([id, text]) => (
          <button key={id} role="tab" aria-selected={view === id} className={`chip${view === id ? ' selected' : ''}`} onClick={() => setView(id)}>
            {text}
          </button>
        ))}
      </div>

      <DayCalendar today={today} picked={view === 'all' ? '' : view === 'today' ? today : picked} onPick={pick} />

      {view === 'today' && (
        <section className="section">
          {tadamCount(state, today) > 0 ? <TadamList date={today} /> : <p className="empty">Dziś jeszcze pusto – i to w porządku. Pierwsza rzecz, nawet najmniejsza, pojawi się tutaj.</p>}
          <TadamAdd />
        </section>
      )}

      {view === 'day' && (
        <section className="section">
          <h2 className="day-label">{label(picked)}</h2>
          {lowDay(state, picked) && <p className="muted small">Tego dnia był włączony tryb „Mało energii”.</p>}
          {(state.days[picked]?.focusMin ?? 0) > 0 && <p className="small">Czas skupienia w „Zacznij teraz”: {minutesLabel(state.days[picked]!.focusMin!)}.</p>}
          {tadamCount(state, picked) > 0 ? <TadamList date={picked} /> : <p className="empty">Tego dnia nic tu nie zapisano. Może był to dzień na odpoczynek albo po prostu nie było czasu dopisać.</p>}
        </section>
      )}

      {view === 'all' && (
        <>
          {moduleOn(state, 'numbers') && allDays.length > 0 && (
            <p className="muted small">
              W ostatnich 30 dniach: {allDays.reduce((n, d) => n + tadamCount(state, d), 0)} wpisów.
            </p>
          )}
          {allDays.length === 0 ? (
            <p className="empty">Na razie pusto. Pierwsza zrobiona rzecz – nawet najmniejsza – pojawi się tutaj.</p>
          ) : (
            allDays.map((d) => (
              <section key={d} className="section">
                <h2 className="day-label">{label(d)}</h2>
                <TadamList date={d} />
              </section>
            ))
          )}
        </>
      )}
    </main>
  );
}

/** Ostatnie tygodnie w kratkach: im pełniejsza kratka, tym więcej na liście; kropka – dzień w trybie „Mało energii”. */
function DayCalendar({ today, picked, onPick }: { today: DateStr; picked: DateStr; onPick: (d: DateStr) => void }) {
  const { state } = useStore();
  const start = addDays(weekStart(today), -7 * (WEEKS - 1));
  const days = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(start, i));
  const anyLow = days.some((d) => d <= today && lowDay(state, d));
  const level = (n: number) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : 3);

  return (
    <div className="tadam-cal">
      <div className="cal-grid" role="group" aria-label="Ostatnie tygodnie">
        {DAY_LETTERS.map((l) => (
          <span key={l} className="cal-head">
            {l}
          </span>
        ))}
        {days.map((d) => {
          if (d > today) return <span key={d} className="cal-cell future" />;
          const n = tadamCount(state, d);
          const low = lowDay(state, d);
          const dt = parseDateStr(d);
          return (
            <button
              key={d}
              className={`cal-cell l${level(n)}${d === picked ? ' picked' : ''}${d === today ? ' today' : ''}`}
              onClick={() => onPick(d)}
              aria-label={`${formatLongDate(d)}: ${n} ${plural(n, ['wpis', 'wpisy', 'wpisów'])}${low ? ', tryb Mało energii' : ''}`}
            >
              <span className="cal-day">{dt.getDate()}</span>
              {low && <i className="cal-energy low" />}
            </button>
          );
        })}
      </div>
      <p className="hint">
        Im pełniejsza kratka, tym więcej na liście. Dotknij dnia, żeby go zobaczyć.
        {anyLow && (
          <>
            {' '}
            Kropka <i className="cal-energy low" /> to dzień w trybie „Mało energii” – wtedy lista bywa krótsza i to normalne, nie porażka.
          </>
        )}
      </p>
    </div>
  );
}

/** Towarzysz jako zachęta: cieszy się z listy i przypomina, że każdy wpis to iskierka. */
function PetCheer({ today }: { today: DateStr }) {
  const { state } = useStore();
  if (!moduleOn(state, 'companion')) return null;
  if (!state.pet) {
    return (
      <a className="card companion-mini empty-card" href={href({ name: 'companion' })}>
        <span className="muted">Każdy wpis to iskierka dla towarzysza. Wybierz swojego →</span>
      </a>
    );
  }
  const mood = petMood(state, today);
  const n = sparkBalance(state);
  return (
    <a className="card companion-mini" href={href({ name: 'companion' })}>
      <PetArt pet={state.pet} happy={mood.happy} size={84} />
      <span className="small">
        {mood.text}
        <br />
        <span className="muted">
          Każdy wpis to iskierka ✨ – masz {n} {plural(n, ['iskierkę', 'iskierki', 'iskierek'])}.
        </span>
      </span>
    </a>
  );
}
