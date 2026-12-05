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

## 4. Sekrety w GitHubie (krok po kroku)

Sekrety to bezpieczny „sejf” GitHuba. Po zapisaniu nikt, łącznie z Tobą i Claude, nie zobaczy wartości. GitHub użyje ich tylko podczas wysyłania plików na serwer.

**Przygotuj z panelu LH.pl (krok 3) cztery rzeczy:**

| Co | Gdzie to znaleźć | Uwagi |
|---|---|---|
| Adres serwera FTP | panel LH.pl → konta FTP → dane konta / „dane do połączenia” | sam adres, **bez** `ftp://` i bez `/` na końcu |
| Login FTP | tamże | dokładnie tak, jak w panelu (czasem z `@` albo prefiksem) |
| Hasło FTP | ustawiłaś przy tworzeniu konta | możesz je zmienić w panelu, jeśli nie pamiętasz |
| Katalog | katalog, do którego ma dostęp konto FTP | patrz „FTP_DIR” niżej |

**Dodawanie sekretów:**

1. Zaloguj się na github.com i otwórz: https://github.com/NatAmilove/Claude-ADHD-app/settings/secrets/actions
   (albo: repozytorium → zakładka **Settings** u góry → w menu po lewej **Secrets and variables** → **Actions**).
2. Kliknij zielony przycisk **New repository secret**.
3. W polu **Name** wpisz `FTP_SERVER`, w polu **Secret** wklej adres serwera FTP. Kliknij **Add secret**.
4. Powtórz punkty 2–3 dla pozostałych:
   - `FTP_USERNAME`: login FTP,
   - `FTP_PASSWORD`: hasło FTP,
   - `FTP_DIR`: patrz niżej.
5. Na liście powinny być 4 pozycje: `FTP_DIR`, `FTP_PASSWORD`, `FTP_SERVER`, `FTP_USERNAME`.

Nazwy wpisuj **dokładnie tak**: wielkimi literami, z podkreślnikiem, bez spacji. Pilnuj, żeby przy wklejaniu wartości nie doszła spacja na początku ani na końcu.

**Jaką wartość wpisać w `FTP_DIR`:**

- Jeśli konto FTP z kroku 3 ma ustawiony katalog subdomeny (np. `/easy.mbaw.eu`), to po zalogowaniu „jesteś już w środku”. Wpisz wtedy samo: `/`
- Jeśli używasz głównego konta FTP hostingu, wpisz ścieżkę do katalogu subdomeny **z ukośnikiem na końcu**, np. `/easy.mbaw.eu/`. Dokładną ścieżkę zobaczysz w panelu przy ustawieniach subdomeny (krok 1).

Pomyłkę w sekrecie poprawisz, klikając ołówek przy jego nazwie (**Update**) i wpisując wartość od nowa.

## 5. Pierwsze wdrożenie

1. Otwórz https://github.com/NatAmilove/Claude-ADHD-app/actions
2. Po lewej kliknij **Testy i wdrożenie**, potem po prawej **Run workflow** → zielony **Run workflow**.
3. Po kilku sekundach pojawi się nowy wiersz z żółtym kółkiem. Poczekaj 1–3 minuty na **zielony znaczek ✓**.
4. Czerwony ✗ oznacza błąd: kliknij wiersz, potem **build-deploy** i krok oznaczony na czerwono. Skopiuj komunikat i wyślij go Claude. Hasła nie pojawią się w komunikacie, GitHub je ukrywa.

Od teraz każda zmiana na `main` sama uruchamia wdrożenie.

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
