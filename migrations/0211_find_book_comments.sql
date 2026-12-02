-- COMMENTS ON A FIND BOOK (02.12.2026, stage 2 of the find books,
-- docs/fundbuch-schnittstelle.md section 9). A visitor of a homepage writes
-- a name and a text under a find; the package passes it on WITHOUT the
-- visitor's address, it is stored here and goes out with the next list.
-- The owner edits and deletes it in Einstellungen → Fundbuch („öffentlich,
-- aber für mich natürlich editierbar, löschbar").
--
-- map_find_book_comments — one row per comment
--   book_id     the find book it was written on: a comment belongs to the
--               homepage it was written on, not to every one showing the find
--   point_id    the find — the point, not its public id, which changes when
--               the find number is switched off
--   name, text  what the visitor typed
--   edited_at   when the owner last changed it
--   caught_at   set when a word list caught it (includes/find_book_comments.php):
--               not shown, kept for 30 days so the owner can release a false
--               catch — Phallus impudicus is a mushroom

CREATE TABLE map_find_book_comments (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    book_id       INT UNSIGNED NOT NULL,
    point_id      INT UNSIGNED NOT NULL,
    name          VARCHAR(80)  NOT NULL,
    text          TEXT         NOT NULL,
    created_at    DATETIME     NOT NULL,
    edited_at     DATETIME     NULL,
    caught_at     DATETIME     NULL,
    caught_reason VARCHAR(160) NULL,
    PRIMARY KEY (id),
    KEY ix_find_book_comments_find (book_id, point_id),
    KEY ix_find_book_comments_caught (book_id, caught_at),
    CONSTRAINT fk_find_book_comments_book FOREIGN KEY (book_id) REFERENCES map_find_books (id) ON DELETE CASCADE,
    CONSTRAINT fk_find_book_comments_point FOREIGN KEY (point_id) REFERENCES map_points (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
