import { minutesLabel } from '../store/calendar';
import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { AppData, DateStr } from '../data/types';
import { addDays, formatLongDate, parseDateStr, toDateStr } from '../lib/date';
import { Icon } from '../components/Icon';
import { moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { plural } from '../lib/plural';
import { weekStart } from '../store/habits';
import { petMood, sparkBalance } from '../store/pet';
import { useStore } from '../store/StoreContext';
import { TadamAdd, TadamList, tadamCount } from '../components/Tadam';
import { PetArt } from '../components/Pet';

const MONTHS = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const MONTHS_LOC = ['styczniu', 'lutym', 'marcu', 'kwietniu', 'maju', 'czerwcu', 'lipcu', 'sierpniu', 'wrześniu', 'październiku', 'listopadzie', 'grudniu'];
/** Dni miesiąca (RRRR-MM) do dziś włącznie, od najnowszego. */
function monthDays(month: string, today: DateStr): DateStr[] {
  const out: DateStr[] = [];
  for (let d = `${month}-01`; d.startsWith(month) && d <= today; d = addDays(d, 1)) out.push(d);
  return out.reverse();
}
const shiftMonth = (month: string, delta: number) => {
  const d = parseDateStr(`${month}-01`);
  d.setMonth(d.getMonth() + delta);
  return toDateStr(d).slice(0, 7);
};
const DAY_LETTERS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'];
type View = 'today' | 'day' | 'all';

/** Energia zaznaczona danego dnia (tryb „mało energii” liczy się jako niska). */
/** Dni, w które był włączony tryb „Mało energii”. */
const lowDay = (state: AppData, d: DateStr) => !!state.days[d]?.lowEnergy;

/** Historia ta-dam: dziś, wybrany dzień albo cały wybrany miesiąc. Puste dni nie są „wyrzutem” – po prostu są spokojniejsze. */
export function TadamScreen({ today }: { today: string }) {
  const { state } = useStore();
  const [view, setView] = useState<View>('today');
  const [picked, setPicked] = useState<DateStr>(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const label = (d: string) => (d === today ? 'Dziś' : d === addDays(today, -1) ? 'Wczoraj' : formatLongDate(d));
  const allDays = monthDays(month, today).filter((d) => tadamCount(state, d) > 0);
  const monthIdx = +month.slice(5) - 1;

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
            ['all', 'Cały miesiąc'],
          ] as const
        ).map(([id, text]) => (
          <button key={id} role="tab" aria-selected={view === id} className={`chip${view === id ? ' selected' : ''}`} onClick={() => {
              setView(id);
              if (id === 'today') setMonth(today.slice(0, 7));
            }}>
            {text}
          </button>
        ))}
      </div>

      <div className="row between tadam-month">
        <button className="icon-btn soft" aria-label="Poprzedni miesiąc" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
          <Icon name="back" size={18} />
        </button>
        <h2 className="day-label" aria-live="polite">
          {MONTHS[monthIdx]} {month.slice(0, 4)}
        </h2>
        <button className="icon-btn soft" aria-label="Następny miesiąc" disabled={month >= today.slice(0, 7)} onClick={() => setMonth((m) => shiftMonth(m, 1))}>
          <Icon name="back" size={18} className="flip" />
        </button>
      </div>

      <DayCalendar today={today} month={month} picked={view === 'all' ? '' : view === 'today' ? today : picked} onPick={pick} />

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
              W {MONTHS_LOC[monthIdx]}: {allDays.reduce((n, d) => n + tadamCount(state, d), 0)} wpisów.
            </p>
          )}
          {allDays.length === 0 ? (
            <p className="empty">W tym miesiącu na razie pusto. Pierwsza zrobiona rzecz – nawet najmniejsza – pojawi się tutaj.</p>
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

/** Miesiąc w kratkach: im pełniejsza kratka, tym więcej na liście; kropka – dzień w trybie „Mało energii”. */
function DayCalendar({ today, month, picked, onPick }: { today: DateStr; month: string; picked: DateStr; onPick: (d: DateStr) => void }) {
  const { state } = useStore();
  const first = `${month}-01`;
  const start = weekStart(first);
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const days: DateStr[] = [];
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  const anyLow = days.some((d) => d <= today && lowDay(state, d));
  const level = (n: number) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : 3);

  return (
    <div className="tadam-cal">
      <div className="cal-grid" role="group" aria-label={`${MONTHS[+month.slice(5) - 1]} ${month.slice(0, 4)}`}>
        {DAY_LETTERS.map((l) => (
          <span key={l} className="cal-head">
            {l}
          </span>
        ))}
        {days.map((d) => {
          if (!d.startsWith(month)) return <span key={d} className="cal-cell out" aria-hidden="true" />;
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
