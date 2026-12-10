import type { ModuleId } from '../data/types';
import { moduleOn } from '../data/modules';
import { useStore } from '../store/StoreContext';

/** Spokojna informacja, gdy ktoś wejdzie na ekran wyłączonego modułu. Dane zostają. */
export function ModuleOff({ id, name }: { id: ModuleId; name: string }) {
  const { state, dispatch } = useStore();
  if (moduleOn(state, id)) return null;
  return (
    <div className="card soft">
      <p>Moduł {name} jest wyłączony. Wszystkie zapisane tu rzeczy zostają.</p>
      <button className="btn soft small" onClick={() => dispatch({ type: 'setModule', id, on: true })}>
        Włącz moduł
      </button>
    </div>
  );
}
