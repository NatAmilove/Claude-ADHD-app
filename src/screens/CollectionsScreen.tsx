import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { Collection, CollectionItem } from '../data/types';
import { moduleOn } from '../data/modules';
import { href, navigate } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { TEMPLATES, doneShelf, isChecked, isSimple, itemsOf, newCollection, newItem, onShelf, sortedCollections, toggleChecked } from '../store/collections';
import { Icon } from '../components/Icon';
import { ModuleOff } from '../components/ModuleOff';
import { useToast } from '../components/Toast';

export function CollectionsScreen() {
  const { state, dispatch } = useStore();
  // Zwykłe listy z odhaczaniem są w Moich listach, tu tylko kolekcje z półkami.
  const colls = sortedCollections(state).filter((c) => !isSimple(c));
  const [adding, setAdding] = useState(colls.length === 0);

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Kolekcje</p>
        <h1>Twoje listy rzeczy wartych zachowania</h1>
      </header>
      <ModuleOff id="collections" name="Kolekcje" />

      {colls.length > 0 && (
        <div className="list">
          {colls.map((c) => {
            const items = itemsOf(state, c.id);
            const now = items.filter((i) => i.shelf > 0 && i.shelf < doneShelf(c)).length;
            return (
              <a key={c.id} className="card link-card" href={href({ name: 'collection', id: c.id })}>
                <span>
                  <strong>
                    {c.emoji} {c.name}
                  </strong>
                  <span className="muted small">
                    {' '}
                    · {items.length === 0 ? 'pusta' : now > 0 ? `${c.shelves[1].toLowerCase()}: ${now}` : `pozycji: ${items.length}`}
                  </span>
                </span>
                <Icon name="arrow" size={18} />
              </a>
            );
          })}
        </div>
      )}

      {adding ? (
        <section className="section">
          <h2>{colls.length === 0 ? 'Od czego zaczniesz?' : 'Nowa kolekcja'}</h2>
          <div className="list">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                className="module-row"
                onClick={() => {
                  const c = newCollection(state, t.id);
                  dispatch({ type: 'upsert', entity: 'collections', record: c });
                  setAdding(false);
                  navigate({ name: 'collection', id: c.id });
                }}
              >
                <span className="module-text">
                  <strong>
                    {t.emoji} {t.name}
                  </strong>
                  <span className="muted small">{t.hint}</span>
                </span>
                <Icon name="plus" size={18} />
              </button>
            ))}
          </div>
          {colls.length > 0 && (
            <button className="btn ghost small" onClick={() => setAdding(false)}>
              Anuluj
            </button>
          )}
        </section>
      ) : (
        <button className="btn ghost" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Nowa kolekcja
        </button>
      )}
    </main>
  );
}

export function CollectionScreen({ id }: { id: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const c = (state.collections ?? []).find((x) => x.id === id);
  const [shelf, setShelf] = useState(0);
  const [text, setText] = useState('');
  const [person, setPerson] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);

  if (!c) {
    return (
      <main className="screen">
        <BackBar />
        <p className="empty">
          Tej kolekcji już nie ma. <a href={href({ name: 'collections' })}>Wróć do kolekcji</a>
        </p>
      </main>
    );
  }
  if (isSimple(c)) return <SimpleList c={c} />;
  const items = itemsOf(state, c.id);
  const onThis = items.filter((i) => i.shelf === shelf);
  const gifts = c.template === 'gifts';

  const add = () => {
    if (!text.trim()) return;
    dispatch({ type: 'upsert', entity: 'items', record: onShelf(c, newItem(c.id, text, shelf, person), shelf) });
    setText('');
  };

  const move = (item: CollectionItem, to: number) => {
    const moved = onShelf(c, item, to);
    dispatch({ type: 'upsert', entity: 'items', record: moved });
    if (to === doneShelf(c)) toast({ text: `Ta-dam! „${item.title}” – ${c.shelves[to].toLowerCase()}.` });
  };

  return (
    <main className="screen">
      <BackBar>
        <button className="icon-btn" aria-label="Ustawienia kolekcji" onClick={() => setSettings(!settings)}>
          <Icon name="edit" size={18} />
        </button>
      </BackBar>
      <header className="screen-head">
        <p className="eyebrow">Kolekcja</p>
        <h1>
          {c.emoji} {c.name}
        </h1>
      </header>

      {settings && <CollectionSettings c={c} onClose={() => setSettings(false)} />}

      <div className="chips scroll" role="tablist">
        {c.shelves.map((s, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={shelf === i}
            className={`chip${shelf === i ? ' selected' : ''}`}
            onClick={() => setShelf(i)}
          >
            {s} <span className="muted small">{items.filter((x) => x.shelf === i).length || ''}</span>
          </button>
        ))}
      </div>

      <form
        className="section"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="quick-add">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={gifts ? 'Pomysł na prezent' : c.template === 'books' ? 'Tytuł książki' : 'Dodaj pozycję'}
            aria-label="Nowa pozycja"
          />
          <button className="icon-btn primary" type="submit" aria-label="Dodaj" disabled={!text.trim()}>
            <Icon name="plus" size={18} />
          </button>
        </div>
        {gifts && (
          <input
            className="text-input"
            value={person}
            onChange={(e) => setPerson(e.target.value)}
            placeholder="Dla kogo? (np. Ania)"
            aria-label="Dla kogo"
          />
        )}
      </form>

      {onThis.length === 0 ? (
        <p className="empty">Na tej półce jeszcze nic nie ma.</p>
      ) : (
        <div className="list">
          {onThis.map((item) =>
            open === item.id ? (
              <ItemEditor key={item.id} c={c} item={item} onClose={() => setOpen(null)} />
            ) : (
              <div key={item.id} className="task-row">
                <button className="task-main as-button" onClick={() => setOpen(item.id)}>
                  <span className="task-title">{item.title}</span>
                  {(item.person || item.resumeNote) && (
                    <span className="task-meta">
                      {[item.person && `dla: ${item.person}`, item.resumeNote && `stanęło na: ${item.resumeNote}`].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </button>
                <div className="task-actions">
                  {item.shelf > 0 && (
                    <button className="icon-btn tiny" aria-label={`Przenieś na: ${c.shelves[item.shelf - 1]}`} onClick={() => move(item, item.shelf - 1)}>
                      <Icon name="back" size={16} />
                    </button>
                  )}
                  {item.shelf < doneShelf(c) && (
                    <button className="btn soft small" onClick={() => move(item, item.shelf + 1)}>
                      {c.shelves[item.shelf + 1]} <Icon name="arrow" size={14} />
                    </button>
                  )}
                </div>
              </div>
            ),
          )}
        </div>
      )}
    </main>
  );
}

/** Zwykła lista z odhaczaniem: dopisz, odhacz, wyczyść odhaczone. Bez półek. */
function SimpleList({ c }: { c: Collection }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const all = (state.items ?? []).filter((i) => i.collectionId === c.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const todo = all.filter((i) => !isChecked(c, i));
  const done = all.filter((i) => isChecked(c, i));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    // Kilka naraz – po przecinku albo w osobnych liniach.
    const names = text.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
    for (const n of names) dispatch({ type: 'upsert', entity: 'items', record: newItem(c.id, n) });
    setText('');
  };
  const clearDone = () => {
    const removed = done;
    for (const i of removed) dispatch({ type: 'remove', entity: 'items', id: i.id });
    toast({
      text: `Usunięte odhaczone: ${removed.length}.`,
      actionLabel: 'Cofnij',
      onAction: () => removed.forEach((i) => dispatch({ type: 'upsert', entity: 'items', record: { ...i, updatedAt: new Date().toISOString() } })),
    });
  };
  const row = (item: CollectionItem) =>
    open === item.id ? (
      <ItemEditor key={item.id} c={c} item={item} onClose={() => setOpen(null)} />
    ) : (
      <div key={item.id} className={`task-row${isChecked(c, item) ? ' done' : ''}`}>
        <button
          className={`check${isChecked(c, item) ? ' checked' : ''}`}
          aria-label={isChecked(c, item) ? `Odznacz: ${item.title}` : `Odhacz: ${item.title}`}
          onClick={() => dispatch({ type: 'upsert', entity: 'items', record: toggleChecked(c, item) })}
        />
        <button className="task-main as-button" onClick={() => setOpen(item.id)} aria-label={`Edytuj: ${item.title}`}>
          <span className="task-title">{item.title}</span>
          {item.note && <span className="task-meta">{item.note}</span>}
        </button>
      </div>
    );

  return (
    <main className="screen">
      <BackBar>
        <button className="icon-btn" aria-label="Ustawienia listy" onClick={() => setSettings(!settings)}>
          <Icon name="edit" size={18} />
        </button>
      </BackBar>
      <header className="screen-head">
        <p className="eyebrow">Lista</p>
        <h1>
          {c.emoji} {c.name}
        </h1>
      </header>
      {settings && <CollectionSettings c={c} onClose={() => setSettings(false)} />}

      <form className="quick-add" onSubmit={add}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Dopisz – kilka naraz po przecinku" aria-label="Nowa pozycja" enterKeyHint="done" />
        <button className="icon-btn primary" type="submit" aria-label="Dodaj" disabled={!text.trim()}>
          <Icon name="plus" size={18} />
        </button>
      </form>

      {todo.length === 0 ? (
        <p className="empty">{all.length === 0 ? 'Lista jest pusta. Dopisz pierwszą rzecz.' : 'Wszystko odhaczone.'}</p>
      ) : (
        <div className="list">{todo.map(row)}</div>
      )}

      {done.length > 0 && (
        <section className="section">
          <div className="row between">
            <h2 className="sub-head">Odhaczone ({done.length})</h2>
            <button className="link-like small" onClick={clearDone}>
              Wyczyść odhaczone
            </button>
          </div>
          <div className="list">{done.map(row)}</div>
        </section>
      )}
    </main>
  );
}

function ItemEditor({ c, item, onClose }: { c: Collection; item: CollectionItem; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const [d, setD] = useState(item);
  const [confirm, setConfirm] = useState(false);
  const numbers = moduleOn(state, 'numbers');
  const reading = c.template === 'books' || c.template === 'courses';
  const save = () => {
    dispatch({ type: 'upsert', entity: 'items', record: { ...d, title: d.title.trim() || item.title } });
    onClose();
  };
  const field = (key: keyof CollectionItem, label: string, placeholder = '') => (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        className="text-input"
        value={(d[key] as string | undefined) ?? ''}
        placeholder={placeholder}
        onChange={(e) => setD({ ...d, [key]: e.target.value || undefined })}
      />
    </label>
  );

  return (
    <form
      className="card soft habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {field('title', 'Nazwa')}
      {c.template === 'gifts' && field('person', 'Dla kogo', 'np. Ania')}
      {reading && field('resumeNote', c.template === 'books' ? 'Na czym stanęło' : 'Następna lekcja', c.template === 'books' ? 'np. rozdział 4' : 'np. moduł 2, lekcja 3')}
      {reading && numbers && (
        <div className="row gap">
          <label className="field grow">
            <span className="field-label">{c.template === 'books' ? 'Strona' : 'Lekcja'}</span>
            <input className="text-input" inputMode="numeric" value={d.progress ?? ''} onChange={(e) => setD({ ...d, progress: Number(e.target.value) || undefined })} />
          </label>
          <label className="field grow">
            <span className="field-label">z</span>
            <input className="text-input" inputMode="numeric" value={d.total ?? ''} onChange={(e) => setD({ ...d, total: Number(e.target.value) || undefined })} />
          </label>
        </div>
      )}
      {c.template !== 'books' && field('link', 'Link', 'https://…')}
      <label className="field">
        <span className="field-label">Notatka</span>
        <textarea className="text-input" rows={2} value={d.note ?? ''} onChange={(e) => setD({ ...d, note: e.target.value || undefined })} />
      </label>
      {d.link && /^https?:\/\//.test(d.link) && (
        <a className="link-like small" href={d.link} target="_blank" rel="noreferrer noopener">
          Otwórz link <Icon name="arrow" size={14} />
        </a>
      )}
      <div className="row gap wrap-row">
        <button className="btn primary small" type="submit">
          Zapisz
        </button>
        <button className="btn ghost small" type="button" onClick={onClose}>
          Anuluj
        </button>
      </div>
      {confirm ? (
        <div className="row gap wrap-row">
          <span className="small">Usunąć pozycję?</span>
          <button type="button" className="btn ghost small" onClick={() => setConfirm(false)}>
            Zostaw
          </button>
          <button type="button" className="btn soft small" onClick={() => dispatch({ type: 'remove', entity: 'items', id: item.id })}>
            Usuń
          </button>
        </div>
      ) : (
        <button type="button" className="link-like quiet-link small" onClick={() => setConfirm(true)}>
          Usuń pozycję
        </button>
      )}
    </form>
  );
}

function CollectionSettings({ c, onClose }: { c: Collection; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const [name, setName] = useState(c.name);
  const [emoji, setEmoji] = useState(c.emoji ?? '');
  const [shelves, setShelves] = useState(c.shelves);
  const [newShelf, setNewShelf] = useState('');
  const [confirm, setConfirm] = useState(false);
  const used = (i: number) => (state.items ?? []).some((x) => x.collectionId === c.id && x.shelf === i);

  const save = () => {
    dispatch({
      type: 'upsert',
      entity: 'collections',
      record: { ...c, name: name.trim() || c.name, emoji: emoji.trim() || undefined, shelves: shelves.map((s, i) => s.trim() || c.shelves[i] || 'Półka') },
    });
    onClose();
  };

  // Nowa półka trafia przed ostatnią („skończone”), więc pozycje na ostatniej trzeba przesunąć o jeden.
  const addShelf = () => {
    if (!newShelf.trim()) return;
    const last = shelves.length - 1;
    const next = [...shelves.slice(0, last), newShelf.trim(), shelves[last]];
    for (const it of (state.items ?? []).filter((x) => x.collectionId === c.id && x.shelf === last)) {
      dispatch({ type: 'upsert', entity: 'items', record: { ...it, shelf: last + 1 } });
    }
    dispatch({ type: 'upsert', entity: 'collections', record: { ...c, shelves: next } });
    setShelves(next);
    setNewShelf('');
  };

  const removeShelf = (i: number) => {
    const next = shelves.filter((_, j) => j !== i);
    for (const it of (state.items ?? []).filter((x) => x.collectionId === c.id && x.shelf > i)) {
      dispatch({ type: 'upsert', entity: 'items', record: { ...it, shelf: it.shelf - 1 } });
    }
    dispatch({ type: 'upsert', entity: 'collections', record: { ...c, shelves: next } });
    setShelves(next);
  };

  return (
    <section className="card soft habit-form">
      <div className="row gap">
        <input className="text-input emoji-input" value={emoji} maxLength={4} onChange={(e) => setEmoji(e.target.value)} aria-label="Ikonka" />
        <input className="text-input grow" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nazwa" />
      </div>
      <label className="row gap small">
        <input type="checkbox" checked={isSimple(c)} onChange={(e) => dispatch({ type: 'upsert', entity: 'collections', record: { ...c, simple: e.target.checked } })} />
        Zwykła lista z odhaczaniem (bez półek)
      </label>
      {!isSimple(c) && <>
      <span className="field-label">Półki (ostatnia = skończone, trafia na listę ta-dam)</span>
      {shelves.map((s, i) => (
        <div key={i} className="row gap">
          <input className="text-input grow" value={s} onChange={(e) => setShelves(shelves.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Półka ${i + 1}`} />
          {i > 0 && i < shelves.length - 1 && !used(i) && (
            <button className="icon-btn tiny" aria-label={`Usuń półkę ${s}`} onClick={() => removeShelf(i)}>
              <Icon name="trash" size={16} />
            </button>
          )}
        </div>
      ))}
      <div className="quick-add small">
        <input value={newShelf} onChange={(e) => setNewShelf(e.target.value)} placeholder="Nowa półka, np. Ulubione" aria-label="Nowa półka" />
        <button className="icon-btn primary" aria-label="Dodaj półkę" onClick={addShelf} disabled={!newShelf.trim()}>
          <Icon name="plus" size={18} />
        </button>
      </div>
      </>}
      <div className="row gap wrap-row">
        <button className="btn primary small" onClick={save}>
          Zapisz
        </button>
        <button className="btn ghost small" onClick={onClose}>
          Zamknij
        </button>
      </div>
      {confirm ? (
        <div className="row gap wrap-row">
          <span className="small">Usunąć {isSimple(c) ? 'listę' : 'kolekcję'} razem z pozycjami?</span>
          <button className="btn ghost small" onClick={() => setConfirm(false)}>
            Zostaw
          </button>
          <button
            className="btn soft small"
            onClick={() => {
              dispatch({ type: 'remove', entity: 'collections', id: c.id });
              navigate({ name: isSimple(c) ? 'lists' : 'collections' });
            }}
          >
            Usuń
          </button>
        </div>
      ) : (
        <button className="link-like quiet-link small" onClick={() => setConfirm(true)}>
          Usuń {isSimple(c) ? 'listę' : 'kolekcję'}
        </button>
      )}
    </section>
  );
}
