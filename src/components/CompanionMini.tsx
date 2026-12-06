import { moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { petMood } from '../store/pet';
import { PetArt } from './Pet';

/** Mały towarzysz na ekranie Dzisiaj – reaguje na listę ta-dam. */
export function CompanionMini({ today }: { today: string }) {
  const { state } = useStore();
  if (!moduleOn(state, 'companion')) return null;
  if (!state.pet) {
    return (
      <a className="card companion-mini empty-card" href={href({ name: 'companion' })}>
        <span className="muted">Moduł Towarzysz jest włączony. Wybierz swojego towarzysza →</span>
      </a>
    );
  }
  const mood = petMood(state, today);
  return (
    <a className="card companion-mini" href={href({ name: 'companion' })}>
      <PetArt pet={state.pet} happy={mood.happy} size={76} />
      <span className="small">{mood.text}</span>
    </a>
  );
}
