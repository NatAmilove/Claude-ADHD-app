import type { Habit } from '../data/types';
import { moduleOn } from '../data/modules';
import { useStore } from '../store/StoreContext';
import { countOn, dayTarget, unitCount, unitWord } from '../store/habits';
import { useToast } from './Toast';
import { Icon } from './Icon';

/**
 * Odhaczenie nawyku jednym dotknięciem. Kropki pokazują dzisiejszy cel.
 * Nawyk z jednostką (np. szklanki) zawsze pokazuje licznik „3 z 6 szklanek” – żeby nie trzeba było liczyć w pamięci.
 * Pozostałe liczby tylko z modułem „Liczby i postęp”.
 */
export function HabitTap({ habit, today }: { habit: Habit; today: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const count = countOn(state, habit.id, today);
  const target = dayTarget(habit);
  const done = count >= target;
  const numbers = moduleOn(state, 'numbers');
  const unit = habit.goal.per === 'day' ? habit.unit : undefined;

  const tap = () => {
    dispatch({ type: 'logHabit', habitId: habit.id, date: today, delta: 1 });
    const reached = count + 1 === target;
    toast({
      text: reached ? `${habit.name}: na dziś jest.` : unit ? `${habit.name}: +1 ${unitWord(unit, 1)}.` : `${habit.name}: zapisane.`,
      actionLabel: 'Cofnij',
      onAction: () => dispatch({ type: 'logHabit', habitId: habit.id, date: today, delta: -1 }),
    });
  };

  return (
    <div className={`habit-tap-wrap${done ? ' done' : ''}`}>
      <button className={`habit-tap${done ? ' done' : ''}`} onClick={tap} aria-label={`${habit.name} – ${unit ? `dodaj 1 ${unitWord(unit, 1)}` : 'odhacz'}`}>
        {habit.emoji && <span className="habit-emoji" aria-hidden="true">{habit.emoji}</span>}
        <span className="habit-name">{habit.name}</span>
        {unit ? (
          <span className="habit-unit">{unitCount(unit, count, target)}</span>
        ) : numbers ? (
          <span className="habit-count">
            {count}
            {target > 1 ? `/${target}` : ''}
          </span>
        ) : null}
        {!numbers && target > 1 && target <= 10 ? (
          <span className="dots" aria-hidden="true">
            {Array.from({ length: target }, (_, i) => (
              <i key={i} className={i < count ? 'on' : ''} />
            ))}
          </span>
        ) : !unit && !numbers && done ? (
          <span className="habit-check" aria-hidden="true">✓</span>
        ) : null}
      </button>
      {count > 0 && (target > 1 || unit) && (
        <button
          className="habit-minus"
          aria-label={`${habit.name} – odejmij 1`}
          title="Odejmij 1"
          onClick={() => dispatch({ type: 'logHabit', habitId: habit.id, date: today, delta: -1 })}
        >
          <Icon name="minus" size={14} />
        </button>
      )}
    </div>
  );
}
