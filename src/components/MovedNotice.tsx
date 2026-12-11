import { useState } from 'react';
import type { AppData } from '../data/types';
import { markVersionSeen } from '../data/changelog';
import { navigate } from '../lib/router';
import { useStore } from '../store/StoreContext';
import { Icon } from './Icon';

/** Jednorazowa (na urządzenie) informacja po uproszczeniu w wersji 0.3.0: co gdzie się przeniosło. */
const KEY = 'spokojny-dzien:notice:v030';
/** Konta założone później znają już nowy układ. */
const LAYOUT_SINCE = '2026-12-12';

const seen = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
};

export function movedNoticeLines(state: AppData): string[] {
  const lines = ['Lista zakupów, Kolekcje i Chcę kupić są teraz razem w zakładce Moje listy. Wszystko zostało – także wspólne listy i linki zaproszeń.'];
  const usedWork = !!state.settings?.modules?.work || (state.projects ?? []).length > 0 || (state.timeEntries ?? []).length > 0;
  if (usedWork)
    lines.push('Projekty są teraz w Skrzynce (filtr Projekty) i można je dzielić na etapy. Stoper, wpisy czasu i podsumowania są w Więcej → Czas pracy. Wszystkie wpisy zostały.');
  if (state.tasks.some((t) => t.category && !t.areas))
    lines.push('Kategorie zmieniły się w obszary życia (np. Dom, Praca, Zdrowie). Sprawa może mieć kilka obszarów. Gotowanie trafiło do obszaru Dom.');
  if (state.tasks.some((t) => t.projectId))
    lines.push('Zadania przypisane do projektu są teraz jego etapami – znajdziesz je na ekranie projektu.');
  lines.push('Nowość: dużą sprawę możesz zamienić w projekt i podzielić na etapy – „zjedz słonia po kawałku”.');
  return lines;
}

export function movedNoticePending(state: AppData): boolean {
  const onboarded = state.settings?.onboardedAt;
  return !!onboarded && onboarded < LAYOUT_SINCE && !seen();
}

export function MovedNotice({ onClose }: { onClose: () => void }) {
  const { state } = useStore();
  const [lines] = useState(() => movedNoticeLines(state));
  const close = (to?: 'lists') => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* brak dostępu do pamięci – trudno, pokaże się jeszcze raz */
    }
    // Ta informacja zastępuje kartę „Nowa wersja”.
    markVersionSeen();
    onClose();
    if (to) navigate({ name: to });
  };
  return (
    <section className="card whats-new moved-notice" aria-labelledby="moved-head">
      <h2 id="moved-head">
        <Icon name="move" size={16} /> Kilka rzeczy zmieniło miejsce
      </h2>
      <p className="muted small">Aplikacja jest teraz prostsza. Nic nie zginęło – oto, gdzie co znajdziesz:</p>
      <ul className="moved-list">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <div className="row gap wrap">
        <button className="btn soft small" onClick={() => close('lists')}>
          Zobacz Moje listy
        </button>
        <button className="btn ghost small" onClick={() => close()}>
          Rozumiem
        </button>
      </div>
    </section>
  );
}
