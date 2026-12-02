-- SEVERAL FIND BOOKS PER ACCOUNT (02.12.2026, docs/fundbuch-schnittstelle.md).
-- Until now an account had one find book (map_publications, 0202) and a
-- plate was released once, for it (map_plates.published_at, 0201). Now a
-- find book is a PACKAGE — a fixed design with its own repository — on a
-- homepage, set up and configured here; an account has one, seldom two
-- („dass jemand 2 Seiten hat, ist wahrscheinlich schon ein Sonderfall").
-- What goes out is decided PER FIND BOOK: the release of a plate, the
-- consent of the other photographers, the licence, every field of the find.
--
-- map_find_books — one row per find book
--   site_url       where it stands, e.g. https://example.org/
--   key_hash       SHA-256 of its own key (only the hash is kept)
--   package        what the package last said about itself (fundbuch.json),
--                  as JSON; NULL until it first speaks version 2
--   settings       what it shows, as JSON (find_books.php says the keys
--                  and their defaults); NULL is every default
--   operator       name, address and mail for its Impressum, as JSON;
--                  NULL leaves the package its own
--
-- map_find_book_licences — the licence history: from when which licence
-- held, per kind (plates; pictures later). The youngest row holds. Kept
-- because a CC licence cannot be taken back for copies already out — so
-- whoever says „I fetched it under CC BY back then" can be checked.
--
-- map_find_book_plates — the ticks in the find's head: this plate in this
-- find book, since when, and which other photographers agreed to THIS find
-- book (a consent is to a use, not to every homepage).
--
-- CARRIED OVER: the one find book there was, WITH ITS KEY HASH — the
-- homepage goes on without a new key —, CC BY-NC 4.0 from its first
-- release, and every released plate with its consent. map_publications and
-- the release columns of map_plates stay untouched until a later migration
-- drops them; the code reads them only while this one is missing.

CREATE TABLE map_find_books (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id       INT UNSIGNED NOT NULL,
    site_url      VARCHAR(255) NOT NULL,
    key_hash      CHAR(64)     NOT NULL,
    package       TEXT         NULL,
    settings      TEXT         NULL,
    operator      TEXT         NULL,
    created_at    DATETIME     NOT NULL,
    last_fetch_at DATETIME     NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_find_books_key (key_hash),
    KEY ix_find_books_user (user_id),
    CONSTRAINT fk_find_books_user FOREIGN KEY (user_id) REFERENCES map_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE map_find_book_licences (
    book_id    INT UNSIGNED NOT NULL,
    kind       VARCHAR(16)  NOT NULL,
    licence    VARCHAR(40)  NOT NULL,
    valid_from DATETIME     NOT NULL,
    PRIMARY KEY (book_id, kind, valid_from),
    CONSTRAINT fk_find_book_licences_book FOREIGN KEY (book_id) REFERENCES map_find_books (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE map_find_book_plates (
    book_id       INT UNSIGNED NOT NULL,
    plate_id      INT UNSIGNED NOT NULL,
    released_at   DATETIME     NOT NULL,
    cleared_users VARCHAR(500) NULL,
    PRIMARY KEY (book_id, plate_id),
    KEY ix_find_book_plates_plate (plate_id),
    CONSTRAINT fk_find_book_plates_book FOREIGN KEY (book_id) REFERENCES map_find_books (id) ON DELETE CASCADE,
    CONSTRAINT fk_find_book_plates_plate FOREIGN KEY (plate_id) REFERENCES map_plates (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO map_find_books (user_id, site_url, key_hash, created_at, last_fetch_at)
SELECT user_id, site_url, key_hash, created_at, last_fetch_at FROM map_publications;

INSERT INTO map_find_book_licences (book_id, kind, licence, valid_from)
SELECT b.id, 'plates', 'CC BY-NC 4.0',
       COALESCE((SELECT MIN(pl.published_at) FROM map_plates pl
                  WHERE pl.user_id = b.user_id AND pl.published_at IS NOT NULL), b.created_at)
  FROM map_find_books b;

INSERT INTO map_find_book_plates (book_id, plate_id, released_at, cleared_users)
SELECT b.id, pl.id, pl.published_at, pl.cleared_users
  FROM map_find_books b
  JOIN map_plates pl ON pl.user_id = b.user_id AND pl.published_at IS NOT NULL;
