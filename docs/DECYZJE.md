# Decyzje i plan dalszych prac

Dziennik ważnych decyzji, żeby nie trzymać ich w głowie ani w historii czatu.

## 2026-12-05 · Etap 1 (MVP) gotowy

- Vite + React + TypeScript, dane w `localStorage`, bez backendu.
- Skrzynka spraw, ekran Dzisiaj, kroki, tryb „Zacznij teraz”, wersja minimum.
- Szczegóły w `README.md`.

## 2026-12-05 · Dane mają się synchronizować między telefonem i komputerem

**Decyzja:** backend na **własnym serwerze** użytkowniczki (nie usługa typu Supabase).

**Założenia, które z tego wynikają:**

1. **Aplikacja sama łączy się z serwerem.** Claude pisze kod (frontend, API, schemat bazy) i pomaga we wdrożeniu, ale nie jest pośrednikiem w działaniu aplikacji.
2. **Konta od pierwszego dnia.** Każdy rekord należy do użytkownika (`user_id`), nawet jeśli na razie korzysta jedna osoba. Dzięki temu monetyzacja (płatności, np. Stripe) nie wymaga przebudowy.
3. **Najpierw dane lokalne, potem synchronizacja.** Zapis lokalny zostaje jako szybka pamięć podręczna działająca bez internetu, a zmiany synchronizują się z serwerem w tle.
4. **PWA.** Aplikację instaluje się z przeglądarki na telefonie i komputerze. Wymaga HTTPS i domeny. Opakowanie w aplikację natywną jest możliwe później.
5. **Wdrażanie przez GitHub.** Serwer pobiera kod z repozytorium albo wdraża go automatycznie (GitHub Actions). Claude nie potrzebuje dostępu do folderu na serwerze.
6. **Bezpieczeństwo:** hasła do bazy i klucze trzymamy w ustawieniach serwera lub w GitHub Secrets. Nigdy w kodzie ani w czacie.
7. **RODO:** dane przechowywane w UE (serwer użytkowniczki), możliwość eksportu i usunięcia konta.

**Priorytet na teraz:** testowanie przez właścicielkę. Monetyzacja jest celem docelowym i architektura ma ją umożliwiać, ale nie wdrażamy jej teraz.

### Otwarte pytania (blokują wybór bazy i sposobu uruchomienia)

- [ ] Rodzaj serwera: VPS z SSH (Node.js/Docker), hosting współdzielony z obsługą Node.js czy hosting tylko z PHP i MySQL?
- [ ] Domena lub subdomena dla aplikacji (np. `plan.twojadomena.pl`).

### Proponowany kolejny krok (po odpowiedziach)

1. API (Node.js) z logowaniem i endpointami synchronizacji. Baza dobrana do serwera: PostgreSQL lub MySQL, ewentualnie SQLite na start.
2. Ekran logowania i synchronizacja w aplikacji, z przeniesieniem obecnych danych z przeglądarki na konto.
3. Instrukcja wdrożenia na serwer krok po kroku.
4. Potem powrót do Etapu 2 (Dom, Gotowanie i zakupy, Praca, Odpoczynek).

## Repozytorium

Od 2026-12-05 projekt jest rozwijany w `NatAmilove/Claude-ADHD-app`. Wcześniejsza wersja leży na gałęzi `claude/new-session-l0ypzg` w repozytorium `NatAmilove/Nat`.
