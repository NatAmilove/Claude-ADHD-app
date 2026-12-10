<?php
declare(strict_types=1);

// Wspólne funkcje API: baza, odpowiedzi JSON, logowanie.

const TOKEN_TTL_DAYS = 180;       // token wygasa po 180 dniach nieużywania
const MAX_BODY_BYTES = 4_000_000;
const MAX_CHANGES = 500;          // zmian w jednym zapytaniu
const MAX_RECORD_BYTES = 100_000; // rozmiar jednego zadania
const PULL_LIMIT = 1000;          // rekordów w jednej odpowiedzi
const FEEDBACK_KINDS = ['idea', 'bug', 'other'];
const FEEDBACK_STATUSES = ['new', 'seen', 'planned', 'done', 'declined'];
const KINDS = ['task', 'day', 'habit', 'hlog', 'settings', 'pet', 'coll', 'citem', 'idate', 'thought', 'wish', 'prayer', 'grat', 'cal', 'shop', 'sitem', 'proj', 'time'];

final class HttpError extends Exception
{
    public function __construct(public int $status, string $message)
    {
        parent::__construct($message);
    }
}

function config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $file = getenv('EASY_CONFIG') ?: __DIR__ . '/config.php';
        if (!is_file($file)) {
            throw new HttpError(500, 'Brak pliku konfiguracji api/config.php.');
        }
        $cfg = require $file;
    }
    return $cfg;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = config();
        $pdo = new PDO(
            sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $c['db_host'], $c['db_name']),
            $c['db_user'],
            $c['db_pass'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    }
    return $pdo;
}

function respond(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function body(): array
{
    $raw = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
    if ($raw === false || $raw === '') {
        return [];
    }
    if (strlen($raw) > MAX_BODY_BYTES) {
        throw new HttpError(413, 'Za duże zapytanie.');
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        throw new HttpError(400, 'Niepoprawny JSON.');
    }
    return $data;
}

function client_ip(): string
{
    return substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45);
}

function normalize_email(mixed $email): string
{
    $email = strtolower(trim((string)$email));
    if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new HttpError(422, 'Podaj poprawny adres e-mail.');
    }
    return $email;
}

function check_password(mixed $password): string
{
    $password = (string)$password;
    if (strlen($password) < 8) {
        throw new HttpError(422, 'Hasło musi mieć co najmniej 8 znaków.');
    }
    if (strlen($password) > 200) {
        throw new HttpError(422, 'Hasło jest za długie.');
    }
    return $password;
}

/** Ochrona przed zgadywaniem haseł: maks. 10 nieudanych prób w 15 minut na e-mail lub IP. */
function throttle_login(string $email): void
{
    $pdo = db();
    $pdo->prepare('DELETE FROM login_attempts WHERE created_at < (NOW() - INTERVAL 1 DAY)')->execute();
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM login_attempts
         WHERE (email = ? OR ip = ?) AND created_at > (NOW() - INTERVAL 15 MINUTE)'
    );
    $stmt->execute([$email, client_ip()]);
    if ((int)$stmt->fetchColumn() >= 10) {
        throw new HttpError(429, 'Za dużo prób logowania. Spróbuj ponownie za kilkanaście minut.');
    }
}

function record_failed_login(string $email): void
{
    db()->prepare('INSERT INTO login_attempts (ip, email) VALUES (?, ?)')->execute([client_ip(), $email]);
}

function issue_token(int $userId): string
{
    $token = bin2hex(random_bytes(32));
    db()->prepare('INSERT INTO tokens (token_hash, user_id) VALUES (?, ?)')
        ->execute([hash('sha256', $token), $userId]);
    return $token;
}

function bearer_token(): ?string
{
    $h = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if ($h === '') {
        $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (str_starts_with($auth, 'Bearer ')) {
            $h = substr($auth, 7);
        }
    }
    return preg_match('/^[a-f0-9]{64}$/', $h) ? $h : null;
}

/** Zwraca zalogowanego użytkownika albo rzuca 401. */
/**
 * Role użytkowników (admin / user). Kolumna dodaje się sama przy pierwszym użyciu nowej wersji –
 * nie trzeba nic importować w phpMyAdmin. Przy jej dodaniu pierwsze konto (najniższe id) zostaje adminem.
 */
function ensure_roles(): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    $has = db()->query("SHOW COLUMNS FROM users LIKE 'role'")->fetch();
    if ($has) {
        return;
    }
    db()->exec("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user'");
    db()->exec("UPDATE users SET role = 'admin' ORDER BY id ASC LIMIT 1");
}

/** Tabela zgłoszeń – tworzy się sama, bez importu w phpMyAdmin. */
function ensure_feedback(): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    db()->exec("CREATE TABLE IF NOT EXISTS feedback (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  kind VARCHAR(20) NOT NULL,
  message TEXT NOT NULL,
  page VARCHAR(120) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'new',
  reply TEXT NULL,
  ip VARCHAR(64) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY status_idx (status),
  KEY user_idx (user_id),
  CONSTRAINT feedback_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

/** Użytkownik, jeśli jest zalogowany; null bez tokenu. Zły token nadal daje 401. */
function optional_user(): ?array
{
    return bearer_token() === null ? null : require_user();
}

/**
 * Powiadomienie e-mail o nowym zgłoszeniu. Działa dopiero po ustawieniu 'feedback_notify' w config.php.
 * Treść zgłoszenia nie trafia do maila – tylko rodzaj i link do panelu (mniej danych w skrzynkach pocztowych).
 */
function notify_feedback(int $id, string $kind): void
{
    $cfg = config();
    $to = trim((string)($cfg['feedback_notify'] ?? ''));
    if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
        return;
    }
    $from = trim((string)($cfg['mail_from'] ?? ''));
    $labels = ['idea' => 'Pomysł / wniosek', 'bug' => 'Coś nie działa', 'other' => 'Inna uwaga'];
    $url = rtrim((string)($cfg['app_url'] ?? ''), '/') . '/#/admin';
    $subject = '=?UTF-8?B?' . base64_encode("Spokojny dzień: nowe zgłoszenie #$id") . '?=';
    $body = "Nowe zgłoszenie #$id (" . ($labels[$kind] ?? $kind) . ").\n\nOdczytasz je w panelu admina: $url\n";
    $headers = "Content-Type: text/plain; charset=UTF-8\r\n";
    if ($from !== '' && filter_var($from, FILTER_VALIDATE_EMAIL)) {
        $headers .= "From: $from\r\n";
    }
    @mail($to, $subject, $body, $headers);
}

function require_admin(): array
{
    $user = require_user();
    if (($user['role'] ?? 'user') !== 'admin') {
        throw new HttpError(403, 'Ta część jest tylko dla administratorów.');
    }
    return $user;
}

function require_user(): array
{
    ensure_roles();
    $token = bearer_token();
    if ($token === null) {
        throw new HttpError(401, 'Zaloguj się.');
    }
    $hash = hash('sha256', $token);
    $stmt = db()->prepare(
        'SELECT u.id, u.email, u.plan, u.rev, u.role FROM tokens t JOIN users u ON u.id = t.user_id
         WHERE t.token_hash = ? AND t.last_used_at > (NOW() - INTERVAL ' . TOKEN_TTL_DAYS . ' DAY)'
    );
    $stmt->execute([$hash]);
    $user = $stmt->fetch();
    if (!$user) {
        throw new HttpError(401, 'Sesja wygasła. Zaloguj się ponownie.');
    }
    db()->prepare('UPDATE tokens SET last_used_at = NOW() WHERE token_hash = ?')->execute([$hash]);
    $user['token_hash'] = $hash;
    return $user;
}

function public_user(array $u): array
{
    return ['email' => $u['email'], 'plan' => $u['plan'], 'role' => $u['role'] ?? 'user'];
}

/** Sprawdza pojedynczą zmianę przysłaną z urządzenia. */
function validate_change(mixed $c): array
{
    if (!is_array($c)) {
        throw new HttpError(422, 'Niepoprawna zmiana.');
    }
    $kind = $c['kind'] ?? '';
    $id = (string)($c['id'] ?? '');
    $updatedAt = (string)($c['updatedAt'] ?? '');
    $deleted = !empty($c['deleted']);
    if (!in_array($kind, KINDS, true)) {
        throw new HttpError(422, 'Nieznany rodzaj rekordu.');
    }
    if (!preg_match('/^[A-Za-z0-9_-]{1,64}$/', $id)) {
        throw new HttpError(422, 'Niepoprawny identyfikator rekordu.');
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/', $updatedAt)) {
        throw new HttpError(422, 'Niepoprawna data zmiany.');
    }
    $data = null;
    if (!$deleted) {
        if (!is_array($c['data'] ?? null)) {
            throw new HttpError(422, 'Brak danych rekordu.');
        }
        $data = json_encode($c['data'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($data === false || strlen($data) > MAX_RECORD_BYTES) {
            throw new HttpError(413, 'Rekord jest za duży.');
        }
    }
    return ['kind' => $kind, 'id' => $id, 'updatedAt' => $updatedAt, 'deleted' => $deleted, 'data' => $data];
}

function row_to_change(array $r): array
{
    return [
        'kind' => $r['kind'],
        'id' => $r['rec_id'],
        'updatedAt' => $r['updated_at'],
        'deleted' => (bool)$r['deleted'],
        'data' => $r['deleted'] ? null : json_decode((string)$r['data'], true),
    ];
}
