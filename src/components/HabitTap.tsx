import type { Habit } from '../data/types';
import { moduleOn } from '../data/modules';
import { useStore } from '../store/StoreContext';
import { countOn, dayTarget } from '../store/habits';
import { useToast } from './Toast';

/** Odhaczenie nawyku jednym dotknięciem. Kropki pokazują dzisiejszy cel; liczby tylko z modułem „Liczby i postęp”. */
export function HabitTap({ habit, today }: { habit: Habit; today: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const count = countOn(state, habit.id, today);
  const target = dayTarget(habit);
  const done = count >= target;
  const numbers = moduleOn(state, 'numbers');

  const tap = () => {
    dispatch({ type: 'logHabit', habitId: habit.id, date: today, delta: 1 });
    const reached = count + 1 === target;
    toast({
      text: reached ? `${habit.name}: na dziś jest.` : `${habit.name}: zapisane.`,
      actionLabel: 'Cofnij',
      onAction: () => dispatch({ type: 'logHabit', habitId: habit.id, date: today, delta: -1 }),
    });
  };

  return (
    <button className={`habit-tap${done ? ' done' : ''}`} onClick={tap} aria-label={`${habit.name} – odhacz`}>
      {habit.emoji && <span className="habit-emoji" aria-hidden="true">{habit.emoji}</span>}
      <span className="habit-name">{habit.name}</span>
      {numbers ? (
        <span className="habit-count">
          {count}
          {target > 1 ? `/${target}` : ''}
        </span>
      ) : target > 1 && target <= 10 ? (
        <span className="dots" aria-hidden="true">
          {Array.from({ length: target }, (_, i) => (
            <i key={i} className={i < count ? 'on' : ''} />
          ))}
        </span>
      ) : done ? (
        <span className="habit-check" aria-hidden="true">✓</span>
      ) : null}
    </button>
  );
}
