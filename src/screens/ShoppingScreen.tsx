import { useEffect, useRef, useState } from 'react';
import type { ShopItem } from '../data/types';
import { BackBar } from '../components/BackBar';
import { Icon } from '../components/Icon';
import { ModuleOff } from '../components/ModuleOff';
import { useToast } from '../components/Toast';
import { useStore } from '../store/StoreContext';
import { useSync } from '../sync/SyncContext';
import { ShareListPanel } from '../components/ShareListPanel';
import {
  ANY,
  SHOP_SUGGESTIONS,
  alreadyOn,
  allToBuyCount,
  boughtBefore,
  effectiveList,
  inCart,
  listName,
  listText,
  newItem,
  newShop,
  shops,
  splitItems,
  staleHistory,
  toBuy,
  toBuyCount,
} from '../store/shopping';

type View = 'all' | string;
const VIEW_KEY = 'spokojny-dzien:shop-view';

/** Lista zakupów: jedna lista „Gdziekolwiek” i osobne listy dla konkretnych sklepów. */
export function ShoppingScreen() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const sync = useSync();
  const sharedIds = new Set(sync.shared.map((l) => l.id));
  const myName = sync.session?.email.split('@')[0];
  const allShops = shops(state);
  const [view, setViewRaw] = useState<View>(() => localStorage.getItem(VIEW_KEY) || 'all');
  const validView = view === 'all' || view === ANY || allShops.some((s) => s.id === view) ? view : 'all';
  const setView = (v: View) => {
    setViewRaw(v);
    localStorage.setItem(VIEW_KEY, v);
  };
  const [addingShop, setAddingShop] = useState(false);
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const target = validView === 'all' ? ANY : validView;
  const now = () => new Date().toISOString();

  const save = (i: ShopItem, patch: Partial<ShopItem>) => dispatch({ type: 'upsert', entity: 'shopItems', record: { ...i, ...patch, updatedAt: now() } });

  const add = (raw: string, listId = target) => {
    const names = splitItems(raw);
    const fresh = names.filter((n, idx) => !alreadyOn(state, listId, n) && names.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === idx);
    for (const n of fresh) dispatch({ type: 'upsert', entity: 'shopItems', record: newItem(listId, n) });
    const skipped = names.length - fresh.length;
    if (skipped > 0) toast({ text: skipped === names.length ? 'To już jest na liście.' : `Dopisane. ${skipped === 1 ? 'Jedna rzecz już była' : 'Część już była'} na liście.` });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    add(text);
    setText('');
    inputRef.current?.focus();
  };

  /** Przeniesienie między listą prywatną a wspólną (albo dwiema wspólnymi) = nowy wpis, żeby nie mieszać danych różnych osób. */
  const move = (i: ShopItem, listId: string) => {
    const from = effectiveList(state, i);
    if (sharedIds.has(from) || sharedIds.has(listId)) {
      dispatch({ type: 'remove', entity: 'shopItems', id: i.id });
      const { addedBy: _a, ...rest } = i;
      dispatch({ type: 'upsert', entity: 'shopItems', record: { ...rest, ...newItem(listId, i.text), done: i.done, doneAt: i.doneAt } });
    } else save(i, { listId });
  };

  const exportText = listText(state, validView);
  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      toast({ text: 'Lista skopiowana. Wklej ją w wiadomości albo notatce.' });
    } catch {
      toast({ text: 'Nie udało się skopiować. Zaznacz i skopiuj ręcznie z okna, które się pojawi.' });
      window.prompt('Lista zakupów', exportText);
    }
  };
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const sendList = () => navigator.share({ title: 'Lista zakupów', text: exportText }).catch(() => undefined);

  const toggle = (i: ShopItem) => save(i, i.done ? { done: false, doneAt: undefined } : { done: true, doneAt: now() });

  const clearCart = () => {
    const cart = inCart(state, validView === 'all' ? 'all' : validView);
    if (cart.length === 0) return;
    for (const i of cart) save(i, { cleared: true });
    toast({
      text: cart.length === 1 ? 'Kupione. Ta-dam!' : `Kupione: ${cart.length}. Ta-dam!`,
      actionLabel: 'Cofnij',
      onAction: () => cart.forEach((i) => save(i, { cleared: false })),
    });
  };

  // Historia rośnie tylko o jedną kopię na produkt i sklep – starsze kopie po cichu znikają.
  const stale = staleHistory(state);
  useEffect(() => {
    if (stale.length > 0) for (const i of stale) dispatch({ type: 'remove', entity: 'shopItems', id: i.id });
  }, [stale.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const cart = inCart(state, validView === 'all' ? 'all' : validView);
  const history = boughtBefore(state, 'all');
  const groups = validView === 'all' ? [ANY, ...allShops.map((s) => s.id)].map((id) => ({ id, items: toBuy(state, id) })).filter((g) => g.items.length > 0) : [{ id: validView, items: toBuy(state, validView) }];
  const nothing = groups.every((g) => g.items.length === 0);
  const shop = allShops.find((s) => s.id === validView);

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Lista zakupów</p>
        <h1>Co kupić?</h1>
      </header>
      <ModuleOff id="shopping" name="Lista zakupów" />

      <div className="chips scroll" role="group" aria-label="Wybierz listę">
        <ViewChip on={validView === 'all'} onClick={() => setView('all')} label="Wszystko" count={allToBuyCount(state)} />
        <ViewChip on={validView === ANY} onClick={() => setView(ANY)} label="Gdziekolwiek" count={toBuyCount(state, ANY)} />
        {allShops.map((s) => (
          <ViewChip key={s.id} on={validView === s.id} onClick={() => setView(s.id)} label={s.name} count={toBuyCount(state, s.id)} shared={sharedIds.has(s.id)} />
        ))}
        <button className="chip outline" aria-expanded={addingShop} onClick={() => setAddingShop((v) => !v)}>
          <Icon name="plus" size={16} /> Sklep
        </button>
      </div>

      {addingShop && (
        <ShopForm
          existing={allShops.map((s) => s.name)}
          onSave={(name) => {
            const s = newShop(state, name);
            dispatch({ type: 'upsert', entity: 'shops', record: s });
            setView(s.id);
            setAddingShop(false);
            setTimeout(() => inputRef.current?.focus(), 0);
          }}
          onCancel={() => setAddingShop(false)}
        />
      )}

      <form className="quick-add" onSubmit={submit}>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Dopisz do: ${listName(state, target)}`}
          aria-label={`Dopisz produkt do listy ${listName(state, target)}. Kilka naraz – po przecinku.`}
          enterKeyHint="done"
        />
        <button className="icon-btn primary" type="submit" aria-label="Dopisz" disabled={!text.trim()}>
          <Icon name="plus" size={20} />
        </button>
      </form>
      <p className="hint small muted">Kilka rzeczy naraz? Wpisz po przecinku: mleko, chleb, jajka.</p>

      {nothing && cart.length === 0 && (
        <p className="muted">{validView === 'all' ? 'Lista jest pusta. Dopisz, co przyjdzie Ci do głowy – sklep możesz wybrać później.' : `Na liście „${listName(state, validView)}” nic nie czeka.`}</p>
      )}

      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <section className="section" key={g.id}>
            {validView === 'all' && (
              <h2 className="shop-group">
                {listName(state, g.id)} <span className="muted small">({g.items.length})</span>
              </h2>
            )}
            <ul className="list shop-list">
              {g.items.map((i) => (
                <ItemRow key={i.id} item={i} by={sharedIds.has(g.id) && i.addedBy !== myName ? i.addedBy : undefined} onToggle={() => toggle(i)} onSave={(p) => save(i, p)} onMove={(l) => move(i, l)} onRemove={() => dispatch({ type: 'remove', entity: 'shopItems', id: i.id })} />
              ))}
            </ul>
          </section>
        ),
      )}

      {exportText && (
        <div className="row gap wrap shop-export">
          <button className="btn ghost small" onClick={copyList}>
            <Icon name="copy" size={16} /> Kopiuj listę
          </button>
          {canShare && (
            <button className="btn ghost small" onClick={sendList}>
              <Icon name="send" size={16} /> Wyślij…
            </button>
          )}
        </div>
      )}

      {cart.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>W koszyku ({cart.length})</h2>
          </div>
          <ul className="list shop-list">
            {cart.map((i) => (
              <ItemRow key={i.id} item={i} showList={validView === 'all'} onToggle={() => toggle(i)} onSave={(p) => save(i, p)} onMove={(l) => move(i, l)} onRemove={() => dispatch({ type: 'remove', entity: 'shopItems', id: i.id })} />
            ))}
          </ul>
          <button className="btn soft" onClick={clearCart}>
            <Icon name="check" size={18} /> Zakupy zrobione – wyczyść koszyk
          </button>
        </section>
      )}

      {history.length > 0 && (
        <section className="section">
          <h2>Kupowane wcześniej</h2>
          <p className="hint small muted">Dotknij, żeby dopisać {validView === 'all' ? 'do „Gdziekolwiek”' : `do „${listName(state, target)}”`}.</p>
          <div className="chips wrap">
            {history.map((h) => (
              <button key={h} className="chip" onClick={() => add(h)} aria-label={`Dopisz: ${h}`}>
                <Icon name="plus" size={14} /> {h}
              </button>
            ))}
          </div>
        </section>
      )}

      {shop && <ShareListPanel key={`s${shop.id}`} id={shop.id} name={shop.name} onLeft={() => setView('all')} />}
      {shop && sync.shared.find((l) => l.id === shop.id)?.role !== 'member' && (
        <ShopSettings key={shop.id} id={shop.id} name={shop.name} sharedWith={(sync.shared.find((l) => l.id === shop.id)?.members.length ?? 1) - 1} onDeleted={() => setView('all')} />
      )}
    </main>
  );
}

function ViewChip({ on, onClick, label, count, shared }: { on: boolean; onClick: () => void; label: string; count: number; shared?: boolean }) {
  return (
    <button className={`chip${on ? ' selected' : ''}`} aria-pressed={on} onClick={onClick}>
      {shared && <Icon name="people" size={15} />}
      {label}
      {shared && <span className="sr-only"> (wspólna)</span>}
      {count > 0 && <span className="chip-count">{count}</span>}
    </button>
  );
}

function ItemRow({
  item,
  showList,
  by,
  onToggle,
  onSave,
  onMove,
  onRemove,
}: {
  item: ShopItem;
  showList?: boolean;
  by?: string;
  onToggle: () => void;
  onSave: (p: Partial<ShopItem>) => void;
  onMove: (listId: string) => void;
  onRemove: () => void;
}) {
  const { state } = useStore();
  const [moving, setMoving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);
  const current = effectiveList(state, item);
  const targets = [ANY, ...shops(state).map((s) => s.id)].filter((id) => id !== current);

  return (
    <li className={`shop-item${item.done ? ' done' : ''}`}>
      <div className="task-row">
        <button className={`check${item.done ? ' checked' : ''}`} onClick={onToggle} aria-label={item.done ? `Wyjmij z koszyka: ${item.text}` : `Do koszyka: ${item.text}`} />
        {editing ? (
          <form
            className="shop-edit"
            onSubmit={(e) => {
              e.preventDefault();
              const t = draft.trim();
              if (t && t !== item.text) onSave({ text: t.slice(0, 120) });
              setEditing(false);
            }}
          >
            <input className="text-input" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Nazwa produktu" autoFocus onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
          </form>
        ) : (
          <button className="task-main shop-text" onClick={() => !item.done && setEditing(true)} aria-label={item.done ? item.text : `Popraw: ${item.text}`} disabled={item.done}>
            <span className="task-title">{item.text}</span>
            {(showList || by) && <span className="task-meta">{[showList ? listName(state, current) : '', by ? `od: ${by}` : ''].filter(Boolean).join(' · ')}</span>}
          </button>
        )}
        {!item.done && !editing && (
          <div className="task-actions">
            {targets.length > 0 && (
              <button className="icon-btn tiny" aria-label={`Przenieś do innego sklepu: ${item.text}`} title="Przenieś do innego sklepu" aria-expanded={moving} onClick={() => setMoving((v) => !v)}>
                <Icon name="move" size={18} />
              </button>
            )}
            <button className="icon-btn tiny" aria-label={`Usuń z listy: ${item.text}`} title="Usuń z listy" onClick={onRemove}>
              <Icon name="close" size={18} />
            </button>
          </div>
        )}
      </div>
      {moving && (
        <div className="chips wrap shop-move" role="group" aria-label={`Przenieś „${item.text}” do`}>
          <span className="small muted">Przenieś do:</span>
          {targets.map((id) => (
            <button
              key={id}
              className="chip"
              onClick={() => {
                onMove(id);
                setMoving(false);
              }}
            >
              {listName(state, id)}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

function ShopForm({ existing, initial = '', onSave, onCancel }: { existing: string[]; initial?: string; onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState(initial);
  const taken = new Set(existing.map((e) => e.toLocaleLowerCase('pl-PL')));
  const ideas = initial ? [] : SHOP_SUGGESTIONS.filter((s) => !taken.has(s.toLocaleLowerCase('pl-PL')));
  return (
    <form
      className="card shop-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSave(name);
      }}
    >
      <label className="field">
        <span className="field-label">{initial ? 'Nowa nazwa sklepu' : 'Nazwa sklepu'}</span>
        <input className="text-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Biedronka, apteka, bazarek" autoFocus maxLength={60} />
      </label>
      {ideas.length > 0 && (
        <div className="chips wrap" role="group" aria-label="Podpowiedzi">
          {ideas.map((s) => (
            <button type="button" key={s} className="chip" onClick={() => onSave(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
      <div className="row gap">
        <button className="btn primary small" type="submit" disabled={!name.trim()}>
          {initial ? 'Zapisz' : 'Dodaj sklep'}
        </button>
        <button className="btn quiet small" type="button" onClick={onCancel}>
          Anuluj
        </button>
      </div>
    </form>
  );
}

function ShopSettings({ id, name, sharedWith, onDeleted }: { id: string; name: string; sharedWith: number; onDeleted: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [renaming, setRenaming] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const shop = (state.shops ?? []).find((s) => s.id === id)!;

  if (renaming)
    return (
      <ShopForm
        existing={[]}
        initial={name}
        onSave={(n) => {
          dispatch({ type: 'upsert', entity: 'shops', record: { ...shop, name: n.trim().slice(0, 60), updatedAt: new Date().toISOString() } });
          setRenaming(false);
        }}
        onCancel={() => setRenaming(false)}
      />
    );

  const remove = () => {
    const now = new Date().toISOString();
    const moved = (state.shopItems ?? []).filter((i) => i.listId === id && !i.cleared);
    // Produkty wspólnej listy przechodzą do Twojego „Gdziekolwiek” jako nowe wpisy (u innych osób lista znika).
    const shared = (state.shopItems ?? []).some((i) => i.listId === id && i.addedBy) || sharedWith > 0;
    for (const i of moved) {
      if (shared) {
        dispatch({ type: 'remove', entity: 'shopItems', id: i.id });
        dispatch({ type: 'upsert', entity: 'shopItems', record: { ...newItem(ANY, i.text, now), done: i.done, doneAt: i.doneAt } });
      } else dispatch({ type: 'upsert', entity: 'shopItems', record: { ...i, listId: ANY, updatedAt: now } });
    }
    dispatch({ type: 'remove', entity: 'shops', id });
    toast({ text: moved.length ? `Sklep usunięty. Produkty (${moved.length}) są teraz w „Gdziekolwiek”.` : 'Sklep usunięty.' });
    onDeleted();
  };

  return (
    <div className="shop-settings">
      {confirm ? (
        <div className="card soft">
          <p>
            Usunąć sklep „{name}”? Produkty z tej listy nie znikną – przejdą do Twojego „Gdziekolwiek”.
            {sharedWith > 0 && ` Lista zniknie też u ${sharedWith === 1 ? 'drugiej osoby, która do niej dołączyła' : `${sharedWith} osób, które do niej dołączyły`}.`}
          </p>
          <div className="row gap">
            <button className="btn soft small" onClick={remove}>
              Tak, usuń sklep
            </button>
            <button className="btn quiet small" onClick={() => setConfirm(false)}>
              Zostaw
            </button>
          </div>
        </div>
      ) : (
        <div className="row gap">
          <button className="btn quiet small" onClick={() => setRenaming(true)}>
            Zmień nazwę sklepu
          </button>
          <button className="btn quiet small" onClick={() => setConfirm(true)}>
            Usuń sklep
          </button>
        </div>
      )}
    </div>
  );
}
