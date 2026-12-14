# Do zrobienia – zmiany zapisane, czekają na decyzję „wdrażamy”

Tu trafiają zgłoszone zmiany. Nic z tej listy nie jest realizowane, dopóki właścicielka nie napisze, że wdrażamy (całość albo konkretne punkty). Po wdrożeniu punkt przenosimy do `DECYZJE.md` z datą.

## Czeka na decyzję

### Zgłoszone 2026-12-14: statystyki modułów w panelu admina
Cel: widzieć, z których modułów ludzie naprawdę korzystają, a które można uprościć albo usunąć.

Propozycja (bez nowego śledzenia – liczone z danych, które już są na serwerze):
- Nowa zakładka „Statystyki” w panelu admina. Dla każdego modułu: ile kont ma go **włączonego**, ile kont **coś w nim zapisało**, ile było **aktywnych w ostatnich 30 dniach** (zmiana w tym module) i ile jest wpisów łącznie.
- Na górze: liczba kont, aktywne w 7 i 30 dniach.
- Tylko liczby zbiorcze – bez treści wpisów i bez podglądu, kto co zapisał.
- Ograniczenie: widać, gdzie ktoś coś **zapisuje**, ale nie to, co tylko **ogląda** (np. Kalendarz bez dodawania wpisów). Jeśli to będzie potrzebne, w drugim kroku można dodać anonimowy licznik otwarć ekranów (wymaga wtedy wzmianki w polityce prywatności).
- Szacunek pracy: ok. pół dnia.

## Wdrożone

- 14.12.2026 – wersja 0.3.3: dyktowanie (mikrofon przy szybkim zapisie). Szczegóły w `DECYZJE.md`.
- 14.12.2026 – wersja 0.3.2: zwykłe listy z odhaczaniem w Moich listach. Szczegóły w `DECYZJE.md`.
- 11.12.2026 – wersja 0.3.1: nowa lista w Moich listach, własny obszar w Skrzynce, Ważne daty z najbliższych 30 dni, Ta-dam w widoku miesiąca. Szczegóły w `DECYZJE.md`.
- 11.12.2026 – wersja 0.3.0: uproszczenie aplikacji – Moje listy, projekty z etapami w Skrzynce, obszary życia, Czas pracy zamiast modułu Praca, jednorazowa informacja o przeniesieniach. Szczegóły w `DECYZJE.md`.
- 10.12.2026 – wersja 0.2.0: wersja aplikacji i „Co nowego”, dodawanie i usuwanie kont w panelu admina, poprawiona tabela użytkowników, wczytywanie kopii zapasowej, „Nad czym teraz pracuję”, stoper liczący w górę, moduł Praca. Szczegóły w `DECYZJE.md`.

## Pomysły (do decyzji)

### Szybkie notatki głosowe z zamianą na tekst (zgłoszone 14.12.2026)
- **Wariant darmowy – WDROŻONY w 0.3.3** jako dyktowanie: przycisk mikrofonu przy „Zapisz, żeby nie pamiętać…” i w Skrzynce. Dyktowanie przez wbudowane rozpoznawanie mowy przeglądarki (Web Speech API, po polsku). Działa w Chrome i Edge, na Androidzie i w Safari na iPhonie; w Firefoksie nie. Bez kosztów, bez zapisywania nagrania. Uwaga: w Chrome dźwięk przetwarzają serwery Google – trzeba to napisać w polityce prywatności.
- **Wariant płatny (plan Plus):** prawdziwa notatka głosowa – nagranie zapisane przy sprawie, transkrypcja przez model AI (np. Whisper, ok. 0,006 USD za minutę) i porządkowanie przez AI: z chaotycznej wypowiedzi powstają osobne sprawy, kroki i termin. Koszt rośnie z użyciem, więc pasuje do płatnego planu. Wymaga: przechowywania plików audio, zgody i zapisów RODO, limitu minut miesięcznie.
- Rekomendacja: najpierw wariant darmowy jako test, czy ktoś z tego korzysta; płatny dopiero po teście sprzedaży z raportu strategicznego.

## Pomysły na kolejne kroki Czasu pracy (do decyzji)

- Stoper wspólny dla telefonu i komputera (start na jednym, stop na drugim).
- Własny zakres dat w podsumowaniu i filtr po kliencie.
- Oznaczanie wpisów jako rozliczone / zafakturowane.
