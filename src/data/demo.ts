import type { AppData, Task } from './types';
import { addDays, todayStr } from '../lib/date';
import { newId } from '../lib/id';

function task(partial: Partial<Task> & { title: string }, stepTexts: string[] = [], doneCount = 0): Task {
  const at = new Date().toISOString();
  return {
    id: newId(),
    kind: 'task',
    status: doneCount > 0 ? 'doing' : 'todo',
    createdAt: at,
    updatedAt: at,
    demo: true,
    ...partial,
    steps: stepTexts.map((text, i) => ({ id: newId(), text, done: i < doneCount })),
  };
}

/** Przykładowe dane, żeby od pierwszego uruchomienia było widać, jak to działa. */
export function demoData(now = new Date()): AppData {
  const today = todayStr(now);
  return {
    version: 1,
    days: {},
    tasks: [
      task(
        { title: 'Posprzątać kuchnię', category: 'dom', plannedFor: today, priority: true, planOrder: 1, estimateMin: 20, effort: 'low' },
        ['Włożyć naczynia do zmywarki', 'Wyrzucić śmieci', 'Zebrać rzeczy z blatu', 'Przetrzeć blat'],
      ),
      task(
        {
          title: 'Oferta dla klienta – strona www',
          category: 'praca',
          plannedFor: today,
          planOrder: 2,
          priority: true,
          estimateMin: 45,
          effort: 'high',
          due: addDays(today, 2),
          resumeNote: 'Skończyłam na wycenie – brakuje kosztu hostingu.',
          pausedAt: new Date(now.getTime() - 3 * 3_600_000).toISOString(),
        },
        ['Otworzyć zeszłoroczną ofertę jako wzór', 'Spisać zakres prac w punktach', 'Policzyć wycenę', 'Wysłać mailem'],
        2,
      ),
      task(
        { title: 'Zadzwonić do przychodni w sprawie szczepienia', category: 'rodzina', plannedFor: today, planOrder: 3, estimateMin: 5, effort: 'low' },
      ),
      task({ title: 'Kupić prezent dla Oli na urodziny', category: 'zakupy', due: addDays(today, 5) }),
      task({ title: 'Faktura za listopad', category: 'praca', due: addDays(today, 3), estimateMin: 15 }, [
        'Otworzyć program do faktur',
        'Skopiować fakturę z października',
        'Zmienić daty i kwotę',
        'Wysłać klientowi',
      ]),
      task({ title: 'Pomysł: newsletter raz w miesiącu dla klientów', kind: 'note', category: 'praca' }),
      task({ title: 'Wymienić żarówkę w łazience', category: 'dom', effort: 'low', estimateMin: 5 }),
      task({ title: 'Zaplanować obiady na przyszły tydzień', category: 'gotowanie', estimateMin: 15 }),
    ],
  };
}
