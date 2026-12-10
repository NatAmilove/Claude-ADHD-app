import { useState } from 'react';
import type { ModuleId } from '../data/types';
import { MODULES, moduleOn } from '../data/modules';
import { navigate } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { HABIT_SUGGESTIONS, goalLabel } from '../store/habits';
import { type Answers, habitsFrom, modulesFrom } from '../store/onboarding';
import { useSync } from '../sync/SyncContext';
import { Icon } from '../components/Icon';
import { AuthForm } from './AccountScreen';

type Opt<T extends string> = { id: T; label: string; hint?: string; only?: boolean };

const REMEMBER: Opt<ModuleId>[] = [
  { id: 'habits', label: 'Drobne nawyki', hint: 'woda, spacer, czytanie' },
  { id: 'dates', label: 'Kalendarz', hint: 'wydarzenia, sprawy cykliczne, urodziny i rocznice' },
  { id: 'collections', label: 'Moje listy i kolekcje', hint: 'książki, kursy, pomysły na prezenty' },
  { id: 'think', label: 'Sprawy do przemyślenia', hint: 'wrócą, kiedy przyjdzie pora' },
  { id: 'shopping', label: 'Lista zakupów', hint: 'osobno dla każdego sklepu' },
  { id: 'work', label: 'Czas pracy i projekty', hint: 'stoper, klienci, rozliczenia' },
  { id: 'wishlist', label: 'Rzeczy, które chcę kupić', hint: 'najpierw czas do namysłu, potem decyzja' },
];
const MOTIVATION: Opt<Answers['motivation'][number]>[] = [
  { id: 'companion', label: 'Sympatyczny towarzysz', hint: 'zwierzak, który cieszy się z Twojego dnia' },
  { id: 'numbers', label: 'Liczby i postęp', hint: 'np. „3 z 4 w tym tygodniu”' },
  { id: 'calm', label: 'Wolę spokój, bez liczb i dodatków', only: true },
];
const SPACE: Opt<Answers['space'][number]>[] = [
  { id: 'gratitude', label: 'Praktyka wdzięczności', hint: '„Dziś dziękuję za…”' },
  { id: 'prayer', label: 'Intencje modlitewne', hint: 'z datą dodania i odpowiedzi' },
  { id: 'none', label: 'Nie, dziękuję', only: true },
];
const DEMO: Opt<Answers['demo']>[] = [
  { id: 'keep', label: 'Zostaw przykłady', hint: 'rozejrzę się i usunę je później' },
  { id: 'clear', label: 'Zacznę od czystej kartki' },
];

const TOUR = [
  { icon: 'inbox' as const, title: 'Skrzynka', text: 'Zapisuj wszystko, co chodzi Ci po głowie – od razu, bez porządkowania. Głowa nie musi pamiętać.' },
  { icon: 'star' as const, title: 'Najważniejsze dziś', text: 'Wybierz ze Skrzynki najwyżej trzy sprawy. Co zostanie niezrobione, samo przejdzie na jutro – albo wróci do Skrzynki.' },
  { icon: 'play' as const, title: 'Jeden mały krok', text: 'Duże sprawy dziel na kroki. „Zacznij teraz” uruchamia krótki czas skupienia – 5 minut też się liczy.' },
  { icon: 'battery' as const, title: 'Mało energii? To w porządku', text: 'Przycisk „Mało energii” zostawia tylko wersję minimum. A wszystko, co zrobisz, trafia na listę Ta-dam – także odpoczynek.' },
];

/** Ankieta startowa (najwyżej 5 pytań) i krótki samouczek. W każdej chwili można pominąć. */
export function WelcomeScreen() {
  const { state, dispatch } = useStore();
  const sync = useSync();
  const has = (id: ModuleId) => moduleOn(state, id);
  const [step, setStep] = useState(0);
  const [tour, setTour] = useState(-1);
  const [done, setDone] = useState<{ mods: ModuleId[]; habits: string[] } | null>(null);
  const [a, setA] = useState<Answers>(() => ({
    remember: REMEMBER.filter((o) => has(o.id)).map((o) => o.id),
    habits: [],
    motivation: [...(has('companion') ? ['companion' as const] : []), ...(has('numbers') ? ['numbers' as const] : [])],
    space: [...(has('gratitude') ? ['gratitude' as const] : []), ...(has('prayer') ? ['prayer' as const] : [])],
    demo: 'keep',
  }));
  const hasDemo = state.tasks.some((t) => t.demo);

  const finish = () => {
    dispatch({ type: 'setOnboarded' });
    navigate({ name: 'today' });
  };

  // Pytania: nawyki tylko, gdy wybrane; przykłady tylko, gdy jeszcze są.
  const questions = ['remember', ...(a.remember.includes('habits') ? ['habits'] : []), 'motivation', 'space', ...(hasDemo ? ['demo'] : [])] as const;
  type Q = (typeof questions)[number];
  const q: Q | undefined = questions[step - 1];

  const apply = () => {
    const ans = a.remember.includes('habits') ? a : { ...a, habits: [] };
    const mods = modulesFrom(ans);
    const habits = habitsFrom(state, ans);
    for (const m of mods) if (!has(m)) dispatch({ type: 'setModule', id: m, on: true });
    for (const h of habits) dispatch({ type: 'addHabit', name: h.name, goal: h.goal, emoji: h.emoji, unit: h.unit });
    if (a.demo === 'clear') dispatch({ type: 'clearDemo' });
    dispatch({ type: 'setOnboarded' });
    setDone({ mods, habits: habits.map((h) => `${h.emoji} ${h.name}`) });
  };

  const next = () => (step < questions.length ? setStep(step + 1) : apply());
  const back = () => setStep(Math.max(0, step - 1));

  function toggle<K extends 'remember' | 'habits' | 'motivation' | 'space'>(key: K, id: string, only?: boolean, opts?: Opt<string>[]) {
    setA((prev) => {
      const cur = prev[key] as string[];
      let nextList = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      if (only && !cur.includes(id)) nextList = [id];
      else if (!only && opts) nextList = nextList.filter((x) => !opts.find((o) => o.id === x)?.only);
      return { ...prev, [key]: nextList };
    });
  }

  const Skip = () => (
    <button className="btn quiet small" onClick={finish}>
      Pomiń
    </button>
  );

  // Samouczek
  if (tour >= 0) {
    const card = TOUR[tour];
    const last = tour === TOUR.length - 1;
    return (
      <main className="screen welcome">
        <div className="welcome-top">
          <span className="muted small">
            Samouczek · {tour + 1} z {TOUR.length}
          </span>
          {!last && <Skip />}
        </div>
        <section className="card welcome-card tour-card">
          <span className="tour-icon">
            <Icon name={card.icon} size={30} />
          </span>
          <h1>{card.title}</h1>
          <p>{card.text}</p>
        </section>
        <div className="welcome-actions">
          {tour > 0 && (
            <button className="btn ghost" onClick={() => setTour(tour - 1)}>
              Wstecz
            </button>
          )}
          <button className="btn primary grow" onClick={() => (last ? finish() : setTour(tour + 1))}>
            {last ? 'Do dzieła' : 'Dalej'}
          </button>
        </div>
      </main>
    );
  }

  // Podsumowanie
  if (done) {
    const names = done.mods.map((m) => MODULES.find((x) => x.id === m)?.name ?? m);
    return (
      <main className="screen welcome">
        <section className="card welcome-card">
          <p className="eyebrow">Gotowe</p>
          <h1>Aplikacja jest dopasowana</h1>
          {names.length > 0 ? (
            <>
              <p>Włączone dla Ciebie:</p>
              <ul className="welcome-list">
                {names.map((n) => (
                  <li key={n}>
                    <Icon name="check" size={16} /> {n}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Zostaje sam spokojny trzon: Dzisiaj, Skrzynka i małe kroki. To w zupełności wystarczy.</p>
          )}
          {done.habits.length > 0 && <p className="muted">Nawyki na start: {done.habits.join(', ')}.</p>}
          <p className="muted small">Wszystko zmienisz w każdej chwili w „Moich modułach”.</p>
        </section>
        <div className="welcome-actions">
          <button className="btn ghost" onClick={finish}>
            Przejdź do Dzisiaj
          </button>
          <button className="btn primary grow" onClick={() => setTour(0)}>
            Krótki samouczek
          </button>
        </div>
      </main>
    );
  }

  // Powitanie
  if (!q) {
    const askAuth = sync.available && !sync.loggedIn;
    return (
      <main className="screen welcome">
        <div className="welcome-top">
          <span />
          <Skip />
        </div>
        <section className="card welcome-card">
          <p className="eyebrow">Spokojny dzień</p>
          <h1>{askAuth ? 'Cześć! Zacznijmy od konta' : 'Cześć! Dopasujmy aplikację do Ciebie'}</h1>
          <p>
            {askAuth
              ? 'Z kontem Twoje sprawy są bezpieczne i te same na telefonie i komputerze. Potem najwyżej 5 krótkich pytań, żeby włączyć tylko to, co Ci się przyda.'
              : 'Najwyżej 5 krótkich pytań – mniej niż minuta. Na ich podstawie włączymy tylko to, co Ci się przyda. Nie ma złych odpowiedzi, a wszystko zmienisz później.'}
          </p>
        </section>
        {askAuth ? (
          <>
            <section className="card welcome-auth">
              <AuthForm
                initialMode="register"
                intro={false}
                onDone={(m) => {
                  // Nowe konto – ankieta; istniejące – ustawienia przyjdą z serwera.
                  if (m === 'register') setStep(1);
                  else finish();
                }}
              />
            </section>
            <div className="welcome-actions column">
              <button className="btn quiet block" onClick={() => setStep(1)}>
                Wypróbuj bez konta
              </button>
            </div>
          </>
        ) : (
          <div className="welcome-actions column">
            <button className="btn primary block" onClick={() => setStep(1)}>
              Zaczynamy
            </button>
          </div>
        )}
      </main>
    );
  }

  const title: Record<Q, string> = {
    remember: 'Co aplikacja ma pamiętać za Ciebie?',
    habits: 'Jakie drobne nawyki dodać od razu?',
    motivation: 'Co Cię motywuje?',
    space: 'Czy chcesz mieć miejsce na…',
    demo: 'W aplikacji są przykładowe zadania. Co z nimi zrobić?',
  };
  const hint: Partial<Record<Q, string>> = {
    remember: 'Zaznacz dowolnie dużo – albo nic. Dzisiaj i Skrzynka działają zawsze.',
    habits: 'Bez serii i bez kar. Przerwa niczego nie psuje.',
    motivation: 'Możesz zaznaczyć oba albo żadne.',
  };

  const renderOpts = <T extends string>(key: 'remember' | 'habits' | 'motivation' | 'space', opts: Opt<T>[]) => (
    <div className="welcome-opts">
      {opts.map((o) => {
        const on = (a[key] as string[]).includes(o.id);
        return (
          <button key={o.id} className={`welcome-opt${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggle(key, o.id, o.only, opts)}>
            <span className="welcome-tick" aria-hidden="true">
              {on && <Icon name="check" size={14} />}
            </span>
            <span className="grow">
              <strong>{o.label}</strong>
              {o.hint && <span className="muted small"> · {o.hint}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <main className="screen welcome">
      <div className="welcome-top">
        <span className="muted small">
          Pytanie {step} z {questions.length}
        </span>
        <Skip />
      </div>
      <div className="welcome-progress" aria-hidden="true">
        {questions.map((_, i) => (
          <i key={i} className={i < step ? 'on' : ''} />
        ))}
      </div>
      <section className="card welcome-card">
        <h1>{title[q]}</h1>
        {hint[q] && <p className="muted">{hint[q]}</p>}
        {q === 'remember' && renderOpts('remember', REMEMBER)}
        {q === 'habits' &&
          renderOpts(
            'habits',
            HABIT_SUGGESTIONS.map((h) => ({ id: h.name, label: `${h.emoji} ${h.name}`, hint: goalLabel(h.goal, h.unit) })),
          )}
        {q === 'motivation' && renderOpts('motivation', MOTIVATION)}
        {q === 'space' && renderOpts('space', SPACE)}
        {q === 'demo' && (
          <div className="welcome-opts" role="radiogroup">
            {DEMO.map((o) => (
              <button key={o.id} role="radio" aria-checked={a.demo === o.id} className={`welcome-opt${a.demo === o.id ? ' on' : ''}`} onClick={() => setA({ ...a, demo: o.id })}>
                <span className="welcome-tick round" aria-hidden="true">
                  {a.demo === o.id && <Icon name="check" size={14} />}
                </span>
                <span className="grow">
                  <strong>{o.label}</strong>
                  {o.hint && <span className="muted small"> · {o.hint}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
      <div className="welcome-actions">
        <button className="btn ghost" onClick={back}>
          Wstecz
        </button>
        <button className="btn primary grow" onClick={next}>
          {step < questions.length ? 'Dalej' : 'Gotowe'}
        </button>
      </div>
    </main>
  );
}
