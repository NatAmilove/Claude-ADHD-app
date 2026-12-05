# Wdrożenie na LH.pl (easy.mbaw.eu)

Jednorazowa konfiguracja zajmuje około 20–30 minut. Potem każda zmiana w repozytorium sama trafia na serwer.

**Jak to działa:** aplikacja (pliki HTML, JS, CSS) i API w PHP leżą w jednym folderze subdomeny. Dane trafiają do bazy MySQL na Twoim hostingu. GitHub po każdej zmianie testuje, buduje i wysyła pliki przez FTP.

```
easy.mbaw.eu/            ← aplikacja
easy.mbaw.eu/api/        ← API (PHP)
easy.mbaw.eu/api/config.php   ← dane do bazy – tworzysz raz, ręcznie, tylko na serwerze
```

> Hasła (do bazy i FTP) wpisujesz tylko w panelu LH.pl, w pliku `config.php` na serwerze i w sekretach GitHuba. Nigdy w czacie ani w kodzie.

---

## 1. Subdomena i HTTPS (panel LH.pl)

1. W panelu klienta dodaj subdomenę **easy.mbaw.eu** do swojego hostingu. Jeśli domena `mbaw.eu` jest w innej firmie, dodaj tam rekord DNS wskazujący na serwer LH.pl, zgodnie z instrukcją z panelu.
2. Zapisz, **do jakiego katalogu** prowadzi subdomena (np. `/easy.mbaw.eu/` albo `/public_html/easy/`). Przyda się w kroku 4.
3. Włącz dla subdomeny **darmowy certyfikat SSL (Let's Encrypt)**. Bez HTTPS aplikacji nie da się zainstalować na telefonie.
4. Ustaw wersję **PHP na 8.1 lub nowszą**, najlepiej 8.3.

## 2. Baza danych

1. W panelu utwórz nową **bazę MySQL** i użytkownika z hasłem. Zapisz nazwę bazy, użytkownika, hasło i **host** bazy (podany w panelu).
2. Otwórz **phpMyAdmin**, wybierz tę bazę, przejdź do zakładki **Import** i wskaż plik [`api/schema.sql`](../api/schema.sql) z repozytorium. Powstaną 4 tabele: `users`, `tokens`, `records`, `login_attempts`.

## 3. Konto FTP

W panelu utwórz **osobne konto FTP z dostępem tylko do katalogu subdomeny** z kroku 1. Dzięki temu automatyczne wdrożenie nie dotknie innych stron na hostingu. Zapisz serwer FTP, login i hasło.

## 4. Sekrety w GitHubie

W repozytorium otwórz **Settings → Secrets and variables → Actions → New repository secret** i dodaj:

| Nazwa | Wartość |
|---|---|
| `FTP_SERVER` | adres serwera FTP z panelu LH.pl |
| `FTP_USERNAME` | login konta FTP z kroku 3 |
| `FTP_PASSWORD` | hasło konta FTP |
| `FTP_DIR` | `/` jeśli konto FTP prowadzi prosto do katalogu subdomeny. W innym przypadku ścieżka do niego zakończona `/`, np. `/easy.mbaw.eu/` |

## 5. Pierwsze wdrożenie

1. W repozytorium otwórz **Actions → „Testy i wdrożenie” → Run workflow**. Każda zmiana na `main` też uruchamia wdrożenie.
2. Poczekaj na zielony znaczek (1–3 minuty).

Jeśli wysyłka FTP się nie powiedzie z błędem połączenia lub TLS, w pliku `.github/workflows/deploy.yml` zmień `protocol: ftps` na `protocol: ftp` albo daj mi znać, a poprawię to.

## 6. Plik konfiguracyjny na serwerze (raz)

1. W **menedżerze plików** w panelu LH.pl (albo w programie FTP, np. FileZilla) wejdź do katalogu `api/` subdomeny.
2. Skopiuj `config.example.php` jako **`config.php`** i uzupełnij dane z kroku 2:

```php
<?php
return [
    'db_host' => 'host-z-panelu',
    'db_name' => 'nazwa_bazy',
    'db_user' => 'uzytkownik_bazy',
    'db_pass' => 'haslo_bazy',
    'invite_code' => 'twoj-wlasny-kod',   // bez niego nikt obcy nie założy konta
];
```

Wdrożenie nigdy nie nadpisuje ani nie usuwa tego pliku. Przeglądarka nie ma do niego dostępu (blokuje to `api/.htaccess`).

## 7. Sprawdzenie

1. Otwórz **https://easy.mbaw.eu/api/health**. Powinno pokazać `{"ok":true}`.
   - `Brak pliku konfiguracji` → wróć do kroku 6.
   - `Coś poszło nie tak` → najczęściej złe dane bazy w `config.php` albo niezaimportowany schemat (krok 2).
2. Otwórz **https://easy.mbaw.eu**, kliknij ikonę chmurki w prawym górnym rogu, wybierz **Załóż konto** i podaj swój kod zaproszenia.
3. Na telefonie zaloguj się tym samym kontem i dodaj stronę do ekranu głównego:
   - **iPhone (Safari):** Udostępnij → „Do ekranu początkowego”;
   - **Android (Chrome):** menu ⋮ → „Zainstaluj aplikację” albo „Dodaj do ekranu głównego”.

Gotowe. Zmiany z telefonu pojawiają się na komputerze w ciągu minuty, a od razu po powrocie do karty.

---

## Jak działa synchronizacja (dla ciekawych)

- Wszystko zapisuje się **najpierw na urządzeniu**, więc aplikacja działa bez internetu. Zmiany wysyłają się w tle po 1–2 s, po powrocie do aplikacji, po odzyskaniu sieci i co minutę.
- Każde zadanie to osobny rekord. Przy zmianie tego samego zadania na dwóch urządzeniach **wygrywa nowsza zmiana**.
- Hasła są przechowywane jako bezpieczny skrót (`password_hash`), a sesje jako skróty tokenów. Po 10 nieudanych próbach logowania w ciągu 15 minut logowanie jest chwilowo blokowane.
- Kopia bazy: phpMyAdmin → Eksport. Kopia z poziomu aplikacji: Konto → „Pobierz kopię”.
