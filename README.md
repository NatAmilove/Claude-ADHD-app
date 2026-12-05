# Spokojny dzień

Proste, osobiste narzędzie do codziennej organizacji. Ma zdejmować sprawy z głowy i ułatwiać rozpoczęcie, a nie stawać się kolejnym obowiązkiem. Działa w przeglądarce, przede wszystkim na telefonie. Dane zostają na urządzeniu.

## Uruchomienie

```bash
npm install
npm run dev        # http://localhost:5173 (także w sieci lokalnej: otwórz adres „Network” na telefonie)
npm test           # testy logiki
npm run build      # wersja produkcyjna do katalogu dist/
```

Synchronizacja lokalnie (opcjonalnie): potrzebne PHP 8.1+ i MySQL/MariaDB. Utwórz bazę, zaimportuj `api/schema.sql` i skopiuj `api/config.example.php` jako `api/config.php`. Potem uruchom `npm run api` (serwer PHP na :8000) razem z `npm run dev`.

Wdrożenie na serwer (LH.pl, easy.mbaw.eu): [`docs/WDROZENIE.md`](docs/WDROZENIE.md).

Na telefonie można dodać stronę do ekranu głównego („Dodaj do ekranu początkowego”). Otworzy się wtedy jak zwykła aplikacja.

## Co jest w Etapie 1 (MVP)

| Moduł | Co robi |
|---|---|
| **Dzisiaj** (ekran główny) | data, poziom energii, „Mój następny mały krok”, maks. 3 priorytety, „Jeśli starczy sił”, najbliższe terminy (7 dni), szybkie dodawanie, przypomnienie o odpoczynku |
| **Mam dziś mało energii** | wersja minimum: jeden mały krok i lekkie sprawy (oznaczone jako „mało wysiłku”), bez reszty planu |
| **Skrzynka spraw** | jedno pole do zapisywania, opcjonalne `#dom`, `#praca`, `#zakupy`… w treści, filtry według kategorii, notatki, zrobione, wyszukiwanie; przycisk ☀ przenosi sprawę na dziś |
| **Zadanie** | nazwa, opis, kroki (dodawanie, edycja, kolejność, odhaczanie), podpowiedzi pierwszego kroku, czas, termin, kategoria, wysiłek, status, rodzaj (zadanie lub notatka), odłożenie na jutro lub za tydzień, usuwanie z możliwością cofnięcia |
| **Zacznij teraz** | tylko nazwa, jeden krok, czas, timer 5/10/15 min, „Zaczynam”, „Krok zrobiony”, „Zrobione na dziś”, „Zatrzymaj i wróć później” (z notatką „na czym skończyłam”) |
| **Zapis** | wszystko trafia do `localStorage`, także trwający timer, więc przetrwa zamknięcie karty |

## Zasady zapisane w logice

- Sprawa bez terminu i bez planu trafia do Skrzynki.
- O tym, co jest na dziś, decydujesz sama: przycisk ☀ albo „Na dziś” w zadaniu.
- **Nic nie przenosi się samo.** Niezrobione zadania z wczoraj wracają do Skrzynki. Ekran Dzisiaj tylko spokojnie o tym wspomina.
- Maksymalnie 3 priorytety. Kolejne zadania trafiają do „Jeśli starczy sił”, nic nie jest blokowane.
- Powyżej 6 otwartych zadań na dziś pojawia się neutralna sugestia, żeby część odłożyć.
- Postęp jest zapisywany na poziomie kroków. „Następny krok” to pierwszy nieodhaczony krok.
- Po przerwaniu pracy zadanie trafia na górę: jako „Mój następny mały krok” (jeśli jest na dziś) albo do kafelka „Wróć do zadania”.
- Bez punktów, serii dni, statystyk, czerwieni i komunikatów „po terminie!”.

## Technologia

- **Vite + React + TypeScript**: szybkie uruchamianie lokalnie, łatwo rozwijać dalej.
- **Najpierw dane na urządzeniu, potem synchronizacja.** Stan aplikacji to jeden obiekt `AppData` w `localStorage` (`src/data/storage.ts`). Po zalogowaniu zmiany synchronizują się w tle z API w PHP i bazą MySQL (`api/`, `src/sync/`). Bez konta aplikacja działa w pełni lokalnie.
- **Stan:** `useReducer` + Context. Cała logika to czyste funkcje (`src/store/reducer.ts`, `src/store/selectors.ts`), pokryte testami Vitest.
- **Router:** kilka linijek na hashu (`#/`, `#/inbox`, `#/task/:id`, `#/focus/:id`), bez zależności.
- **Bez bibliotek UI.** Własne proste ikony SVG, CSS ze zmiennymi, automatyczny tryb ciemny.

```
src/
  data/        types.ts (model danych), storage.ts (zapis), demo.ts (przykładowe dane)
  store/       reducer.ts (akcje), selectors.ts (co pokazać), StoreContext.tsx, testy
  lib/         daty, router, szybkie dodawanie (#kategorie), odmiana liczebników
  components/  QuickAdd, TaskRow, BottomNav, Toast (z „Cofnij”), Icon
  screens/     TodayScreen, InboxScreen, TaskScreen, FocusScreen, AccountScreen
  sync/        changes.ts (co wysłać), api.ts, session.ts, SyncContext.tsx (synchronizacja w tle)
api/           index.php (trasy), lib.php, schema.sql, config.example.php, .htaccess
```

### Model danych (skrót)

```ts
Task {
  id, title, kind: 'task' | 'note', description?, category?,
  steps: { id, text, done }[], estimateMin?, due?, effort?: 'low'|'mid'|'high',
  status: 'todo' | 'doing' | 'waiting' | 'done',
  plannedFor?: 'YYYY-MM-DD', priority?, planOrder?,   // plan dnia – ustawiany ręcznie
  snoozedUntil?, resumeNote?, pausedAt?,              // odkładanie i powrót do pracy
  createdAt, updatedAt, demo?
}
AppData { version: 1, tasks: Task[], days: { [data]: { energy?, lowEnergy? } }, timer? }
```

Pole `version` pozwoli na migracje danych w kolejnych etapach.

## Przyjęte założenia

- Przy pierwszym uruchomieniu pojawiają się **przykładowe dane**. Usuniesz je w Skrzynce przyciskiem „Usuń przykłady”, a Twoje własne sprawy zostaną.
- Szybkie dodawanie na ekranie Dzisiaj zapisuje sprawę do Skrzynki. W powiadomieniu jest przycisk „Na dziś”, gdy chcesz ją od razu zaplanować.
- „Najbliższe wydarzenia i terminy” to na razie terminy zadań w najbliższych 7 dniach. Kalendarz wydarzeń i integracje mogą dojść później, jeśli okażą się potrzebne.
- Koniec timera to tylko spokojny komunikat i krótka wibracja (na telefonach, które to obsługują). Bez dźwięku i bez alarmu.
- Interfejs jest po polsku i zwraca się w formie żeńskiej.

## Kolejne etapy

- **Etap 2:** Dom (pomieszczenia, wariant minimum, częściowe wykonanie), Gotowanie (plan obiadów, biblioteka dań, lista zakupów), Praca i projekty, rozbudowany Odpoczynek.
- **Etap 3:** powtarzalne rutyny, domownicy, lepsze wyszukiwanie, eksport i kopia zapasowa (JSON).

Decyzje i otwarte pytania (m.in. synchronizacja przez własny serwer): [`docs/DECYZJE.md`](docs/DECYZJE.md).
