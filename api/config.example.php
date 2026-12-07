<?php
// Skopiuj ten plik jako config.php (na serwerze, NIE do repozytorium) i uzupełnij.
return [
    'db_host' => 'localhost',          // host bazy z panelu LH.pl
    'db_name' => 'nazwa_bazy',
    'db_user' => 'uzytkownik_bazy',
    'db_pass' => 'haslo_bazy',
    // Kod zaproszenia wymagany przy zakładaniu konta. Pusty = rejestracja otwarta dla każdego.
    'invite_code' => 'zmien-mnie',
    // Powiadomienia o nowych zgłoszeniach (Zgłoś uwagę). Puste = bez maili, zgłoszenia i tak są w panelu admina.
    'feedback_notify' => '',            // adres, na który przychodzą powiadomienia
    'mail_from' => '',                  // nadawca – najlepiej skrzynka w domenie, np. powiadomienia@twojadomena
    'app_url' => 'https://easy.mbaw.eu',
];
