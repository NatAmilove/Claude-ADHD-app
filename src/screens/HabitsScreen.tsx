import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { Habit, HabitGoal } from '../data/types';
import { moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { sortedHabits } from '../store/reducer';
import { useStore } from '../store/StoreContext';
import { countOn, doneOn, goalLabel, HABIT_SUGGESTIONS, UNITS, weekDays, weekSummary } from '../store/habits';
import { Icon } from '../components/Icon';
import { HabitTap } from '../components/HabitTap';

const DAY_LETTERS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'];

export function HabitsScreen({ today }: { today: string }) {
  const { state, dispatch } = useStore();
  const habits = sortedHabits(state);
  const [adding, setAdding] = useState(habits.length === 0);
  const [editing, setEditing] = useState<string | null>(null);
  const enabled = moduleOn(state, 'habits');
  const unused = HABIT_SUGGESTIONS.filter((s) => !habits.some((h) => h.name.toLowerCase() === s.name.toLowerCase()));

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head row">
        <div>
          <p className="eyebrow">Nawyki</p>
          <h1>Drobne rzeczy, które Ci służą</h1>
        </div>
        <a className="icon-btn" href={href({ name: 'modules' })} aria-label="Moje moduły" title="Moje moduły">
          <Icon name="grid" />
        </a>
      </header>

      {!enabled && (
        <div className="card soft">
          <p>Moduł Nawyki jest wyłączony. Twoje nawyki i historia są zapisane.</p>
          <button className="btn soft small" onClick={() => dispatch({ type: 'setModule', id: 'habits', on: true })}>
            Włącz Nawyki
          </button>
        </div>
      )}

      {habits.length > 0 && (
        <>
          <section className="section">
            <h2>Dziś</h2>
            <div className="habit-grid">
              {habits.map((h) => (
                <HabitTap key={h.id} habit={h} today={today} />
              ))}
            </div>
            <p className="hint">Dotknij, żeby odhaczyć. Przerwa w nawyku niczego nie psuje – każdy tydzień zaczyna się od nowa.</p>
          </section>

          <section className="section">
            <h2>Ten tydzień</h2>
            <div className="list">
              {habits.map((h) =>
                editing === h.id ? (
                  <HabitForm
                    key={h.id}
                    initial={h}
                    onSave={(name, emoji, goal, unit) => {
                      dispatch({ type: 'updateHabit', id: h.id, patch: { name, emoji, goal, unit } });
                      setEditing(null);
                    }}
                    onCancel={() => setEditing(null)}
                    onDelete={() => {
                      dispatch({ type: 'deleteHabit', id: h.id });
                      setEditing(null);
                    }}
                    onMove={(dir) => dispatch({ type: 'moveHabit', id: h.id, dir })}
                  />
                ) : (
                  <HabitWeek key={h.id} habit={h} today={today} onEdit={() => setEditing(h.id)} />
                ),
              )}
            </div>
          </section>
        </>
      )}

      {adding ? (
        <section className="section">
          <h2>{habits.length === 0 ? 'Od czego chcesz zacząć?' : 'Nowy nawyk'}</h2>
          {habits.length === 0 && (
            <p className="muted small">Wystarczy jeden albo dwa. Zawsze możesz coś dodać lub zmienić.</p>
          )}
          {unused.length > 0 && (
            <div className="chips wrap">
              {unused.map((s) => (
                <button
                  key={s.name}
                  className="chip"
                  onClick={() => dispatch({ type: 'addHabit', name: s.name, emoji: s.emoji, goal: s.goal, unit: s.unit })}
                >
                  {s.emoji} {s.name} <span className="muted small">· {goalLabel(s.goal, s.unit)}</span>
                </button>
              ))}
            </div>
          )}
          <HabitForm
            onSave={(name, emoji, goal, unit) => {
              dispatch({ type: 'addHabit', name, emoji, goal, unit });
              if (habits.length > 0) setAdding(false);
            }}
            onCancel={habits.length > 0 ? () => setAdding(false) : undefined}
          />
        </section>
      ) : (
        <button className="btn ghost" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} /> Dodaj nawyk
        </button>
      )}
    </main>
  );
}

function HabitWeek({ habit, today, onEdit }: { habit: Habit; today: string; onEdit: () => void }) {
  const { state } = useStore();
  const numbers = moduleOn(state, 'numbers');
  const week = weekSummary(state, habit, today);
  const days = weekDays(today);
  const weekly = habit.goal.per === 'week';

  return (
    <div className="card habit-week">
      <div className="row between">
        <div>
          <strong>
            {habit.emoji ? `${habit.emoji} ` : ''}
            {habit.name}
          </strong>
          <p className="muted small">{goalLabel(habit.goal, habit.unit)}</p>
        </div>
        <button className="icon-btn tiny" aria-label={`Edytuj: ${habit.name}`} onClick={onEdit}>
          <Icon name="edit" size={18} />
        </button>
      </div>
      <div className="week-dots" aria-label="Ten tydzień">
        {days.map((d, i) => {
          const c = countOn(state, habit.id, d);
          const full = weekly ? c > 0 : doneOn(state, habit, d);
          const some = !full && c > 0;
          return (
            <span key={d} className={`wd${full ? ' on' : some ? ' some' : ''}${d === today ? ' today' : ''}${d > today ? ' future' : ''}`}>
              <i />
              <small>{DAY_LETTERS[i]}</small>
            </span>
          );
        })}
      </div>
      {weekly && week.met ? (
        <p className="small accent">Na ten tydzień – jest. Wszystko ponad to to bonus.</p>
      ) : numbers ? (
        <p className="muted small">
          {weekly
            ? `W tym tygodniu: ${week.value} z ${week.target}`
            : week.value > 0
              ? `Dni z celem w tym tygodniu: ${week.value}`
              : 'Nowy tydzień, czysta karta.'}
        </p>
      ) : null}
    </div>
  );
}

function HabitForm({
  initial,
  onSave,
  onCancel,
  onDelete,
  onMove,
}: {
  initial?: Habit;
  onSave: (name: string, emoji: string | undefined, goal: HabitGoal, unit: string | undefined) => void;
  onCancel?: () => void;
  onDelete?: () => void;
  onMove?: (dir: -1 | 1) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [emoji, setEmoji] = useState(initial?.emoji ?? '');
  const [goal, setGoal] = useState<HabitGoal>(initial?.goal ?? { times: 1, per: 'day' });
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [ownUnit, setOwnUnit] = useState(!!initial?.unit && !UNITS.some((u) => u.id === initial.unit));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const max = goal.per === 'day' ? 30 : 7;
  const unitFinal = goal.per === 'day' ? unit.trim() || undefined : undefined;

  const submit = () => {
    if (!name.trim()) return;
    onSave(name.trim(), emoji.trim() || undefined, goal, unitFinal);
    if (!initial) {
      setName('');
      setEmoji('');
      setUnit('');
      setOwnUnit(false);
      setGoal({ times: 1, per: 'day' });
    }
  };

  return (
    <form
      className="card soft habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="row gap">
        <input
          className="text-input emoji-input"
          value={emoji}
          onChange={(e) => setEmoji(e.target.value)}
          placeholder="🙂"
          aria-label="Ikonka (opcjonalnie)"
          maxLength={4}
        />
        <input
          className="text-input grow"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Np. witaminy, 10 minut ruchu"
          aria-label="Nazwa nawyku"
          maxLength={60}
        />
      </div>
      <div className="chips">
        <button
          type="button"
          className={`chip${goal.per === 'day' ? ' selected' : ''}`}
          onClick={() => setGoal({ times: Math.min(goal.times, 20), per: 'day' })}
        >
          Dziennie
        </button>
        <button
          type="button"
          className={`chip${goal.per === 'week' ? ' selected' : ''}`}
          onClick={() => setGoal({ times: Math.min(goal.times, 7), per: 'week' })}
        >
          W tygodniu
        </button>
      </div>
      <div className="row gap stepper">
        <button
          type="button"
          className="icon-btn soft"
          aria-label="Mniej"
          onClick={() => setGoal({ ...goal, times: Math.max(1, goal.times - 1) })}
        >
          <Icon name="minus" size={18} />
        </button>
        <span className="stepper-value">{goalLabel(goal, unitFinal)}</span>
        <button
          type="button"
          className="icon-btn soft"
          aria-label="Więcej"
          onClick={() => setGoal({ ...goal, times: Math.min(max, goal.times + 1) })}
        >
          <Icon name="plus" size={18} />
        </button>
      </div>
      {goal.per === 'day' && (
        <div className="field">
          <span className="field-label">Co liczysz? (opcjonalnie – wtedy zobaczysz np. „3 z 6 szklanek”)</span>
          <div className="chips wrap">
            <button type="button" className={`chip${!unit && !ownUnit ? ' selected' : ''}`} onClick={() => { setUnit(''); setOwnUnit(false); }}>
              Tylko odhaczam
            </button>
            {UNITS.map((u) => (
              <button type="button" key={u.id} className={`chip${unit === u.id ? ' selected' : ''}`} onClick={() => { setUnit(u.id); setOwnUnit(false); }}>
                {u.forms[1]}
              </button>
            ))}
            <button type="button" className={`chip${ownUnit ? ' selected' : ''}`} onClick={() => { setOwnUnit(true); setUnit(''); }}>
              Własne…
            </button>
          </div>
          {ownUnit && (
            <input className="text-input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="np. kubki, serie, kroki" aria-label="Własna jednostka" maxLength={20} autoFocus />
          )}
        </div>
      )}
      <div className="row gap wrap-row">
        <button type="submit" className="btn primary small" disabled={!name.trim()}>
          {initial ? 'Zapisz' : 'Dodaj'}
        </button>
        {onCancel && (
          <button type="button" className="btn ghost small" onClick={onCancel}>
            Anuluj
          </button>
        )}
        {onMove && (
          <>
            <button type="button" className="icon-btn tiny" aria-label="Wyżej" onClick={() => onMove(-1)}>
              <Icon name="up" size={18} />
            </button>
            <button type="button" className="icon-btn tiny" aria-label="Niżej" onClick={() => onMove(1)}>
              <Icon name="down" size={18} />
            </button>
          </>
        )}
      </div>
      {onDelete &&
        (confirmDelete ? (
          <div className="row gap wrap-row">
            <span className="small">Usunąć nawyk razem z historią?</span>
            <button type="button" className="btn ghost small" onClick={() => setConfirmDelete(false)}>
              Zostaw
            </button>
            <button type="button" className="btn soft small" onClick={onDelete}>
              Usuń
            </button>
          </div>
        ) : (
          <button type="button" className="link-like quiet-link small" onClick={() => setConfirmDelete(true)}>
            Usuń nawyk
          </button>
        ))}
    </form>
  );
}
