import { BackBar } from '../components/BackBar';
import { Icon } from '../components/Icon';
import { href } from '../lib/router';
import { plural } from '../lib/plural';
import { allToBuyCount, shops } from '../store/shopping';
import { useStore } from '../store/StoreContext';
import { useSync } from '../sync/SyncContext';

/** „Moje listy”: lista zakupów, kolekcje i „Chcę kupić” w jednym miejscu. */
export function ListsScreen() {
  const { state } = useStore();
  const sync = useSync();
  const toBuy = allToBuyCount(state);
  const sharedShops = shops(state).filter((s) => sync.shared.some((l) => l.id === s.id)).length;
  const collections = (state.collections ?? []).length;
  const waiting = (state.wishes ?? []).filter((w) => w.status === 'waiting').length;

  const rows = [
    {
      route: 'shopping' as const,
      icon: 'cart' as const,
      title: 'Lista zakupów',
      meta: [
        toBuy > 0 ? `${toBuy} ${plural(toBuy, ['rzecz', 'rzeczy', 'rzeczy'])} do kupienia` : 'nic do kupienia',
        sharedShops > 0 ? `${sharedShops} ${plural(sharedShops, ['wspólna lista', 'wspólne listy', 'wspólnych list'])}` : undefined,
      ],
    },
    {
      route: 'collections' as const,
      icon: 'shelf' as const,
      title: 'Kolekcje',
      meta: [collections > 0 ? `${collections} ${plural(collections, ['kolekcja', 'kolekcje', 'kolekcji'])}` : 'książki, filmy, przepisy, pomysły…'],
    },
    {
      route: 'wishlist' as const,
      icon: 'bag' as const,
      title: 'Chcę kupić',
      meta: [waiting > 0 ? `${waiting} ${plural(waiting, ['rzecz czeka', 'rzeczy czekają', 'rzeczy czeka'])} na decyzję` : 'zapisz, zanim kupisz'],
    },
  ];

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Moje listy</p>
        <h1>Wszystkie listy w jednym miejscu</h1>
      </header>
      <div className="list lists-hub">
        {rows.map((r) => (
          <a key={r.route} className="task-row" href={href({ name: r.route })}>
            <span className="project-icon" aria-hidden="true">
              <Icon name={r.icon} size={18} />
            </span>
            <span className="task-main">
              <span className="task-title">{r.title}</span>
              <span className="task-meta">{r.meta.filter(Boolean).join(' · ')}</span>
            </span>
            <Icon name="arrow" size={16} />
          </a>
        ))}
      </div>
      <p className="muted small">Wspólne listy i linki zaproszeń działają tak jak wcześniej – zmieniło się tylko miejsce w menu.</p>
    </main>
  );
}
