import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { WishItem } from '../data/types';
import { moduleOn } from '../data/modules';
import { addDays, formatLongDate, parseDateStr } from '../lib/date';

const dayMonth = (d: string) => parseDateStr(d).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
import { href } from '../lib/router';
import { useStore } from '../store/StoreContext';
import {
  WAIT_OPTIONS,
  decidedWishes,
  defaultWait,
  formatPrice,
  isReady,
  newWish,
  promoBeforeDecision,
  promoLabel,
  readyWishes,
  skippedTotal,
  waitLabel,
  waitingWishes,
} from '../store/wishes';
import { Icon } from '../components/Icon';
import { ModuleOff } from '../components/ModuleOff';
import { useToast } from '../components/Toast';

const QUESTIONS = ['Czy mam już coś podobnego?', 'Gdzie to będzie leżeć i kiedy tego użyję?', 'Czy kupiłabym to bez promocji?', 'Czy za miesiąc nadal będę tego chcieć?'];

/** „Chcę kupić”: lista przemyślanych zakupów. Najpierw czas do namysłu, potem spokojna decyzja. */
export function WishlistScreen({ today }: { today: string }) {
  const { state } = useStore();
  const [adding, setAdding] = useState((state.wishes ?? []).length === 0);
  const [open, setOpen] = useState<string | null>(null);
  const waiting = waitingWishes(state, today);
  const decided = decidedWishes(state);
  const saved = skippedTotal(state);

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head">
        <p className="eyebrow">Chcę kupić</p>
        <h1>Zapisz, zanim kupisz</h1>
      </header>
      <ModuleOff id="wishlist" name="Chcę kupić" />
      <p className="muted">Ochota na zakup jest w porządku. Zapisz ją tutaj i daj sobie chwilę – jeśli za kilka dni nadal będzie ważna, kupisz spokojnie.</p>

      {adding ? (
        <WishForm today={today} onClose={() => setAdding(false)} canCancel={(state.wishes ?? []).length > 0} />
      ) : (
        <button className="btn ghost" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Dodaj rzecz
        </button>
      )}

      {waiting.length > 0 && (
        <section className="section">
          <h2>Czeka na decyzję</h2>
          <div className="list">
            {waiting.map((w) => (open === w.id ? <WishCard key={w.id} w={w} today={today} onClose={() => setOpen(null)} /> : <WishRow key={w.id} w={w} today={today} onOpen={() => setOpen(w.id)} />))}
          </div>
        </section>
      )}

      {decided.length > 0 && (
        <details className="section details">
          <summary>
            <h2>Zdecydowane ({decided.length})</h2>
          </summary>
          {moduleOn(state, 'numbers') && saved > 0 && <p className="small accent">Świadomie odpuszczone zakupy: {formatPrice(saved)}.</p>}
          <div className="list">
            {decided.map((w) => (open === w.id ? <WishCard key={w.id} w={w} today={today} onClose={() => setOpen(null)} /> : <WishRow key={w.id} w={w} today={today} onOpen={() => setOpen(w.id)} />))}
          </div>
        </details>
      )}
    </main>
  );
}

function WishRow({ w, today, onOpen }: { w: WishItem; today: string; onOpen: () => void }) {
  const meta = [w.need ? 'potrzebuję' : 'chciałabym', w.price ? formatPrice(w.price) : '', promoLabel(w, today), waitLabel(w, today), w.status === 'bought' ? 'kupione' : w.status === 'skipped' ? 'odpuszczone' : ''].filter(Boolean);
  return (
    <button className={`task-row as-button${isReady(w, today) ? ' highlight' : ''}`} onClick={onOpen}>
      <span className="tadam-mark" aria-hidden="true">
        {w.status === 'bought' ? '✓' : w.status === 'skipped' ? '🍃' : w.need ? '🧺' : '🛍️'}
      </span>
      <span className="task-main">
        <span className="task-title">{w.title}</span>
        <span className="task-meta">{meta.join(' · ')}</span>
      </span>
    </button>
  );
}

function WishCard({ w, today, onClose }: { w: WishItem; today: string; onClose: () => void }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const save = (patch: Partial<WishItem>) => dispatch({ type: 'upsert', entity: 'wishes', record: { ...w, ...patch, updatedAt: new Date().toISOString() } });
  const decide = (status: 'bought' | 'skipped') => {
    save({ status, closedAt: new Date().toISOString() });
    toast({ text: status === 'bought' ? 'Zapisane jako kupione. Niech dobrze służy.' : 'Ta-dam! Odpuszczenie to też decyzja.', actionLabel: 'Cofnij', onAction: () => save({ status: 'waiting', closedAt: undefined }) });
    onClose();
  };

  if (edit) return <WishForm today={today} initial={w} onClose={() => setEdit(false)} />;

  return (
    <div className="card wish-card">
      <div className="row between">
        <strong>{w.title}</strong>
        <button className="icon-btn tiny" aria-label="Zwiń" onClick={onClose}>
          <Icon name="up" size={18} />
        </button>
      </div>
      <p className="muted small">
        {[w.need ? 'Potrzebuję' : 'Chciałabym', w.price ? formatPrice(w.price) : '', promoLabel(w, today)].filter(Boolean).join(' · ')}
      </p>
      {w.why && <p className="small pre-line">Dlaczego: {w.why}</p>}
      {w.link && (
        <a className="link-like small" href={w.link} target="_blank" rel="noopener noreferrer">
          Otwórz stronę ↗
        </a>
      )}

      {w.status === 'waiting' ? (
        <>
          {isReady(w, today) ? (
            <p className="small">Czas do namysłu minął. Nadal tego chcesz?</p>
          ) : (
            <p className="small">Dajesz sobie czas do {dayMonth(w.waitUntil!)}. Możesz zdecydować wcześniej – bez presji.</p>
          )}
          {promoBeforeDecision(w, today) && (
            <p className="small muted">Promocja kończy się wcześniej. To nie musi przyspieszać decyzji – dobre rzeczy wracają w kolejnych promocjach.</p>
          )}
          <ul className="small muted wish-questions">
            {QUESTIONS.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
          <div className="row gap wrap-row">
            <button className="btn primary small" onClick={() => decide('bought')}>
              Kupiłam
            </button>
            <button className="btn soft small" onClick={() => decide('skipped')}>
              Już nie chcę
            </button>
            <button
              className="btn ghost small"
              onClick={() => {
                save({ waitUntil: addDays(today, 7) });
                toast({ text: 'Wróci za tydzień.' });
              }}
            >
              Poczekam jeszcze
            </button>
          </div>
        </>
      ) : (
        <button className="btn ghost small" onClick={() => save({ status: 'waiting', closedAt: undefined, waitUntil: today })}>
          Wróć na listę
        </button>
      )}

      <div className="row gap wrap-row">
        <button className="link-like quiet-link small" onClick={() => setEdit(true)}>
          Edytuj
        </button>
        {confirm ? (
          <>
            <span className="small">Usunąć?</span>
            <button className="btn ghost small" onClick={() => setConfirm(false)}>
              Zostaw
            </button>
            <button className="btn soft small" onClick={() => dispatch({ type: 'remove', entity: 'wishes', id: w.id })}>
              Usuń
            </button>
          </>
        ) : (
          <button className="link-like quiet-link small" onClick={() => setConfirm(true)}>
            Usuń
          </button>
        )}
      </div>
    </div>
  );
}

function WishForm({ today, initial, onClose, canCancel = true }: { today: string; initial?: WishItem; onClose: () => void; canCancel?: boolean }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [need, setNeed] = useState(initial?.need ?? false);
  const [link, setLink] = useState(initial?.link ?? '');
  const [price, setPrice] = useState(initial?.price ? String(initial.price).replace('.', ',') : '');
  const [promo, setPromo] = useState(initial?.promoUntil ?? '');
  const [why, setWhy] = useState(initial?.why ?? '');
  const [wait, setWait] = useState<number | null>(initial ? null : defaultWait(false));

  const priceNum = price.trim() ? Number(price.replace(/\s/g, '').replace(',', '.')) : undefined;
  const save = () => {
    if (!title.trim()) return;
    const safeLink = link.trim() && !/^https?:\/\//i.test(link.trim()) ? `https://${link.trim()}` : link.trim();
    if (initial) {
      dispatch({
        type: 'upsert',
        entity: 'wishes',
        record: {
          ...initial,
          title: title.trim(),
          need,
          link: safeLink || undefined,
          price: priceNum && priceNum > 0 ? priceNum : undefined,
          promoUntil: promo || undefined,
          why: why.trim() || undefined,
          waitUntil: wait != null ? addDays(today, wait) : initial.waitUntil,
          updatedAt: new Date().toISOString(),
        },
      });
    } else {
      const w = newWish({ title, need, link: safeLink, price: priceNum, promoUntil: promo, why, waitDays: wait ?? defaultWait(need) }, today);
      dispatch({ type: 'upsert', entity: 'wishes', record: w });
      toast({ text: `Zapisane. Decyzja: ${formatLongDate(w.waitUntil!)}.` });
    }
    onClose();
  };

  return (
    <form
      className="card soft habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="field">
        <span className="field-label">Co chcesz kupić?</span>
        <input className="text-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. bluza, słuchawki, nowy kubek" autoFocus={!initial} />
      </label>
      <div className="chips">
        <button
          type="button"
          className={`chip${need ? ' selected' : ''}`}
          onClick={() => {
            setNeed(true);
            if (!initial) setWait(defaultWait(true));
          }}
        >
          🧺 Potrzebuję
        </button>
        <button
          type="button"
          className={`chip${!need ? ' selected' : ''}`}
          onClick={() => {
            setNeed(false);
            if (!initial) setWait(defaultWait(false));
          }}
        >
          🛍️ Chciałabym
        </button>
      </div>
      <label className="field">
        <span className="field-label">Link do strony</span>
        <input className="text-input" inputMode="url" autoCapitalize="off" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
      </label>
      <div className="row gap">
        <label className="field grow">
          <span className="field-label">Cena (zł)</span>
          <input className="text-input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="np. 149,99" />
        </label>
        <label className="field grow">
          <span className="field-label">Promocja do</span>
          <input className="text-input" type="date" value={promo} onChange={(e) => setPromo(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span className="field-label">Dlaczego tego chcę? (opcjonalnie)</span>
        <textarea className="notes" rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Do czego mi się przyda, co zmieni?" />
      </label>
      <div className="field">
        <span className="field-label">{initial ? 'Zmień czas do namysłu (opcjonalnie)' : 'Daj sobie czas do namysłu'}</span>
        <div className="chips wrap">
          {WAIT_OPTIONS.map((o) => (
            <button type="button" key={o.days} className={`chip${wait === o.days ? ' selected' : ''}`} onClick={() => setWait(wait === o.days && initial ? null : o.days)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <div className="row gap wrap-row">
        <button className="btn primary small" type="submit" disabled={!title.trim()}>
          {initial ? 'Zapisz' : 'Dodaj'}
        </button>
        {canCancel && (
          <button className="btn ghost small" type="button" onClick={onClose}>
            Anuluj
          </button>
        )}
      </div>
    </form>
  );
}

/** Na ekranie Dzisiaj: rzeczy, przy których minął czas do namysłu. */
export function WishesReadyCard({ today }: { today: string }) {
  const { state } = useStore();
  if (!moduleOn(state, 'wishlist')) return null;
  const ready = readyWishes(state, today);
  if (ready.length === 0) return null;
  return (
    <a className="card soft link-card" href={href({ name: 'wishlist' })}>
      <span>
        <strong>🛍️ Czas na decyzję</strong>
        <span className="muted small"> · {ready.map((w) => w.title).join(', ')}</span>
      </span>
      <Icon name="arrow" size={18} />
    </a>
  );
}
