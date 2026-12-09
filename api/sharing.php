<?php
declare(strict_types=1);

// Wspólne listy zakupów: jedna lista (sklep) może należeć do kilku osób.
// Rekordy wspólnej listy (sklep 'shop' i jego produkty 'sitem') leżą w shared_records, nie w records właściciela.
// Każda lista ma własny licznik zmian (rev) – to osobny kursor synchronizacji dla każdej osoby.

const SHARED_KINDS = ['shop', 'sitem'];
const INVITE_TTL_DAYS = 14;
const MAX_MEMBERS = 20;

/** Tabele tworzą się same przy pierwszym użyciu – bez importu w phpMyAdmin. */
function ensure_sharing(): void
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    $pdo = db();
    if ($pdo->query("SHOW TABLES LIKE 'shared_records'")->fetch()) {
        return;
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS shared_lists (
  id         VARCHAR(64) NOT NULL PRIMARY KEY,
  owner_id   INT UNSIGNED NOT NULL,
  rev        BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_shared_owner (owner_id),
  CONSTRAINT fk_shared_owner FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS shared_members (
  list_id   VARCHAR(64) NOT NULL,
  user_id   INT UNSIGNED NOT NULL,
  role      VARCHAR(10) NOT NULL DEFAULT 'member',
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (list_id, user_id),
  KEY ix_members_user (user_id),
  CONSTRAINT fk_members_list FOREIGN KEY (list_id) REFERENCES shared_lists (id) ON DELETE CASCADE,
  CONSTRAINT fk_members_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS shared_invites (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  list_id    VARCHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_invites_list (list_id),
  CONSTRAINT fk_invites_list FOREIGN KEY (list_id) REFERENCES shared_lists (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    $pdo->exec("CREATE TABLE IF NOT EXISTS shared_records (
  list_id    VARCHAR(64) NOT NULL,
  kind       VARCHAR(10) NOT NULL,
  rec_id     VARCHAR(64) NOT NULL,
  data       MEDIUMTEXT NULL,
  updated_at VARCHAR(30) NOT NULL,
  deleted    TINYINT(1) NOT NULL DEFAULT 0,
  rev        BIGINT UNSIGNED NOT NULL,
  added_by   INT UNSIGNED NULL,
  PRIMARY KEY (list_id, kind, rec_id),
  KEY ix_shared_rec (kind, rec_id),
  KEY ix_shared_rev (list_id, rev),
  CONSTRAINT fk_srec_list FOREIGN KEY (list_id) REFERENCES shared_lists (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
}

/** Listy, do których należy użytkownik: [list_id => role]. */
function my_lists(int $uid): array
{
    ensure_sharing();
    $stmt = db()->prepare('SELECT list_id, role FROM shared_members WHERE user_id = ?');
    $stmt->execute([$uid]);
    $out = [];
    foreach ($stmt->fetchAll() as $r) {
        $out[$r['list_id']] = $r['role'];
    }
    return $out;
}

/** Podpis osoby na liście: część adresu przed „@”. */
function short_name(string $email): string
{
    return explode('@', $email)[0];
}

/**
 * Dokąd trafia zmiana sklepu lub produktu: id wspólnej listy albo null (prywatne dane).
 * Zwraca też false, gdy zmiany nie wolno zapisać (np. osoba zaproszona zmienia nazwę sklepu).
 */
function shared_target(array $c, array $lists, int $uid): string|null|false
{
    if (!in_array($c['kind'], SHARED_KINDS, true) || !$lists) {
        return null;
    }
    $listId = null;
    if (!$c['deleted']) {
        $data = json_decode((string)$c['data'], true);
        $listId = $c['kind'] === 'shop' ? $c['id'] : (string)($data['listId'] ?? '');
        if (!isset($lists[$listId])) {
            return null;
        }
    } else {
        // Usunięcie nie niesie danych – szukamy rekordu na listach tej osoby.
        $in = implode(',', array_fill(0, count($lists), '?'));
        $stmt = db()->prepare("SELECT list_id FROM shared_records WHERE kind = ? AND rec_id = ? AND list_id IN ($in) LIMIT 1");
        $stmt->execute([$c['kind'], $c['id'], ...array_keys($lists)]);
        $listId = $stmt->fetchColumn();
        if ($listId === false) {
            return null;
        }
    }
    if ($c['kind'] === 'shop' && $lists[$listId] !== 'owner') {
        return false; // nazwę i usunięcie sklepu zmienia tylko właścicielka listy
    }
    return (string)$listId;
}

/** Zapis zmiany na wspólnej liście (wygrywa nowsza). Usunięcie sklepu przez właścicielkę kończy udostępnianie. */
function shared_put(string $listId, array $c, int $uid): bool
{
    $pdo = db();
    if ($c['kind'] === 'shop' && $c['deleted']) {
        $pdo->prepare('DELETE FROM shared_lists WHERE id = ?')->execute([$listId]);
        return true;
    }
    $lock = $pdo->prepare('SELECT rev FROM shared_lists WHERE id = ? FOR UPDATE');
    $lock->execute([$listId]);
    $cur = $lock->fetchColumn();
    if ($cur === false) {
        return false; // listy już nie ma (np. usunięta w tej samej partii) – zapis trafi do danych prywatnych
    }
    $rev = (int)$cur + 1;
    $get = $pdo->prepare('SELECT updated_at FROM shared_records WHERE list_id = ? AND kind = ? AND rec_id = ?');
    $get->execute([$listId, $c['kind'], $c['id']]);
    $current = $get->fetchColumn();
    if ($current !== false && strcmp($c['updatedAt'], (string)$current) < 0) {
        return true;
    }
    $pdo->prepare(
        'INSERT INTO shared_records (list_id, kind, rec_id, data, updated_at, deleted, rev, added_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = VALUES(updated_at), deleted = VALUES(deleted), rev = VALUES(rev)'
    )->execute([$listId, $c['kind'], $c['id'], $c['data'], $c['updatedAt'], $c['deleted'] ? 1 : 0, $rev, $uid]);
    $pdo->prepare('UPDATE shared_lists SET rev = ? WHERE id = ?')->execute([$rev, $listId]);
    return true;
}

/**
 * Zmiany ze wspólnych list od kursorów urządzenia. Zwraca [changes, cursors, more, lists].
 * lists – metadane list (rola, osoby), żeby aplikacja wiedziała, co jest wspólne.
 */
function shared_pull(int $uid, array $cursorsIn): array
{
    $lists = my_lists($uid);
    $changes = [];
    $cursors = [];
    $more = false;
    $pull = db()->prepare(
        'SELECT r.kind, r.rec_id, r.data, r.updated_at, r.deleted, r.rev, u.email AS added_email
         FROM shared_records r LEFT JOIN users u ON u.id = r.added_by
         WHERE r.list_id = ? AND r.rev > ? ORDER BY r.rev LIMIT ' . (PULL_LIMIT + 1)
    );
    foreach (array_keys($lists) as $listId) {
        $from = max(0, (int)($cursorsIn[$listId] ?? 0));
        $pull->execute([$listId, $from]);
        $rows = $pull->fetchAll();
        if (count($rows) > PULL_LIMIT) {
            $more = true;
            $rows = array_slice($rows, 0, PULL_LIMIT);
        }
        foreach ($rows as $r) {
            $ch = row_to_change($r);
            if ($ch['data'] !== null && $r['kind'] === 'sitem' && $r['added_email']) {
                $ch['data']['addedBy'] = short_name((string)$r['added_email']);
            }
            $changes[] = $ch;
        }
        $cursors[$listId] = $rows ? (int)end($rows)['rev'] : $from;
    }
    return [$changes, $cursors, $more, shared_meta($uid, $lists)];
}

function shared_meta(int $uid, array $lists): array
{
    if (!$lists) {
        return [];
    }
    $in = implode(',', array_fill(0, count($lists), '?'));
    $stmt = db()->prepare(
        "SELECT m.list_id, m.user_id, m.role, u.email FROM shared_members m JOIN users u ON u.id = m.user_id
         WHERE m.list_id IN ($in) ORDER BY m.role = 'owner' DESC, m.joined_at"
    );
    $stmt->execute(array_keys($lists));
    $members = [];
    foreach ($stmt->fetchAll() as $r) {
        $members[$r['list_id']][] = [
            'id' => (int)$r['user_id'],
            'email' => $r['email'],
            'name' => short_name($r['email']),
            'role' => $r['role'],
            'you' => (int)$r['user_id'] === $uid,
        ];
    }
    $out = [];
    foreach ($lists as $id => $role) {
        $out[] = ['id' => (string)$id, 'role' => $role, 'members' => $members[$id] ?? []];
    }
    return $out;
}

function require_list_id(mixed $v): string
{
    $id = (string)$v;
    if (!preg_match('/^[A-Za-z0-9_-]{1,64}$/', $id)) {
        throw new HttpError(422, 'Niepoprawna lista.');
    }
    return $id;
}

function require_owner(string $listId, int $uid): void
{
    if ((my_lists($uid)[$listId] ?? '') !== 'owner') {
        throw new HttpError(403, 'Tę listę może zmieniać tylko osoba, która ją udostępniła.');
    }
}

/**
 * Udostępnienie sklepu: przy pierwszym razie sklep i jego produkty przechodzą z danych prywatnych na wspólną listę.
 * Za każdym razem powstaje nowy link (poprzedni przestaje działać).
 */
function share_list(int $uid, string $listId): array
{
    ensure_sharing();
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $exists = $pdo->prepare('SELECT owner_id FROM shared_lists WHERE id = ? FOR UPDATE');
        $exists->execute([$listId]);
        $owner = $exists->fetchColumn();
        if ($owner !== false && (int)$owner !== $uid) {
            throw new HttpError(403, 'Tę listę udostępnia ktoś inny.');
        }
        if ($owner === false) {
            $shop = $pdo->prepare("SELECT data, updated_at FROM records WHERE user_id = ? AND kind = 'shop' AND rec_id = ? AND deleted = 0");
            $shop->execute([$uid, $listId]);
            $row = $shop->fetch();
            if (!$row) {
                throw new HttpError(409, 'Ten sklep nie dotarł jeszcze na serwer. Poczekaj chwilę na synchronizację i spróbuj ponownie.');
            }
            $pdo->prepare('INSERT INTO shared_lists (id, owner_id) VALUES (?, ?)')->execute([$listId, $uid]);
            $pdo->prepare("INSERT INTO shared_members (list_id, user_id, role) VALUES (?, ?, 'owner')")->execute([$listId, $uid]);
            // Przeniesienie sklepu i jego produktów (także historii „Kupowane wcześniej”).
            $items = $pdo->prepare("SELECT kind, rec_id, data, updated_at FROM records WHERE user_id = ? AND kind IN ('shop', 'sitem') AND deleted = 0");
            $items->execute([$uid]);
            $ins = $pdo->prepare('INSERT INTO shared_records (list_id, kind, rec_id, data, updated_at, deleted, rev, added_by) VALUES (?, ?, ?, ?, ?, 0, ?, ?)');
            $del = $pdo->prepare('DELETE FROM records WHERE user_id = ? AND kind = ? AND rec_id = ?');
            $rev = 0;
            foreach ($items->fetchAll() as $r) {
                $d = json_decode((string)$r['data'], true);
                $belongs = $r['kind'] === 'shop' ? $r['rec_id'] === $listId : (($d['listId'] ?? '') === $listId);
                if (!$belongs) {
                    continue;
                }
                $ins->execute([$listId, $r['kind'], $r['rec_id'], $r['data'], $r['updated_at'], ++$rev, $uid]);
                $del->execute([$uid, $r['kind'], $r['rec_id']]);
            }
            $pdo->prepare('UPDATE shared_lists SET rev = ? WHERE id = ?')->execute([$rev, $listId]);
        }
        $pdo->prepare('DELETE FROM shared_invites WHERE list_id = ?')->execute([$listId]);
        $token = bin2hex(random_bytes(24));
        $pdo->prepare('INSERT INTO shared_invites (token_hash, list_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ' . INVITE_TTL_DAYS . ' DAY))')
            ->execute([hash('sha256', $token), $listId]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    return ['token' => $token, 'days' => INVITE_TTL_DAYS];
}

/** Ważne zaproszenie → id listy (albo null). */
function invite_list(string $token): ?string
{
    ensure_sharing();
    if (!preg_match('/^[a-f0-9]{48}$/', $token)) {
        return null;
    }
    $stmt = db()->prepare('SELECT list_id FROM shared_invites WHERE token_hash = ? AND expires_at > NOW()');
    $stmt->execute([hash('sha256', $token)]);
    $id = $stmt->fetchColumn();
    return $id === false ? null : (string)$id;
}

function join_list(int $uid, string $token): string
{
    $listId = invite_list($token);
    if ($listId === null) {
        throw new HttpError(410, 'Ten link wygasł albo został wyłączony. Poproś o nowy.');
    }
    $count = db()->prepare('SELECT COUNT(*) FROM shared_members WHERE list_id = ?');
    $count->execute([$listId]);
    if ((int)$count->fetchColumn() >= MAX_MEMBERS) {
        throw new HttpError(409, 'Na tej liście jest już komplet osób.');
    }
    db()->prepare("INSERT IGNORE INTO shared_members (list_id, user_id, role) VALUES (?, ?, 'member')")->execute([$listId, $uid]);
    return $listId;
}

/** Opis listy dla zaproszonej osoby: nazwa sklepu i kto zaprasza. */
function invite_info(string $token): array
{
    $listId = invite_list($token);
    if ($listId === null) {
        throw new HttpError(410, 'Ten link wygasł albo został wyłączony. Poproś o nowy.');
    }
    $stmt = db()->prepare(
        "SELECT r.data, u.email FROM shared_lists l JOIN users u ON u.id = l.owner_id
         LEFT JOIN shared_records r ON r.list_id = l.id AND r.kind = 'shop' AND r.rec_id = l.id
         WHERE l.id = ?"
    );
    $stmt->execute([$listId]);
    $row = $stmt->fetch();
    $name = $row && $row['data'] ? (string)(json_decode((string)$row['data'], true)['name'] ?? '') : '';
    return ['list' => $listId, 'name' => $name, 'owner' => $row ? short_name((string)$row['email']) : ''];
}
