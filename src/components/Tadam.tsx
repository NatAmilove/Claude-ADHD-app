import { useState } from 'react';
import type { AppData, DateStr, Task } from '../data/types';
import { moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { newId } from '../lib/id';
import { sortedHabits } from '../store/reducer';
import { doneOn } from '../store/habits';
import { tadamExtras, tadamFor } from '../store/selectors';
import { useStore } from '../store/StoreContext';
import { useToast } from './Toast';
import { Icon } from './Icon';

/** Wpisy ta-dam danego dnia: zrobione sprawy oraz (z modułem Nawyki) nawyki z osiągniętym celem. */
export function TadamList({ date, limit }: { date: DateStr; limit?: number }) {
  const { state } = useStore();
  const tasks = tadamFor(state, date);
  const habits = moduleOn(state, 'habits') ? sortedHabits(state).filter((h) => doneOn(state, h, date)) : [];
  const extras = tadamExtras(state, date);
  const shown = limit ? tasks.slice(0, limit) : tasks;
  const hidden = tasks.length - shown.length;

  if (tasks.length === 0 && habits.length === 0 && extras.length === 0) return null;
  return (
    <ul className="tadam-list">
      {shown.map((t) => (
        <TadamItem key={t.id} task={t} />
      ))}
      {extras.map((x) => (
        <li key={x.id} className="tadam-item">
          <span className="tadam-mark" aria-hidden="true">
            {x.mark}
          </span>
          <a href={x.href}>{x.title}</a>
        </li>
      ))}
      {habits.map((h) => (
        <li key={h.id} className="tadam-item habit">
          <span className="tadam-mark" aria-hidden="true">
            {h.emoji ?? '✓'}
          </span>
          <span>{h.name}</span>
        </li>
      ))}
      {hidden > 0 && (
        <li className="tadam-more">
          <a href={href({ name: 'tadam' })}>i jeszcze więcej – zobacz wszystko</a>
        </li>
      )}
    </ul>
  );
}

function TadamItem({ task }: { task: Task }) {
  return (
    <li className={`tadam-item${task.rest ? ' rest' : ''}`}>
      <span className="tadam-mark" aria-hidden="true">
        {task.rest ? '🌿' : '✓'}
      </span>
      <a href={href({ name: 'task', id: task.id })}>{task.title}</a>
    </li>
  );
}

/** Dopisanie rzeczy zrobionej spoza planu oraz odpoczynku. */
export function TadamAdd() {
  const { dispatch } = useStore();
  const toast = useToast();
  const [text, setText] = useState('');

  const add = (value: string, rest = false) => {
    const id = newId();
    dispatch({ type: 'addDone', text: value, rest, id });
    toast({ text: rest ? 'Odpoczynek się liczy.' : 'Ta-dam!', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'delete', id }) });
  };

  return (
    <>
      <form
        className="quick-add small"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          add(text);
          setText('');
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Coś zrobione spoza planu? Dopisz"
          aria-label="Dopisz, co już zrobione"
        />
        <button className="icon-btn primary" type="submit" aria-label="Dopisz do ta-dam" disabled={!text.trim()}>
          <Icon name="check" size={18} />
        </button>
      </form>
      <div className="chips wrap">
        <button className="chip" onClick={() => add('Odpoczynek', true)}>
          🌿 Był odpoczynek
        </button>
      </div>
    </>
  );
}

/** Sekcja na ekranie Dzisiaj. Lista rzeczy, które już się udały – zamiast samej listy „do zrobienia”. */
export function TadamSection({ today }: { today: DateStr }) {
  const { state } = useStore();
  const any = tadamCount(state, today) > 0;
  return (
    <section className="section tadam">
      <div className="section-head">
        <h2>Ta-dam! Dziś zrobione</h2>
        <a className="link-like small" href={href({ name: 'tadam' })}>
          Poprzednie dni
        </a>
      </div>
      {any ? (
        <TadamList date={today} limit={6} />
      ) : (
        <p className="empty">Tu zbierają się rzeczy zrobione dziś. Wszystko się liczy – także te małe i odpoczynek.</p>
      )}
      <TadamAdd />
    </section>
  );
}

/** Ile wpisów ta-dam ma dany dzień (sprawy, odpoczynek, kolekcje, decyzje, nawyki z celem). */
export function tadamCount(state: AppData, date: DateStr): number {
  const habits = moduleOn(state, 'habits') ? sortedHabits(state).filter((h) => doneOn(state, h, date)).length : 0;
  return tadamFor(state, date).length + tadamExtras(state, date).length + habits;
}
