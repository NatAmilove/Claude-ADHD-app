import { BackBar } from '../components/BackBar';
import { useState } from 'react';
import type { GadgetSlot, PetSpecies } from '../data/types';
import { moduleOn } from '../data/modules';
import { href } from '../lib/router';
import { plural } from '../lib/plural';
import { useStore } from '../store/StoreContext';
import { GADGETS, SLOT_LABEL, SPECIES, petMood, sparkBalance } from '../store/pet';
import { Icon } from '../components/Icon';
import { PetArt } from '../components/Pet';
import { useToast } from '../components/Toast';

const SLOTS: GadgetSlot[] = ['hat', 'neck', 'place'];

export const sparksLabel = (n: number) => `${n} ${plural(n, ['iskierka', 'iskierki', 'iskierek'])}`;

export function CompanionScreen({ today }: { today: string }) {
  const { state, dispatch } = useStore();
  const pet = state.pet;
  const [changing, setChanging] = useState(false);

  return (
    <main className="screen">
      <BackBar />
      <header className="screen-head row">
        <div>
          <p className="eyebrow">Towarzysz</p>
          <h1>{pet && !changing ? pet.name : 'Kto będzie Ci towarzyszyć?'}</h1>
        </div>
        <a className="icon-btn" href={href({ name: 'modules' })} aria-label="Moje moduły" title="Moje moduły">
          <Icon name="grid" />
        </a>
      </header>

      {!moduleOn(state, 'companion') && (
        <div className="card soft">
          <p>Moduł Towarzysz jest wyłączony. {pet ? `${pet.name} czeka spokojnie, a iskierki się nie przepalą.` : ''}</p>
          <button className="btn soft small" onClick={() => dispatch({ type: 'setModule', id: 'companion', on: true })}>
            Włącz Towarzysza
          </button>
        </div>
      )}

      {!pet || changing ? (
        <Adopt
          current={pet?.species}
          currentName={pet?.name}
          onDone={(species, name) => {
            dispatch({ type: 'adoptPet', species, name });
            setChanging(false);
          }}
          onCancel={pet ? () => setChanging(false) : undefined}
        />
      ) : (
        <PetHome today={today} onChange={() => setChanging(true)} />
      )}
    </main>
  );
}

function Adopt({
  current,
  currentName,
  onDone,
  onCancel,
}: {
  current?: PetSpecies;
  currentName?: string;
  onDone: (s: PetSpecies, name: string) => void;
  onCancel?: () => void;
}) {
  const [species, setSpecies] = useState<PetSpecies>(current ?? 'cat');
  const defaultName = (s: PetSpecies) => SPECIES.find((x) => x.id === s)!.defaultName;
  const [name, setName] = useState(currentName ?? defaultName(current ?? 'cat'));
  const [touched, setTouched] = useState(!!currentName);

  return (
    <section className="section">
      <p className="muted">
        Towarzysz cieszy się z Twojego dnia. Nigdy nie choruje, nie głodnieje i nie jest smutny przez Ciebie – nawet gdy nie
        zaglądasz przez tydzień.
      </p>
      <div className="species-grid">
        {SPECIES.map((s) => (
          <button
            key={s.id}
            className={`species-card${species === s.id ? ' selected' : ''}`}
            onClick={() => {
              setSpecies(s.id);
              if (!touched) setName(s.defaultName);
            }}
            aria-pressed={species === s.id}
          >
            <PetArt species={s.id} size={96} happy={species === s.id} />
            <span>{s.label}</span>
          </button>
        ))}
      </div>
      <label className="field">
        <span className="field-label">Imię</span>
        <input
          className="text-input"
          value={name}
          maxLength={30}
          onChange={(e) => {
            setName(e.target.value);
            setTouched(true);
          }}
        />
      </label>
      <div className="row gap">
        <button className="btn primary" disabled={!name.trim()} onClick={() => onDone(species, name)}>
          {current ? 'Zapisz' : 'Zaczynamy'}
        </button>
        {onCancel && (
          <button className="btn ghost" onClick={onCancel}>
            Anuluj
          </button>
        )}
      </div>
      {current && <p className="hint">Kupione gadżety zostają – pasują na każdego.</p>}
    </section>
  );
}

function PetHome({ today, onChange }: { today: string; onChange: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const pet = state.pet!;
  const mood = petMood(state, today);
  const balance = sparkBalance(state);

  return (
    <>
      <section className="card pet-scene">
        <PetArt pet={pet} happy={mood.happy} size={220} />
        <p className="pet-speech">{mood.text}</p>
      </section>

      <section className="card soft sparks">
        <strong>✨ {sparksLabel(balance)}</strong>
        <p className="muted small">
          Iskierkę dostajesz za każdą rzecz na liście ta-dam (także odpoczynek) i za każdy dzień, w którym tu zajrzysz.
          Iskierki nigdy nie wygasają.
        </p>
      </section>

      {SLOTS.map((slot) => (
        <section key={slot} className="section">
          <h2>{SLOT_LABEL[slot]}</h2>
          <div className="gadget-grid">
            {GADGETS.filter((g) => g.slot === slot).map((g) => {
              const owned = pet.owned.includes(g.id);
              const wearing = pet.wearing[slot] === g.id;
              const afford = balance >= g.price;
              return (
                <div key={g.id} className={`gadget${wearing ? ' wearing' : ''}`}>
                  <PetArt
                    pet={{ ...pet, wearing: { [slot]: g.id } }}
                    size={72}
                  />
                  <span className="gadget-name">{g.name}</span>
                  {owned ? (
                    <button
                      className={`btn small ${wearing ? 'ghost' : 'soft'}`}
                      onClick={() => dispatch({ type: 'wearGadget', slot, id: wearing ? undefined : g.id })}
                    >
                      {wearing ? 'Zdejmij' : 'Załóż'}
                    </button>
                  ) : (
                    <button
                      className="btn small soft"
                      disabled={!afford}
                      onClick={() => {
                        dispatch({ type: 'buyGadget', id: g.id });
                        toast({ text: `${pet.name} ma nowy gadżet: ${g.name.toLowerCase()}.` });
                      }}
                      title={afford ? undefined : 'Jeszcze chwilka – iskierki same się zbierają'}
                    >
                      ✨ {g.price}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <button className="link-like quiet-link" onClick={onChange}>
        Zmień imię lub zwierzaka
      </button>
    </>
  );
}
