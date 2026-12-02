<?php
/**
 * Einstellungen → Fundbuch: one's find books, each with its address, its
 * key and what it shows (includes/find_books.php, migration 0210; the
 * interface: docs/fundbuch-schnittstelle.md).
 *
 * SORTED BY WEIGHT (CLAUDE.md): what a find book is and what goes out
 * first; then each find book — where it stands, then what it shows, in the
 * order one decides it (licence, which finds, which fields, how exact the
 * place, then the look and the Impressum one sets once), its save at the
 * foot; then the two steps one takes rarely, a new key and ending it; last
 * the form for one more find book.
 *
 * ONLY WHAT THE PACKAGE CAN DO stands under a find book: a package says
 * what it understands (find_book_supports). One that has not spoken yet
 * shows every setting — the answer honours them all.
 *
 * THE KEY IS SHOWN ONCE, in a window that opens by itself after the save
 * that minted it, as a paired device's is (settings_content.php): only its
 * hash is kept, so no page can show it again.
 *
 * FOR THE ADMINISTRATORS ONLY, FOR NOW (25.11.2026). The package that goes
 * onto the homepage is not offered for download yet; a tab that hands out a
 * key for something nobody can install would only puzzle. The condition
 * goes when the package is there (publication_offered).
 *
 * BEFORE MIGRATION 0210 the one find book of map_publications stands here
 * with its address and key alone, under a line that says what is missing.
 */

declare(strict_types=1);

require_once __DIR__ . '/find_book_comments.php';

/** Whether this account sees the Fundbuch tab — see the head. */
function publication_offered(PDO $pdo, ?array $user): bool
{
    return $user !== null && publication_ready($pdo) && is_admin($user);
}

/**
 * Must run BEFORE any output.
 *
 * ITS FORMS CARRY section=settings, NOT A NAME OF THEIR OWN. The panel is
 * drawn inside the settings' tab, and the administration builds a tab into
 * the answer of a post only where the post names THAT tab
 * (pages/administration.php, tab_content) — every other tab is fetched in
 * a second request, where the freshly minted key would be gone. Found on
 * the first try: the key was made and never shown. The actions' names say
 * whose they are; the settings' own processing knows none of them and
 * passes them by.
 *
 * @return array{message: ?string, warning: ?string, error: string[], key: ?string, book: int}
 */
function publication_process(PDO $pdo, int $userId): array
{
    $state = ['message' => null, 'warning' => null, 'error' => [], 'key' => null, 'book' => 0];
    $action = (string) ($_POST['action'] ?? '');
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_POST['section'] ?? '') !== 'settings' || !str_starts_with($action, 'fundbuch_')) {
        return publication_state($state);
    }
    csrf_check();
    if (!publication_offered($pdo, user_current())) {
        return publication_state($state);
    }
    $new = find_books_ready($pdo);
    $bookId = (int) ($_POST['book'] ?? 0);
    try {
        switch ($action) {
            case 'fundbuch_create':
                if ($new) {
                    $state['key'] = find_book_create($pdo, $userId, (string) ($_POST['site_url'] ?? ''));
                } elseif (publication_of($pdo, $userId) === null) {
                    $state['key'] = publication_save($pdo, $userId, (string) ($_POST['site_url'] ?? ''));
                }
                $state['message'] = t('Dein Fundbuch ist eingerichtet.');
                break;
            case 'fundbuch_settings':
                if ($new) {
                    $book = find_book_get($pdo, $userId, $bookId);
                    $before = $book !== null ? find_book_licence($pdo, $book)['code'] : '';
                    find_book_settings_save($pdo, $userId, $bookId, $_POST);
                    $after = (string) ($_POST['licence_plates'] ?? $before);
                    /* A STRICTER LICENCE PROTECTS ONLY WHAT GOES OUT FROM NOW
                       ON — said after the save, as a state: a CC licence
                       cannot be taken back for copies already out. */
                    if ($before !== '' && isset(FIND_BOOK_LICENCES[$after]) && find_book_licence_tighter($before, $after)) {
                        $state['warning'] = t('Die neue Lizenz gilt nur für neue Kopien. Was schon heruntergeladen wurde, bleibt unter der alten Lizenz nutzbar.');
                    }
                } else {
                    publication_save($pdo, $userId, (string) ($_POST['site_url'] ?? ''));
                }
                $state['message'] = t('Gespeichert.');
                break;
            case 'fundbuch_new_key':
                if ($new) {
                    if (find_book_get($pdo, $userId, $bookId) !== null) {
                        $state['key'] = find_book_new_key($pdo, $userId, $bookId);
                    }
                } elseif (($book = publication_of($pdo, $userId)) !== null) {
                    $state['key'] = publication_save($pdo, $userId, (string) $book['site_url'], true);
                }
                if ($state['key'] !== null) {
                    $state['message'] = t('Der neue Schlüssel ist da. Der alte gilt nicht mehr.');
                }
                break;
            /* THE OWNER'S HAND ON THE COMMENTS (find_book_comments.php) —
               each step checks by the join that the comment is on one of
               his own find books. */
            case 'fundbuch_comment_save':
                find_book_comment_edit($pdo, $userId, (int) ($_POST['comment'] ?? 0),
                    (string) ($_POST['name'] ?? ''), (string) ($_POST['text'] ?? ''));
                $state['message'] = t('Der Kommentar ist geändert. Auf der Homepage steht er so nach dem nächsten Abholen.');
                break;
            case 'fundbuch_comment_release':
                find_book_comment_release($pdo, $userId, (int) ($_POST['comment'] ?? 0));
                $state['message'] = t('Der Kommentar ist freigegeben. Auf der Homepage steht er nach dem nächsten Abholen.');
                break;
            case 'fundbuch_comment_delete':
                find_book_comment_delete($pdo, $userId, (int) ($_POST['comment'] ?? 0));
                $state['message'] = t('Der Kommentar ist gelöscht. Von der Homepage verschwindet er beim nächsten Abholen.');
                break;
            case 'fundbuch_remove':
                $new ? find_book_remove($pdo, $userId, $bookId) : publication_remove($pdo, $userId);
                $state['message'] = t('Das Fundbuch ist entfernt. Deine Homepage bekommt keine neuen Funde mehr.');
                break;
        }
    } catch (InvalidArgumentException $e) {
        $state['error'][] = $e->getMessage();
    }
    $state['book'] = $bookId;
    return publication_state($state);
}

/**
 * What the processing left for the render. The panel is drawn inside the
 * settings' render (settings_content.php), which is handed the settings'
 * own state and no other — so this one waits here.
 */
function publication_state(?array $set = null): array
{
    static $state = ['message' => null, 'warning' => null, 'error' => [], 'key' => null, 'book' => 0];
    if ($set !== null) {
        $state = $set;
    }
    return $state;
}

/** The tab's panel — inside the settings' own tab bar (settings_content.php). */
function publication_render(PDO $pdo, int $userId): void
{
    $state = publication_state();
    $target = url('pages/administration.php') . '#fundbuch';
    $books = find_books_of($pdo, $userId);
    $new = find_books_ready($pdo);

    notice('error', $state['error'], true);
    if ($state['message'] !== null) {
        notice('success', $state['message'], true);
    }
    if ($state['warning'] !== null) {
        notice('warning', $state['warning'], true);
    }
    ?>
    <div class="settings-group">
        <h3 class="list-label"><?= h(t('Fundbuch')) ?></h3>
        <p><?= h(t('Mit einem Fundbuch zeigst du Funde auf deiner eigenen Homepage.')) ?>
           <?= h(t('Dort erscheint nur, was du freigibst: Öffne einen Fund im Fundbrowser und klicke oben auf den Knopf mit der Weltkugel.')) ?></p>
        <p><?= h(t('Deine Homepage holt sich jede Tafel einmal ab und zeigt sie dann selbst. Was sie außer der Tafel bekommt, stellst du hier für jedes Fundbuch ein. Was du ausschaltest, verlässt YASAIMAPP nicht.')) ?></p>
        <?php if (!$new && $books !== []): ?>
        <p class="hint-text"><?= h(t('Mehrere Fundbücher und ihre Einstellungen gibt es, sobald die Migration 0210 eingespielt ist.')) ?></p>
        <?php endif; ?>
    </div>

    <?php foreach ($books as $book): ?>
    <?php publication_render_book($pdo, $userId, $book, $target); ?>
    <?php publication_render_comments($pdo, $userId, $book, $target); ?>
    <?php endforeach; ?>

    <?php if ($new || $books === []): ?>
    <div class="settings-group">
        <h3 class="list-label"><?= h($books === [] ? t('Fundbuch einrichten') : t('Weiteres Fundbuch')) ?></h3>
        <?php if ($books !== []): ?>
        <p><?= h(t('Für eine zweite Homepage, zum Beispiel mit einem anderen Fundbuch oder unter einer anderen Lizenz.')) ?></p>
        <?php endif; ?>
        <form method="post" action="<?= h($target) ?>">
            <?= csrf_field() ?>
            <input type="hidden" name="section" value="settings">
            <input type="hidden" name="action" value="fundbuch_create">
            <div class="field">
                <label for="publication-url-new"><?= h(t('Adresse der Homepage')) ?></label>
                <input type="text" id="publication-url-new" name="site_url" required maxlength="250" inputmode="url"
                       placeholder="https://beispiel.de/">
            </div>
            <div class="button-row right">
                <button type="submit" class="button subtle" data-quiet-until-changed><?= h(t('Fundbuch einrichten')) ?></button>
            </div>
        </form>
    </div>
    <?php endif; ?>

    <?php if ($state['key'] !== null): ?>
    <dialog class="dialog pinned-footer" id="publication-key-window" data-open-at-load>
        <?php /* method="dialog" only for the window's frame and spacing; nothing in it is sent. */ ?>
        <form method="dialog">
            <h2 class="dialog-title"><?= h(t('Der Schlüssel für dein Fundbuch')) ?></h2>
            <p class="hint-text"><strong><?= h(t('Kopiere den Schlüssel jetzt.')) ?></strong>
                <?= h(t('Er erscheint nur dieses eine Mal. Geht er verloren, erzeugst du hier einen neuen.')) ?></p>
            <p class="hint-text"><?= h(t('Er gehört auf deine Homepage, in die Datei „fundbuch-key.php" im Ordner „inc".')) ?></p>
            <div class="field">
                <label for="publication-key"><?= h(t('Schlüssel')) ?></label>
                <input type="text" id="publication-key" class="pair-value" readonly value="<?= h($state['key']) ?>">
            </div>
            <div class="button-row">
                <button type="button" class="button subtle small" data-copy="#publication-key"><?= icon('copy') ?><?= h(t('Schlüssel kopieren')) ?></button>
            </div>
            <?php /* A DOOR, NOT A CLOSE: the page under the window answers a
                 post, and a reload would mint the next key. */ ?>
            <div class="dialog-footer">
                <a class="button" href="<?= h(url('pages/administration.php')) ?>?fundbuch=1#fundbuch"><?= h(t('Fertig')) ?></a>
            </div>
        </form>
    </dialog>
    <?php endif; ?>
    <?php
}

/** One find book: where it stands, what it shows, and its key. */
function publication_render_book(PDO $pdo, int $userId, array $book, string $target): void
{
    $id = $book['id'];
    $s = $book['settings'];
    $pkg = $book['package'];
    $host = publication_host($book['site_url']);
    $prefix = 'fundbuch-' . $id . '-';
    $licence = find_book_licence($pdo, $book);
    $history = find_book_licence_history($pdo, $book);
    $hidden = static function (string $action) use ($id): string {
        return csrf_field() . '<input type="hidden" name="section" value="settings">'
            . '<input type="hidden" name="action" value="' . h($action) . '">'
            . '<input type="hidden" name="book" value="' . $id . '">';
    };
    ?>
    <div class="settings-group find-book">
        <h3 class="list-label"><?= h($host) ?></h3>
        <p class="publication-state"><?= icon('check') ?><?= h(t('Eingerichtet am %s.', date('d.m.Y', strtotime($book['created_at'])))) ?>
            <?= h($book['last_fetch_at'] !== null
                ? t('Die Homepage hat zuletzt am %s nachgefragt.', date('d.m.Y, H:i', strtotime($book['last_fetch_at'])))
                : t('Die Homepage hat noch nie nachgefragt.')) ?>
            <?php if ($pkg !== null): ?>
            <?= h(t('Fundbuch: %s', trim($pkg['name'] . ' ' . $pkg['version']))) ?>
            <?php elseif (!$book['legacy']): ?>
            <?= h(t('Das Fundbuch hat sich noch nicht vorgestellt; darum stehen hier alle Einstellungen.')) ?>
            <?php endif; ?>
        </p>

        <form method="post" action="<?= h($target) ?>" id="<?= h($prefix) ?>form">
            <?= $hidden('fundbuch_settings') ?>
            <div class="field">
                <label for="<?= h($prefix) ?>url"><?= h(t('Adresse der Homepage')) ?></label>
                <input type="text" id="<?= h($prefix) ?>url" name="site_url" required maxlength="250" inputmode="url"
                       value="<?= h($book['site_url']) ?>">
                <p class="hint-text small"><?= h(t('Sie steht auch in jeder Tafel, als Stelle für Nachfragen zur Lizenz.')) ?></p>
            </div>

            <?php if (!$book['legacy']): ?>
            <fieldset class="field question">
                <legend><?= h(t('Unter welcher Lizenz stehen die Tafeln hier?')) ?></legend>
                <?php foreach (FIND_BOOK_LICENCES as $code => [$name, $url]): ?>
                <label class="choice-row"><input type="radio" name="licence_plates" value="<?= h($code) ?>"<?= $code === $licence['code'] ? ' checked' : '' ?>>
                    <span><?= h($name) ?></span></label>
                <?php endforeach; ?>
                <p class="hint-text small"><?= h(t('Eine Lizenz lässt sich nicht zurücknehmen: Was jemand schon heruntergeladen hat, darf er weiter so nutzen. Eine neue Lizenz gilt nur für neue Kopien.')) ?></p>
                <?php if (count($history) > 1): ?>
                <p class="provider-currency"><?= h(t('Bisher: %s', implode(' · ', array_map(
                    static fn(array $r): string => (FIND_BOOK_LICENCES[$r['licence']][0] ?? $r['licence']) . ' ' . t('ab %s', date('d.m.Y', strtotime($r['from']))),
                    $history)))) ?></p>
                <?php endif; ?>
            </fieldset>

            <fieldset class="field question">
                <legend><?= h(t('Welche Funde zeigt es?')) ?></legend>
                <p class="hint-text small"><?= h(t('Nur Funde, die du an der Weltkugel freigegeben hast — und davon nur die mit dieser Bestimmungssicherheit:')) ?></p>
                <?php foreach (find_book_certainty_levels() as $level): ?>
                <label class="choice-row"><input type="checkbox" name="certainty[]" value="<?= h($level) ?>"<?= in_array($level, $s['certainty'], true) ? ' checked' : '' ?>>
                    <span><?= h($level) ?></span></label>
                <?php endforeach; ?>
                <label class="choice-row"><input type="checkbox" name="open_names" value="1"<?= $s['open_names'] ? ' checked' : '' ?>>
                    <span><?= h(t('auch Funde ohne Namen bis zur Art, zum Beispiel nur die Gattung oder „cf."')) ?></span></label>
            </fieldset>

            <?php if (find_book_supports($book, 'facts')): ?>
            <fieldset class="field question">
                <legend><?= h(t('Welche Angaben zum Fund zeigt es?')) ?></legend>
                <?php foreach (find_book_fixed_fields() as $field): ?>
                <label class="choice-row"><input type="checkbox" name="fields[<?= h($field) ?>]" value="1"<?= find_book_field_on($s, $field) ? ' checked' : '' ?>>
                    <span><?= h($field === 'Notiz' ? t('Notiz (eigentlich nur für dich)') : $field) ?></span></label>
                <?php endforeach; ?>
                <?php
                $own = array_values(array_unique([...find_book_own_fields($pdo, $userId),
                    ...array_diff(array_keys($s['fields']), find_book_fixed_fields())]));
                sort($own);
                if ($own !== []): ?>
                <p class="hint-text small"><?= h(t('Eigene Felder deiner Listen — ein neues bleibt aus, bis du es hier anhakst:')) ?></p>
                <?php foreach ($own as $field): ?>
                <label class="choice-row"><input type="checkbox" name="fields[<?= h($field) ?>]" value="1"<?= find_book_field_on($s, $field) ? ' checked' : '' ?>>
                    <span><?= h($field) ?></span></label>
                <?php endforeach; ?>
                <?php endif; ?>
                <?php if (find_book_supports($book, 'description')): ?>
                <label class="choice-row"><input type="checkbox" name="description" value="1"<?= $s['description'] ? ' checked' : '' ?>>
                    <span><?= h(FIND_DESCRIPTION) ?></span></label>
                <?php endif; ?>
                <?php if (find_book_supports($book, 'keyings')): ?>
                <label class="choice-row"><input type="checkbox" name="keyings" value="1"<?= $s['keyings'] ? ' checked' : '' ?>>
                    <span><?= h(t('Schlüsselwege')) ?></span></label>
                <?php endif; ?>
            </fieldset>
            <?php endif; ?>

            <?php if (find_book_supports($book, 'place')): ?>
            <fieldset class="field question">
                <legend><?= h(t('Wie genau zeigt es den Fundort?')) ?></legend>
                <?php foreach (FIND_BOOK_PLACE_LEVELS as $level => $words): ?>
                <label class="choice-row"><input type="radio" name="place" value="<?= $level ?>"<?= $level === $s['place'] ? ' checked' : '' ?>>
                    <span><?= h(t($words)) ?></span></label>
                <?php endforeach; ?>
                <p class="hint-text small"><?= h(t('Mit der genauen Koordinate findet jeder die Stelle wieder — auch die von seltenen und geschützten Arten.')) ?></p>
            </fieldset>
            <?php endif; ?>

            <?php if (find_book_supports($book, 'colours')):
                $c = $s['colours'] ?? ['ground' => '#0e110f', 'accent' => '#d9b26a', 'text' => '#ece8de']; ?>
            <fieldset class="field question">
                <legend><?= h(t('Farben')) ?></legend>
                <label class="choice-row"><input type="checkbox" name="own_colours" value="1"<?= $s['colours'] !== null ? ' checked' : '' ?>>
                    <span><?= h(t('eigene Farben statt der des Fundbuchs')) ?></span></label>
                <div class="find-book-colours">
                    <label><input type="color" name="ground" value="<?= h($c['ground']) ?>"> <?= h(t('Grund')) ?></label>
                    <label><input type="color" name="accent" value="<?= h($c['accent']) ?>"> <?= h(t('Akzent')) ?></label>
                    <label><input type="color" name="text" value="<?= h($c['text']) ?>"> <?= h(t('Schrift')) ?></label>
                </div>
            </fieldset>
            <?php endif; ?>

            <?php if (find_book_supports($book, 'operator')):
                $op = $book['operator'] ?? []; ?>
            <fieldset class="field question">
                <legend><?= h(t('Wer betreibt die Homepage?')) ?></legend>
                <p class="hint-text small"><?= h(t('Für Impressum und Datenschutz. Leer lassen, wenn das Fundbuch sie schon selbst kennt.')) ?></p>
                <div class="field">
                    <label for="<?= h($prefix) ?>op-name"><?= h(t('Name')) ?></label>
                    <input type="text" id="<?= h($prefix) ?>op-name" name="operator_name" maxlength="120" value="<?= h((string) ($op['name'] ?? '')) ?>">
                </div>
                <div class="field">
                    <label for="<?= h($prefix) ?>op-address"><?= h(t('Anschrift')) ?></label>
                    <textarea id="<?= h($prefix) ?>op-address" name="operator_address" maxlength="400"><?= h((string) ($op['address'] ?? '')) ?></textarea>
                </div>
                <div class="field">
                    <label for="<?= h($prefix) ?>op-phone"><?= h(t('Telefon')) ?></label>
                    <input type="tel" id="<?= h($prefix) ?>op-phone" name="operator_phone" maxlength="60" value="<?= h((string) ($op['phone'] ?? '')) ?>">
                </div>
                <div class="field">
                    <label for="<?= h($prefix) ?>op-mail"><?= h(t('E-Mail')) ?></label>
                    <input type="email" id="<?= h($prefix) ?>op-mail" name="operator_mail" maxlength="160" value="<?= h((string) ($op['mail'] ?? '')) ?>">
                </div>
            </fieldset>
            <?php endif; ?>

            <?php if ($pkg !== null && in_array('comments', $pkg['supports'], true)): ?>
            <fieldset class="field question">
                <legend><?= h(t('Kommentare')) ?></legend>
                <label class="choice-row"><input type="checkbox" name="comments" value="1"<?= $s['comments'] ? ' checked' : '' ?>>
                    <span><?= h(t('Besucher dürfen Kommentare schreiben')) ?></span></label>
                <p class="hint-text small"><?= h(t('Ein Kommentar steht sofort auf der Homepage, mit dem Namen, den der Besucher eingibt. Links und E-Mail-Adressen werden abgelehnt. Kommentare mit Schimpfwörtern oder Werbung landen unten bei „Abgefangen".')) ?></p>
            </fieldset>
            <?php endif; ?>
            <?php endif; ?>

            <div class="button-row right">
                <button type="submit" class="button subtle" data-quiet-until-changed><?= h(t('Speichern')) ?></button>
            </div>
        </form>

        <div class="button-row find-book-rare">
            <?php /* THE QUESTION STANDS ON THE FORM, never on the button: dialogs.js
                 asks for form[data-confirm] alone. On the button it was
                 silent from 02.12.2026 until the comments, the same evening. */ ?>
            <form method="post" action="<?= h($target) ?>" data-confirm-button="<?= h(t('Neuen Schlüssel erzeugen')) ?>"
                  data-confirm="<?= h(t('Einen neuen Schlüssel erzeugen? Der alte gilt dann sofort nicht mehr. Deine Homepage bekommt erst wieder neue Funde, wenn du dort den neuen Schlüssel einträgst.')) ?>">
                <?= $hidden('fundbuch_new_key') ?>
                <button type="submit" class="button subtle"><?= icon('key') ?><?= h(t('Neuen Schlüssel erzeugen')) ?></button>
            </form>
            <form method="post" action="<?= h($target) ?>" data-confirm-danger data-confirm-button="<?= h(t('Fundbuch entfernen')) ?>"
                  data-confirm="<?= h(t('Das Fundbuch entfernen? Der Schlüssel gilt dann nicht mehr, und deine Homepage bekommt keine neuen Funde. Was schon auf deiner Homepage liegt, bleibt dort, bis du es dort löschst.')) ?>">
                <?= $hidden('fundbuch_remove') ?>
                <button type="submit" class="button danger"><?= icon('delete') ?><?= h(t('Fundbuch entfernen')) ?></button>
            </form>
        </div>
    </div>
    <?php
}

/**
 * THE COMMENTS OF ONE FIND BOOK, under its settings — only where its
 * package can show them or some were written. The newest first, each as
 * it stands on the homepage, with a field to correct it and the bucket;
 * below them the caught ones, with „Freigeben".
 *
 * EVERY COMMENT IS A FORM OF ITS OWN, and the bucket belongs to a second,
 * empty form outside (form="…"): HTML knows no nested forms, and with the
 * bucket inside the save's form the Enter key in the name field would have
 * been the first submit button — the bucket.
 */
function publication_render_comments(PDO $pdo, int $userId, array $book, string $target): void
{
    if ($book['legacy'] || !find_book_comments_ready($pdo)) {
        return;
    }
    $count = find_book_comments_count($pdo, $book['id']);
    $supported = $book['package'] !== null && in_array('comments', $book['package']['supports'], true);
    if (!$supported && $count['shown'] + $count['caught'] === 0) {
        return;
    }
    find_book_comments_sweep($pdo);
    $shown = find_book_comments_of($pdo, $userId, $book['id'], false);
    $caught = find_book_comments_of($pdo, $userId, $book['id'], true);
    $prefix = 'fundbuch-' . $book['id'] . '-comment-';
    $hidden = static function (string $action, int $comment) use ($book): string {
        return csrf_field() . '<input type="hidden" name="section" value="settings">'
            . '<input type="hidden" name="action" value="' . h($action) . '">'
            . '<input type="hidden" name="book" value="' . $book['id'] . '">'
            . '<input type="hidden" name="comment" value="' . $comment . '">';
    };
    $when = static fn(array $c): string => t('%1$s zu %2$s', date('d.m.Y, H:i', strtotime($c['created_at'])), $c['title'])
        . ($c['edited_at'] !== null ? ' · ' . t('von dir geändert') : '');
    ?>
    <div class="settings-group find-book-comments">
        <h3 class="list-label"><?= h(t('Kommentare auf %s', publication_host($book['site_url']))) ?></h3>
        <?php if (!$book['settings']['comments']): ?>
        <p><?= h(t('Kommentare sind ausgeschaltet. Du schaltest sie oben bei diesem Fundbuch ein.')) ?></p>
        <?php else: ?>
        <p><?= h(t('Ein Kommentar erscheint sofort auf deiner Homepage. Hier kannst du ihn ändern oder löschen; auf der Homepage siehst du das nach dem nächsten Abholen.')) ?></p>
        <?php endif; ?>

        <?php if ($shown === []): ?>
        <p class="hint-text"><?= h(t('Noch keine Kommentare.')) ?></p>
        <?php endif; ?>
        <?php foreach ($shown as $c): $id = $prefix . $c['id']; ?>
        <div class="item-row find-book-comment">
            <form method="post" action="<?= h($target) ?>" class="item-text" id="<?= h($id) ?>">
                <?= $hidden('fundbuch_comment_save', $c['id']) ?>
                <p class="find-book-comment-when"><?= h($when($c)) ?></p>
                <div class="field">
                    <label for="<?= h($id) ?>-name"><?= h(t('Name')) ?></label>
                    <input type="text" id="<?= h($id) ?>-name" name="name" required maxlength="80" value="<?= h($c['name']) ?>">
                </div>
                <div class="field">
                    <label for="<?= h($id) ?>-text"><?= h(t('Kommentar')) ?></label>
                    <textarea id="<?= h($id) ?>-text" name="text" required><?= h($c['text']) ?></textarea>
                </div>
                <div class="button-row right">
                    <button type="submit" form="<?= h($id) ?>-delete" class="button danger"><?= icon('delete') ?><?= h(t('Löschen')) ?></button>
                    <button type="submit" class="button subtle" data-quiet-until-changed><?= h(t('Speichern')) ?></button>
                </div>
            </form>
        </div>
        <?php endforeach; ?>

        <?php if ($caught !== []): ?>
        <h4 class="find-book-comments-caught"><?= h(t('Abgefangen')) ?></h4>
        <p class="hint-text"><?= h(t('Diese Kommentare enthalten ein Wort aus einer Sperrliste. Sie stehen nicht auf der Homepage. Nach %d Tagen verschwinden sie von selbst.', FIND_BOOK_COMMENT_CAUGHT_DAYS)) ?></p>
        <?php foreach ($caught as $c): $id = $prefix . $c['id']; ?>
        <div class="item-row find-book-comment">
            <div class="item-text">
                <p class="find-book-comment-when"><?= h($when($c)) ?> · <?= h(t('Grund: %s', (string) $c['caught_reason'])) ?></p>
                <p class="item-name"><?= h($c['name']) ?></p>
                <p class="find-book-comment-text"><?= nl2br(h($c['text'])) ?></p>
            </div>
            <div class="button-row right">
                <button type="submit" form="<?= h($id) ?>-delete" class="button danger"><?= icon('delete') ?><?= h(t('Löschen')) ?></button>
                <form method="post" action="<?= h($target) ?>">
                    <?= $hidden('fundbuch_comment_release', $c['id']) ?>
                    <button type="submit" class="button subtle"><?= icon('check') ?><?= h(t('Freigeben')) ?></button>
                </form>
            </div>
        </div>
        <?php endforeach; ?>
        <?php endif; ?>

        <?php foreach ([...$shown, ...$caught] as $c): ?>
        <form method="post" action="<?= h($target) ?>" id="<?= h($prefix . $c['id']) ?>-delete" hidden
              data-confirm-danger data-confirm-button="<?= h(t('Löschen')) ?>"
              data-confirm="<?= h(t('Den Kommentar von %s löschen? Er lässt sich nicht zurückholen.', $c['name'])) ?>">
            <?= $hidden('fundbuch_comment_delete', $c['id']) ?>
        </form>
        <?php endforeach; ?>
    </div>
    <?php
}
