import { useState } from 'react';
import { useStore } from '../store/StoreContext';
import { allAreas, newAreaId } from '../store/areas';
import { Icon } from './Icon';

/** Wybór obszarów życia: kilka naraz, plus własny obszar. */
export function AreaPicker({ value, onChange, label = 'Obszary życia' }: { value: string[]; onChange: (areas: string[]) => void; label?: string }) {
  const { state, dispatch } = useStore();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const areas = allAreas(state);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((a) => a !== id) : [...value, id]);
  const add = () => {
    const n = name.trim();
    if (!n) return;
    const existing = areas.find((a) => a.name.toLowerCase() === n.toLowerCase());
    const id = existing?.id ?? newAreaId(state, n);
    if (!existing) dispatch({ type: 'addArea', id, name: n });
    if (!value.includes(id)) onChange([...value, id]);
    setName('');
    setAdding(false);
  };
  return (
    <div className="field">
      <span className="field-label" id="area-label">
        {label} <span className="muted small">– można wybrać kilka</span>
      </span>
      <div className="chips wrap" role="group" aria-labelledby="area-label">
        {areas.map((a) => (
          <button key={a.id} type="button" aria-pressed={value.includes(a.id)} className={`chip${value.includes(a.id) ? ' selected' : ''}`} onClick={() => toggle(a.id)}>
            {a.name}
          </button>
        ))}
        {adding ? (
          <span className="row gap area-add">
            <input
              className="mini-input"
              autoFocus
              value={name}
              maxLength={40}
              placeholder="np. Ogród"
              aria-label="Nazwa nowego obszaru"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') add();
                if (e.key === 'Escape') setAdding(false);
              }}
            />
            <button type="button" className="btn soft small" onClick={add}>
              Dodaj
            </button>
          </span>
        ) : (
          <button type="button" className="chip outline" onClick={() => setAdding(true)}>
            <Icon name="plus" size={14} /> Własny obszar
          </button>
        )}
      </div>
    </div>
  );
}
