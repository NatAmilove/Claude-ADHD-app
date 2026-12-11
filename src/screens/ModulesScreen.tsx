import { BackBar } from '../components/BackBar';
import { MODULES, moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { Icon } from '../components/Icon';

export function ModulesScreen() {
  const { state, dispatch } = useStore();
  const ready = MODULES.filter((m) => !m.soon);
  const soon = MODULES.filter((m) => m.soon);

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Moje moduły</p>
        <h1>Dobierz moduły do Twoich potrzeb</h1>
      </header>
      <p className="muted">
        Każdy mózg działa inaczej. Włącz tylko to, co Ci pomaga. Dzisiaj, Skrzynka (z projektami) i „Zacznij teraz” działają zawsze.
      </p>
      <p className="note subtle">
        Lista zakupów, Kolekcje i Chcę kupić nie są już osobnymi modułami – są zawsze w <a href="#/lists">Moich listach</a>. Mierzenie czasu jest w Więcej → <a href="#/time">Czas pracy</a>, a projekty w Skrzynce.
      </p>

      <div className="list">
        {ready.map((m) => {
          const on = moduleOn(state, m.id);
          return (
            <label key={m.id} className={`module-row${on ? ' on' : ''}`}>
              <span className="module-text">
                <strong>{m.name}</strong>
                <span className="muted small">{m.description}</span>
                {on && m.id === 'habits' && (
                  <a className="link-like small" href={href({ name: 'habits' })} onClick={(e) => e.stopPropagation()}>
                    Przejdź do nawyków <Icon name="arrow" size={14} />
                  </a>
                )}
              </span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={on}
                onChange={(e) => dispatch({ type: 'setModule', id: m.id, on: e.target.checked })}
                aria-label={`${m.name}: ${on ? 'włączony' : 'wyłączony'}`}
              />
            </label>
          );
        })}
      </div>

      <section className="section">
        <h2>Wkrótce</h2>
        <div className="list">
          {soon.map((m) => (
            <div key={m.id} className="module-row soon">
              <span className="module-text">
                <strong>{m.name}</strong>
                <span className="muted small">{m.description}</span>
              </span>
              <span className="badge">wkrótce</span>
            </div>
          ))}
        </div>
      </section>
      <p className="note subtle">Ustawienia modułów zapisują się na koncie, więc są takie same na telefonie i komputerze.</p>
    </main>
  );
}
