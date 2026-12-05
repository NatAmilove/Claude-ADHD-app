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

### Odpowiedzi

- [x] Serwer: **hosting współdzielony LH.pl**, czyli PHP + MySQL, bez Node.js.
- [x] Domena: **easy.mbaw.eu**

## 2026-12-05 · Synchronizacja zbudowana

- **API w PHP 8.1+ z bazą MySQL** (`api/`), bo LH.pl na hostingu współdzielonym nie uruchamia Node.js. Bez frameworka: dwa pliki PHP, zapytania przygotowane (PDO).
- **Model w bazie:** `users`, `tokens`, `records` (jedno zadanie lub dzień = jeden wiersz z JSON-em), `login_attempts`. Pole `users.plan` przygotowane pod monetyzację.
- **Synchronizacja:** kursor `rev` per użytkownik; przy konflikcie wygrywa nowsza zmiana (`updatedAt`); usunięcia jako „nagrobki”.
- **Rejestracja wymaga kodu zaproszenia** (`invite_code` w `config.php`). Na czas testów konto założy tylko osoba, która zna kod.
- **Po wylogowaniu** dane znikają z urządzenia, ale zostają na koncie.
- **Przykładowe dane** nie trafiają na konto. Własne sprawy z urządzenia są przenoszone przy pierwszym logowaniu.
- **Wdrożenie:** GitHub Actions → FTP na LH.pl. Instrukcja: [`docs/WDROZENIE.md`](WDROZENIE.md).

### Do zrobienia po stronie właścicielki (jednorazowo)

- [x] Subdomena easy.mbaw.eu + SSL + PHP 8.1+ w panelu LH.pl
- [x] Baza MySQL + import `api/schema.sql`
- [x] Konto FTP i sekrety w GitHubie
- [x] `api/config.php` na serwerze

## 2026-12-05 · Aplikacja działa na https://easy.mbaw.eu

- Wdrożenie automatyczne działa: push na `main` → testy → build → FTPS (lftp) na LH.pl.
- `/api/health` zwraca `{"ok":true}`. `config.php` jest niedostępny z przeglądarki (403), a HTTP przekierowuje na HTTPS.
- Zmiana narzędzia wysyłki: FTP-Deploy-Action zrywał kanał danych FTPS na LH.pl (ECONNRESET), więc zastąpiło go `lftp`.

### Następnie

- Etap 2: Dom, Gotowanie i zakupy, Praca, Odpoczynek.
- Później, przy monetyzacji: reset hasła e-mailem, płatności (np. Stripe), regulamin i polityka prywatności.

## Repozytorium

Od 2026-12-05 projekt jest rozwijany w `NatAmilove/Claude-ADHD-app`. Wcześniejsza wersja leży na gałęzi `claude/new-session-l0ypzg` w repozytorium `NatAmilove/Nat`.
