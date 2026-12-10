import type { AppData } from '../data/types';
import { isAppData } from '../data/storage';
import { KINDS, collectChanges, emptySynced, splitRemote, type Change } from '../sync/changes';
import type { RemoteBundle } from './reducer';

/**
 * Kopia zapasowa → paczka rekordów do połączenia z danymi na urządzeniu.
 * Obsługuje oba formaty: plik z „Pobierz kopię” (cały stan aplikacji) i eksport z serwera (lista rekordów).
 * Łączenie idzie jak synchronizacja: wygrywa nowsza wersja, nic nie jest kasowane.
 */
export function backupToBundle(json: unknown): { bundle: Required<RemoteBundle>; count: number } | null {
  let changes: Change[];
  if (isAppData(json)) {
    const data: AppData = { ...json, tasks: json.tasks.filter((t) => !t.demo) };
    changes = collectChanges(data, emptySynced()).filter((c) => !c.deleted);
  } else if (json && typeof json === 'object' && Array.isArray((json as { records?: unknown }).records)) {
    changes = ((json as { records: unknown[] }).records as Partial<Change>[]).filter(
      (c): c is Change =>
        !!c && KINDS.includes(c.kind as Change['kind']) && typeof c.id === 'string' && typeof c.updatedAt === 'string' && !c.deleted && !!c.data && typeof c.data === 'object',
    );
  } else {
    return null;
  }
  return { bundle: splitRemote(changes), count: changes.length };
}
