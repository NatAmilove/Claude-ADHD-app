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

## 2026-12-05 · Koncepcja: platforma modułowa (do przemyślenia, nic nie jest jeszcze budowane)

**Idea właścicielki:** „każdy mózg myśli inaczej”. Darmowy trzon i moduły, które użytkownik sam włącza i wyłącza. Część modułów darmowa, część płatna, jak w ManageWP (GoDaddy). Dla siebie właścicielka nie chce pasków postępu (presja), ale chce sympatycznego zwierzaka w stylu tamagotchi oraz śledzenia nawyków.

### Trzon i moduły

- **Trzon** (zawsze włączony, darmowy): Skrzynka, Dzisiaj, kroki, „Zacznij teraz”, synchronizacja, lista „ta-dam” (pomysł niżej). Podstawowe odciążenie głowy nie trafia za płatność.
- **Moduły** (włączane w ustawieniach, wyłączony znika z menu i z ekranu Dzisiaj):
  - Nawyki
  - Towarzysz (zwierzak)
  - Liczby i postęp (paski, procenty, statystyki, serie)
  - Praca i projekty (z najlepszymi elementami aplikacji „Dzionek”: minutnik 25/5, szablony, kalendarz tygodnia, tagi)
  - Dom, Gotowanie i zakupy, Odpoczynek
  - Do przemyślenia (decyzje) – opis niżej
- **Pierwsze uruchomienie:** pytanie „Co Cię motywuje?” → *spokój, bez liczb* / *lubię widzieć postęp* / *lubię grę i nagrody*. Ustawia domyślne moduły, potem wszystko można zmienić.
- **Technicznie:** system modułów warto wbudować wcześnie (tanio teraz, drogo później). Ustawienia modułów synchronizowane z kontem. Pole `users.plan` w bazie już istnieje.

### Towarzysz (zwierzak) – wersja przyjazna dla ADHD

- Nigdy nie umiera, nie choruje i nie smutnieje z powodu zaniedbania. Po przerwie po prostu cieszy się z powrotu, bez wyrzutów.
- Reaguje na małe rzeczy: zrobiony krok, szklankę wody, także odpoczynek (zwierzak też drzemie).
- Może rosnąć i się zmieniać (sztuczki, akcesoria, otoczenie), ale nigdy się nie cofa.
- Naturalne miejsce na monetyzację bez presji: wybór zwierzaka, ubranka, wystrój kącika.

### Nawyki

- Odhaczanie jednym kliknięciem (np. woda: „+1 szklanka”).
- Elastyczne cele („3 razy w tygodniu” zamiast „codziennie”).
- Domyślnie bez serii dni z rzędu. Zamiast tego łagodne „w tym tygodniu: 4 spacery”. Serie tylko po włączeniu modułu „Liczby i postęp”.
- Przypomnienia: opcjonalnie, w przyszłości.

### Do przemyślenia (moduł pomagający podjąć decyzję) – pomysł z 2026-12-05, do przegadania

**Słowami właścicielki:** miejsce jak ten dziennik decyzji. Wrzucam przemyślenia na temat, nad którym muszę dłużej pomyśleć. Opcje. Coś może za jakiś czas przestać być ważne. Muszę uzupełnić informacje, coś sprawdzić itp.

Wstępne elementy (do ustalenia w rozmowie):

- **Temat** (np. „Czy brać nowego klienta?”) i luźne notatki z przemyśleniami, dopisywane w czasie, z datami.
- **Opcje** z plusami i minusami (bez wymogu wypełniania wszystkiego).
- **„Czego mi brakuje”**: krótka lista rzeczy do sprawdzenia lub uzupełnienia. Każdą można jednym kliknięciem zamienić w zadanie w Skrzynce.
- **Status:** myślę / czekam na informacje / zdecydowane / przestało być ważne. Spokojne zamknięcie tematu bez poczucia porażki.
- **„Wróć do tego…”**: data, kiedy temat ma się sam przypomnieć (np. na ekranie Dzisiaj), oraz opcjonalnie „termin decyzji”.
- **Zapis decyzji:** co wybrałam i dlaczego, żeby po czasie nie analizować tego od nowa.

Otwarte pytania:

- [ ] Ile struktury: luźna notatka z opcjonalnymi polami czy prowadzenie krok po kroku?
- [ ] Czy tematy mają się przypominać same, a jeśli tak, to jak (na ekranie Dzisiaj, powiadomienie)?
- [ ] Czy łączyć z zadaniami (rzeczy do sprawdzenia → Skrzynka)?
- [ ] Moduł darmowy czy płatny?

### Lista „ta-dam” i tokeny dla zwierzaka – pomysł z 2026-12-06, do przegadania

**Słowami właścicielki:** w opozycji do listy „to do” lista „ta-dam”, na którą trafiają zadania już wykonane. Żeby odhaczanie nie było tylko obciążeniem, ale żeby wykonane rzeczy trafiały do puli nagród/tokenów do wymiany na gadżety dla zwierzaka.

**Lista ta-dam (propozycja: część trzonu, darmowa):**

- Liczy się wszystko: całe zadania, pojedyncze kroki, także odpoczynek.
- Można dopisać rzeczy spoza planu („ogarnęłam nagłą sprawę z klientem”, „pomogłam dziecku z lekcjami”).
- Spokojne podsumowanie dnia wieczorem, bez liczb i porównań. Liczby tylko z modułem „Liczby i postęp”.
- Punkt wyjścia: istniejący filtr „Zrobione” w Skrzynce można przerobić na listę ta-dam.

**Tokeny (propozycja: część modułu Towarzysz, opcjonalne):**

1. Tokeny nigdy nie przepadają, nie mają daty ważności i nie ma dziennej normy.
2. Odpoczynek też daje tokeny (zgodnie z zasadą, że odpoczynek nie jest nagrodą za zadania).
3. Hojnie i po równo, bez przeliczania „trudności”. Mały krok też się liczy, więc nie opłaca się sztucznie dzielić zadań.
4. To opcja do włączenia (z modułem zwierzaka lub w trybie „lubię grę i nagrody”).

**Zasada etyczna przy monetyzacji (ważne przy odbiorcach skłonnych do impulsywnych zakupów):**

- Gadżety za tokeny są zawsze osiągalne w rozsądnym czasie. Zdobywanie nie jest celowo spowalniane, żeby kusić zakupem.
- Płatne dodatki to osobna pula (np. inny gatunek zwierzaka, specjalny wystrój) i nie przyspieszają zdobywania nagród.
- Tokenów nie da się kupić za pieniądze.

Otwarte pytania:

- [ ] Jak wygląda podsumowanie dnia w ta-dam (kiedy się pokazuje, czy samo, czy po kliknięciu)?
- [ ] Co można „kupić” za tokeny (akcesoria, jedzenie, wystrój kącika, sztuczki)?
- [ ] Czy tokeny są widoczne jako liczba, czy np. jako przedmioty/smakołyki, żeby nie wprowadzać cyfr dla osób, które ich nie chcą?

### Monetyzacja (na później)

- ~~Na start jeden plan „Plus”~~ – zmienione 6.12.2026, patrz „Decyzja: moduły kupowane pojedynczo” niżej.
- Płatności przez stronę (Stripe / Przelewy24) zamiast sklepów z aplikacjami (prowizja 15–30%).
- Przed pierwszą płatnością: regulamin, polityka prywatności, faktury i VAT, ostrożny język marketingu (bez obietnic „leczniczych”).

### Proponowana kolejność (po decyzji właścicielki)

1. System modułów + ekran „Moje moduły” (bez płatności).
2. Nawyki.
3. Towarzysz (zwierzak).
4. Praca (z Dzionka), potem Dom i Gotowanie.
5. Płatności – dopiero po testach z kilkoma osobami.

### Otwarte pytania

- [ ] Zwierzak: konkretne zwierzę lub styl (kot, pies, lis, coś fantastycznego, roślinka jak Kiełek)? Jeden czy do wyboru?
- [ ] Pierwsze 3–4 nawyki właścicielki (określą sposób odhaczania: liczenie czy tak/nie).
- [ ] Grupa docelowa: dorośli z ADHD i przeciążone głowy czy szerzej?
- [x] Płatności: moduły kupowane pojedynczo (decyzja 6.12.2026).
- [x] Cena: 6 zł miesięcznie za moduł, proporcjonalnie do dni użycia, jedno rozliczenie w miesiącu (6.12.2026).
- [ ] 6 zł brutto czy netto? Rabat przy kilku modułach? Minimalna kwota do pobrania?
- [ ] Aplikacja „Dzionek”: przenieść zapisane w niej zadania (eksport/import)?

## Zbudowane: system modułów i Nawyki (6.12.2026)

- [x] Ekran **„Moje moduły”** (ikonka kafelków obok chmurki i link w Koncie). Przełączniki zapisują się na koncie i synchronizują między urządzeniami. Moduły w budowie są widoczne jako „wkrótce”.
- [x] Moduł **Nawyki**: zakładka „Nawyki” w dolnym menu (tylko gdy moduł włączony), sekcja „Drobne nawyki” na ekranie Dzisiaj, odhaczanie jednym dotknięciem z „Cofnij”.
  - cele elastyczne: „X razy dziennie” albo „X razy w tygodniu”; podpowiedzi na start (woda, spacer, czytanie, rozciąganie, chwila na powietrzu);
  - widok tygodnia w kropkach; bez serii, każdy tydzień zaczyna się od nowa; komunikat „Na ten tydzień – jest. Wszystko ponad to to bonus.”;
  - edycja, kolejność, usuwanie z potwierdzeniem.
- [x] Moduł **Liczby i postęp** (domyślnie wyłączony): pokazuje liczby, np. „2/6” i „W tym tygodniu: 1 z 3”. Bez niego tylko kropki.
- Synchronizacja: nowe rodzaje rekordów `settings`, `habit`, `hlog` (wpis na nawyk i dzień, więc dwa urządzenia nie nadpisują sobie historii). Baza danych bez zmian.

Następne w kolejce: Towarzysz (zwierzak), lista ta-dam i tokeny.

## Decyzja: moduły kupowane pojedynczo (6.12.2026)

Zastępuje wcześniejszy pomysł jednego planu „Plus”.

- **Każdy moduł kupuje się osobno od samego początku sprzedaży.** Cena orientacyjna: **5–6 zł za moduł (ok. 1,5 USD)**.
- **Trzon zostaje darmowy:** Dzisiaj, Skrzynka, kroki, „Zacznij teraz”, lista ta-dam, synchronizacja.
- **21 dni pełnego dostępu:** każde nowe konto ma przez pierwsze 21 dni wszystkie moduły. Potem użytkownik sam wybiera, które zostawia.
- **Nic nie przepada:** dane z niewybranych modułów zostają na koncie; po zakupie moduł wraca z całą historią.
- **Bez presji:** jedno spokojne przypomnienie kilka dni przed końcem okresu próbnego, z listą modułów, których użytkownik faktycznie używał. Bez odliczania na czerwono.
- **Uwaga praktyczna:** przy kwotach 5–6 zł prowizje operatora (stała opłata za transakcję) są odczuwalne, więc warto umożliwić kupno kilku modułów w jednej płatności.

### Uzupełnienie: rozliczenie według dni użycia (6.12.2026)

- **6 zł miesięcznie za jeden moduł**, liczone proporcjonalnie do liczby dni, w których moduł był włączony w danym miesiącu.
  - Przykład: moduł włączony od 16 dnia 30-dniowego miesiąca = 15/30 = 50% = 3 zł.
  - Wzór: `6 zł × (dni z włączonym modułem ÷ dni w miesiącu)`, zaokrąglone do grosza.
- **Włączenie i wyłączenie samo w sobie nic nie kosztuje.** Liczą się tylko dni. Moduł włączany i wyłączany kilka razy w miesiącu = suma dni, w których był włączony (dzień liczy się, jeśli moduł był włączony choć przez chwilę).
- **Jedno rozliczenie na koniec miesiąca:** podsumowanie wszystkich modułów i jedna płatność. Rozwiązuje to problem prowizji przy małych kwotach.
- W aplikacji przez cały miesiąc widać, ile wyniesie najbliższe rozliczenie (bez niespodzianek na koniec).
- Dni w 21-dniowym okresie próbnym nie są liczone.
- Technicznie: płatność cykliczna z zapisaną kartą albo BLIK cykliczny. Stripe ma gotowe rozliczanie według zużycia (metered billing). Serwer musi zapisywać historię włączeń i wyłączeń modułów z datami. Dziś zapisuje tylko stan bieżący, więc dziennik zmian dodamy przed płatnościami.

Do ustalenia: cena brutto czy netto (VAT), rabat przy kilku modułach, minimalna kwota do pobrania (drobne kwoty można przenosić na kolejny miesiąc).

Technicznie (do zrobienia razem z płatnościami): data założenia konta jest już w bazie (`users.created_at`), więc licznik 21 dni da się policzyć po stronie serwera. Lista kupionych modułów trafi do nowej tabeli. Do tego czasu w wersji testowej wszystkie moduły są dostępne.

### Propozycja do decyzji: progi cenowe i sufit (6.12.2026)

Analiza w dokumencie dla partnera (sekcja „Ile powinien kosztować moduł”). Propozycja, jeszcze nie decyzja:

- 1. i 2. moduł po 6 zł, 3. i 4. po 5 zł, 5. moduł 2 zł, kolejne bez dopłaty: **sufit 24 zł/mies.** za wszystkie moduły.
- Z 6 zł (z VAT) po prowizji Przelewy24 zostaje ok. 4,50 zł, po Stripe ok. 3,75 zł (stała opłata 1 zł za transakcję).
- Minimalna kwota do pobrania 5 zł, mniejsze przechodzą na kolejny miesiąc.
- Do rozważenia: płatność roczna z rabatem ok. 20%.

## Pomysł: moduły Kolekcje i Ważne daty (6.12.2026)

**Kolekcje** – własne listy według potrzeb użytkownika: książki, kursy, pomysły na prezenty, filmy, przepisy i inne.
- Użytkownik sam tworzy kolekcje; gotowe szablony na start (Książki, Kursy, Prezenty).
- Książki: półki („chcę przeczytać”, „czytam”, „przeczytane”, własne), tracker czytania: notatka „gdzie skończyłam” (jak w „Zacznij teraz”); strony i procenty tylko z modułem Liczby i postęp.
- Kursy: link, następna lekcja jako mały krok.
- Prezenty: pomysł przypisany do osoby („Ania – herbata jaśminowa”), zapisany w 2 sekundy.
- Skończone pozycje trafiają na listę ta-dam.

**Ważne daty** – urodziny, imieniny, rocznice, inne coroczne daty.
- Przypomnienie z wyprzedzeniem (np. 7 i 1 dzień przed), nie dopiero w dniu.
- Przy przypomnieniu: pomysły na prezent dla tej osoby z Kolekcji i propozycja zadania „Kup prezent” jednym kliknięciem (nie dodaje się samo).
- Imieniny: polski wyróżnik (kalendarz imienin do wyboru).
- Na ekranie Dzisiaj spokojna sekcja „Nadchodzące daty”.

Moduły współpracują, gdy oba są włączone (Ważne daty ↔ prezenty z Kolekcji; przeczytana książka ↔ nawyk „Czytanie”). Oba dodane w aplikacji na listę „wkrótce”.

Do ustalenia: kolejność budowy względem Towarzysza; czy przypomnienia także e-mailem lub powiadomieniem na telefon (wymaga powiadomień push w PWA).

## Zbudowane: lista ta-dam (6.12.2026)

- [x] Na ekranie Dzisiaj sekcja **„Ta-dam! Dziś zrobione”**: zrobione sprawy, nawyki z osiągniętym celem (gdy moduł Nawyki jest włączony) i odpoczynek.
- [x] Pole „Zrobiłam coś spoza planu? Dopisz”: rzecz od razu ląduje na liście jako zrobiona (z „Cofnij”).
- [x] Przycisk **„🌿 Odpoczęłam”**: odpoczynek jest pełnoprawnym wpisem.
- [x] Ekran **„To już za Tobą”** (#/tadam): historia z 30 dni, tylko dni, w których coś jest. Puste dni nie są pokazywane jako „dziury”.
- Technicznie: zadanie ma nowe pola `doneAt` (kiedy zrobione) i `rest`; starsze zrobione zadania liczą się według daty ostatniej zmiany.
- Lista ta-dam jest w darmowym trzonie. Tokeny dla zwierzaka dojdą razem z modułem Towarzysz.

## Zbudowane: moduł Towarzysz i iskierki (6.12.2026)

Decyzje właścicielki: wybór z kilku zwierząt; tokeny za każdy wpis ta-dam i za każdy dzień w aplikacji.

- [x] **4 zwierzaki do wyboru:** kotek (Mruczek), lisek (Rudzia), żabka (Kumka), sówka (Huhu). Imię można zmienić; zwierzaka też (gadżety zostają). Własne, proste rysunki SVG.
- [x] Towarzysz **nigdy nie jest smutny**: reaguje życzliwie (cieszy się z ta-dam, odpoczywa razem z Tobą, przy niskiej energii „siedzi obok i nigdzie się nie spieszy”). Delikatna animacja, wyłączana przy ustawieniu „ogranicz ruch”.
- [x] **Iskierki ✨:** 1 za każdy wpis ta-dam (zrobione sprawy, odpoczynek, nawyki z osiągniętym celem) i 1 za każdy dzień, w którym aplikacja była otwarta. Liczone z danych, więc nie wygasają i są takie same na wszystkich urządzeniach. Nie da się ich kupić.
- [x] **Gadżety (10):** na głowę (kokardka 3, wianek 6, czapka z pomponem 8, korona 15), na szyję (szalik 5, muszka 6), kącik (poduszka 5, roślinka 8, lampka 10, stosik książek 12). Raz kupione zostają na zawsze.
- [x] Mały towarzysz na ekranie Dzisiaj nad listą ta-dam; zakładka „Towarzysz” w menu, gdy moduł włączony.
- Technicznie: nowy rodzaj rekordu `pet` (przy konflikcie dwóch urządzeń kupione gadżety są łączone, nic nie ginie), dzień ma pole `opened`.
- Znane ograniczenie: usunięcie zrobionego zadania zmniejsza liczbę zdobytych iskierek (saldo nigdy nie spada poniżej zera).

## Zbudowane: Kolekcje, Ważne daty, Do przemyślenia (6.12.2026)

- [x] **Kolekcje:** szablony Książki, Kursy, Pomysły na prezenty i Własna kolekcja, każdy z trzema półkami (np. Chcę przeczytać → Czytam → Przeczytane). Półki można zmieniać, dodawać i usuwać. Pozycja ma notatkę, link, „gdzie skończyłam”, a przy włączonym module Liczby także postęp (np. strona 120 z 300). Przeniesienie na ostatnią półkę = ta-dam i iskierka.
- [x] **Ważne daty:** urodziny, imieniny, rocznice i inne daty. Rok jest opcjonalny (wtedy pokazujemy „kończy 36 lat” albo „10. rocznica”). Przypomnienie na ekranie Dzisiaj od 1 dnia do 2 tygodni wcześniej, razem z pomysłami na prezent z Kolekcji dla tej osoby. Przycisk „Dodaj zadanie: Prezent: …” tworzy zadanie z terminem; nic nie dodaje się samo. 29 lutego w zwykłym roku wypada 28 lutego.
- [x] **Do przemyślenia:** sprawa ma myśli, opcje, listę do sprawdzenia i dzień powrotu (za tydzień, za miesiąc, inny dzień). W dniu powrotu pojawia się na ekranie Dzisiaj. Zamyka się przyciskiem „Zdecydowałam” (z opcjonalną decyzją) albo „Już nieważne” („Odpuszczenie to też decyzja”). Obie drogi trafiają na listę ta-dam.
- [x] **Menu:** Dzisiaj i Skrzynka zawsze; do dwóch modułów jako zakładki, przy większej liczbie pierwszy moduł i „Więcej” (lista wszystkich miejsc, Ta-dam, Moje moduły, Konto).
- Technicznie: nowe rodzaje rekordów `coll`, `citem`, `idate` i `thought`, synchronizowane jak reszta (usunięcia też).
- Do ustalenia: powiadomienia push dla ważnych dat; import dat z kalendarza telefonu.

## Powrót według struktury aplikacji (6.12.2026)

Decyzja właścicielki: na każdym ekranie jest powrót do poprzedniego widoku, ale według struktury aplikacji, a nie historii przeglądarki.

- [x] W lewym górnym rogu link z nazwą ekranu nadrzędnego, np. „‹ Kolekcje”, „‹ Dzisiaj”.
- Dzisiaj jest korzeniem (bez powrotu). Skrzynka i Więcej → Dzisiaj. Moduły w zakładkach → Dzisiaj; moduły schowane w „Więcej” oraz Ta-dam, Moje moduły i Konto → Więcej (gdy „Więcej” nie ma w menu → Dzisiaj).
- Zadanie → Dzisiaj, gdy jest zaplanowane na dziś, w innym razie → Skrzynka. Tryb „Zacznij teraz” → zadanie. Pozycja kolekcji → kolekcja; sprawa do przemyślenia → lista „Do przemyślenia”.
- Po usunięciu lub odłożeniu zadania aplikacja też przechodzi do ekranu nadrzędnego, a po zalogowaniu – do Dzisiaj.

## Zmiana zasady: niezrobione zadania przechodzą na kolejny dzień (6.12.2026)

Decyzja właścicielki – **zastępuje wcześniejszą zasadę „bez automatycznego przenoszenia”**.

- [x] Zadanie zaplanowane na dany dzień i niezrobione pojawia się następnego dnia na ekranie Dzisiaj – i dalej, aż zostanie zrobione albo odesłane do Skrzynki. Przy zadaniu spokojny dopisek „z wczoraj” / „z pon., 30 lis”.
- [x] Priorytetów dnia nadal jest najwyżej 3: najpierw te zaplanowane na dziś, potem przeniesione; nadmiar trafia do „Jeśli starczy sił”.
- [x] **Powrót do Skrzynki:** ikonka Skrzynki przy każdym przeniesionym zadaniu, przycisk „Wszystkie do Skrzynki” w informacji „3 sprawy przeszły z poprzednich dni” (z „Cofnij”) oraz „Do Skrzynki” na karcie zadania.
- Technicznie: przeniesienie jest liczone przy wyświetlaniu (zadanie zachowuje swoją pierwotną datę), nic nie jest zapisywane. Dzięki temu dwa urządzenia nie nadpiszą sobie zmian (np. zadania odhaczonego wczoraj na telefonie).

## Zbudowane: pomysły i szczegóły w datach, jednostki w nawykach, nowy ekran ta-dam (6.12.2026)

- [x] **Ważne daty – dodatkowe pole:** przy urodzinach i imieninach „Pomysły na prezent”, przy rocznicach i innych datach „Opis, szczegóły”. Pomysły pokazują się na karcie daty (razem z pomysłami z Kolekcji) i trafiają do opisu zadania „Prezent: …”.
- [x] **Nawyki z jednostką:** przy nawyku dziennym można wybrać, co się liczy: szklanki, tabletki, strony, rozdziały, porcje, przerwy albo własne słowo. Każde dotknięcie to +1, na kafelku widać „3 z 6 szklanek” (niezależnie od modułu Liczby, bo tu licznik jest celem). Przycisk „−” do poprawki. Ile ma być – ustawiasz sama (do 30 dziennie). Sugestia „Woda” ma od razu szklanki.
- [x] **Ekran ta-dam:**
  - Towarzysz na górze jako zachęta („Każdy wpis to iskierka ✨ – masz N iskierek”), gdy moduł Towarzysz jest włączony. Sklep z ubrankami zostaje w osobnym ekranie modułu.
  - Zakładki **Dziś / Wybrany dzień / Wszystko** (30 dni). W „Dziś” można od razu dopisać coś zrobionego albo odpoczynek.
  - **Kalendarz 5 tygodni:** im pełniejsza kratka, tym więcej wpisów; kropka pokazuje energię zaznaczoną tego dnia (niska, średnia, wysoka). Dotknięcie dnia pokazuje jego listę. Przy dniach z niską energią spokojny dopisek, że krótsza lista to normalne. Puste dni są neutralne, bez czerwieni.

## Zbudowane: moduły Chcę kupić, Wdzięczność, Modlitwa (7.12.2026)

- [x] **Chcę kupić** (dla osób skłonnych do impulsywnych zakupów):
  - Pozycja: nazwa, „Potrzebuję” albo „Chciałabym”, link, cena, data końca promocji, „Dlaczego tego chcę?”.
  - **Czas do namysłu** przy dodawaniu: do jutra, 3 dni, tydzień, miesiąc (domyślnie: potrzebuję – do jutra, chciałabym – tydzień). Decyzję można podjąć wcześniej, bez presji.
  - Przy decyzji spokojne pytania (Czy mam już coś podobnego? Czy kupiłabym bez promocji?…) i przyciski **Kupiłam / Już nie chcę / Poczekam jeszcze**.
  - Gdy promocja kończy się przed końcem czasu do namysłu – łagodna uwaga, że promocja nie musi przyspieszać decyzji.
  - Gdy minie czas do namysłu, na ekranie Dzisiaj pojawia się karta „Czas na decyzję”.
  - **„Już nie chcę” to ta-dam i iskierka.** Z modułem Liczby: suma świadomie odpuszczonych zakupów.
- [x] **Wdzięczność:** „Dziś jestem wdzięczna za…”, do 3 wpisów dziennie, podpowiedzi (osobę, coś małego, coś, co mi wyszło…), historia z poprzednich dni i jedno wspomnienie „Z Twojej listy”. Karta na ekranie Dzisiaj. Dzień z wdzięcznością = wpis ta-dam i iskierka.
- [x] **Modlitwa:** intencje (z opcjonalnym „za kogo”), oznaczanie jako wysłuchane z krótką notatką, osobna lista „Wysłuchane”. Prywatne, bez liczb i bez ta-dam.
- Technicznie: nowe rodzaje rekordów `wish`, `prayer`, `grat` (klient i serwer).
- Cennik: to kolejne moduły do wyceny (dotąd 10 dostępnych + 4 „wkrótce”).
- [x] (7.12.2026) **Modlitwa – daty:** przy każdej intencji widać datę dodania, a przy wysłuchanej także datę odpowiedzi i ile czasu minęło („po 22 dniach”). Obie daty można zmienić na karcie intencji (np. przy wpisywaniu starszych intencji); datę odpowiedzi wybiera się też przy oznaczaniu jako wysłuchana (domyślnie dziś).

## Zbudowane: kompaktowy widok Dzisiaj, panel admina, Mój panel, ankieta startowa (7.12.2026)

- [x] **Nowy widok Dzisiaj** (wg zaakceptowanej wizualizacji):
  - Na górze: data, energia jako przełącznik Niska/Średnia/Wysoka, przycisk „Mało energii” i szybkie dodawanie do Skrzynki.
  - Kafelki: Najważniejsze, Ta-dam dziś, Nawyki, Na horyzoncie. Bez modułu Liczby postęp pokazują kropki, z modułem – liczby („2 z 3”). Ta-dam i horyzont zawsze słowami i liczbą („3 rzeczy”), bez ocen.
  - **Na horyzoncie** zbiera w jednym miejscu: ważne daty, terminy zadań, decyzje zakupowe i myśli, które wracają.
  - Komputer (od 1024 px): boczne menu zamiast dolnego, siatka – po lewej mały krok, Najważniejsze, horyzont i wdzięczność; po prawej nawyki i ta-dam z towarzyszem.
  - Telefon: jedna kolumna, kafelki i nawyki po dwa w rzędzie, „Jeśli starczy sił” i Wdzięczność zwinięte (rozwijane dotknięciem).
- [x] **Role: administrator i użytkownik.** Pierwsze konto (najniższe id) automatycznie zostało administratorem przy pierwszym uruchomieniu nowej wersji serwera – bez ręcznego SQL. Kolumna `users.role` dodaje się sama.
- [x] **Panel admina** (`#/admin`, widoczny tylko dla adminów): liczba kont, administratorów i aktywnych w 7 dni; lista kont (e-mail, rola, data założenia, ostatnia aktywność, liczba wpisów) i przyciski „Nadaj admina” / „Odbierz admina” z potwierdzeniem. Nie można odebrać uprawnień ostatniemu administratorowi. **Treści użytkowników nie są pokazywane** – tylko dane konta.
- [x] **Mój panel** (dawne „Konto”): konto i synchronizacja, Moje moduły, „Ankieta startowa i samouczek” (można przejść ponownie), link do panelu admina dla adminów, kopia zapasowa.
- [x] **Ankieta startowa (najwyżej 5 pytań) + samouczek:**
  1. Co aplikacja ma pamiętać? (nawyki, daty, kolekcje, do przemyślenia, chcę kupić)
  2. Jakie nawyki dodać od razu? (tylko gdy wybrane nawyki; podpowiedzi z celami, woda w szklankach)
  3. Co Cię motywuje? (towarzysz, liczby, „wolę spokój”)
  4. Miejsce na wdzięczność / modlitwę?
  5. Co z przykładowymi zadaniami? (zostaw / czysta kartka)
  - Podsumowanie „Włączone dla Ciebie: …”, potem 4 karty samouczka (Skrzynka, Najważniejsze dziś, Jeden mały krok, Mało energii i Ta-dam). „Pomiń” zawsze dostępne.
  - Pokazuje się tylko nowym osobom (bez modułów, same przykładowe zadania). Ankieta tylko włącza moduły – nigdy nic nie wyłącza. Data ankiety (`settings.onboardedAt`) synchronizuje się między urządzeniami.

## Zbudowane: Zgłoś uwagę i skrzynka zgłoszeń w panelu admina (7.12.2026)

- [x] **Zgłoś uwagę** (Mój panel i boczne menu): rodzaj – 💡 Pomysł / wniosek, 🔧 Coś nie działa, 💬 Inna uwaga – i treść (do 4000 znaków). Działa też bez logowania (wtedy anonimowo, bez odpowiedzi). Z kontem widać listę „Moje zgłoszenia” ze statusem i odpowiedzią.
- [x] **Skrzynka w panelu admina** (pierwsza zakładka, obok Użytkowników): filtry „Do zajęcia się” / Wszystkie / wg rodzaju; otwarcie zgłoszenia oznacza je jako przeczytane; statusy Przeczytane, W planie, Zrobione, Nie teraz; odpowiedź dla zalogowanej osoby. Liczba nowych zgłoszeń przy „Panel admina” w menu i w Moim panelu.
- Ochrona przed zalewem: najwyżej 10 zgłoszeń na godzinę z jednego adresu/konta. Adres IP zapisywany tylko jako skrót (hash).
- Po usunięciu konta zgłoszenia zostają, ale stają się anonimowe.
- [ ] **Powiadomienia e-mail** – kod gotowy, wyłączony. Włącza się w `api/config.php` na serwerze: `feedback_notify` (adres skrzynki na powiadomienia), `mail_from` (nadawca w domenie), `app_url`. Mail zawiera tylko numer i rodzaj zgłoszenia oraz link do panelu – treść zostaje w aplikacji.

## Zbudowane: Kalendarz – sprawy cykliczne, „Co z tym?”, odpuszczanie (8.12.2026)

- [x] **„Ważne daty” → Kalendarz** (pierwszy w dolnym menu, gdy moduł włączony). Dotychczasowe ważne daty zostają bez zmian, z odliczaniem i pomysłami na prezent.
- [x] **Rodzaje wpisów:** Wydarzenie (nie przechodzi dalej, zostaje w historii, „Zrób z tego zadanie”), Sprawa cykliczna, Ważna data, Zadanie z datą.
- [x] **Zadania z datą pokazują się w kalendarzu same** (zaplanowane na dzień – kółko, termin – romb). Skrzynka zostaje osobno: filtr Wszystkie / Z terminem / Bez terminu i kategoria **Odpuszczone** (z „Przywróć”).
- [x] **Niezrobione zadania przechodzą dalej.** Od 3. dnia pytanie „Co z tym?”: Zrobione / Nadal aktualne (cisza na 3 dni) / Wrócę do tego później (jutro, za 3 dni, za tydzień, data) / Do Skrzynki / Odpuszczam.
- [x] **Minął termin** – pytanie od razu: Zrobione / Nowy termin / Bez terminu / Odpuszczam.
- [x] **Sprawy cykliczne** (codziennie, co N dni, co tydzień w wybrane dni, co miesiąc – dzień lub ostatni dzień, co rok, opcjonalnie „do kiedy”). „Gdy nie zrobię w terminie”: **Czeka, aż zrobię** (domyślnie; nie piętrzy się – czeka jedna odsłona) albo **Wraca w następnym terminie**. Przy odsłonie: „Odpuszczam ten raz”, „Już nieaktualne” (kończy powtarzanie, historia zostaje). Nic nie „czeka” z czasów sprzed dodania wpisu. Na Dzisiaj: kafelek „Stałe sprawy na dziś”.
- [x] **Odpuszczam = decyzja, nie porażka:** trafia do Ta-dam jako „Świadomie odpuszczone: …”, można przywrócić (Skrzynka › Odpuszczone albo ekran sprawy).
- [x] **Etykiety Praca / Osobiste** przy wpisach.
- [x] **Szybkie dodawanie** rozpoznaje datę, godzinę, powtarzanie i rodzaj („Urodziny Oli 14.03”, „Rachunek za prąd 10. co miesiąc”, „Szkolenie 18.12 9:00 praca”, „Basen w każdy czwartek o 18”) – z podglądem i „Popraw”.
- **Bezpieczeństwo danych:** zmiany wyłącznie dodające (nowe pola i nowy rodzaj rekordu `cal` w synchronizacji); żaden istniejący wpis nie jest przepisywany. Starsza wersja aplikacji (np. w pamięci telefonu) ignoruje nowe wpisy, zamiast je psuć. Przy okazji naprawione: synchronizacja ustawień gubiła datę ankiety startowej.

## Zmiana: jedna szerokość wszystkich ekranów na komputerze (8.12.2026)

- [x] Na komputerze (od 1024 px) każdy ekran ma tę samą szerokość co Dzisiaj i Kalendarz (do 1320 px). Wcześniej zwykłe ekrany miały wąską kolumnę 680 px.
- Wyjątki dla wygody: formularz logowania zostaje węższy (560 px), a kratki kalendarza Ta-dam nie są już kwadratami, żeby nie rozrastały się na szerokim ekranie.

## Poprawka: boczne menu na niskich ekranach (8.12.2026)

- [x] Zgłoszenie od Tomka: „Zgłoś uwagę” zniknęła z panelu. Na laptopie z niskim ekranem i wieloma modułami dolne pozycje bocznego menu (Mój panel, Zgłoś uwagę) wypadały poza ekran, a nic nie podpowiadało, że menu się przewija. Teraz menu ściska się na niskich ekranach (do 820 px i do 640 px wysokości) i mieści wszystko nawet przy wszystkich modułach.
- Sprawdzone też: po wysłaniu zgłoszenia (z kontem i bez) opcja „Zgłoś uwagę” zostaje w Moim panelu.

## Zbudowane: tryb jasny / ciemny i poprawki dostępności WCAG 2.2 AA (8.12.2026)

- [x] **Wygląd** w Moim panelu: Jak w systemie (domyślnie) / Jasny / Ciemny. Wybór zapisuje się **na danym urządzeniu** (telefon może być ciemny, a komputer jasny), nie synchronizuje się. „Jak w systemie” zmienia się na bieżąco razem z ustawieniem telefonu/komputera. Motyw ustawia się przed pierwszym malowaniem strony – bez mignięcia jasnego ekranu. Kolor paska przeglądarki (theme-color) też się zmienia.
- [x] **Kontrasty (WCAG 1.4.3, min. 4,5:1 dla tekstu)** – w jasnym motywie poprawione: tekst pomocniczy (#857a6f → #6b6055, było 3,4–4,1:1, jest min. 4,9:1), zielone linki i przyciski (#5f7f6a → #4d6b57, min. 4,7:1; biały tekst na przycisku 5,9:1), etykiety rodzajów w kalendarzu (biały tekst min. 5,2:1). Ciemny motyw już spełniał wymagania dla tekstu.
- [x] **Elementy sterujące (WCAG 1.4.11, min. 3:1)**: nowe obwódki pól tekstowych, kółek do odhaczania, przełączników i pola szybkiego dodawania (`--field-line`, min. 3,0:1 w jasnym i 3,2:1 w ciemnym). Kolory rodzajów w kalendarzu mają jaśniejsze odpowiedniki w ciemnym motywie (min. 4,5:1).
- [x] **Widoczny fokus (WCAG 2.4.7)**: pole szybkiego dodawania i pola bez ramki (tytuł, opis, kroki) pokazują obwódkę przy pracy z klawiaturą.
- [x] Dni z sąsiednich miesięcy w kalendarzu i zwinięte nagłówki nie są już „przyszarzane” przezroczystością (za słaby kontrast) – mają kolor tekstu pomocniczego.
- [x] Wybór motywu to grupa przycisków radio z obsługą strzałek i opisami dla czytników ekranu.
- [x] **Mniej ruchu (WCAG 2.3.3)**: gdy system prosi o ograniczenie animacji, aplikacja je wyłącza.
- Sprawdzone automatycznie (axe-core, reguły WCAG 2.0/2.1/2.2 A i AA) na 9 ekranach, w obu motywach, na telefonie i komputerze: 0 błędów. Obwódki (1.4.11) policzone osobno, bo axe ich nie sprawdza.

## Zmiana: szybki przełącznik motywu i nowe ikony (8.12.2026)

- [x] Przełącznik motywu był tylko w Moim panelu – trudno go znaleźć. Teraz także: ikona księżyca/słońca na ekranie Dzisiaj (obok Moich modułów i konta) oraz „Ciemny motyw / Jasny motyw” na dole bocznego menu na komputerze. Wszystkie trzy miejsca są ze sobą zgrane.
- [x] **Ikony bez dwuznaczności:** słońce i księżyc oznaczają już wyłącznie motyw.
  - Dzisiaj: domek (zamiast słońca) – w dolnym i bocznym menu.
  - Mało energii: bateria (zamiast księżyca) – też w samouczku.
  - „Na dziś” przy sprawach w Skrzynce i na ekranie sprawy: pinezka („przypnij na dziś”).

## Zmiana: usunięty wybór energii Niska / Średnia / Wysoka (8.12.2026)

- [x] Przełącznik na górze Dzisiaj nic nie zmieniał w planie dnia – służył tylko kropkom w kalendarzu Ta-dam. Usunięty z ekranu Dzisiaj.
- [x] Zostaje przycisk **Mało energii** (zmienia widok na wersję minimum). W kalendarzu Ta-dam kropka oznacza teraz tylko dzień, w którym był włączony tryb „Mało energii”.
- Dane: wcześniej zapisana energia zostaje w bazie nietknięta (nic nie jest kasowane), po prostu nie jest już pokazywana.

## Zbudowane: wydarzenia z godzinami, oś dnia, planowanie i mierzenie czasu (9.12.2026)

- [x] **Wydarzenie jak w kalendarzu Google** (bez gości i Meet): nazwa, dzień, godziny **od–do** (zmiana początku przesuwa koniec, czas trwania zostaje), **Cały dzień**, powtarzanie, **przypomnienie** (o czasie, 5/15/30 min, 1 h, dzień wcześniej; domyślnie 15 min), **miejsce**, notatka, etykieta Praca/Osobiste.
- [x] **Oś godzin w panelu dnia:** wydarzenia, sprawy cykliczne i zadania z godziną jako bloki, kreska „teraz”, nachodzące na siebie wpisy obok siebie. Nad osią: „Zaplanowane z godziną: 2 h 45 min”. Dotknięcie pustej godziny otwiera formularz na tę godzinę. „Wszystkie godziny” rozwija oś 6–23; przy pustym dniu przycisk „Plan godzinowy”. Wpisy bez godziny – pod osią.
- [x] **Zadania z godziną (rezerwacja czasu):** na ekranie sprawy „O której? (opcjonalnie)” przy planowaniu; w Kalendarzu przy „Zadanie z datą” godzina i „Ile może zająć”. Na osi dnia blok długości szacunku (domyślnie 30 min). Niezrobione przechodzi dalej jak dotąd.
- [x] **Ekran Dzisiaj – „Dziś o godzinie”:** plan dnia z godzinami, „teraz” / „za 20 min”, wydarzenia całodniowe w jednej linijce.
- [x] **Przypomnienia (wersja prostsza):** gdy aplikacja jest otwarta – komunikat w aplikacji (20 s, z przyciskiem „Zacznij teraz” przy zadaniach); gdy karta jest w tle i jest zgoda – powiadomienie przeglądarki. Każde przypomnienie tylko raz. Zgodę na powiadomienia włącza się w formularzu albo w Mój panel → Przypomnienia. Przy zamkniętej aplikacji przypomnienia nie przychodzą (to wymagałoby powiadomień push z serwera – osobny etap).
- [x] **Mierzenie czasu:** „Zacznij teraz” liczy czas skupienia (od startu do zakończenia/przerwy; „Jeszcze 5 minut” dolicza; zapomniany timer liczy się najwyżej 30 min po końcu). Na ekranie sprawy pole „Ile zajęło” – liczy się samo i można je poprawić ręcznie; obok spokojne porównanie „zajęło ok. 25 min (planowane 15 min)”. W liście spraw po zrobieniu: „zajęło ok. 25 min”. W Ta-dam przy dniu: „Czas skupienia w „Zacznij teraz”: 1 h 20 min”.
- [x] **Szybkie dodawanie:** zakresy godzin („Ortodonta jutro 16–16:45”, „Szkolenie od 9 do 10:30”), więcej słów oznaczających wizyty (ortodonta, fryzjer, badanie, terapia, rozmowa…), czynność z godziną to zadanie z zarezerwowanym czasem („Zadzwonić do mamy jutro o 12”). Naprawione: słowo „dziś” zostawało w tytule.
- Dostępność: bloki na osi min. 28 px wysokości (WCAG 2.5.8), tekst pomocniczy w ciemnym motywie lekko rozjaśniony (#ada194, min. 4,7:1 także na zielonym tle). axe-core: 0 błędów w obu motywach.
- Dane: tylko nowe pola (godzina końca, cały dzień, miejsce, przypomnienie, godzina zadania, czas zadania, minuty skupienia dnia) – nic istniejącego nie jest przepisywane.

## Zbudowane: moduł Lista zakupów z listami dla sklepów (9.12.2026)

- [x] Nowy moduł **Lista zakupów** (Moje moduły, ankieta powitalna; w menu „Zakupy” z ikoną wózka). „Chcę kupić” zostaje osobno – tam są przemyślane zakupy, tu codzienne sprawunki.
- [x] **Listy:** zawsze „Gdziekolwiek” plus własne sklepy („+ Sklep”, podpowiedzi: Biedronka, Lidl, Rossmann, Apteka, Warzywniak…). Widok „Wszystko” grupuje produkty według sklepów. Przy każdej liście licznik rzeczy do kupienia. Ostatnio wybrana lista zapamiętuje się na urządzeniu.
- [x] **Dopisywanie:** kilka rzeczy naraz po przecinku („mleko, chleb, jajka”). Produkt, który już czeka na tej liście, nie dopisze się drugi raz. Nazwę można poprawić dotknięciem, produkt przenieść do innego sklepu albo usunąć.
- [x] **W sklepie:** odhaczenie przenosi produkt do sekcji „W koszyku”. „Zakupy zrobione – wyczyść koszyk” chowa kupione (z „Cofnij”) i zalicza je jako Ta-dam w komunikacie.
- [x] **Kupowane wcześniej:** wyczyszczone produkty wracają jako podpowiedzi – jedno dotknięcie dopisuje je do bieżącej listy. Historia trzyma tylko najświeższą kopię każdego produktu w danym sklepie, więc nie rośnie bez końca.
- [x] **Sklep:** zmiana nazwy i usunięcie. Po usunięciu produkty nie znikają – przechodzą do „Gdziekolwiek”, także gdy sklep usunięto na innym urządzeniu.
- Synchronizacja: sklep i każdy produkt to osobny wpis (rodzaje `shop` i `sitem`), więc odhaczanie na telefonie w sklepie nie gryzie się z dopisywaniem na komputerze. Istniejące dane nietknięte.
- Przy okazji: przyciski „ciche” (np. „Pomiń” w ankiecie) miały szare tło przeglądarki i za słaby kontrast w ciemnym motywie – teraz są przezroczyste. axe-core: 0 błędów w obu motywach, na telefonie i komputerze.

## Zbudowane: wspólne listy zakupów przez link i szybki eksport (9.12.2026)

- [x] **Udostępniasz konkretny sklep, nie cały moduł** (jak w Google Keep czy Notatkach iOS). W widoku sklepu: „Udostępnij listę” → „Utwórz link” → Kopiuj / Wyślij. Wspólne listy mają ikonę dwóch osób.
- [x] **Druga osoba musi mieć konto.** Link prowadzi do ekranu zaproszenia: „nat zaprasza Cię do listy „Lidl””. Bez konta – logowanie albo bezpłatna rejestracja. Kod zaproszenia nie jest wtedy potrzebny, link wystarczy. Dołączenie wymaga kliknięcia „Dołącz do listy” (świadoma zgoda).
- [x] **Uprawnienia:** osoba zaproszona dopisuje, odhacza, poprawia i usuwa produkty. Nazwę sklepu, udostępnianie i usunięcie listy zmienia tylko osoba, która udostępniła (sprawdzane też na serwerze).
- [x] **Kontrola:** lista osób z adresami e-mail; właścicielka może usunąć osobę, utworzyć nowy link (stary przestaje działać) albo przestać udostępniać (wszyscy tracą dostęp, lista zostaje u niej). Link wygasa po 14 dniach. Osoba zaproszona może „Opuścić listę” – znika tylko u niej. Po usunięciu sklepu przez właścicielkę lista znika u wszystkich, a u niej produkty przechodzą do „Gdziekolwiek”.
- [x] **Kto dopisał:** przy produktach od innych osób podpis „od: ania” (część adresu przed @).
- [x] **Szybki eksport:** „Kopiuj listę” (schowek) i „Wyślij…” (menu udostępniania telefonu: SMS, Messenger, WhatsApp, mail). Tekst z kratkami: „Lidl: ☐ mleko ☐ chleb”, tylko rzeczy do kupienia; w widoku „Wszystko” pogrupowane według sklepów.
- Technicznie: osobne tabele (`shared_lists`, `shared_members`, `shared_invites`, `shared_records`), tworzą się same. Każda wspólna lista ma własny licznik zmian – aplikacja pobiera swoje dane i zmiany z list, do których należy. Przy pierwszym udostępnieniu sklep i jego produkty przenoszą się z danych prywatnych na wspólną listę. Przeniesienie produktu między listą prywatną a wspólną tworzy nowy wpis, żeby dane różnych osób się nie mieszały. Pozostałe dane nietknięte. Eksport danych (Mój panel) obejmuje też wspólne listy.
- Prywatność: osoby na wspólnej liście widzą nawzajem swoje adresy e-mail – informuje o tym ekran zaproszenia.
- Ograniczenie: zmiany drugiej osoby pojawiają się przy synchronizacji (co 30 s przy otwartej aplikacji, po powrocie do niej i po każdej zmianie) – nie natychmiast.

## Zmiana: ikona avatara i logowanie od razu na starcie (9.12.2026)

- [x] Moje moduły: nagłówek „Dobierz moduły do Twoich potrzeb” (zamiast „Dobierz aplikację do siebie”).
- [x] Ikona w prawym górnym rogu ekranu Dzisiaj: **avatar** zamiast chmurki – od razu widać, że to Mój panel (konto i ustawienia). Kropka stanu synchronizacji zostaje. Także w „Więcej”: „Mój panel – konto i ustawienia”.
- [x] **Ekran powitalny bez konta:** od razu formularz „Załóż konto / Mam konto”. Po założeniu konta – krótka ankieta; po zalogowaniu – prosto do aplikacji z Twoimi ustawieniami z serwera. Pod spodem „Wypróbuj bez konta”.
- [x] **Ekran Dzisiaj bez konta:** karta „Zaloguj się albo załóż konto” z przyciskami (otwierają Mój panel na właściwej zakładce). „Nie teraz” chowa ją na 14 dni – bez nagabywania.
- Przy okazji: poprzednie „Mam już konto – zaloguj się” na powitaniu zapisywało ustawienia przed zalogowaniem; teraz logowanie odbywa się najpierw, więc ustawienia z konta nie mogą zostać nadpisane.

## Zmiana: aplikacja sama wczytuje nową wersję (9.12.2026)

- [x] Problem: na telefonie po wdrożeniu nadal była stara wersja (np. chmurka zamiast avatara) – telefon trzyma otwartą aplikację w pamięci, zwłaszcza dodaną do ekranu początkowego.
- [x] Teraz po każdym powrocie do aplikacji (i co 10 minut) sprawdzamy, czy na serwerze jest nowsza wersja. Po powrocie – od razu się wczytuje (dane są w urządzeniu, nic nie ginie; nie przeładowujemy, gdy coś jest wpisane w pole). W trakcie pracy – komunikat „Jest nowa wersja aplikacji” z przyciskiem „Odśwież”.

## Zmiana: więcej miejsca na treść zadania (10.12.2026)

- [x] Pole „Opis” na ekranie sprawy miało 2 linijki, szary tekst i bez ramki – za mało na np. treść posta do zaplanowania. Teraz „Treść i notatki”: wyraźne pole z ramką, ok. 6 linijek na telefonie i 9 na komputerze, normalny kolor tekstu.
- [x] Pole rośnie razem z tekstem także w Safari na iPhonie (wcześniej tam nie rosło), można je też powiększyć ręcznie za róg. Zachowuje akapity, emoji i hasztagi.

## Zmiana: język neutralny płciowo w całej aplikacji (10.12.2026)

- [x] Przegląd wszystkich tekstów (ekrany, podpowiedzi, opisy dla czytników ekranu, komunikaty, przykładowe dane, serwer). Formy żeńskie i męskie zamienione na neutralne, np.:
  - „Zrobiłam coś spoza planu?” → „Coś zrobione spoza planu?”, „Odpoczęłam” → „Był odpoczynek”
  - „Kupiłam” → „Kupione”, „Chciałabym” → „Chcę”, „Czy kupiłabym to bez promocji?” → „Czy to nadal dobry zakup bez promocji?”
  - „Zdecydowałam” → „Decyzja podjęta”, „Co postanowiłaś?” → „Jaka decyzja?”
  - „Na czym skończyłam” → „Na czym stanęło”
  - „Dziś jestem wdzięczna za…” → „Dziś dziękuję za…”, „byłaś wdzięczna za” → „– wdzięczność za”
  - „Wszystko, co tu zapisałaś, zostaje” → „Wszystkie zapisane tu rzeczy zostają”
  - „Co chciałaś/chciałeś zrobić?” → „Co miało się wydarzyć?”
- Zasada na przyszłość: w tekstach aplikacji tryb bezosobowy, czas teraźniejszy albo rzeczowniki („zrobione”, „decyzja”), bez form „-łam/-łaś/-łem”. Słowo „osoba” zostaje – jest neutralne znaczeniowo.
- Dane już zapisane przez użytkowników (np. notatki) nie są zmieniane.

## Zbudowane: Modlitwa – daty, aktualizacje i historia modlitw (10.12.2026)

- [x] **Data dodania** do wpisania już przy dodawaniu intencji (domyślnie dziś; przydaje się przy przepisywaniu starszych intencji). Na karcie intencji można ją zmienić.
- [x] **Dwa sposoby zamknięcia:** „✨ Wysłuchana” albo „🍃 Temat zamknięty”. Przy obu: data (odpowiedzi / zamknięcia, do wpisania) i opcjonalna notatka („Jak zostało wysłuchane?” / „Dlaczego temat zamknięty?”). Komunikat z „Cofnij”.
- [x] **Historia modlitw:** zamknięte intencje nie znikają – są w sekcji „Historia modlitw” pod aktualnymi, z filtrem Wszystkie / Wysłuchane / Zamknięte, najnowsze na górze, z informacją „po 90 dniach”. Każdą można otworzyć, poprawić daty i notatkę albo „Wróć do aktualnych”.
- [x] **Aktualizacje:** na karcie intencji lista wpisów z datą („Po badaniach – wyniki lepsze”), nowy wpis z datą do wybrania, usuwanie pojedynczych wpisów. Na liście widać ostatnią aktualizację. Działa też dla intencji w historii.
- Dane: tylko nowe pola (status „closed”, lista aktualizacji) – istniejące intencje bez zmian; wcześniejsze „Wysłuchane” są teraz w Historii modlitw.

## Wdrożone: wersja 0.2.0 – Praca, stoper, wersja aplikacji, admin (10.12.2026)

Wszystkie punkty z `DO-ZROBIENIA.md` zgłoszone 10.12.2026.

- [x] **Wersja aplikacji i „Co nowego”.** Mój panel → O aplikacji: numer wersji, data zbudowania i lista zmian. Numer w Więcej na dole. Po aktualizacji na ekranie Dzisiaj raz pojawia się karta „Nowa wersja” (zamyka się jednym kliknięciem; nowe osoby jej nie widzą).
  - Jedno źródło: `CHANGELOG.md` w repozytorium – aplikacja czyta go przy budowaniu. Numer wersji w `package.json`.
  - **Zasada na przyszłość:** przy każdym wdrożeniu z widoczną zmianą podnosimy numer (0.2.0 → 0.3.0 dla nowych funkcji, 0.2.1 dla poprawek) i dopisujemy punkty do `CHANGELOG.md` prostym językiem.
- [x] **Panel admina – dodawanie i usuwanie kont.** „Dodaj konto”: e-mail i wylosowane hasło startowe (można wpisać własne, min. 8 znaków), pokazane raz z przyciskiem „Kopiuj hasło”. „Usuń” przy koncie: potwierdzenie z liczbą wpisów; usuwa konto, jego wpisy i wspólne listy na nim założone. Własnego konta admin nie usuwa z tabeli (służy do tego Mój panel). Serwer dodatkowo sprawdza adres e-mail usuwanego konta.
- [x] **Tabela użytkowników.** Na komputerze kolumny mają stałe szerokości, więc nagłówki i wartości stoją równo niezależnie od przycisków. Na telefonie każde konto to mała karta.
- [x] **Transfer danych (pod przyszłą aplikację na telefon).** Osoby z kontem: nowa aplikacja po zalogowaniu pobierze wszystko synchronizacją. Osoby bez konta: „Pobierz kopię” + nowe **„Wczytaj kopię z pliku”** w Moim panelu. Wczytanie działa jak synchronizacja – brakujące rzeczy są dodawane, nowsze wersje na urządzeniu zostają, nic nie jest kasowane. Obsługuje też eksport z serwera.
- [x] **„Nad czym teraz pracuję”** zamiast „Mój następny mały krok” na ekranie Dzisiaj: wybór zadania z planu na dziś lub ze Skrzynki (domyślnie podpowiedziane to, co wcześniej) albo własny opis. Potem „Zacznij teraz” (dla zadania) lub „Włącz stoper”. Gdy stoper chodzi, karta pokazuje, co jest mierzone, licznik i „Zatrzymaj stoper”.
- [x] **Stoper liczący w górę.** W „Zacznij teraz” wybór: „Odliczanie” (jak dotąd) albo „Stoper (w górę)”. Po zatrzymaniu powstaje wpis czasu, a przy zadaniu dolicza się czas w „Ile zajęło”. Naraz działa jedno mierzenie – nowy stoper lub odliczanie zapisuje poprzedni. Przerwa, „zrobione” albo usunięcie zadania zatrzymuje jego stoper. Wpisy poniżej minuty nie są zapisywane. Stoper działa na urządzeniu, na którym go włączono (wpisy czasu się synchronizują).
- [x] **Moduł Praca (na wzór Toggla)** – do włączenia w Moich modułach i w ankiecie startowej:
  - **Wpisy:** lista z ostatnich 14 dni pogrupowana po dniach z sumą, „Pokaż starsze”, edycja (opis, projekt, dzień, godziny od–do) i usuwanie z „Cofnij”, „Dodaj czas ręcznie”.
  - **Projekty i klienci:** projekt ma nazwę, klienta (z podpowiedziami) i opcjonalną stawkę zł/h; archiwum zamiast usuwania. Przy zadaniu można wybrać projekt – stoper zapisze czas w nim.
  - **Podsumowanie:** ten / poprzedni tydzień, ten / poprzedni miesiąc; suma godzin i kwota do rozliczenia; klient → projekty. „Pobierz CSV (Excel)” (średnik i przecinek dziesiętny dla polskiego Excela) i „Kopiuj podsumowanie” do wiadomości lub faktury.
- Dane: nowe rodzaje rekordów `proj` (projekty) i `time` (wpisy czasu) – synchronizują się jak reszta. Istniejące dane bez zmian.

## Wdrożone: wersja 0.3.0 – uproszczenie: Moje listy, projekty, obszary życia (11.12.2026)

Propozycja z tablicy https://claude.ai/artifact/XqPZUvxztsJhCNQtDeatD4. Otwarte pytania zostały bez odpowiedzi, więc przyjęte są podpowiedzi z tablicy: podsumowanie czasu zostaje, domyślne obszary Dom, Praca, Rodzina, Zdrowie, Finanse, Ja; Do przemyślenia zostaje modułem; projekty z Pracy stają się projektami w Skrzynce.

- [x] **Projekty („Zjedz słonia po kawałku”).** W Skrzynce filtr Projekty i sekcja Projekty nad sprawami (także w widoku obszaru). Projekt ma nazwę, opis, obszary, termin, etapy z paskiem postępu, zmierzony czas oraz opcjonalnie klienta i stawkę. Etap to zwykłe zadanie (plan na dziś, kroki, stoper, „Zacznij teraz”); etapy nie pojawiają się osobno na liście Skrzynki. „Projekt zakończony” / „Przywróć”. Usunięcie projektu zostawia etapy jako zwykłe zadania (z „Cofnij”); wpisy czasu zostają.
- [x] **Zadanie → projekt.** Na ekranie zadania „Duża sprawa? Zamień w projekt i podziel na etapy”: nazwa, opis, termin i obszary przechodzą do projektu, kroki stają się etapami (zrobione zostają zrobione). Komunikat z „Cofnij”. Notatek się nie zamienia. Na ekranie zadania można też wybrać projekt, którego jest etapem.
- [x] **Obszary życia zamiast kategorii.** Wybór kilku obszarów naraz, „Własny obszar” (zapisuje się w ustawieniach konta). Filtr obszarów w Skrzynce. Szybkie dodawanie rozpoznaje #dom, #praca, własne obszary i kilka hashtagów naraz (#gotowanie → Dom).
  - Stare dane nie są przepisywane: obszar liczony jest z dawnej kategorii przy wyświetlaniu (Gotowanie → Dom, Zakupy → obszar Zakupy tylko jeśli był używany, Inne → bez obszaru). Pole `areas` zapisuje się dopiero, gdy ktoś zmieni obszary.
- [x] **Moje listy.** Nowa zakładka (telefon: dolny pasek, komputer: menu boczne) z Listą zakupów, Kolekcjami i Chcę kupić. Te trzy przestały być modułami do włączania – działają zawsze, dane i wspólne listy bez zmian.
- [x] **Czas pracy zamiast modułu Praca.** Więcej → Czas pracy: wpisy, podsumowanie, klienci i stawki. Adres `#/work` dalej działa (nowy: `#/time`). „Nad czym teraz pracuję” pokazuje projekty bez włączania modułu.
- [x] **Nawigacja.** Dzisiaj · Skrzynka · (Kalendarz, jeśli włączony) · Moje listy · Więcej. Pozostałe moduły w Więcej.
- [x] **Informacja o przeniesieniu.** Raz na urządzeniu (także po zalogowaniu na nowym) osoby korzystające wcześniej z aplikacji widzą na ekranie Dzisiaj kartę „Kilka rzeczy zmieniło miejsce”: Moje listy zawsze, a Czas pracy / obszary / etapy tylko, jeśli kogoś dotyczą. Przyciski „Zobacz Moje listy” i „Rozumiem”. Zastępuje kartę „Nowa wersja”. Nowe konta jej nie widzą.
- Bez modułów Dom i Gotowanie: obszar Dom, sprawy cykliczne w Kalendarzu, przepisy w Kolekcjach.
- Dane: tylko nowe, opcjonalne pola (`areas` przy sprawie i projekcie, opis/termin/zakończenie projektu, własne obszary w ustawieniach). Nic nie jest kasowane ani przepisywane.

## Wdrożone: wersja 0.3.1 – poprawki po pierwszych testach 0.3.0 (11.12.2026)

- [x] **Nowa lista w Moich listach.** „Nowa lista” → nazwa i rodzaj: „Własna lista” (kolekcja z półkami Na liście / W trakcie / Zrobione, ikonka 📝) albo „Lista zakupów do sklepu” (osobny sklep w Liście zakupów, do udostępnienia). Po utworzeniu od razu otwiera się nowa lista. Sekcja „Twoje listy” pokazuje wszystkie sklepy i kolekcje.
- [x] **Własny obszar w Skrzynce.** Pod filtrami „+ Własny obszar”: po dodaniu Skrzynka od razu filtruje po nowym obszarze, a sprawy dopisane w tym widoku dostają ten obszar. Ta sama nazwa nie tworzy duplikatu.
- [x] **Ważne daty w Kalendarzu.** „Niedługo” (w oknie przypomnienia, max 30 dni) i „W ciągu 30 dni”; pozostałe daty schowane pod „Zobacz więcej (N)”, z powrotem „Pokaż tylko najbliższe 30 dni”.
- [x] **Ta-dam – widok miesiąca.** Kratki pokazują wybrany miesiąc kalendarzowy (strzałki: poprzedni / następny, do bieżącego). „Wszystko” → „Cały miesiąc”: lista dni z wybranego miesiąca. „Dziś” wraca do bieżącego miesiąca. Starsze wpisy dalej są – w poprzednich miesiącach.
- Poprawka: nagłówki dni („Czwartek, 5 listopada”) – wielka litera tylko na początku.

## Wdrożone: wersja 0.3.2 – zwykłe listy z odhaczaniem (14.12.2026)

- [x] **Własne listy = odhaczanie, nie półki.** Lista z „Nowa lista” → „Własna lista” to zwykła lista z kółkami do odhaczenia, jak lista zakupów: pole „Dopisz – kilka naraz po przecinku”, nieodhaczone na górze (w kolejności dopisania), „Odhaczone (n)” niżej, „Wyczyść odhaczone” z „Cofnij”. Kliknięcie nazwy otwiera edycję (nazwa, notatka, link). Powrót prowadzi do Moich list.
- Listy utworzone w 0.3.1 (własne, z ikonką 📝) od razu działają jako zwykłe – bez przepisywania danych. Nowe dostają pole `simple: true`.
- W ustawieniach każdej kolekcji przełącznik „Zwykła lista z odhaczaniem (bez półek)”; działa w obie strony, pozycje zostają.
- Zwykłe listy nie pokazują się w Kolekcjach (są w Moich listach). Odhaczenie nie trafia na listę ta-dam ani nie daje iskierek – tak jak zakupy.
- Pomysł na później zapisany w `DO-ZROBIENIA.md`: notatki głosowe z zamianą na tekst (wariant darmowy i płatny).

## Wdrożone: wersja 0.3.3 – dyktowanie (14.12.2026)

- [x] **Mikrofon w szybkim zapisie** (Dzisiaj i Skrzynka): „Dyktuj” włącza rozpoznawanie mowy po polsku, tekst pojawia się w polu na bieżąco i dopisuje się do tego, co już tam było. Po zakończeniu wypowiedzi słuchanie samo się wyłącza; zapis dalej jednym kliknięciem (nic nie zapisuje się samo). Podczas słuchania przycisk jest wypełniony i delikatnie pulsuje (bez animacji przy ustawieniu „ogranicz ruch”).
- Technika: Web Speech API przeglądarki, bez kosztów i bez nagrywania czegokolwiek po naszej stronie. Działa w Chrome, Edge, Safari (też iPhone); w Firefoksie przycisku po prostu nie ma.
- Prywatność: mowę przetwarza dostawca przeglądarki (Chrome – Google, Safari – Apple). Do wpisania w przyszłej polityce prywatności.
- Spokojne komunikaty: brak zgody na mikrofon, brak internetu, nic nie było słychać.
- Notatki głosowe z nagraniem i porządkowaniem przez AI zostają pomysłem na płatny plan (`DO-ZROBIENIA.md`).

## Wdrożone: wersja 0.3.4 – statystyki modułów i tabela użytkowników (14.12.2026)

- [x] **Tabela użytkowników** w panelu admina: układ zależy od szerokości samej tabeli (container query), nie okna. Wcześniej przy oknach 720–1000 px kolumny się nie mieściły i e-mail łamał się po jednej literze. Teraz: wąsko karta (e-mail i rola u góry, Założone / Ostatnio / Wpisów w trzech równych kolumnach z podpisami, akcje na dole), szeroko klasyczna tabela.
- [x] **Zakładka „Statystyki”** (endpoint `GET admin/stats`, tylko dla admina). Liczone z tego, co już jest na serwerze, bez nowego śledzenia:
  - u góry: liczba kont, aktywne w 7 i 30 dniach (ostatnie użycie tokenu logowania);
  - dla każdego modułu: ile kont ma w nim wpisy (pasek = odsetek wszystkich kont), ile kont coś w nim zmieniło w ostatnich 30 dniach, ile jest wpisów i – dla modułów z przełącznikiem – u ilu kont jest włączony;
  - rodzaje wpisów zgrupowane w moduły (np. nawyki + odhaczenia = Nawyki), konto liczone raz na moduł;
  - kolejność: najpierw moduły z największą liczbą aktywnych kont w 30 dniach.
- Tylko liczby zbiorcze: bez treści i bez informacji, kto co zapisał.
- Ograniczenie: widać zapisy, nie samo oglądanie. Anonimowy licznik otwarć ekranów – ewentualnie później, z wpisem w polityce prywatności.

## Wdrożone: wersja 0.3.5 – „Co nowego” bez wpisów admina dla zwykłych kont (14.12.2026)

- [x] Punkty w CHANGELOG.md zaczynające się od „Panel admina” widzą tylko administratorzy (karta na ekranie Dzisiaj i lista w Moim panelu).
- [x] Jeśli wersja ma wyłącznie takie punkty, zwykłe konta nie dostają karty „Nowa wersja”, a ta wersja nie pojawia się na ich liście zmian.
- Zasada dla kolejnych wpisów: każdą zmianę dotyczącą tylko panelu admina zaczynamy od „Panel admina:”.

## Wdrożone: wersja 0.3.6 – Zacznij teraz i Kalendarz (15.12.2026)

- [x] **„Zadanie skończone”** na ekranie skupienia, zawsze widoczne. Zatrzymuje odliczanie lub stoper (czas zapisuje się przy zadaniu), oznacza zadanie jako zrobione (trafia do Ta-dam) i pokazuje ekran „Zrobione” z „Wróć do Dzisiaj” i „Cofnij – jeszcze nie skończone”. Niedokończone kroki zostają. Przycisk jest wyróżniony, gdy czas leci; przed startem jest spokojniejszy, żeby nie konkurował z „Zaczynam”.
- [x] **X wychodzi od razu** – wraca tam, skąd się przyszło. Działający czas zatrzymuje się i zapisuje; jeśli nic nie było uruchomione, zadanie zostaje bez zmian. „Zatrzymaj i wróć później” z polem „Na czym stanęło?” zostaje na dole.
- [x] **Kalendarz:** pole szybkiego dodawania bierze zaznaczony dzień jako domyślny, gdy w tekście nie ma daty („Fryzjer 12:00” przy zaznaczonej sobocie → sobota). „Dziś”, „jutro”, „w piątek” i daty w tekście liczą się jak dotąd od prawdziwego dzisiaj. Podpowiedź w polu pokazuje zaznaczony dzień.
- Zadanie bez daty: gdy zaznaczony jest inny dzień niż dziś, trafia na ten dzień; przy zaznaczonym dniu dzisiejszym zostaje jak dotąd w Skrzynce bez dnia.
- Przyczyna błędu: przycisk „Dodaj na ten dzień” działał poprawnie; na dziś zapisywało pole u góry (`parseCalendarQuick` przyjmował dziś jako domyślny dzień).

