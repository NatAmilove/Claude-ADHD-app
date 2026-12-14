import { useState } from 'react';
import { BackBar } from '../components/BackBar';
import { Icon } from '../components/Icon';
import { href, navigate } from '../lib/router';
import { plural } from '../lib/plural';
import { isChecked, isSimple, newCollection, sortedCollections } from '../store/collections';
import { allToBuyCount, newShop, shops, toBuyCount } from '../store/shopping';
import { useStore } from '../store/StoreContext';
import { useSync } from '../sync/SyncContext';

/** „Moje listy”: lista zakupów, kolekcje i „Chcę kupić” w jednym miejscu. */
export function ListsScreen() {
  const { state, dispatch } = useStore();
  const sync = useSync();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'list' | 'shop'>('list');
  const sharedIds = new Set(sync.shared.map((l) => l.id));

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (kind === 'shop') {
      const shop = newShop(state, n);
      dispatch({ type: 'upsert', entity: 'shops', record: shop });
      // Lista zakupów otworzy się od razu na nowym sklepie.
      localStorage.setItem('spokojny-dzien:shop-view', shop.id);
      navigate({ name: 'shopping' });
    } else {
      const c = { ...newCollection(state, 'custom', n), emoji: '📝', simple: true };
      dispatch({ type: 'upsert', entity: 'collections', record: c });
      navigate({ name: 'collection', id: c.id });
    }
  };
  const toBuy = allToBuyCount(state);
  const sharedShops = shops(state).filter((s) => sync.shared.some((l) => l.id === s.id)).length;
  const collections = (state.collections ?? []).filter((c) => !isSimple(c)).length;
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

  const own = [
    ...shops(state).map((sh) => ({
      id: sh.id,
      emoji: '🛒',
      name: sh.name,
      meta: `zakupy · ${toBuyCount(state, sh.id)} do kupienia${sharedIds.has(sh.id) ? ' · wspólna' : ''}`,
      href: href({ name: 'shopping' }),
      onClick: () => localStorage.setItem('spokojny-dzien:shop-view', sh.id),
    })),
    ...sortedCollections(state).map((c) => ({
      id: c.id,
      emoji: c.emoji ?? '✨',
      name: c.name,
      meta: (() => {
        const its = (state.items ?? []).filter((i) => i.collectionId === c.id);
        if (isSimple(c)) {
          const left = its.filter((i) => !isChecked(c, i)).length;
          return its.length === 0 ? 'pusta' : left === 0 ? 'wszystko odhaczone' : `${left} do odhaczenia`;
        }
        const n = its.length;
        return n === 0 ? 'pusta' : `${n} ${plural(n, ['pozycja', 'pozycje', 'pozycji'])}`;
      })(),
      href: href({ name: 'collection', id: c.id }),
      onClick: undefined,
    })),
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
      {adding ? (
        <form className="card soft new-list" onSubmit={create}>
          <h2>Nowa lista</h2>
          <label className="field">
            <span className="field-label">Nazwa</span>
            <input className="text-input" autoFocus value={name} maxLength={60} placeholder={kind === 'shop' ? 'np. Lidl, Apteka' : 'np. Do spakowania, Filmy, Przepisy'} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="chips wrap" role="radiogroup" aria-label="Rodzaj listy">
            <button type="button" role="radio" aria-checked={kind === 'list'} className={`chip${kind === 'list' ? ' selected' : ''}`} onClick={() => setKind('list')}>
              Własna lista
            </button>
            <button type="button" role="radio" aria-checked={kind === 'shop'} className={`chip${kind === 'shop' ? ' selected' : ''}`} onClick={() => setKind('shop')}>
              Lista zakupów do sklepu
            </button>
          </div>
          <p className="muted small">
            {kind === 'shop'
              ? 'Osobna lista w Liście zakupów – do konkretnego sklepu. Można ją udostępnić bliskim.'
              : 'Lista na cokolwiek: rzeczy do spakowania, filmy, przepisy, miejsca. Zwykłe odhaczanie, jak na liście zakupów.'}
          </p>
          <div className="row gap">
            <button type="submit" className="btn primary small" disabled={!name.trim()}>
              Utwórz
            </button>
            <button type="button" className="btn ghost small" onClick={() => setAdding(false)}>
              Anuluj
            </button>
          </div>
        </form>
      ) : (
        <button className="btn ghost" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Nowa lista
        </button>
      )}

      {own.length > 0 && (
        <section className="section">
          <h2>Twoje listy</h2>
          <div className="list">
            {own.map((l) => (
              <a key={l.id} className="task-row" href={l.href} onClick={l.onClick}>
                <span className="tadam-mark" aria-hidden="true">
                  {l.emoji}
                </span>
                <span className="task-main">
                  <span className="task-title">{l.name}</span>
                  <span className="task-meta">{l.meta}</span>
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      <p className="muted small">Wspólne listy i linki zaproszeń działają tak jak wcześniej – zmieniło się tylko miejsce w menu.</p>
    </main>
  );
}
