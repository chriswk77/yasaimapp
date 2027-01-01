<?php
/**
 * The plate editor's markup — the full-screen <dialog id="plate-window">
 * (migration 0155; assets/js/plates.js wires it up, assets/css/plates.css
 * dresses it). Its own file like the photo window's, so the map prints it
 * with one line.
 *
 * THREE COLUMNS AT THE DESK: the find's pictures on the left to drag from,
 * the A4 page in the middle, on the right what is selected and then the
 * plate's own settings. Whoever only looks (not the maker, or a phone)
 * gets the page alone — the window carries .is-reading then.
 */

declare(strict_types=1);

require_once __DIR__ . '/icons.php';
require_once __DIR__ . '/photos.php';   // PLATE_CORNER_MAX

function plate_window_render(): void
{
    ?>
    <dialog class="plate-window" id="plate-window" tabindex="-1" aria-labelledby="plate-window-title">
        <div class="plate-head">
            <button type="button" class="button subtle small window-x" id="plate-close-top"
                    title="<?= h(t('Schließen')) ?>" aria-label="<?= h(t('Schließen')) ?>"><?= icon('close') ?></button>
            <h2 class="plate-head-title" id="plate-window-title"><?= h(t('Tafel')) ?></h2>
            <div class="plate-pages" id="plate-pages" role="group" aria-label="<?= h(t('Seiten')) ?>"></div>
            <div class="plate-head-tools">
                <?php /* Only the plus (09.11.2026: „Das Seite würde ich da
                     entfernen. Ich würde nur einen Button mit plus machen") —
                     beside the pages it says what it adds; the word stays as
                     tooltip and for the screen reader. */ ?>
                <button type="button" class="button subtle small plate-page-add" id="plate-page-add"
                        title="<?= h(t('Seite hinzufügen')) ?>" aria-label="<?= h(t('Seite hinzufügen')) ?>"><?= icon('plus') ?></button>
                <button type="button" class="button subtle small" id="plate-page-remove"
                        title="<?= h(t('Diese Seite entfernen')) ?>" aria-label="<?= h(t('Diese Seite entfernen')) ?>"><?= icon('delete') ?></button>
            </div>
            <?php /* THE WAYS OUT stand for everybody who sees the plate, the maker
                 or not: a plate is made to be printed and passed on. Every
                 page fine enough for A3 (plateprint.js) — the PDF holds them all,
                 the picture is the page in sight. */ ?>
            <?php /* WHOSE PLATE, where it is not one's own — in the head since the
                 footer went (30.10.2026, see below). */ ?>
            <span class="hint-text small plate-note" id="plate-note"></span>
            <div class="plate-head-right">
                <?php /* NO FOOTER ANY MORE (30.10.2026: „Ich würde hier
                     die Tafel löschen oben in die Kopfzeile legen, auch die
                     Statusmeldung irgendwo anders hinpacken. So dass wir keine
                     Fußzeile mehr haben"). It held three things — how the
                     autosave stands, „Tafel löschen", „Schließen" — and took a
                     whole bar of height from the page for them. The line and
                     the button came up here; „Schließen" went, the cross at the
                     head's left is the way out over the map, „Zurück" in the
                     Fundbrowser.

                     NO SAVE BUTTON: the plate saves itself a second after the
                     last change, as the measures do (plates.js, autosave), and
                     this quiet line says how it stands — „Gespeichert" only for
                     a moment, then it goes (plates.js, savedSay). */ ?>
                <span class="plate-saved" id="plate-saved" aria-live="polite"></span>
                <?php /* THE PAGE'S SIZE ON THE SCREEN (06.10.2026: „dass ich
                     die komplette Seite an sich gar nicht vergrößern kann … oder wir
                     machen oben einfach einen Slider"). The slider, and since
                     30.10.2026 the wheel and the touchpad over the page as in the
                     viewer; a zoomed page is moved by a drag in the grey around it
                     or with the space bar held (plates.js, zoomTo and the pan). */ ?>
                <label class="plate-zoom" title="<?= h(t('Größe der Seite auf dem Bildschirm')) ?>">
                    <?= icon('magnifier') ?>
                    <input type="range" id="plate-zoom" min="100" max="400" step="10" value="100"
                           aria-label="<?= h(t('Seite vergrößern')) ?>">
                    <output id="plate-zoom-value">100 %</output>
                </label>
                <button type="button" class="button subtle small plate-square" id="plate-zoom-fit" hidden
                        title="<?= h(t('Einpassen (Taste Y)')) ?>" aria-label="<?= h(t('Einpassen')) ?>"><?= icon('fit') ?></button>
                <?php /* ONE BUTTON „EXPORT", the two files beneath it
                     (07.10.2026: „PDF, Bild und Drucken würde ich gruppieren in
                     ein Dropdown, das man Export nennt … wir bieten kein
                     Drucken an. Nur Export PDF und Bild"). Printing goes
                     through the PDF, which the PDF line says — a printed web
                     page never promised A4 at its true size anyway. The
                     arrow into the tray is the one Belege → Dateien uses for
                     „onto the device". */ ?>
                <div class="plate-export">
                    <button type="button" class="button subtle small" id="plate-export"
                            aria-haspopup="true" aria-expanded="false"><?= icon('import') ?><?= h(t('Export')) ?></button>
                    <div class="plate-export-menu" id="plate-export-menu" hidden>
                        <button type="button" class="button subtle" id="plate-pdf"><?= icon('file') ?><span class="plate-export-text"><?= h(t('PDF')) ?><span class="plate-export-hint"><?= h(t('Alle Seiten, scharf bis A3')) ?></span></span></button>
                        <button type="button" class="button subtle" id="plate-image"><?= icon('photo') ?><span class="plate-export-text"><?= h(t('Bild')) ?><span class="plate-export-hint"><?= h(t('Nur diese Seite, scharf bis A3')) ?></span></span></button>
                    </div>
                    <?php /* HOW THE EXPORT STANDS, in the place the menu had
                         (28.12.2026; plates.js, pagesOut) — with the bar of the
                         offline downloads (app.css, .area-bar). */ ?>
                    <div class="plate-export-menu plate-export-progress" id="plate-export-progress" hidden>
                        <p class="plate-export-title" id="plate-export-title"></p>
                        <div class="area-bar" role="progressbar" aria-labelledby="plate-export-title" aria-valuemin="0" aria-valuemax="100"><div id="plate-export-bar"></div></div>
                        <div class="plate-export-foot">
                            <span id="plate-export-said"></span>
                            <button type="button" class="button subtle small" id="plate-export-stop"><?= h(t('Abbrechen')) ?></button>
                        </div>
                    </div>
                </div>
                <?php /* QUIET UNTIL THE POINTER IS ON IT, then red, as „Foto
                     löschen" in the viewer (30.10.2026); the
                     question before it stays (plates.js). Last in the head, set
                     apart from Export. */ ?>
                <button type="button" class="button subtle small plate-delete" id="plate-delete" hidden><?= icon('delete') ?><?= h(t('Tafel löschen')) ?></button>
            </div>
        </div>

        <div class="plate-main">
            <aside class="plate-strip" id="plate-strip" aria-label="<?= h(t('Fotos des Funds')) ?>"></aside>
            <?php /* The strip's width is dragged here (plates.js, stripEdge). */ ?>
            <span class="plate-strip-edge" id="plate-strip-edge" aria-hidden="true"></span>
            <div class="plate-stage" id="plate-stage">
                <div class="plate-page" id="plate-page"></div>
            </div>
            <?php /* ON THE PHONE THE PLATE IS A PICTURE (29.11.2026: „in der
                 Handyansicht reicht die Tafel auch als Bild. Die wird hier
                 komplett aufgebaut mit den Einzelbildern, das brauchen wir da
                 nicht" — and one could not zoom into it). The page kept in
                 the maker's cloud, in a frame of its own that two fingers
                 zoom (imagezoom.js, as the picture viewer); drawn from the
                 pictures only where no page is kept. Its own frame and not
                 the stage: the stage's wheel, drag and Y belong to the desk's
                 editor (plates.js, readDraw). */ ?>
            <div class="plate-read" id="plate-read" hidden>
                <div class="plate-page plate-read-page" id="plate-read-page"></div>
            </div>
            <?php /* TWO TABS ON THE RIGHT (07.10.2026: „die
                 Einstellungsleiste rechts würde ich in zwei Tabs unterteilen.
                 Einmal für die aktuelle Kachel und einmal allgemeine
                 Einstellungen, wo auch die Beschreibung ist, wie das geht").
                 Choosing something on the page turns to „Kachel" by itself
                 (plates.js, sideTab); the tabs stand still above, the
                 panels scroll beneath them. */ ?>
            <aside class="plate-side">
                <div class="plate-side-tabs" role="tablist" aria-label="<?= h(t('Einstellungen')) ?>">
                    <button type="button" role="tab" id="plate-tab-cell" aria-controls="plate-panel-cell"
                            aria-selected="false"><?= h(t('Kachel')) ?></button>
                    <button type="button" role="tab" id="plate-tab-general" aria-controls="plate-panel-general"
                            aria-selected="true" class="is-active"><?= h(t('Allgemein')) ?></button>
                </div>
                <div class="plate-side-panel" id="plate-panel-cell" role="tabpanel" aria-labelledby="plate-tab-cell" hidden>
                    <section class="plate-selection" id="plate-selection" hidden></section>
                    <?php /* NOTHING CHOSEN — two plain sentences (28.11.2026:
                         the list of six kinds „ist natürlich total wirr und
                         versteht kein Mensch"), and the one way of working
                         with a picture nothing else on the plate tells of: its
                         cutout, opened with a double click. It stands here
                         because this is what shows while that cutout is open
                         — nothing is chosen then. */ ?>
                    <div class="plate-side-empty" id="plate-selection-none">
                        <p><?= h(t('Klicke auf der Seite etwas an, zum Beispiel ein Foto oder die Werte. Hier stellst du dann ein, wie es aussieht.')) ?></p>
                        <p><?= h(t('Bildausschnitt ändern: Doppelklicke auf das Foto. Mit dem Mausrad vergrößerst du es, mit gedrückter Maustaste verschiebst du es. Ein zweiter Doppelklick beendet das.')) ?></p>
                    </div>
                </div>
                <div class="plate-side-panel" id="plate-panel-general" role="tabpanel" aria-labelledby="plate-tab-general">
                    <h3 class="plate-side-title"><?= h(t('Die Tafel')) ?></h3>
                    <?php /* ONE LINE EACH, as every choice of the panel (plates.js,
                         choiceLine; 20.11.2026: „Vieles geht als
                         Einzeiler"). Radios still, because their wiring reads
                         them, dressed as the panel's buttons: the radio
                         hidden in its label, the label the button. */ ?>
                    <fieldset class="field question plate-swatch-group plate-radio-line">
                        <legend class="plate-question"><?= h(t('Linien zwischen den Fotos')) ?></legend>
                        <span class="plate-choices">
                            <label class="plate-ink plate-word"><input type="radio" name="plate-gutter" value="0"><?= h(t('keine')) ?></label>
                            <label class="plate-ink plate-word"><input type="radio" name="plate-gutter" value="0.6"><?= h(t('fein')) ?></label>
                            <label class="plate-ink plate-word"><input type="radio" name="plate-gutter" value="1.5"><?= h(t('breiter')) ?></label>
                        </span>
                    </fieldset>
                    <fieldset class="field question plate-swatch-group plate-radio-line">
                        <legend class="plate-question"><?= h(t('Farbe der Linien')) ?></legend>
                        <span class="plate-choices">
                            <label class="plate-ink is-white" title="<?= h(t('weiß')) ?>"><input type="radio" name="plate-gutter-color" value="#ffffff" aria-label="<?= h(t('weiß')) ?>"></label>
                            <label class="plate-ink is-black" title="<?= h(t('schwarz')) ?>"><input type="radio" name="plate-gutter-color" value="#000000" aria-label="<?= h(t('schwarz')) ?>"></label>
                        </span>
                    </fieldset>
                    <?php /* ROUND CORNERS (01.01.2027; plateparts.js, cornerIn): the radius as
                         a slider in the heading's line, 0 is square. What happens at
                         the paper's edge is asked only where there is something to
                         round. */ ?>
                    <div class="field question plate-inline">
                        <p class="plate-question" data-tip="<?= h(t('Gilt für Fotos, Einsatzbilder und Texte mit Hintergrund oder Rahmen. Wo zwei davon aneinanderliegen, bleiben die Ecken eckig.')) ?>"><?= h(t('Runde Ecken')) ?></p>
                        <div class="plate-slider">
                            <input type="range" id="plate-corner" min="0" max="<?= PLATE_CORNER_MAX ?>" step="0.5" value="0" aria-label="<?= h(t('Runde Ecken, in Millimetern')) ?>">
                            <output id="plate-corner-shown"></output>
                        </div>
                    </div>
                    <fieldset class="field question plate-swatch-group plate-radio-line" id="plate-corner-edge" hidden>
                        <legend class="plate-question"><?= h(t('Am Blattrand')) ?></legend>
                        <span class="plate-choices">
                            <label class="plate-ink plate-word"><input type="radio" name="plate-corner-edge" value="round"><?= h(t('rund')) ?></label>
                            <label class="plate-ink plate-word"><input type="radio" name="plate-corner-edge" value="square"><?= h(t('eckig')) ?></label>
                            <label class="plate-ink plate-word" data-tip="<?= h(t('Um die ganze Tafel läuft dann eine Linie, so breit und in der Farbe wie die Linien zwischen den Fotos.')) ?>"><input type="radio" name="plate-corner-edge" value="margin"><?= h(t('mit Rand')) ?></label>
                        </span>
                    </fieldset>
                    <div class="field question plate-inline">
                        <p class="plate-question"><?= h(t('Schriftgröße der Beschriftungen')) ?></p>
                        <div class="plate-stepper">
                            <button type="button" class="button subtle small" id="plate-note-smaller" title="<?= h(t('Kleiner')) ?>">A−</button>
                            <output id="plate-note-size"></output>
                            <button type="button" class="button subtle small" id="plate-note-bigger" title="<?= h(t('Größer')) ?>">A+</button>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
        <?php /* SCHLIESSEN AT THE FOOT, ON THE RIGHT, ON THE PHONE (29.11.2026:
             „mach mir bei der Tafelansicht unten einen Schließen-Button,
             unten rechts eine Fußzeile mit Schließen … Handybedienung,
             immer rechte Hand, Daumen nah"). Over the map the phone had no
             way out of the plate at all — the cross in the head is the
             desk's (app.css hides it on the phone, as everywhere). The desk
             keeps its cross and has no footer (30.10.2026, above); in the
             Fundbrowser's tab the plate stands in the page and the tabs lead
             out, so the footer is the modal window's alone (plates.css). */ ?>
        <div class="dialog-footer plate-phone-foot">
            <button type="button" class="button subtle small" id="plate-close-foot"><?= h(t('Schließen')) ?></button>
        </div>
    </dialog>
    <?php
}
