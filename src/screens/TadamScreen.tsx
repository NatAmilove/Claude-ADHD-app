import { addDays, formatLongDate } from '../lib/date';
import { goBack } from '../lib/router';
import { moduleOn } from '../data/modules';
import { sortedHabits } from '../store/reducer';
import { doneOn } from '../store/habits';
import { tadamExtras, tadamFor } from '../store/selectors';
import { useStore } from '../store/StoreContext';
import { Icon } from '../components/Icon';
import { TadamList } from '../components/Tadam';

const DAYS_BACK = 30;

/** Historia ta-dam z ostatnich 30 dni. Pokazujemy tylko dni, w których coś jest – puste dni nie są „wyrzutem”. */
export function TadamScreen({ today }: { today: string }) {
  const { state } = useStore();
  const habitsOn = moduleOn(state, 'habits');
  const habits = habitsOn ? sortedHabits(state) : [];
  const days = Array.from({ length: DAYS_BACK }, (_, i) => addDays(today, -i)).filter(
    (d) => tadamFor(state, d).length > 0 || tadamExtras(state, d).length > 0 || habits.some((h) => doneOn(state, h, d)),
  );

  const label = (d: string) => (d === today ? 'Dziś' : d === addDays(today, -1) ? 'Wczoraj' : formatLongDate(d));

  return (
    <main className="screen">
      <div className="top-bar">
        <button className="icon-btn" aria-label="Wróć" onClick={() => goBack()}>
          <Icon name="back" />
        </button>
      </div>
      <header className="screen-head">
        <p className="eyebrow">Ta-dam</p>
        <h1>To już za Tobą</h1>
      </header>
      <p className="muted">Rzeczy, które się udały w ostatnich tygodniach. Warto tu zajrzeć, kiedy wydaje się, że nic się nie dzieje.</p>
      {days.length === 0 ? (
        <p className="empty">Na razie pusto. Pierwsza zrobiona rzecz – nawet najmniejsza – pojawi się tutaj.</p>
      ) : (
        days.map((d) => (
          <section key={d} className="section">
            <h2 className="day-label">{label(d)}</h2>
            <TadamList date={d} />
          </section>
        ))
      )}
    </main>
  );
}
