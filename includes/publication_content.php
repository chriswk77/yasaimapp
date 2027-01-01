<?php
/**
 * Einstellungen → Fundbuch: one's find books, each with its address, its
 * key and what it shows (includes/find_books.php, migration 0210; the
 * interface: docs/fundbuch-schnittstelle.md).
 *
 * SORTED BY WEIGHT (CLAUDE.md): what a find book is and what goes out
 * first; then the tabs: „Allgemein" with what holds for all of them (the
 * Impressum), then one per find book — where it stands, then what it shows
 * as tiles in the order one decides it (licence, which finds, how exact the
 * place, which fields, comments, the look, the address), the visitors'
 * comments, and last the two steps one takes rarely, a new key and ending
 * it; a last tab for one more find book. The settings save themselves.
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
                    /* A STRICTER LICENCE PROTECTS ONLY WHAT GOES OUT FROM NOW
                       ON — said after the save: a CC licence cannot be taken
                       back for copies already out. Compared with the one a
                       homepage really fetched (find_book_licence_set), so
                       trying two licences warns of nothing. */
                    $history = $book !== null ? find_book_licence_history($pdo, $book) : [];
                    if (isset($history[1]) && $history[0]['licence'] !== $before
                        && find_book_licence_tighter($history[1]['licence'], $history[0]['licence'])) {
                        $state['warning'] = t('Die neue Lizenz gilt nur für neue Kopien. Was schon heruntergeladen wurde, bleibt unter der alten Lizenz nutzbar.');
                    }
                } else {
                    publication_save($pdo, $userId, (string) ($_POST['site_url'] ?? ''));
                }
                $state['message'] = t('Gespeichert.');
                break;
            case 'fundbuch_operator':
                if ($new) {
                    find_book_operator_save($pdo, $userId, $_POST);
                    $state['message'] = t('Gespeichert.');
                }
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
    /* THE FORMS SAVE THEMSELVES (data-autosave="all", administration.js;
       01.01.2027: „Gar kein Speichern-Button. Wenn ich was ändere, wird es
       sofort angewendet"). The answer is a word and not the page, and it
       names the homepages to knock at, so they show the change right away. */
    if (isset($_POST['autosave'])) {
        $touched = array_filter(find_books_of($pdo, $userId), static fn(array $b): bool =>
            !$b['legacy'] && ($action === 'fundbuch_operator' || $b['id'] === $bookId));
        json_response([
            'ok'      => $state['error'] === [],
            'message' => $state['error'] !== [] ? implode(' ', $state['error']) : (string) $state['message'],
            'warning' => $state['warning'],
            'refresh' => array_values(array_filter(array_map('find_book_refresh_url', $touched))),
        ]);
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

/**
 * The tab's panel — inside the settings' own tab bar (settings_content.php).
 *
 * ONE TAB PER FIND BOOK, ITS SETTINGS AS TILES (02.12.2026: „jedes
 * Fundbuch bekommt einen eigenen Tab und darunter die Einstellungen … für
 * die Desktop-Ansicht etwas schöner gestalten. Nebeneinander in einzelnen
 * Kacheln"). A find book is a homepage of its own, so it gets a tab the
 * way a picture archive does (archives_content.php); its questions stand
 * side by side, each in a tile, and fall into one column only where the
 * window is narrow. The last tab sets up one more find book.
 *
 * WHAT HOLDS FOR ALL STANDS IN A TAB OF ITS OWN, THE FIRST (01.01.2027:
 * „Dann hat die nicht unten in der Verwaltung bei einem Fundbuch zu
 * stehen, sondern oben, wo die Fundbücher sind"). Below the tabs the
 * Impressum read as a part of whichever find book was open.
 */
function publication_render(PDO $pdo, int $userId): void
{
    $state = publication_state();
    $base = url('pages/administration.php');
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
        <p><?= h(t('Mit einem Fundbuch zeigst du Funde auf deiner eigenen Homepage.')) ?>
           <?= h(t('Dort erscheint nur, was du freigibst: Öffne einen Fund im Fundbrowser und klicke oben auf den Knopf mit der Weltkugel.')) ?></p>
        <p><?= h(t('Deine Homepage holt sich jede Tafel einmal ab und zeigt sie dann selbst. Was sie außer der Tafel bekommt, stellst du hier für jedes Fundbuch ein. Was du ausschaltest, verlässt YASAIMAPP nicht.')) ?></p>
        <?php if ($new && $books !== []): ?>
        <p><?= h(t('Jede Änderung wird sofort gespeichert.')) ?></p>
        <?php endif; ?>
        <?php if (!$new && $books !== []): ?>
        <p class="hint-text"><?= h(t('Mehrere Fundbücher und ihre Einstellungen gibt es, sobald die Migration 0210 eingespielt ist.')) ?></p>
        <?php endif; ?>
    </div>

    <?php if ($books === []): ?>
    <?php publication_render_create($base . '#fundbuch', true); ?>
    <?php else:
        // Only where some package asks who runs it — the one thing common to all so far.
        $general = array_filter($books, static fn(array $b): bool => !$b['legacy'] && find_book_supports($b, 'operator')) !== [];
    ?>
    <div class="tab" role="tablist" aria-label="<?= h(t('Fundbücher')) ?>">
        <?php if ($general): ?>
        <button type="button" role="tab" id="tab-fundbuch-general" aria-controls="section-fundbuch-general"
                data-anchor="fundbuch-general"><?= icon('sliders') ?><?= h(t('Allgemein')) ?></button>
        <?php endif; ?>
        <?php foreach ($books as $book): ?>
        <button type="button" role="tab" id="tab-fundbuch-<?= $book['id'] ?>" aria-controls="section-fundbuch-<?= $book['id'] ?>"
                data-anchor="fundbuch-<?= $book['id'] ?>"><?= icon('globe') ?><?= h(publication_host($book['site_url'])) ?></button>
        <?php endforeach; ?>
        <?php if ($new): ?>
        <button type="button" role="tab" id="tab-fundbuch-new" aria-controls="section-fundbuch-new"
                data-anchor="fundbuch-new"><?= icon('plus') ?><?= h(t('Weiteres Fundbuch')) ?></button>
        <?php endif; ?>
    </div>
    <?php if ($general): ?>
    <section id="section-fundbuch-general" role="tabpanel" aria-labelledby="tab-fundbuch-general">
        <?php publication_render_operator($pdo, $userId, $base . '#fundbuch-general'); ?>
    </section>
    <?php endif; ?>
    <?php foreach ($books as $i => $book): ?>
    <section id="section-fundbuch-<?= $book['id'] ?>" role="tabpanel" aria-labelledby="tab-fundbuch-<?= $book['id'] ?>"<?= $general || $i > 0 ? ' hidden' : '' ?>>
        <?php publication_render_book($pdo, $userId, $book, $base . '#fundbuch-' . $book['id']); ?>
    </section>
    <?php endforeach; ?>
    <?php if ($new): ?>
    <section id="section-fundbuch-new" role="tabpanel" aria-labelledby="tab-fundbuch-new" hidden>
        <?php publication_render_create($base . '#fundbuch', false); ?>
    </section>
    <?php endif; ?>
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
                <a class="button" href="<?= h($base) ?>?fundbuch=1#fundbuch"><?= h(t('Fertig')) ?></a>
            </div>
        </form>
    </dialog>
    <?php endif; ?>
    <?php
}

/** The form for one more find book — the last tab, or the whole panel while there is none. */
function publication_render_create(string $target, bool $first): void
{
    ?>
    <div class="settings-group">
        <?php if ($first): ?>
        <h3 class="list-label"><?= h(t('Fundbuch einrichten')) ?></h3>
        <?php else: ?>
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
    <?php
}

/**
 * Who runs the homepages — one answer for every find book (find_books.php,
 * find_book_operator_of). A homepage that knows its owner fills the fields
 * by itself (find_book_operator_adopt).
 */
function publication_render_operator(PDO $pdo, int $userId, string $target): void
{
    $op = find_book_operator_of($pdo, $userId) ?? [];
    ?>
    <div class="settings-group find-book-operator">
        <h3 class="list-label"><?= h(t('Impressum und Datenschutz')) ?></h3>
        <p><?= h(t('Diese Angaben gelten für alle deine Fundbücher. Jeder Besucher kann sie dort im Impressum und in der Datenschutzerklärung lesen.')) ?></p>
        <form method="post" action="<?= h($target) ?>" data-autosave="all">
            <?= csrf_field() ?>
            <input type="hidden" name="section" value="settings">
            <input type="hidden" name="action" value="fundbuch_operator">
            <div class="find-book-operator-fields">
                <div class="field">
                    <label for="fundbuch-op-name"><?= h(t('Name')) ?></label>
                    <input type="text" id="fundbuch-op-name" name="operator_name" maxlength="120" value="<?= h((string) ($op['name'] ?? '')) ?>">
                </div>
                <div class="field">
                    <label for="fundbuch-op-address"><?= h(t('Anschrift')) ?></label>
                    <textarea id="fundbuch-op-address" name="operator_address" maxlength="400"><?= h((string) ($op['address'] ?? '')) ?></textarea>
                </div>
                <div class="field">
                    <label for="fundbuch-op-phone"><?= h(t('Telefon')) ?></label>
                    <input type="tel" id="fundbuch-op-phone" name="operator_phone" maxlength="60" value="<?= h((string) ($op['phone'] ?? '')) ?>">
                </div>
                <div class="field">
                    <label for="fundbuch-op-mail"><?= h(t('E-Mail')) ?></label>
                    <input type="email" id="fundbuch-op-mail" name="operator_mail" maxlength="160" value="<?= h((string) ($op['mail'] ?? '')) ?>">
                </div>
            </div>
        </form>
    </div>
    <?php
}

/**
 * One find book's tab: where it stands, its settings as tiles that save
 * themselves, the visitors' comments, and last the two rare steps — a new
 * key, ending it.
 */
function publication_render_book(PDO $pdo, int $userId, array $book, string $target): void
{
    $id = $book['id'];
    $s = $book['settings'];
    $pkg = $book['package'];
    $prefix = 'fundbuch-' . $id . '-';
    $licence = find_book_licence($pdo, $book);
    $history = find_book_licence_history($pdo, $book);
    $hidden = static function (string $action) use ($id): string {
        return csrf_field() . '<input type="hidden" name="section" value="settings">'
            . '<input type="hidden" name="action" value="' . h($action) . '">'
            . '<input type="hidden" name="book" value="' . $id . '">';
    };
    ?>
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

    <form method="post" action="<?= h($target) ?>" id="<?= h($prefix) ?>form" data-autosave="all">
        <?= $hidden('fundbuch_settings') ?>
        <div class="find-book-tiles">
            <?php if (!$book['legacy']): ?>
            <div class="find-book-tile">
                <fieldset class="field question">
                    <legend><?= h(t('Unter welcher Lizenz stehen die Tafeln?')) ?></legend>
                    <?php foreach (FIND_BOOK_LICENCES as $code => [$name, $url]): ?>
                    <label class="choice-row"><input type="radio" name="licence_plates" value="<?= h($code) ?>"<?= $code === $licence['code'] ? ' checked' : '' ?>>
                        <span><?= h($name) ?> <span class="choice-note"><?= h(t(FIND_BOOK_LICENCE_WORDS[$code])) ?></span></span></label>
                    <?php endforeach; ?>
                    <p class="hint-text small"><?= h(t('Eine Lizenz lässt sich nicht zurücknehmen: Was jemand schon heruntergeladen hat, darf er weiter so nutzen. Eine neue Lizenz gilt nur für neue Kopien.')) ?></p>
                    <?php if (count($history) > 1): ?>
                    <p class="provider-currency"><?= h(t('Bisher: %s', implode(' · ', array_map(
                        static fn(array $r): string => (FIND_BOOK_LICENCES[$r['licence']][0] ?? $r['licence']) . ' ' . t('ab %s', date('d.m.Y', strtotime($r['from']))),
                        $history)))) ?></p>
                    <?php endif; ?>
                </fieldset>
            </div>

            <div class="find-book-tile">
                <fieldset class="field question">
                    <legend><?= h(t('Welche Funde werden gezeigt?')) ?></legend>
                    <p class="hint-text small"><?= h(t('Nur Funde, die du an der Weltkugel freigegeben hast — und davon nur die mit dieser Bestimmungssicherheit:')) ?></p>
                    <?php foreach (find_book_certainty_levels() as $level): ?>
                    <label class="choice-row"><input type="checkbox" name="certainty[]" value="<?= h($level) ?>"<?= in_array($level, $s['certainty'], true) ? ' checked' : '' ?>>
                        <span><?= h($level) ?></span></label>
                    <?php endforeach; ?>
                    <label class="choice-row"><input type="checkbox" name="open_names" value="1"<?= $s['open_names'] ? ' checked' : '' ?>>
                        <span><?= h(t('auch Funde ohne Namen bis zur Art, zum Beispiel nur die Gattung oder „cf."')) ?></span></label>
                </fieldset>
            </div>

            <?php if (find_book_supports($book, 'place')): ?>
            <div class="find-book-tile">
                <fieldset class="field question">
                    <legend><?= h(t('Wie genau wird der Fundort angezeigt?')) ?></legend>
                    <?php /* THREE PARTS, EACH A TICK WITH ITS OWN PRECISION UNDER IT
                         (01.01.2027, find_books.php FIND_BOOK_AREAS). The radios
                         show only while the tick is set (app.css, .place-part):
                         how exactly nothing is shown is no question. */
                    $part = static function (string $name, string $words, bool $on, array $steps, int $chosen): void { ?>
                    <div class="place-part">
                        <label class="choice-row"><input type="checkbox" name="<?= $name ?>_on" value="1"<?= $on ? ' checked' : '' ?>>
                            <span><?= h($words) ?></span></label>
                        <div class="place-steps" role="radiogroup" aria-label="<?= h($words) ?>">
                            <?php foreach ($steps as $step => $label): ?>
                            <label class="choice-row"><input type="radio" name="<?= $name ?>" value="<?= $step ?>"<?= $step === $chosen ? ' checked' : '' ?>>
                                <span><?= h(t($label)) ?></span></label>
                            <?php endforeach; ?>
                            <?php if ($name === 'place_area'): ?>
                            <p class="hint-text small"><?= h(t('Die Ortslage ist der nächste Flurname, Weiler oder Wald im Umkreis von einem Kilometer.')) ?></p>
                            <?php endif; ?>
                        </div>
                    </div>
                    <?php };
                    $part('place_area', t('Ort'), $s['place']['area'] > 0, FIND_BOOK_AREAS, $s['place']['area'] ?: FIND_BOOK_PLACE_DEFAULT['area']);
                    $part('place_sheet', t('Messtischblatt'), $s['place']['sheet'] !== null, FIND_BOOK_SHEETS, $s['place']['sheet'] ?? FIND_BOOK_PLACE_DEFAULT['sheet']);
                    ?>
                    <label class="choice-row"><input type="checkbox" name="place_coordinate" value="1"<?= $s['place']['coordinate'] ? ' checked' : '' ?>>
                        <span><?= h(t('Genaue Koordinate')) ?></span></label>
                    <p class="hint-text small"><?= h(t('Mit der genauen Koordinate findet jeder die Stelle wieder — auch die von seltenen und geschützten Arten.')) ?></p>
                </fieldset>
            </div>
            <?php endif; ?>

            <?php if (find_book_supports($book, 'facts')): ?>
            <div class="find-book-tile is-wide">
                <fieldset class="field question">
                    <legend><?= h(t('Welche Angaben zum Fund werden angezeigt?')) ?></legend>
                    <div class="find-book-ticks">
                    <?php foreach (find_book_fixed_fields() as $field): ?>
                    <label class="choice-row"><input type="checkbox" name="fields[<?= h($field) ?>]" value="1"<?= find_book_field_on($s, $field) ? ' checked' : '' ?>>
                        <span><?= h($field === 'Notiz' ? t('Notiz (eigentlich nur für dich)') : $field) ?></span></label>
                    <?php endforeach; ?>
                    <?php if (find_book_supports($book, 'description')): ?>
                    <label class="choice-row"><input type="checkbox" name="description" value="1"<?= $s['description'] ? ' checked' : '' ?>>
                        <span><?= h(FIND_DESCRIPTION) ?></span></label>
                    <?php endif; ?>
                    <?php if (find_book_supports($book, 'keyings')): ?>
                    <label class="choice-row"><input type="checkbox" name="keyings" value="1"<?= $s['keyings'] ? ' checked' : '' ?>>
                        <span><?= h(t('Schlüsselwege')) ?></span></label>
                    <?php endif; ?>
                    </div>
                    <?php
                    $own = array_values(array_unique([...find_book_own_fields($pdo, $userId),
                        ...array_diff(array_keys($s['fields']), find_book_fixed_fields())]));
                    sort($own);
                    if ($own !== []): ?>
                    <p class="hint-text small"><?= h(t('Eigene Felder deiner Listen — ein neues bleibt aus, bis du es hier anhakst:')) ?></p>
                    <div class="find-book-ticks">
                    <?php foreach ($own as $field): ?>
                    <label class="choice-row"><input type="checkbox" name="fields[<?= h($field) ?>]" value="1"<?= find_book_field_on($s, $field) ? ' checked' : '' ?>>
                        <span><?= h($field) ?></span></label>
                    <?php endforeach; ?>
                    </div>
                    <?php endif; ?>
                </fieldset>
            </div>
            <?php endif; ?>

            <?php if ($pkg !== null && in_array('comments', $pkg['supports'], true)): ?>
            <div class="find-book-tile">
                <fieldset class="field question">
                    <legend><?= h(t('Kommentare')) ?></legend>
                    <label class="choice-row"><input type="checkbox" name="comments" value="1"<?= $s['comments'] ? ' checked' : '' ?>>
                        <span><?= h(t('Besucher dürfen Kommentare schreiben')) ?></span></label>
                    <p class="hint-text small"><?= h(t('Ein Kommentar steht sofort auf der Homepage, mit dem Namen, den der Besucher eingibt. Links und E-Mail-Adressen werden abgelehnt. Kommentare mit Schimpfwörtern oder Werbung landen unten bei „Abgefangen".')) ?></p>
                </fieldset>
            </div>
            <?php endif; ?>

            <?php if (find_book_supports($book, 'colours')):
                $c = $s['colours'] ?? ['ground' => '#0e110f', 'accent' => '#d9b26a', 'text' => '#ece8de']; ?>
            <div class="find-book-tile">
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
            </div>
            <?php endif; ?>
            <?php endif; ?>

            <div class="find-book-tile">
                <fieldset class="field question">
                    <legend><?= h(t('Adresse der Homepage')) ?></legend>
                    <input type="text" id="<?= h($prefix) ?>url" name="site_url" required maxlength="250" inputmode="url"
                           aria-label="<?= h(t('Adresse der Homepage')) ?>" value="<?= h($book['site_url']) ?>">
                    <p class="hint-text small"><?= h(t('Sie steht auch in jeder Tafel, als Stelle für Nachfragen zur Lizenz.')) ?></p>
                </fieldset>
            </div>
        </div>
    </form>

    <?php publication_render_comments($pdo, $userId, $book, $target); ?>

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
        . ($c['answer'] ? ' · ' . t('deine Antwort') : '')
        . ($c['edited_at'] !== null ? ' · ' . t('von dir geändert') : '');
    ?>
    <div class="settings-group find-book-comments">
        <h3 class="list-label"><?= h(t('Kommentare')) ?></h3>
        <?php /* Both states stand here and the tick above chooses (app.css): it saves without a reload. */ ?>
        <p class="if-comments-off"><?= h(t('Kommentare sind ausgeschaltet. Du schaltest sie oben bei diesem Fundbuch ein.')) ?></p>
        <div class="if-comments-on">
        <p><?= h(t('Ein Kommentar erscheint sofort auf deiner Homepage. Hier kannst du ihn ändern oder löschen; auf der Homepage siehst du das nach dem nächsten Abholen.')) ?></p>
        <?php if (find_book_chat_ready($pdo)): ?>
        <p><?= h(t('Antworten schreibst du im Chat: Jeder kommentierte Fund steht dort als eigene Unterhaltung, zum Beispiel „Fundbuch · Fliegenpilz“.')) ?></p>
        <?php endif; ?>
        </div>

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
