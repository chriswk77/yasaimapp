<?php
/**
 * Einstellungen → Homepage: one's homepages, each with its address, its
 * key and what it shows (includes/find_books.php, migration 0210; the
 * interface: docs/fundbuch-schnittstelle.md).
 *
 * „HOMEPAGE" IS THE USER'S WORD, FIND BOOK THE CODE'S (01.01.2027: „ich weiß
 * nicht, ob wir es überhaupt Fundbuch nennen sollen … API kennt
 * wahrscheinlich nicht jeder"). The tab connects ANY site to YASAIMAPP, so it
 * is named after what it connects. „Fundbuch" stays the name of one thing
 * only, the ready-made site one downloads (homepage_package.php). Tables,
 * functions and anchors keep the older word.
 *
 * SORTED BY WEIGHT (CLAUDE.md): what a find book is and what goes out
 * first; then the tabs: „Allgemein" with what holds for all of them (the
 * Impressum), then one per find book — where it stands, then what it shows
 * as tiles in the order one decides it (licence, which finds, how exact the
 * place, which fields, comments, the look, the address), the commented
 * finds, and last the two steps one takes rarely, a new key and ending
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
 * FOR THE ADMINISTRATORS ONLY, FOR NOW (25.11.2026). The package and the
 * guide are there since 01.01.2027; what is missing before everybody sees
 * the tab are YASAIMAPP's own privacy statement and terms, which do not yet
 * say that finds and visitors' comments go to and from homepages. The
 * condition goes with them (publication_offered).
 *
 * BEFORE MIGRATION 0210 the one find book of map_publications stands here
 * with its address and key alone, under a line that says what is missing.
 */

declare(strict_types=1);

require_once __DIR__ . '/find_book_comments.php';

/** Whether this account sees the Homepage tab — see the head. */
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
 * @return array{message: ?string, warning: ?string, error: string[], key: ?string, way: string, url: string, book: int}
 */
function publication_process(PDO $pdo, int $userId): array
{
    $state = ['message' => null, 'warning' => null, 'error' => [], 'key' => null, 'way' => 'own', 'url' => '', 'book' => 0];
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
                $state['way'] = ($_POST['way'] ?? '') === 'package' ? 'package' : 'own';
                $state['message'] = t('Deine Homepage ist verbunden.');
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
                    $book = find_book_get($pdo, $userId, $bookId);
                    if ($book !== null) {
                        $state['key'] = find_book_new_key($pdo, $userId, $bookId);
                        $state['way'] = ($book['package']['package'] ?? '') === HOMEPAGE_PACKAGE ? 'package' : 'own';
                    }
                } elseif (($book = publication_of($pdo, $userId)) !== null) {
                    $state['key'] = publication_save($pdo, $userId, (string) $book['site_url'], true);
                }
                if ($state['key'] !== null) {
                    $state['message'] = t('Der neue Schlüssel ist da. Der alte gilt nicht mehr.');
                }
                break;
            case 'fundbuch_remove':
                $new ? find_book_remove($pdo, $userId, $bookId) : publication_remove($pdo, $userId);
                $state['message'] = t('Die Homepage ist getrennt. Sie bekommt keine neuen Funde mehr.');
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
    if ($state['key'] !== null) {
        $state['url'] = (string) ((find_book_by_key($pdo, $state['key']) ?? [])['site_url'] ?? '');
    }
    return publication_state($state);
}

/**
 * What the processing left for the render. The panel is drawn inside the
 * settings' render (settings_content.php), which is handed the settings'
 * own state and no other — so this one waits here.
 */
function publication_state(?array $set = null): array
{
    static $state = ['message' => null, 'warning' => null, 'error' => [], 'key' => null, 'way' => 'own', 'url' => '', 'book' => 0];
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
        <p><?= h(t('Hier zeigst du deine Funde auf deiner eigenen Homepage. Du nimmst dafür das fertige Fundbuch, oder du schließt eine eigene Seite an.')) ?></p>
        <p><?= h(t('Auf der Homepage erscheint nur, was du freigibst: Öffne einen Fund, zu dem es eine Tafel gibt, im Fundbrowser und klicke oben auf den Knopf mit der Weltkugel.')) ?></p>
        <p><?= h(t('Deine Homepage holt sich jede Tafel einmal ab und zeigt sie dann selbst. Was sie außer der Tafel bekommt, stellst du hier für jede Homepage ein. Was du ausschaltest, verlässt YASAIMAPP nicht.')) ?></p>
        <?php if ($new && $books !== []): ?>
        <p><?= h(t('Jede Änderung wird sofort gespeichert.')) ?></p>
        <?php endif; ?>
        <?php if (!$new && $books !== []): ?>
        <p class="hint-text"><?= h(t('Mehrere Homepages und ihre Einstellungen gibt es, sobald die Migration 0210 eingespielt ist.')) ?></p>
        <?php endif; ?>
    </div>

    <?php if ($books === []): ?>
    <?php publication_render_create($base . '#fundbuch', true); ?>
    <?php else:
        // Only where some package asks who runs it — the one thing common to all so far.
        $general = array_filter($books, static fn(array $b): bool => !$b['legacy'] && find_book_supports($b, 'operator')) !== [];
    ?>
    <div class="tab" role="tablist" aria-label="<?= h(t('Homepages')) ?>">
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
                data-anchor="fundbuch-new"><?= icon('plus') ?><?= h(t('Weitere Homepage')) ?></button>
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
    <?php publication_render_key($state['key'], $state['way'], $state['url'], $base . '?fundbuch=1#fundbuch'); ?>
    <?php endif; ?>
    <?php
}

/**
 * THE ONE MOMENT THE KEY EXISTS IN THE OPEN — a window that opens by itself.
 * WHAT IT SAYS FOLLOWS THE WAY CHOSEN (01.01.2027): whoever takes the
 * ready-made Fundbuch needs no key to copy, it lies in his download
 * (homepage_package.php); three steps and he is done. Whoever connects a
 * site of his own gets the key itself and the guide that says what to do
 * with it. The key stays within reach in the first case too, one fold down:
 * an installation that is fed its key another way needs it bare.
 */
function publication_render_key(string $key, string $way, string $url, string $done): void
{
    $package = $way === 'package' && homepage_package_version() !== null;
    $field = static function () use ($key): void { ?>
            <div class="field">
                <label for="publication-key"><?= h(t('Schlüssel')) ?></label>
                <input type="text" id="publication-key" class="pair-value" readonly value="<?= h($key) ?>">
            </div>
            <div class="button-row">
                <button type="button" class="button subtle small" data-copy="#publication-key"><?= icon('copy') ?><?= h(t('Schlüssel kopieren')) ?></button>
            </div>
    <?php };
    ?>
    <?php if ($package): ?>
    <?php /* Beside the window, not in it: HTML knows no nested forms, and the button reaches it with form="…". */ ?>
    <form method="post" action="<?= h(url('pages/homepage_package.php')) ?>" id="publication-package-form" hidden>
        <?= csrf_field() ?>
        <input type="hidden" name="key" value="<?= h($key) ?>">
    </form>
    <?php endif; ?>
    <dialog class="dialog pinned-footer" id="publication-key-window" data-open-at-load>
        <?php /* method="dialog" only for the window's frame and spacing; nothing in it is sent. */ ?>
        <form method="dialog">
            <?php if ($package): ?>
            <h2 class="dialog-title"><?= h(t('Dein Fundbuch ist bereit')) ?></h2>
            <ol class="homepage-steps">
                <li>
                    <p><?= h(t('Lade das Fundbuch jetzt herunter. Der Schlüssel für deine Homepage steckt schon darin.')) ?></p>
                    <button type="submit" class="button" form="publication-package-form"><?= icon('to-ground') ?><?= h(t('Fundbuch herunterladen')) ?></button>
                </li>
                <li><p><?= h(t('Entpacke die Datei. Lade alles, was in dem Ordner „fundbuch“ liegt, auf deinen Webspace, und zwar dorthin, wo diese Adresse liegt: %s', $url)) ?></p></li>
                <li><p><?= h(t('Öffne deine Homepage im Browser. Das Fundbuch holt sich deine Funde dann selbst.')) ?></p></li>
            </ol>
            <p class="hint-text"><?= h(t('Gib die heruntergeladene Datei nicht weiter, denn darin steht dein Schlüssel. Brauchst du sie später noch einmal, erzeugst du hier einen neuen Schlüssel.')) ?></p>
            <details class="info-fold">
                <summary><?= icon('key') ?><?= h(t('Nur den Schlüssel zeigen')) ?></summary>
                <div><?php $field(); ?></div>
            </details>
            <?php else: ?>
            <h2 class="dialog-title"><?= h(t('Der Schlüssel für deine Homepage')) ?></h2>
            <p class="hint-text"><strong><?= h(t('Kopiere den Schlüssel jetzt.')) ?></strong>
                <?= h(t('Er erscheint nur dieses eine Mal. Geht er verloren, erzeugst du hier einen neuen.')) ?></p>
            <?php $field(); ?>
            <p class="hint-text"><?= h(t('Mit diesem Schlüssel fragt deine Seite nach deinen Funden. Wie das geht, steht in der Anleitung, auf Englisch. Programmiere selbst danach, oder gib sie einer KI und mach mit ihr auf Deutsch weiter.')) ?></p>
            <div class="button-row">
                <a class="button subtle small" href="<?= h(url('pages/homepage_guide.php')) ?>" download><?= icon('file') ?><?= h(t('Anleitung herunterladen')) ?></a>
            </div>
            <?php endif; ?>
            <?php /* A DOOR, NOT A CLOSE: the page under the window answers a
                 post, and a reload would mint the next key. */ ?>
            <div class="dialog-footer">
                <a class="button<?= $package ? ' subtle' : '' ?>" href="<?= h($done) ?>"><?= h(t('Fertig')) ?></a>
            </div>
        </form>
    </dialog>
    <?php
}

/**
 * The form for one more homepage — the last tab, or the whole panel while
 * there is none. TWO WAYS, CHOSEN FIRST (01.01.2027: „wenn ich auf Plus
 * klicke und weiteres Fundbuch anklicke, kann ich ja nicht auswählen"): the
 * ready-made Fundbuch or a site of one's own. Where no package lies on this
 * server (homepage_package.php) there is only the second, and no question.
 */
function publication_render_create(string $target, bool $first): void
{
    $guide = static function (): void { ?><a class="button subtle small" href="<?= h(url('pages/homepage_guide.php')) ?>" download><?= icon('file') ?><?= h(t('Anleitung herunterladen')) ?></a><?php };
    ?>
    <div class="settings-group">
        <h3 class="list-label"><?= h($first ? t('Homepage verbinden') : t('Weitere Homepage verbinden')) ?></h3>
        <form method="post" action="<?= h($target) ?>">
            <?= csrf_field() ?>
            <input type="hidden" name="section" value="settings">
            <input type="hidden" name="action" value="fundbuch_create">
            <?php if (homepage_package_version() !== null): ?>
            <fieldset class="field question">
                <legend><?= h(t('Womit möchtest du deine Funde zeigen?')) ?></legend>
                <label class="choice-row"><input type="radio" name="way" value="package" checked>
                    <span><?= h(t('Mit dem fertigen Fundbuch')) ?> <span class="choice-note"><?= h(t('Eine fertige Seite mit Suche, Karte und deinen Tafeln. Du lädst sie gleich herunter und legst sie auf deinen Webspace. Nötig ist dort PHP 8.1 oder neuer, aber keine Datenbank.')) ?></span></span></label>
                <label class="choice-row"><input type="radio" name="way" value="own">
                    <span><?= h(t('Mit meiner eigenen Seite')) ?> <span class="choice-note"><?= h(t('Für eine Homepage, die es schon gibt oder die du selbst baust. Du bekommst einen Schlüssel und eine Anleitung zum Programmieren. Die Anleitung ist auf Englisch. Du kannst sie auch einer KI geben, zum Beispiel Claude oder ChatGPT, und mit ihr auf Deutsch weitermachen.')) ?></span></span></label>
                <?php /* Within reach before the choice, not only after it: one reads it to decide. */ ?>
                <div class="button-row homepage-guide"><?php $guide(); ?></div>
            </fieldset>
            <?php else: ?>
            <input type="hidden" name="way" value="own">
            <p><?= h(t('Du bekommst einen Schlüssel und eine Anleitung zum Programmieren. Die Anleitung ist auf Englisch. Du kannst sie auch einer KI geben, zum Beispiel Claude oder ChatGPT, und mit ihr auf Deutsch weitermachen.')) ?></p>
            <div class="button-row"><?php $guide(); ?></div>
            <?php endif; ?>
            <div class="field">
                <label for="publication-url-new"><?= h(t('Adresse der Homepage')) ?></label>
                <input type="text" id="publication-url-new" name="site_url" required maxlength="250" inputmode="url"
                       placeholder="https://beispiel.de/">
                <p class="hint-text small"><?= h(t('Unter dieser Adresse sind deine Funde später zu sehen. Ein Unterordner geht auch, zum Beispiel https://beispiel.de/funde/.')) ?></p>
            </div>
            <div class="button-row right">
                <button type="submit" class="button subtle" data-quiet-until-changed><?= h(t('Homepage verbinden')) ?></button>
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
        <p><?= h(t('Diese Angaben gelten für alle deine Homepages. Jeder Besucher kann sie dort im Impressum und in der Datenschutzerklärung lesen.')) ?></p>
        <form method="post" action="<?= h($target) ?>" data-autosave="all">
            <?= csrf_field() ?>
            <input type="hidden" name="section" value="settings">
            <input type="hidden" name="action" value="fundbuch_operator">
            <?php /* One under the other, like Konto (01.01.2027: „Name, Telefon, E-Mail, Anschrift. Untereinander"). */ ?>
            <div class="field">
                <label for="fundbuch-op-name"><?= h(t('Name')) ?></label>
                <input type="text" id="fundbuch-op-name" name="operator_name" maxlength="120" value="<?= h((string) ($op['name'] ?? '')) ?>">
            </div>
            <div class="field">
                <label for="fundbuch-op-phone"><?= h(t('Telefon')) ?></label>
                <input type="tel" id="fundbuch-op-phone" name="operator_phone" maxlength="60" value="<?= h((string) ($op['phone'] ?? '')) ?>">
            </div>
            <div class="field">
                <label for="fundbuch-op-mail"><?= h(t('E-Mail')) ?></label>
                <input type="email" id="fundbuch-op-mail" name="operator_mail" maxlength="160" value="<?= h((string) ($op['mail'] ?? '')) ?>">
            </div>
            <div class="field">
                <label for="fundbuch-op-address"><?= h(t('Anschrift')) ?></label>
                <textarea id="fundbuch-op-address" name="operator_address" maxlength="400"><?= h((string) ($op['address'] ?? '')) ?></textarea>
            </div>
        </form>
    </div>
    <?php
}

/**
 * One find book's tab: where it stands, its settings as tiles that save
 * themselves, the commented finds, and last the two rare steps — a new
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
    <p class="publication-state"><?= icon('check') ?><span><?= h(t('Eingerichtet am %s.', date('d.m.Y', strtotime($book['created_at'])))) ?>
        <?= h($book['last_fetch_at'] !== null
            ? t('Die Homepage hat zuletzt am %s nachgefragt.', date('d.m.Y, H:i', strtotime($book['last_fetch_at'])))
            : t('Die Homepage hat noch nie nachgefragt.')) ?>
        <?php if ($pkg !== null): ?>
        <?= h(t('Dort läuft: %s', trim($pkg['name'] . ' ' . $pkg['version']))) ?>
        <?php elseif (!$book['legacy']): ?>
        <?= h(t('Sie hat noch nicht gesagt, was sie kann. Darum stehen hier alle Einstellungen.')) ?>
        <?php endif; ?></span>
    </p>
    <?php if (homepage_package_newer($pkg)): ?>
    <div class="button-row">
        <a class="button" href="<?= h(url('pages/homepage_package.php')) ?>" download><?= icon('to-ground') ?><?= h(t('Fundbuch %s herunterladen', homepage_package_version())) ?></a>
        <span class="hint-text"><?= h(t('Es gibt eine neue Version. Entpacke sie und lade sie über die alte. Dein Schlüssel und deine Funde bleiben.')) ?></span>
    </div>
    <?php endif; ?>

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
                    <p class="hint-text small"><?= h(t('Ein Kommentar steht sofort auf der Homepage, mit dem Namen, den der Besucher eingibt. Links und E-Mail-Adressen werden abgelehnt. Kommentare mit Schimpfwörtern oder Werbung werden zurückgehalten, bis du sie im Chat freigibst. Nach %d Tagen verschwinden sie von selbst.', FIND_BOOK_COMMENT_CAUGHT_DAYS)) ?></p>
                </fieldset>
            </div>
            <?php endif; ?>

            <?php if (find_book_supports($book, 'colours')):
                $c = $s['colours'] ?? ['ground' => '#0e110f', 'accent' => '#d9b26a', 'text' => '#ece8de']; ?>
            <div class="find-book-tile">
                <fieldset class="field question">
                    <legend><?= h(t('Farben')) ?></legend>
                    <label class="choice-row"><input type="checkbox" name="own_colours" value="1"<?= $s['colours'] !== null ? ' checked' : '' ?>>
                        <span><?= h(t('eigene Farben statt der vorgegebenen')) ?></span></label>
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

    <?php publication_render_comments($pdo, $userId, $book); ?>

    <div class="button-row find-book-rare">
        <?php /* THE QUESTION STANDS ON THE FORM, never on the button: dialogs.js
             asks for form[data-confirm] alone. On the button it was
             silent from 02.12.2026 until the comments, the same evening. */ ?>
        <form method="post" action="<?= h($target) ?>" data-confirm-button="<?= h(t('Neuen Schlüssel erzeugen')) ?>"
              data-confirm="<?= h(t('Einen neuen Schlüssel erzeugen? Der alte gilt dann sofort nicht mehr. Deine Homepage bekommt erst wieder neue Funde, wenn du dort den neuen Schlüssel einträgst.')) ?>">
            <?= $hidden('fundbuch_new_key') ?>
            <button type="submit" class="button subtle"><?= icon('key') ?><?= h(t('Neuen Schlüssel erzeugen')) ?></button>
        </form>
        <form method="post" action="<?= h($target) ?>" data-confirm-danger data-confirm-button="<?= h(t('Homepage trennen')) ?>"
              data-confirm="<?= h(t('Die Homepage trennen? Der Schlüssel gilt dann nicht mehr, und die Homepage bekommt keine neuen Funde. Was schon dort liegt, bleibt dort, bis du es dort löschst. In YASAIMAPP werden die Einstellungen, deine Freigaben und die Kommentare für diese Homepage gelöscht.')) ?>">
            <?= $hidden('fundbuch_remove') ?>
            <button type="submit" class="button danger"><?= icon('delete') ?><?= h(t('Homepage trennen')) ?></button>
        </form>
    </div>
    <?php
}

/**
 * THE COMMENTED FINDS OF ONE FIND BOOK, each a link into its conversation
 * (01.01.2027: „da muss nicht das ganze Kommentar stehen, sondern einfach
 * die Art … Und dann öffnet sich da der Chat. Und im Chat löschen wir zur
 * Not die Kommentare"). Until then every comment stood here in full, with
 * fields to change it and a second list of the caught ones — a second
 * place for what the chat does. The links are opened by headerchat.js, as
 * the rows of the bubble are; on the phone they lead to the map's chat.
 */
function publication_render_comments(PDO $pdo, int $userId, array $book): void
{
    if ($book['legacy'] || !find_book_comments_ready($pdo)) {
        return;
    }
    find_book_comments_sweep($pdo);
    $rooms = array_filter(find_book_rooms($pdo, $userId), static fn(array $r): bool => $r['book'] === $book['id']);
    if ($rooms === [] && ($book['package'] === null || !in_array('comments', $book['package']['supports'], true))) {
        return;
    }
    ?>
    <div class="settings-group find-book-comments">
        <h3 class="list-label"><?= h(t('Kommentare')) ?></h3>
        <?php /* Both states stand here and the tick above chooses (app.css): it saves without a reload. */ ?>
        <p class="if-comments-off"><?= h(t('Kommentare sind ausgeschaltet. Du schaltest sie oben bei dieser Homepage ein.')) ?></p>
        <?php if (!find_book_chat_ready($pdo)): ?>
        <p class="hint-text"><?= h(t('Die Kommentare stehen im Chat, sobald die Migration 0219 eingespielt ist.')) ?></p>
        <?php elseif ($rooms === []): ?>
        <p class="if-comments-on hint-text"><?= h(t('Noch keine Kommentare.')) ?></p>
        <?php else: ?>
        <p><?= h(t('Diese Funde haben Kommentare. Klicke auf einen Fund, dann öffnet sich sein Chat. Dort antwortest du, und dort löschst du Kommentare.')) ?></p>
        <?php foreach ($rooms as $r):
            $facts = [$r['comments'] === 1 ? t('1 Kommentar') : t('%d Kommentare', $r['comments'])];
            if ($r['held'] > 0) {
                $facts[] = t('%d zurückgehalten', $r['held']);
            }
            $facts[] = t('zuletzt am %s', date('d.m.Y', strtotime($r['last'])));
        ?>
        <a class="item-row find-book-room" href="<?= h(url() . '?window=book-chat&room=' . $r['key']) ?>"
           data-book="<?= h($r['key']) ?>" data-name="<?= h($r['name']) ?>">
            <?= icon('speech-bubble') ?>
            <span class="item-name"><?= h($r['find']) ?></span>
            <?php if ($r['unread'] > 0): ?><span class="find-book-room-new"><?= h(t('%d neu', $r['unread'])) ?></span><?php endif; ?>
            <span class="item-data"><?= h(implode(' · ', $facts)) ?></span>
        </a>
        <?php endforeach; ?>
        <?php endif; ?>
    </div>
    <?php
}
