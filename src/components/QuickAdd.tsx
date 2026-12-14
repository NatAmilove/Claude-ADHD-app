import { useState } from 'react';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { dictationSupported, useDictation } from '../lib/useDictation';

interface Props {
  placeholder?: string;
  onAdd: (text: string) => void;
  autoFocus?: boolean;
}

/** Jedno pole, Enter i gotowe. Bez wymaganych kategorii, terminów i priorytetów. Można też podyktować. */
export function QuickAdd({ placeholder = 'Co chodzi Ci po głowie?', onAdd, autoFocus }: Props) {
  const [text, setText] = useState('');
  const [base, setBase] = useState('');
  const toast = useToast();
  const mic = useDictation(
    (finalText, interim) => setText(join(base, finalText + interim)),
    (msg) => toast({ text: msg }),
  );

  const submit = () => {
    if (!text.trim()) return;
    mic.stop();
    onAdd(text);
    setText('');
  };

  const toggleMic = () => {
    if (!mic.listening) setBase(text);
    mic.toggle();
  };

  return (
    <form
      className={`quick-add${mic.listening ? ' listening' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={mic.listening ? 'Słucham… mów spokojnie' : placeholder}
        aria-label="Szybko zapisz sprawę"
        enterKeyHint="done"
        autoFocus={autoFocus}
      />
      {dictationSupported() && (
        <button
          type="button"
          className={`icon-btn mic-btn${mic.listening ? ' on' : ''}`}
          aria-label={mic.listening ? 'Zakończ dyktowanie' : 'Dyktuj'}
          aria-pressed={mic.listening}
          title="Dyktuj – mowa zamienia się w tekst"
          onClick={toggleMic}
        >
          <Icon name="mic" />
        </button>
      )}
      <button type="submit" className="icon-btn primary" aria-label="Zapisz" disabled={!text.trim()}>
        <Icon name="plus" />
      </button>
      <span className="sr-only" aria-live="polite">
        {mic.listening ? 'Słucham' : ''}
      </span>
    </form>
  );
}

/** Dyktowany tekst dopisuje się do tego, co już było w polu. */
function join(before: string, spoken: string): string {
  const s = spoken.trim();
  if (!s) return before;
  const first = before.trim() ? s : s.charAt(0).toUpperCase() + s.slice(1);
  return before.trim() ? `${before.trimEnd()} ${first}` : first;
}
