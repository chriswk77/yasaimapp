-- THE FIND BOOK'S COMMENTS IN THE CHAT (decided 01.01.2027: „Wollen wir das
-- in yasaimapp wie ein Chat behandeln? … dort könnte ich dann direkt über den
-- Chat auch antworten"). Every commented find is a conversation of its own in
-- the chat list, and what the owner writes there stands under the find on the
-- homepage.
--
-- map_find_book_comments
--   answer   1 = written by the owner in the chat, not by a visitor. The same
--            table and not one of its own: an answer is a comment with a mark,
--            it goes out with the same list, and the settings correct and
--            delete it like any other.
--   seen_at  when the owner saw it in the chat; empty = the dot is lit. On the
--            row itself, because a find book has one reader, its owner. What
--            was written before this migration counts as not seen yet.

ALTER TABLE map_find_book_comments
    ADD COLUMN answer  TINYINT(1) NOT NULL DEFAULT 0 AFTER text,
    ADD COLUMN seen_at DATETIME   NULL AFTER edited_at;
