# Do zrobienia – zmiany zapisane, czekają na decyzję „wdrażamy”

Tu trafiają zgłoszone zmiany. Nic z tej listy nie jest realizowane, dopóki właścicielka nie napisze, że wdrażamy (całość albo konkretne punkty). Po wdrożeniu punkt przenosimy do `DECYZJE.md` z datą.

## Zgłoszone 2026-12-10

### 1. Wersja aplikacji w informacjach o aplikacji
- W „Moim panelu” (lub w Więcej) pokazać numer wersji, np. „Wersja 0.1.0 · zbudowana 10.12.2026”.
- Uwaga: osobnej sekcji „O aplikacji” jeszcze nie ma – trzeba ją dodać. Numer z `package.json` plus data budowania; przyda się też przy zgłoszeniach i sprawdzaniu, czy telefon ma najnowszą wersję.
- Rozszerzenie: dziennik wersji `CHANGELOG.md` prostym językiem („wersja 0.2.0 – co nowego”), numer wersji podbijany przy każdym wdrożeniu.
- W aplikacji krótkie „Co nowego” przy numerze wersji (lista zmian z dziennika); po aktualizacji można je raz delikatnie pokazać, z łatwym zamknięciem.

### 2. Panel admina: dodawanie i usuwanie kont
- Ręczne dodanie konta przez admina (e-mail, imię, hasło startowe lub link do ustawienia hasła).
- Usunięcie konta przez admina, z potwierdzeniem i informacją, co zostanie usunięte (dane, udziały we wspólnych listach).
- Do ustalenia: czy admin może usunąć własne konto (proponuję: nie).

### 3. Panel admina: poprawić tabelę użytkowników
- Kolumny są poprzesuwane – wyrównać nagłówki z treścią, sprawdzić na telefonie i komputerze.

### 4. Transfer danych przy przejściu na aplikację natywną
- Do przemyślenia, nie do wdrożenia od razu.
- Kierunek: dane konta i tak są na serwerze, więc aplikacja natywna może się po prostu zalogować i pobrać wszystko synchronizacją. Dla osób bez konta: eksport do pliku i import w nowej aplikacji (eksport już istnieje, brakuje importu).

### 5. „Mój następny mały krok” na ekranie Dzisiaj
- Obecna wersja (pierwszy niezrobiony krok wybierany automatycznie) do usunięcia.
- Zamiast niej sekcja „Nad czym teraz pracuję” z dwiema drogami:
  - **Wybierz z listy / skrzynki** – wybór zadania z planu na dziś lub ze skrzynki odbiorczej,
  - **Wpisz samodzielnie** – krótki opis tego, nad czym pracuję, bez zakładania zadania.
- Naturalnie łączy się z punktem 6: przy wybranej lub wpisanej rzeczy można od razu uruchomić stoper.

### 6. Mierzenie czasu: liczenie w górę
- Obok obecnego odliczania gotowych minut w dół dodać stoper liczący w górę: wybieram zadanie, uruchamiam, zatrzymuję.
- Cel: mierzenie czasu pracy nad konkretnymi zadaniami; czas zapisuje się przy zadaniu.

### 7. Docelowo: panel „Praca” z rozliczaniem projektów i klientów (na wzór Toggla)
- Projekty i klienci, przypisanie zadań i wpisów czasu, podsumowania (dzień, tydzień, miesiąc, klient, projekt), eksport do pliku.
- Większy moduł; naturalnie buduje się na punkcie 6.
