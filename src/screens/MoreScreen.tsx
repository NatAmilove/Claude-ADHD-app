import { APP_VERSION } from '../data/changelog';
import { BackBar } from '../components/BackBar';
import { href } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { navModules } from '../components/BottomNav';
import { Icon } from '../components/Icon';

/** „Więcej”: wszystkie włączone moduły z własnym ekranem plus ustawienia. */
export function MoreScreen() {
  const { state } = useStore();
  const mods = navModules(state);
  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Więcej</p>
        <h1>Twoje miejsca</h1>
      </header>
      <div className="list">
        {mods.map((m) => (
          <a key={m.route} className="task-row" href={href({ name: m.route })}>
            <Icon name={m.icon} />
            <span className="task-main">
              <span className="task-title">{m.label}</span>
            </span>
          </a>
        ))}
        <a className="task-row" href={href({ name: 'lists' })}>
          <Icon name="list" />
          <span className="task-main">
            <span className="task-title">Moje listy – zakupy, kolekcje, chcę kupić</span>
          </span>
        </a>
        <a className="task-row" href={href({ name: 'work' })}>
          <Icon name="clock" />
          <span className="task-main">
            <span className="task-title">Czas pracy – stoper i podsumowania</span>
          </span>
        </a>
        <a className="task-row" href={href({ name: 'tadam' })}>
          <Icon name="star" />
          <span className="task-main">
            <span className="task-title">Ta-dam – to już za Tobą</span>
          </span>
        </a>
        <a className="task-row" href={href({ name: 'modules' })}>
          <Icon name="grid" />
          <span className="task-main">
            <span className="task-title">Moje moduły</span>
          </span>
        </a>
        <a className="task-row" href={href({ name: 'account' })}>
          <Icon name="user" />
          <span className="task-main">
            <span className="task-title">Mój panel – konto i ustawienia</span>
          </span>
        </a>
      </div>
      <p className="muted small center-text">Spokojny dzień · wersja {APP_VERSION}</p>
    </main>
  );
}
