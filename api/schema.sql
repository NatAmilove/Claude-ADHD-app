-- Schemat bazy dla „Spokojny dzień”. Zaimportuj w phpMyAdmin (MySQL 5.7+/8, MariaDB 10.3+).

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  -- Licznik zmian użytkownika: każda zapisana zmiana dostaje kolejny numer (kursor synchronizacji).
  rev           BIGINT UNSIGNED NOT NULL DEFAULT 0,
  -- Pod przyszłą monetyzację: plan konta.
  plan          VARCHAR(20) NOT NULL DEFAULT 'free',
  -- 'admin' widzi panel admina i może nadawać uprawnienia. (Kolumna dodaje się też sama – ensure_roles() w lib.php.)
  role          VARCHAR(20) NOT NULL DEFAULT 'user',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tokens (
  token_hash   CHAR(64) NOT NULL PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_tokens_user (user_id),
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Dane aplikacji: jeden wiersz = jedno zadanie ('task') albo ustawienia jednego dnia ('day').
CREATE TABLE IF NOT EXISTS records (
  user_id    INT UNSIGNED NOT NULL,
  kind       VARCHAR(10) NOT NULL,
  rec_id     VARCHAR(64) NOT NULL,
  data       MEDIUMTEXT NULL,
  -- Czas ostatniej zmiany z urządzenia (ISO 8601, UTC) – wygrywa nowsza zmiana.
  updated_at VARCHAR(30) NOT NULL,
  deleted    TINYINT(1) NOT NULL DEFAULT 0,
  rev        BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, kind, rec_id),
  KEY ix_records_rev (user_id, rev),
  CONSTRAINT fk_records_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ip         VARCHAR(45) NOT NULL,
  email      VARCHAR(190) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_attempts_ip (ip, created_at),
  KEY ix_attempts_email (email, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Zgłoszenia uwag i wniosków (tabela tworzy się też sama przy pierwszym użyciu).
CREATE TABLE IF NOT EXISTS feedback (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Wspólne listy zakupów (shared_lists, shared_members, shared_invites, shared_records)
-- tworzą się same przy pierwszym użyciu – zob. ensure_sharing() w api/sharing.php.
