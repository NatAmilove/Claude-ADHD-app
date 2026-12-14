<?php
declare(strict_types=1);

// API „Spokojny dzień”. Wszystkie odpowiedzi to JSON.
//   POST /api/register  {email, password, invite}
//   POST /api/login     {email, password}
//   POST /api/logout
//   GET  /api/me
//   POST /api/sync      {cursor, changes: [{kind, id, updatedAt, deleted, data}]}
//   GET  /api/export
//   POST /api/account/delete {password}
//   POST /api/feedback {kind, message, page}       – zgłoszenie uwagi (także bez logowania)
//   GET  /api/feedback                             – moje zgłoszenia
//   GET  /api/admin/feedback                       – skrzynka admina
//   POST /api/admin/feedback {id, status, reply}
//   POST /api/admin/users/create {email, password}   – admin zakłada konto
//   POST /api/admin/users/delete {user_id, email}    – admin usuwa konto (e-mail jako potwierdzenie)
//   POST /api/lists/share {list}         – udostępnij sklep (nowy link)
//   POST /api/lists/info {token}         – czym jest zaproszenie
//   POST /api/lists/join {token}         – dołącz do listy
//   POST /api/lists/leave {list}         – opuść listę
//   POST /api/lists/remove {list, user}  – właścicielka usuwa osobę
//   POST /api/lists/unshare {list}       – właścicielka kończy udostępnianie (osoby i link znikają)

require __DIR__ . '/lib.php';
require __DIR__ . '/sharing.php';

// Trasa: z .htaccess (?route=...) albo – przy `php -S` – z adresu.
$route = $_GET['route'] ?? null;
if ($route === null) {
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $route = preg_replace('#^.*?/api/#', '', $path);
}
$route = trim((string)$route, '/');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    switch ("$method $route") {
        case 'GET health':
            db()->query('SELECT 1');
            respond(200, ['ok' => true]);

        case 'POST register':
            $in = body();
            $invite = (string)(config()['invite_code'] ?? '');
            $listInvite = trim((string)($in['listInvite'] ?? ''));
            // Link do wspólnej listy też jest zaproszeniem – osoba zaproszona nie potrzebuje kodu.
            $byList = $listInvite !== '' && invite_list($listInvite) !== null;
            if ($invite !== '' && !$byList && !hash_equals($invite, trim((string)($in['invite'] ?? '')))) {
                throw new HttpError(403, 'Niepoprawny kod zaproszenia.');
            }
            $email = normalize_email($in['email'] ?? '');
            $password = check_password($in['password'] ?? '');
            throttle_login($email);
            $exists = db()->prepare('SELECT 1 FROM users WHERE email = ?');
            $exists->execute([$email]);
            if ($exists->fetchColumn()) {
                record_failed_login($email);
                throw new HttpError(409, 'Konto z tym adresem już istnieje. Zaloguj się.');
            }
            db()->prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
                ->execute([$email, password_hash($password, PASSWORD_DEFAULT)]);
            $id = (int)db()->lastInsertId();
            if ($byList) {
                join_list($id, $listInvite);
            }
            respond(201, ['token' => issue_token($id), 'user' => ['email' => $email, 'plan' => 'free', 'role' => 'user']]);

        case 'POST login':
            $in = body();
            $email = normalize_email($in['email'] ?? '');
            $password = (string)($in['password'] ?? '');
            throttle_login($email);
            ensure_roles();
            $stmt = db()->prepare('SELECT id, email, plan, role, password_hash FROM users WHERE email = ?');
            $stmt->execute([$email]);
            $user = $stmt->fetch();
            if (!$user || !password_verify($password, $user['password_hash'])) {
                record_failed_login($email);
                throw new HttpError(401, 'Nieprawidłowy e-mail lub hasło.');
            }
            if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
                db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                    ->execute([password_hash($password, PASSWORD_DEFAULT), $user['id']]);
            }
            respond(200, ['token' => issue_token((int)$user['id']), 'user' => public_user($user)]);

        case 'POST logout':
            $user = require_user();
            db()->prepare('DELETE FROM tokens WHERE token_hash = ?')->execute([$user['token_hash']]);
            respond(200, ['ok' => true]);

        case 'GET admin/users':
            require_admin();
            $rows = db()->query(
                'SELECT u.id, u.email, u.role, u.plan, u.created_at,
                        (SELECT MAX(t.last_used_at) FROM tokens t WHERE t.user_id = u.id) AS last_seen,
                        (SELECT COUNT(*) FROM records r WHERE r.user_id = u.id AND r.deleted = 0) AS records
                 FROM users u ORDER BY u.id'
            )->fetchAll();
            foreach ($rows as &$r) {
                $r['id'] = (int)$r['id'];
                $r['records'] = (int)$r['records'];
            }
            respond(200, ['users' => $rows]);

        case 'GET admin/stats':
            // Same agregaty: ile kont korzysta z danego rodzaju wpisów. Bez treści, bez nowych pomiarów.
            require_admin();
            $pdo = db();
            $totals = $pdo->query(
                'SELECT (SELECT COUNT(*) FROM users) AS accounts,
                        (SELECT COUNT(DISTINCT user_id) FROM tokens WHERE last_used_at >= NOW() - INTERVAL 7 DAY) AS active7,
                        (SELECT COUNT(DISTINCT user_id) FROM tokens WHERE last_used_at >= NOW() - INTERVAL 30 DAY) AS active30'
            );
            $t = array_map('intval', $totals->fetch());

            // Rodzaje wpisów zgrupowane w moduły; konto liczymy raz na moduł, nawet gdy ma kilka rodzajów.
            $groups = [
                'task' => 'tasks', 'day' => 'day', 'proj' => 'projects', 'time' => 'work',
                'habit' => 'habits', 'hlog' => 'habits', 'idate' => 'dates', 'cal' => 'dates',
                'thought' => 'think', 'wish' => 'wishlist', 'prayer' => 'prayer', 'grat' => 'gratitude',
                'coll' => 'collections', 'citem' => 'collections', 'shop' => 'shopping', 'sitem' => 'shopping',
                'pet' => 'companion',
            ];
            $since = gmdate('Y-m-d\TH:i:s', time() - 30 * 86400);
            $rows = $pdo->prepare(
                "SELECT user_id, kind, SUM(deleted = 0) AS records, MAX(CASE WHEN deleted = 0 THEN updated_at END) >= ? AS recent
                 FROM records WHERE kind <> 'settings' GROUP BY user_id, kind"
            );
            $rows->execute([$since]);
            $acc = [];
            foreach ($rows->fetchAll() as $r) {
                $g = $groups[$r['kind']] ?? null;
                if ($g === null) continue;
                $acc[$g] ??= ['users' => [], 'records' => 0, 'active' => []];
                $acc[$g]['records'] += (int)$r['records'];
                if ((int)$r['records'] > 0) $acc[$g]['users'][$r['user_id']] = true;
                if ((int)$r['recent'] === 1) $acc[$g]['active'][$r['user_id']] = true;
            }
            $byKind = [];
            foreach ($acc as $g => $v) {
                $byKind[$g] = ['users' => count($v['users']), 'records' => $v['records'], 'active30' => count($v['active'])];
            }

            $enabled = [];
            $set = $pdo->query("SELECT data FROM records WHERE kind = 'settings' AND deleted = 0");
            foreach ($set as $r) {
                $mods = json_decode((string)$r['data'], true)['modules'] ?? [];
                if (!is_array($mods)) continue;
                foreach ($mods as $id => $on) {
                    if ($on === true && is_string($id) && preg_match('/^[a-z]{1,20}$/', $id)) {
                        $enabled[$id] = ($enabled[$id] ?? 0) + 1;
                    }
                }
            }
            respond(200, ['totals' => $t, 'modules' => (object)$byKind, 'enabled' => (object)$enabled]);

        case 'POST admin/users/create':
            require_admin();
            $in = body();
            $email = normalize_email($in['email'] ?? '');
            $password = check_password($in['password'] ?? '');
            $exists = db()->prepare('SELECT 1 FROM users WHERE email = ?');
            $exists->execute([$email]);
            if ($exists->fetchColumn()) {
                throw new HttpError(409, 'Konto z tym adresem już istnieje.');
            }
            db()->prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
                ->execute([$email, password_hash($password, PASSWORD_DEFAULT)]);
            respond(201, ['user' => ['id' => (int)db()->lastInsertId(), 'email' => $email]]);

        case 'POST admin/users/delete':
            $me = require_admin();
            $in = body();
            $id = (int)($in['user_id'] ?? 0);
            if ($id <= 0) {
                throw new HttpError(422, 'Niepoprawne dane.');
            }
            if ($id === (int)$me['id']) {
                throw new HttpError(409, 'Własne konto usuniesz w Moim panelu.');
            }
            $pdo = db();
            $pdo->beginTransaction();
            try {
                $cur = $pdo->prepare('SELECT email, role FROM users WHERE id = ? FOR UPDATE');
                $cur->execute([$id]);
                $target = $cur->fetch();
                if (!$target) {
                    throw new HttpError(404, 'Nie ma takiego użytkownika.');
                }
                // Adres podany jako potwierdzenie – chroni przed usunięciem złego konta (np. po odświeżeniu listy).
                if (normalize_email($in['email'] ?? '') !== $target['email']) {
                    throw new HttpError(409, 'Adres e-mail nie zgadza się z kontem.');
                }
                // Kaskada usuwa tokeny, wszystkie wpisy i wspólne listy, których ta osoba jest właścicielką.
                $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                throw $e;
            }
            respond(200, ['ok' => true]);

        case 'POST admin/role':
            $me = require_admin();
            $in = body();
            $id = (int)($in['user_id'] ?? 0);
            $role = (string)($in['role'] ?? '');
            if (!in_array($role, ['admin', 'user'], true) || $id <= 0) {
                throw new HttpError(422, 'Niepoprawne dane.');
            }
            $pdo = db();
            $pdo->beginTransaction();
            try {
                $admins = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin' FOR UPDATE")->fetchColumn();
                $cur = $pdo->prepare('SELECT role FROM users WHERE id = ? FOR UPDATE');
                $cur->execute([$id]);
                $was = $cur->fetchColumn();
                if ($was === false) {
                    throw new HttpError(404, 'Nie ma takiego użytkownika.');
                }
                if ($was === 'admin' && $role === 'user' && $admins <= 1) {
                    throw new HttpError(409, 'Musi zostać co najmniej jeden administrator.');
                }
                $pdo->prepare('UPDATE users SET role = ? WHERE id = ?')->execute([$role, $id]);
                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                throw $e;
            }
            respond(200, ['ok' => true, 'self' => $id === (int)$me['id']]);

        case 'POST feedback':
            ensure_feedback();
            $user = optional_user();
            $in = body();
            $kind = (string)($in['kind'] ?? '');
            $message = trim((string)($in['message'] ?? ''));
            $page = mb_substr(trim((string)($in['page'] ?? '')), 0, 120);
            if (!in_array($kind, FEEDBACK_KINDS, true)) {
                throw new HttpError(422, 'Wybierz rodzaj zgłoszenia.');
            }
            if (mb_strlen($message) < 3) {
                throw new HttpError(422, 'Napisz kilka słów.');
            }
            if (mb_strlen($message) > 4000) {
                throw new HttpError(422, 'Zgłoszenie jest za długie (najwyżej 4000 znaków).');
            }
            $ip = hash('sha256', client_ip());
            $recent = db()->prepare('SELECT COUNT(*) FROM feedback WHERE (ip = ? OR (user_id IS NOT NULL AND user_id = ?)) AND created_at > (NOW() - INTERVAL 1 HOUR)');
            $recent->execute([$ip, $user ? (int)$user['id'] : 0]);
            if ((int)$recent->fetchColumn() >= 10) {
                throw new HttpError(429, 'Dużo zgłoszeń w krótkim czasie. Spróbuj ponownie za godzinę.');
            }
            db()->prepare('INSERT INTO feedback (user_id, kind, message, page, ip) VALUES (?, ?, ?, ?, ?)')
                ->execute([$user ? (int)$user['id'] : null, $kind, $message, $page !== '' ? $page : null, $ip]);
            $id = (int)db()->lastInsertId();
            notify_feedback($id, $kind);
            respond(201, ['ok' => true, 'id' => $id]);

        case 'GET feedback':
            ensure_feedback();
            $user = require_user();
            $stmt = db()->prepare('SELECT id, kind, message, status, reply, created_at, updated_at FROM feedback WHERE user_id = ? ORDER BY id DESC LIMIT 100');
            $stmt->execute([(int)$user['id']]);
            respond(200, ['items' => array_map(fn($r) => ['id' => (int)$r['id']] + $r, $stmt->fetchAll())]);

        case 'GET admin/feedback':
            ensure_feedback();
            require_admin();
            $rows = db()->query(
                'SELECT f.id, f.kind, f.message, f.page, f.status, f.reply, f.created_at, f.updated_at, u.email
                 FROM feedback f LEFT JOIN users u ON u.id = f.user_id ORDER BY f.id DESC LIMIT 500'
            )->fetchAll();
            respond(200, ['items' => array_map(fn($r) => ['id' => (int)$r['id']] + $r, $rows)]);

        case 'POST admin/feedback':
            ensure_feedback();
            require_admin();
            $in = body();
            $id = (int)($in['id'] ?? 0);
            $status = (string)($in['status'] ?? '');
            if ($id <= 0 || !in_array($status, FEEDBACK_STATUSES, true)) {
                throw new HttpError(422, 'Niepoprawne dane.');
            }
            $reply = array_key_exists('reply', $in) ? mb_substr(trim((string)$in['reply']), 0, 4000) : null;
            if ($reply === null) {
                $stmt = db()->prepare('UPDATE feedback SET status = ?, updated_at = NOW() WHERE id = ?');
                $stmt->execute([$status, $id]);
            } else {
                $stmt = db()->prepare('UPDATE feedback SET status = ?, reply = ?, updated_at = NOW() WHERE id = ?');
                $stmt->execute([$status, $reply !== '' ? $reply : null, $id]);
            }
            respond(200, ['ok' => true]);

        case 'GET me':
            $user = require_user();
            $out = ['user' => public_user($user)];
            if (($user['role'] ?? 'user') === 'admin') {
                ensure_feedback();
                $out['inbox_new'] = (int)db()->query("SELECT COUNT(*) FROM feedback WHERE status = 'new'")->fetchColumn();
            }
            respond(200, $out);

        case 'POST sync':
            $user = require_user();
            $in = body();
            $cursor = max(0, (int)($in['cursor'] ?? 0));
            $changes = $in['changes'] ?? [];
            if (!is_array($changes) || count($changes) > MAX_CHANGES) {
                throw new HttpError(422, 'Niepoprawna lista zmian.');
            }
            $changes = array_map('validate_change', $changes);
            $uid = (int)$user['id'];
            $pdo = db();
            $listCursors = is_array($in['lists'] ?? null) ? $in['lists'] : [];
            $lists = my_lists($uid);

            $pdo->beginTransaction();
            try {
                // Blokada wiersza użytkownika – zmiany z dwóch urządzeń zapisują się po kolei.
                $lock = $pdo->prepare('SELECT rev FROM users WHERE id = ? FOR UPDATE');
                $lock->execute([$uid]);
                $rev = (int)$lock->fetchColumn();
                $get = $pdo->prepare('SELECT updated_at FROM records WHERE user_id = ? AND kind = ? AND rec_id = ?');
                $put = $pdo->prepare(
                    'INSERT INTO records (user_id, kind, rec_id, data, updated_at, deleted, rev)
                     VALUES (?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = VALUES(updated_at),
                       deleted = VALUES(deleted), rev = VALUES(rev)'
                );
                foreach ($changes as $c) {
                    // Sklep i produkty wspólnej listy zapisują się na tej liście, nie w danych prywatnych.
                    $target = shared_target($c, $lists, $uid);
                    if ($target === false) {
                        continue;
                    }
                    if ($target !== null && shared_put($target, $c, $uid)) {
                        if ($c['kind'] === 'shop' && $c['deleted']) {
                            unset($lists[$target]);
                        }
                        continue;
                    }
                    $get->execute([$uid, $c['kind'], $c['id']]);
                    $current = $get->fetchColumn();
                    // Wygrywa nowsza zmiana. Starsza (np. z urządzenia, które długo było offline) jest pomijana.
                    if ($current !== false && strcmp($c['updatedAt'], (string)$current) < 0) {
                        continue;
                    }
                    $rev++;
                    $put->execute([$uid, $c['kind'], $c['id'], $c['data'], $c['updatedAt'], $c['deleted'] ? 1 : 0, $rev]);
                }
                $pdo->prepare('UPDATE users SET rev = ? WHERE id = ?')->execute([$rev, $uid]);
                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                throw $e;
            }

            $pull = $pdo->prepare(
                'SELECT kind, rec_id, data, updated_at, deleted, rev FROM records
                 WHERE user_id = ? AND rev > ? ORDER BY rev LIMIT ' . (PULL_LIMIT + 1)
            );
            $pull->execute([$uid, $cursor]);
            $rows = $pull->fetchAll();
            $more = count($rows) > PULL_LIMIT;
            $rows = array_slice($rows, 0, PULL_LIMIT);
            $newCursor = $rows ? (int)end($rows)['rev'] : max($cursor, $rev);
            [$sharedChanges, $sharedCursors, $sharedMore, $sharedMeta] = shared_pull($uid, $listCursors);
            respond(200, [
                'cursor' => $more ? $newCursor : max($newCursor, $rev),
                'more' => $more || $sharedMore,
                'changes' => [...array_map('row_to_change', $rows), ...$sharedChanges],
                'listCursors' => (object)$sharedCursors,
                'lists' => $sharedMeta,
            ]);

        case 'POST lists/share':
            $user = require_user();
            $listId = require_list_id(body()['list'] ?? '');
            respond(200, share_list((int)$user['id'], $listId));

        case 'POST lists/info':
            require_user();
            respond(200, invite_info((string)(body()['token'] ?? '')));

        case 'POST lists/join':
            $user = require_user();
            respond(200, ['list' => join_list((int)$user['id'], (string)(body()['token'] ?? ''))]);

        case 'POST lists/leave':
            $user = require_user();
            $listId = require_list_id(body()['list'] ?? '');
            db()->prepare("DELETE FROM shared_members WHERE list_id = ? AND user_id = ? AND role <> 'owner'")->execute([$listId, (int)$user['id']]);
            respond(200, ['ok' => true]);

        case 'POST lists/remove':
            $user = require_user();
            $in = body();
            $listId = require_list_id($in['list'] ?? '');
            require_owner($listId, (int)$user['id']);
            db()->prepare("DELETE FROM shared_members WHERE list_id = ? AND user_id = ? AND role <> 'owner'")->execute([$listId, (int)($in['user'] ?? 0)]);
            respond(200, ['ok' => true]);

        case 'POST lists/unshare':
            $user = require_user();
            $listId = require_list_id(body()['list'] ?? '');
            require_owner($listId, (int)$user['id']);
            db()->prepare("DELETE FROM shared_members WHERE list_id = ? AND role <> 'owner'")->execute([$listId]);
            db()->prepare('DELETE FROM shared_invites WHERE list_id = ?')->execute([$listId]);
            respond(200, ['ok' => true]);

        case 'GET export':
            $user = require_user();
            $stmt = db()->prepare(
                'SELECT kind, rec_id, data, updated_at, deleted FROM records WHERE user_id = ? AND deleted = 0 ORDER BY kind, rec_id'
            );
            $stmt->execute([(int)$user['id']]);
            header('Content-Disposition: attachment; filename="spokojny-dzien-kopia.json"');
            respond(200, [
                'exportedAt' => gmdate('c'),
                'user' => public_user($user),
                'records' => array_map('row_to_change', $stmt->fetchAll()),
                // Wspólne listy zakupów, do których należysz.
                'sharedRecords' => array_values(array_filter(shared_pull((int)$user['id'], [])[0], fn($c) => !$c['deleted'])),
            ]);

        case 'POST account/delete':
            $user = require_user();
            $in = body();
            $stmt = db()->prepare('SELECT password_hash FROM users WHERE id = ?');
            $stmt->execute([(int)$user['id']]);
            if (!password_verify((string)($in['password'] ?? ''), (string)$stmt->fetchColumn())) {
                throw new HttpError(401, 'Nieprawidłowe hasło.');
            }
            // Kaskada usuwa też tokeny i wszystkie dane.
            db()->prepare('DELETE FROM users WHERE id = ?')->execute([(int)$user['id']]);
            respond(200, ['ok' => true]);

        default:
            throw new HttpError(404, 'Nie ma takiego adresu.');
    }
} catch (HttpError $e) {
    respond($e->status, ['error' => $e->getMessage()]);
} catch (Throwable $e) {
    error_log('[spokojny-dzien] ' . $e);
    respond(500, ['error' => 'Coś poszło nie tak po stronie serwera. Twoje dane na urządzeniu są bezpieczne.']);
}
