import { useState } from 'react';
import { Icon } from './Icon';

interface Props {
  placeholder?: string;
  onAdd: (text: string) => void;
  autoFocus?: boolean;
}

/** Jedno pole, Enter i gotowe. Bez wymaganych kategorii, terminów i priorytetów. */
export function QuickAdd({ placeholder = 'Co chodzi Ci po głowie?', onAdd, autoFocus }: Props) {
  const [text, setText] = useState('');

  const submit = () => {
    if (!text.trim()) return;
    onAdd(text);
    setText('');
  };

  return (
    <form
      className="quick-add"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label="Szybko zapisz sprawę"
        enterKeyHint="done"
        autoFocus={autoFocus}
      />
      <button type="submit" className="icon-btn primary" aria-label="Zapisz" disabled={!text.trim()}>
        <Icon name="plus" />
      </button>
    </form>
  );
}
