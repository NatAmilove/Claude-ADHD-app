import type { ReactNode } from 'react';
import { href, useRoute } from '../lib/router';
import { parentOf } from '../lib/structure';
import { useToday } from '../lib/useToday';
import { useStore } from '../store/StoreContext';
import { Icon } from './Icon';

/** Górny pasek z powrotem do ekranu nadrzędnego (np. „‹ Kolekcje”). Opcjonalne przyciski po prawej. */
export function BackBar({ children }: { children?: ReactNode }) {
  const route = useRoute();
  const today = useToday();
  const { state } = useStore();
  const parent = parentOf(route, state, today);
  return (
    <div className="top-bar">
      {parent ? (
        <a className="back-link" href={href(parent.route)} aria-label={`Wróć: ${parent.label}`}>
          <Icon name="back" size={18} />
          <span>{parent.label}</span>
        </a>
      ) : (
        <span />
      )}
      {children}
    </div>
  );
}
