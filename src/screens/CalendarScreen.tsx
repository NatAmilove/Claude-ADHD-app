import { useMemo, useState } from 'react';
import type { CalEntry, DateStr, ImportantDate, Recurrence } from '../data/types';
import { BackBar } from '../components/BackBar';
import { ModuleOff } from '../components/ModuleOff';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { useStore } from '../store/StoreContext';
import { addDays, parseDateStr, toDateStr } from '../lib/date';
import { newId } from '../lib/id';
import { navigate } from '../lib/router';
import { inboxItems } from '../store/selectors';
import {
  KIND_LABEL,
  QUICK_KIND_LABEL,
  dayItems,
  parseCalendarQuick,
  repeatLabel,
  shortDate,
  upcomingItems,
  weekday,
  withMark,
  type DayItem,
  type QuickParse,
} from '../store/calendar';
import { whenLabel } from '../store/dates';
import { daysBetween } from '../lib/date';
import { ImportantDates } from './DatesScreen';

const MONTH_NAMES = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
const WD = ['pon', 'wt', 'śr', 'czw', 'pt', 'sob', 'nd'];

const longDay = (d: DateStr) => {
  const s = parseDateStr(d).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
  return s[0].toUpperCase() + s.slice(1);
};

/** Kalendarz: miesiąc, wybrany dzień, szybkie dodawanie, najbliższe sprawy i ważne daty. */
export function CalendarScreen({ today }: { today: string }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [sel, setSel] = useState(today);
  const [form, setForm] = useState<{ entry?: CalEntry; preset?: Partial<FormInit> } | null>(null);

  const go = (delta: number) => {
    const d = parseDateStr(`${month}-01`);
    d.setMonth(d.getMonth() + delta);
    setMonth(toDateStr(d).slice(0, 7));
  };
  const toToday = () => {
    setMonth(today.slice(0, 7));
    setSel(today);
  };

  return (
    <main className="screen cal-screen">
      <BackBar />
      <header className="screen-head row">
        <div>
          <p className="eyebrow">Kalendarz</p>
          <h1>
            {MONTH_NAMES[+month.slice(5) - 1]} {month.slice(0, 4)}
          </h1>
        </div>
        <div className="row cal-nav">
          <button className="icon-btn soft" aria-label="Poprzedni miesiąc" onClick={() => go(-1)}>
            <Icon name="back" size={18} />
          </button>
          <button className="btn ghost small" onClick={toToday}>
            Dziś
          </button>
          <button className="icon-btn soft" aria-label="Następny miesiąc" onClick={() => go(1)}>
            <Icon name="back" size={18} className="flip" />
          </button>
        </div>
      </header>
      <ModuleOff id="dates" name="Kalendarz" />

      <CalQuickAdd today={today} onMore={(preset) => setForm({ preset })} />

      <div className="cal-layout">
        <MonthGrid month={month} today={today} sel={sel} onPick={setSel} />
        <div className="cal-side">
          {form ? (
            <EntryForm key={form.entry?.id ?? 'new'} today={today} entry={form.entry} preset={{ date: sel, ...form.preset }} onClose={() => setForm(null)} />
          ) : (
            <DayPanel date={sel} today={today} onEdit={(entry) => setForm({ entry })} onAdd={() => setForm({ preset: { date: sel } })} />
          )}
          <Upcoming today={today} onPick={(d) => { setSel(d); setMonth(d.slice(0, 7)); }} />
        </div>
      </div>

      <ImportantDates today={today} />
      <p className="note subtle">
        Sprawy z terminem albo zaplanowane na dzień pokazują się tu same. Wydarzenie po swoim dniu zostaje w historii – nie przechodzi dalej.
      </p>
    </main>
  );
}

// ---------- Miesiąc ----------

function MonthGrid({ month, today, sel, onPick }: { month: string; today: DateStr; sel: DateStr; onPick: (d: DateStr) => void }) {
  const { state } = useStore();
  const first = `${month}-01`;
  const start = addDays(first, -weekday(first));
  const cells = useMemo(() => {
    const out: DateStr[] = [];
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i);
      if (i >= 35 && d.slice(0, 7) !== month) break;
      out.push(d);
    }
    return out;
  }, [start, month]);

  return (
    <section className="widget cal-month" aria-label="Miesiąc">
      <div className="cal-wd" aria-hidden="true">
        {WD.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="cal-days">
        {cells.map((d) => {
          const items = dayItems(state, d, today);
          const kinds = [...new Set(items.map((i) => i.kind))].slice(0, 4);
          const other = d.slice(0, 7) !== month;
          const cls = ['cal-d', other && 'other', d < today && 'past', d === today && 'today', d === sel && 'sel'].filter(Boolean).join(' ');
          return (
            <button key={d} className={cls} onClick={() => onPick(d)} aria-label={`${longDay(d)}${items.length ? `, ${items.length} wpisów` : ''}`} aria-pressed={d === sel}>
              <span className="cal-num">{+d.slice(8)}</span>
              <span className="cal-chips">
                {items.slice(0, 2).map((i) => (
                  <span key={i.key} className={`cal-chip k-${i.kind}${i.done ? ' done' : ''}`}>
                    {i.time ? `${i.time} ` : ''}
                    {i.title}
                  </span>
                ))}
                {items.length > 2 && <span className="cal-more">+{items.length - 2}</span>}
              </span>
              <span className="cal-dots" aria-hidden="true">
                {kinds.map((k) => (
                  <i key={k} className={`k-${k}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="cal-legend" aria-label="Legenda">
        {(['event', 'date', 'due', 'planned', 'routine'] as const).map((k) => (
          <span key={k}>
            <i className={`k-${k}`} /> {KIND_LABEL[k]}
          </span>
        ))}
      </div>
    </section>
  );
}

// ---------- Wybrany dzień ----------

function DayPanel({ date, today, onEdit, onAdd }: { date: DateStr; today: DateStr; onEdit: (e: CalEntry) => void; onAdd: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [picking, setPicking] = useState(false);
  const items = dayItems(state, date, today);
  const eyebrow = date === today ? 'Dziś' : date < today ? 'Minęło' : whenLabel(daysBetween(today, date));

  const toggleRoutine = (i: DayItem) => {
    const e = i.entry!;
    const done = e.marks?.some((m) => m.d === date);
    dispatch({ type: 'upsert', entity: 'events', record: withMark(e, date, done ? null : 'done') });
  };
  const toggleTask = (i: DayItem) => {
    const t = i.task!;
    dispatch({ type: t.status === 'done' ? 'reopen' : 'complete', id: t.id });
  };
  const toTask = (e: CalEntry) => {
    dispatch({ type: 'add', text: e.title });
    toast({ text: 'Zadanie jest w Skrzynce.' });
  };

  return (
    <section className="widget">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="day-title">{longDay(date)}</h2>
      </div>
      {items.length === 0 && <p className="empty">Ten dzień jest wolny. Spokojnie.</p>}
      <ul className="day-items">
        {items.map((i) => {
          const canCheck = (i.kind === 'routine' && date <= today) || i.kind === 'due' || i.kind === 'planned';
          return (
            <li key={i.key} className={`day-item${i.done ? ' done' : ''}`}>
              {canCheck ? (
                <button
                  className={`check${i.done ? ' checked' : ''}`}
                  aria-label={i.done ? `Cofnij: ${i.title}` : `Zrobione: ${i.title}`}
                  onClick={() => (i.kind === 'routine' ? toggleRoutine(i) : toggleTask(i))}
                />
              ) : (
                <i className={`kind-mark k-${i.kind}`} aria-hidden="true" />
              )}
              <button
                className="as-button day-item-main"
                onClick={() => (i.entry ? onEdit(i.entry) : i.task ? navigate({ name: 'task', id: i.task.id }) : document.getElementById('important-dates')?.scrollIntoView({ behavior: 'smooth' }))}
              >
                <span className="task-title">{i.title}</span>
                <span className="task-meta">
                  {KIND_LABEL[i.kind]}
                  {i.meta ? ` · ${i.meta}` : ''}
                </span>
              </button>
              {i.kind === 'event' && date < today && (
                <button className="link-like small" onClick={() => toTask(i.entry!)}>
                  Zrób z tego zadanie
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="row gap wrap-row">
        <button className="btn soft small" onClick={onAdd}>
          <Icon name="plus" size={16} /> Dodaj na ten dzień
        </button>
        <button className="btn ghost small" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>
          Wybierz ze Skrzynki
        </button>
      </div>
      {picking && <InboxPicker date={date} today={today} onDone={() => setPicking(false)} />}
    </section>
  );
}

function InboxPicker({ date, today, onDone }: { date: DateStr; today: DateStr; onDone: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const items = inboxItems(state, today, { query: '', category: 'all' }).filter((t) => t.kind === 'task');
  if (items.length === 0) return <p className="empty">Skrzynka jest pusta.</p>;
  return (
    <ul className="pick-list">
      {items.slice(0, 12).map((t) => (
        <li key={t.id}>
          <span className="grow">{t.title}</span>
          <button
            className="btn soft small"
            onClick={() => {
              dispatch({ type: 'plan', id: t.id, date, priority: date === today });
              toast({ text: `Zaplanowane: ${shortDate(date)}.`, actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'unplan', id: t.id }) });
              onDone();
            }}
          >
            Na ten dzień
          </button>
        </li>
      ))}
    </ul>
  );
}

function Upcoming({ today, onPick }: { today: DateStr; onPick: (d: DateStr) => void }) {
  const { state } = useStore();
  const list = upcomingItems(state, today, 14, 8);
  return (
    <section className="widget">
      <h2>Najbliższe</h2>
      {list.length === 0 ? (
        <p className="empty">Przez dwa tygodnie nic się nie zbliża.</p>
      ) : (
        <ul className="horizon-list">
          {list.map(({ date, item }) => (
            <li key={`${date}${item.key}`}>
              <button className="as-button horizon-row" onClick={() => onPick(date)}>
                <i className={`kind-mark k-${item.kind}`} aria-hidden="true" />
                <span className="grow">{item.title}</span>
                <span className={`small ${item.kind === 'date' ? 'when-date' : 'muted'}`}>
                  {date === today ? 'dziś' : `${shortDate(date)} · ${whenLabel(daysBetween(today, date))}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- Szybkie dodawanie ----------

function CalQuickAdd({ today, onMore }: { today: DateStr; onMore: (preset: Partial<FormInit>) => void }) {
  const [text, setText] = useState('');
  const save = useSaveQuick(today);
  const q = text.trim() ? parseCalendarQuick(text, today) : null;
  const ok = !!q?.title && (q.kind === 'task' ? true : !!q.date);
  const submit = () => {
    if (!q || !ok) return;
    save(q);
    setText('');
  };
  return (
    <section className="widget cal-quick">
      <form
        className="row gap"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="sr-only" htmlFor="cal-q">
          Szybkie dodawanie do kalendarza
        </label>
        <input id="cal-q" className="grow cal-q-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Np. Urodziny Oli 14.03 · Rachunek za prąd 10. co miesiąc" autoComplete="off" />
        <button className="btn primary small" type="submit" disabled={!ok}>
          Dodaj
        </button>
      </form>
      {q && q.title && (
        <div className="cal-preview" aria-live="polite">
          <span className="muted small">Rozpoznane:</span>
          <span className={`pill strong k-bg-${q.kind}`}>{QUICK_KIND_LABEL[q.kind]}</span>
          {q.date && <span className="pill">{q.kind === 'date' ? `${+q.date.slice(8)}.${q.date.slice(5, 7)}${q.year ? `.${q.year}` : ''} · co roku` : shortDate(q.date)}</span>}
          {q.time && <span className="pill">{q.time}</span>}
          {q.repeat && q.kind !== 'date' && <span className="pill">{repeatLabel(q.repeat, q.date ?? today)}</span>}
          {q.kind === 'routine' && <span className="pill">gdy nie zrobię: czeka, aż zrobię</span>}
          {q.kind === 'task' && <span className="pill">{q.date ? 'zaplanowane na ten dzień' : 'bez daty – trafi do Skrzynki'}</span>}
          {q.label && <span className="pill">{q.label === 'work' ? 'Praca' : 'Osobiste'}</span>}
          <button
            type="button"
            className="link-like small"
            onClick={() => {
              onMore({ type: q.kind, title: q.title, date: q.date, time: q.time, repeat: q.repeat, label: q.label, dateKind: q.dateKind, year: q.year });
              setText('');
            }}
          >
            Popraw
          </button>
        </div>
      )}
      {!text && <p className="muted small">Wpisz jednym zdaniem – data, godzina i powtarzanie rozpoznają się same. Albo dotknij dnia i „Dodaj na ten dzień”.</p>}
    </section>
  );
}

function useSaveQuick(today: DateStr) {
  const { dispatch } = useStore();
  const toast = useToast();
  return (q: QuickParse) => {
    const at = new Date().toISOString();
    if (q.kind === 'date' && q.date) {
      const d = parseDateStr(q.date);
      const person = q.title.replace(/^(urodziny|imieniny|rocznica)\s+/i, '').trim();
      const rec: ImportantDate = {
        id: newId(),
        title: q.title,
        person: q.dateKind === 'birthday' || q.dateKind === 'nameday' ? person || undefined : undefined,
        kind: q.dateKind ?? 'other',
        month: d.getMonth() + 1,
        day: d.getDate(),
        year: q.year,
        remindDays: 7,
        createdAt: at,
        updatedAt: at,
      };
      dispatch({ type: 'upsert', entity: 'dates', record: rec });
      toast({ text: `Zapisane: ${q.title}. Przypomnę tydzień wcześniej.`, actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'remove', entity: 'dates', id: rec.id }) });
    } else if (q.kind === 'task') {
      const id = newId();
      dispatch({ type: 'add', text: q.title, id });
      if (q.date) dispatch({ type: 'plan', id, date: q.date, priority: q.date === today });
      toast({ text: q.date ? `Zaplanowane: ${shortDate(q.date)}.` : 'Zapisane w Skrzynce.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'delete', id }) });
    } else {
      const rec: CalEntry = {
        id: newId(),
        title: q.title,
        type: q.kind === 'event' ? 'event' : 'routine',
        date: q.date ?? today,
        time: q.time,
        repeat: q.repeat,
        ifMissed: q.kind === 'routine' ? 'wait' : undefined,
        label: q.label,
        createdAt: at,
        updatedAt: at,
      };
      dispatch({ type: 'upsert', entity: 'events', record: rec });
      toast({ text: `Zapisane: ${q.title}.`, actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'remove', entity: 'events', id: rec.id }) });
    }
  };
}

// ---------- Formularz ----------

type RepeatMode = 'none' | 'day' | 'week' | 'month' | 'year';
interface FormInit {
  type: QuickParse['kind'];
  title: string;
  date: DateStr;
  time: string;
  repeat: Recurrence;
  label: CalEntry['label'];
  dateKind: QuickParse['dateKind'];
  year: number;
}

const TYPES: { id: QuickParse['kind']; label: string; hint: string }[] = [
  { id: 'event', label: 'Wydarzenie', hint: 'coś się dzieje' },
  { id: 'routine', label: 'Sprawa cykliczna', hint: 'coś do zrobienia' },
  { id: 'date', label: 'Ważna data', hint: 'urodziny, rocznica' },
  { id: 'task', label: 'Zadanie z datą', hint: 'jednorazowe' },
];
const WD_FULL = ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'nd.'];

function EntryForm({ entry, preset, today, onClose }: { entry?: CalEntry; preset: Partial<FormInit>; today: DateStr; onClose: () => void }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const saveQuick = useSaveQuick(today);
  const [type, setType] = useState<QuickParse['kind']>(entry?.type ?? preset.type ?? 'event');
  const [title, setTitle] = useState(entry?.title ?? preset.title ?? '');
  const [date, setDate] = useState(entry?.date ?? preset.date ?? today);
  const [time, setTime] = useState(entry?.time ?? preset.time ?? '');
  const r0 = entry?.repeat ?? preset.repeat;
  const [mode, setMode] = useState<RepeatMode>(r0?.freq ?? (type === 'routine' ? 'week' : 'none'));
  const [interval, setIntervalN] = useState(r0?.interval ?? 1);
  const [byDay, setByDay] = useState<number[]>(r0?.byDay ?? [weekday(entry?.date ?? preset.date ?? today)]);
  const [lastDay, setLastDay] = useState(r0?.monthDay === -1);
  const [until, setUntil] = useState(r0?.until ?? '');
  const [ifMissed, setIfMissed] = useState<'wait' | 'next'>(entry?.ifMissed ?? 'wait');
  const [label, setLabel] = useState<CalEntry['label']>(entry?.label ?? preset.label);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [taskDue, setTaskDue] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const repeat: Recurrence | undefined =
    mode === 'none'
      ? undefined
      : {
          freq: mode,
          interval: Math.max(1, interval),
          byDay: mode === 'week' ? (byDay.length ? [...byDay].sort() : [weekday(date)]) : undefined,
          monthDay: mode === 'month' ? (lastDay ? -1 : parseDateStr(date).getDate()) : undefined,
          until: until || undefined,
        };

  const save = () => {
    if (!title.trim()) return;
    if (type === 'date' || type === 'task') {
      if (type === 'task' && taskDue) {
        const id = newId();
        dispatch({ type: 'add', text: title.trim(), id });
        dispatch({ type: 'update', id, patch: { due: date } });
        toast({ text: `Termin: ${shortDate(date)}. Zadanie jest w Skrzynce.` });
      } else saveQuick({ kind: type, title: title.trim(), date, dateKind: preset.dateKind ?? 'other', year: preset.year });
      onClose();
      return;
    }
    const at = new Date().toISOString();
    const rec: CalEntry = {
      ...(entry ?? { id: newId(), createdAt: at }),
      title: title.trim(),
      type,
      date,
      time: time || undefined,
      repeat,
      ifMissed: type === 'routine' ? ifMissed : undefined,
      label,
      notes: notes.trim() || undefined,
      updatedAt: at,
    } as CalEntry;
    dispatch({ type: 'upsert', entity: 'events', record: rec });
    onClose();
  };

  const isEntry = type === 'event' || type === 'routine';
  return (
    <form
      className="widget entry-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h2>{entry ? 'Edytuj' : 'Dodaj do kalendarza'}</h2>
      {!entry && (
        <div className="type-grid" role="radiogroup" aria-label="Co to jest?">
          {TYPES.map((t) => (
            <button type="button" key={t.id} role="radio" aria-checked={type === t.id} className={`type-opt${type === t.id ? ' on' : ''}`} onClick={() => setType(t.id)}>
              <strong>{t.label}</strong>
              <span className="small muted">{t.hint}</span>
            </button>
          ))}
        </div>
      )}
      <label className="field">
        <span className="field-label">Nazwa</span>
        <input className="text-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={type === 'routine' ? 'np. Rachunek za prąd' : type === 'date' ? 'np. Urodziny Oli' : 'np. Dentysta'} autoFocus />
      </label>
      <div className="row gap wrap-row">
        <label className="field grow">
          <span className="field-label">{type === 'date' ? 'Data (powtarza się co roku)' : mode !== 'none' && isEntry ? 'Od kiedy' : 'Dzień'}</span>
          <input className="date-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        {isEntry && (
          <label className="field">
            <span className="field-label">Godzina (opcjonalnie)</span>
            <input className="date-input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        )}
      </div>
      {type === 'task' && (
        <div className="chips wrap" role="radiogroup" aria-label="Rodzaj daty">
          <button type="button" role="radio" aria-checked={!taskDue} className={`chip${!taskDue ? ' selected' : ''}`} onClick={() => setTaskDue(false)}>
            Zajmę się tym tego dnia
          </button>
          <button type="button" role="radio" aria-checked={taskDue} className={`chip${taskDue ? ' selected' : ''}`} onClick={() => setTaskDue(true)}>
            Termin – do kiedy
          </button>
        </div>
      )}
      {isEntry && (
        <div className="field">
          <span className="field-label">Powtarzaj</span>
          <div className="chips wrap" role="radiogroup" aria-label="Powtarzaj">
            {(
              [
                ['none', 'nie'],
                ['day', 'co … dni'],
                ['week', 'w dni tygodnia'],
                ['month', 'co miesiąc'],
                ['year', 'co rok'],
              ] as [RepeatMode, string][]
            ).map(([id, l]) => (
              <button type="button" key={id} role="radio" aria-checked={mode === id} className={`chip${mode === id ? ' selected' : ''}`} onClick={() => setMode(id)}>
                {l}
              </button>
            ))}
          </div>
          {mode === 'day' && (
            <label className="row gap small">
              co <input className="mini-input" type="number" min={1} max={365} value={interval} onChange={(e) => setIntervalN(+e.target.value || 1)} /> dni (1 = codziennie)
            </label>
          )}
          {mode === 'week' && (
            <div className="chips wrap" aria-label="Dni tygodnia">
              {WD_FULL.map((w, i) => (
                <button type="button" key={w} aria-pressed={byDay.includes(i)} className={`chip${byDay.includes(i) ? ' selected' : ''}`} onClick={() => setByDay((b) => (b.includes(i) ? b.filter((x) => x !== i) : [...b, i]))}>
                  {w}
                </button>
              ))}
            </div>
          )}
          {mode === 'month' && (
            <div className="chips wrap">
              <button type="button" className={`chip${!lastDay ? ' selected' : ''}`} onClick={() => setLastDay(false)}>
                {parseDateStr(date).getDate()}. dnia miesiąca
              </button>
              <button type="button" className={`chip${lastDay ? ' selected' : ''}`} onClick={() => setLastDay(true)}>
                ostatniego dnia
              </button>
            </div>
          )}
          {mode !== 'none' && (
            <>
              <span className="muted small">{repeat ? `${repeatLabel(repeat, date)}.` : ''}</span>
              <label className="row gap small">
                Do kiedy (opcjonalnie): <input className="date-input" type="date" value={until} min={date} onChange={(e) => setUntil(e.target.value)} />
              </label>
            </>
          )}
        </div>
      )}
      {type === 'routine' && (
        <div className="field">
          <span className="field-label">Gdy nie zrobię w terminie</span>
          <div className="welcome-opts" role="radiogroup" aria-label="Gdy nie zrobię w terminie">
            <button type="button" role="radio" aria-checked={ifMissed === 'wait'} className={`welcome-opt${ifMissed === 'wait' ? ' on' : ''}`} onClick={() => setIfMissed('wait')}>
              <span className="grow">
                <strong>Czeka, aż zrobię</strong>
                <span className="muted small"> · przechodzi na kolejne dni – np. rachunki</span>
              </span>
            </button>
            <button type="button" role="radio" aria-checked={ifMissed === 'next'} className={`welcome-opt${ifMissed === 'next' ? ' on' : ''}`} onClick={() => setIfMissed('next')}>
              <span className="grow">
                <strong>Wraca w następnym terminie</strong>
                <span className="muted small"> · ten raz mija, następny przyjdzie sam – np. podlewanie kwiatów</span>
              </span>
            </button>
          </div>
        </div>
      )}
      {isEntry && (
        <>
          <div className="field">
            <span className="field-label">Etykieta (opcjonalnie)</span>
            <div className="chips">
              {(
                [
                  ['work', 'Praca'],
                  ['personal', 'Osobiste'],
                ] as const
              ).map(([id, l]) => (
                <button type="button" key={id} aria-pressed={label === id} className={`chip${label === id ? ' selected' : ''}`} onClick={() => setLabel(label === id ? undefined : id)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span className="field-label">Notatka (opcjonalnie)</span>
            <textarea className="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="np. adres, link do spotkania, co zabrać" />
          </label>
        </>
      )}
      <div className="row gap wrap-row">
        <button className="btn primary small" type="submit" disabled={!title.trim() || !date}>
          {entry ? 'Zapisz' : 'Dodaj'}
        </button>
        <button className="btn ghost small" type="button" onClick={onClose}>
          Anuluj
        </button>
      </div>
      {entry && entry.type === 'routine' && !entry.endedOn && (
        <button
          type="button"
          className="link-like quiet-link small"
          onClick={() => {
            dispatch({ type: 'upsert', entity: 'events', record: { ...entry, endedOn: today } });
            toast({ text: 'Powtarzanie zakończone. Historia zostaje.' });
            onClose();
          }}
        >
          Już nieaktualne – zakończ powtarzanie
        </button>
      )}
      {entry &&
        (confirm ? (
          <div className="row gap wrap-row">
            <span className="small">Usunąć ten wpis razem z historią?</span>
            <button type="button" className="btn ghost small" onClick={() => setConfirm(false)}>
              Zostaw
            </button>
            <button
              type="button"
              className="btn soft small"
              onClick={() => {
                dispatch({ type: 'remove', entity: 'events', id: entry.id });
                onClose();
              }}
            >
              Usuń
            </button>
          </div>
        ) : (
          <button type="button" className="link-like quiet-link small" onClick={() => setConfirm(true)}>
            Usuń wpis
          </button>
        ))}
    </form>
  );
}
