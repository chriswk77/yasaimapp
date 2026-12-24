<?php
/**
 * How the help is made (24.12.2026) — the outline, the headings, the
 * pictures and the few shapes its text is written in. pages/help.php is the
 * page, includes/help/*.php are the chapters.
 *
 * A CHAPTER IS TEXT AND NOTHING ELSE. It says help_section('setzen'), then
 * help_p(t('…')), help_list([t('…'), …]), help_shot('setzen', …). No tag
 * stands in a sentence: the German sentence is the key of the catalog
 * (includes/i18n.php), and whoever translates it should have words in front
 * of them. What a sentence needs besides words it writes like this:
 *
 *   **Punkt setzen**   bold — the label of a button, the name of a thing
 *   {Esc}              a key on the keyboard
 *   `Funde 2026.csv`   a file's name, something to type
 *   [[setzen]]         a link to that section, showing its number: „1.4"
 *   [[setzen|so]]      the same with words of its own
 *
 * A LINK TO A SECTION THAT DOES NOT EXIST STOPS THE PAGE, like a heading
 * that is not in the outline: numbers written out by hand drifted before,
 * and nobody but a reader noticed. tests/help.php renders the whole help and
 * finds it first.
 *
 * EVERY JUMP GETS ITS WAY BACK BY ITSELF (decided 16.09.2026: „jeder
 * Sprungpunkt … braucht einen Link, um wieder zurückzukommen"). The page is
 * written into a buffer, every [[link]] is noted, and at the end each
 * section gets a quiet line under its heading naming the sections that
 * speak of it. Written by hand, that line was missing at half of them.
 */

declare(strict_types=1);

require_once __DIR__ . '/icons.php';

/**
 * The outline: [id, title, level] in reading order. ONE LIST, TWO READERS —
 * the contents column and the headings; a section moved here is renumbered
 * everywhere at once.
 *
 * THE ORDER IS THE HEADER'S (decided 24.12.2026: „so wie wir es eben auch in
 * der Kopfzeile angezeigt bekommen"): the map, the Fundbrowser, the
 * administration; what a module adds follows as a chapter of its own, so the
 * core's numbers are the same in every installation.
 *
 * THE IDS ARE ADDRESSES (help.php#setzen) and stay German like the words
 * they stand for; the map links to `listenadministrator`.
 */
function help_outline(?array $user = null): array
{
    $outline = [
        ['karte',            t('Die Karte'), 1],
        ['kopfzeile',        t('Die Kopfzeile'), 2],
        ['suche',            t('Einen Ort oder eine Koordinate suchen'), 3],
        ['uhr',              t('Uhr, Eieruhr und Wecker'), 3],
        ['chat',             t('Der Chat'), 3],
        ['zoomen',           t('Zoomen, Verschieben, Drehen'), 2],
        ['gps',              t('Der Standort'), 2],
        ['setzen',           t('Punkt setzen'), 2],
        ['tour',             t('Tour und Listen beim Setzen'), 3],
        ['flaeche',          t('Eine Fläche umranden'), 3],
        ['marker',           t('Marker und Namensschild'), 2],
        ['layer',            t('Die Kartenlayer'), 2],
        ['ebenen-karte',     t('Ebenen über der Grundkarte'), 3],
        ['wetter',           t('Regen und Wuchschance'), 3],
        ['wege',             t('Wegstrecken'), 3],
        ['leiste',           t('Die Seitenleiste'), 2],
        ['listen',           t('Listen und Mappen'), 3],
        ['liste-bearbeiten', t('Das Fenster „Liste bearbeiten“'), 3],
        ['teilen',           t('Eine Liste teilen'), 3],
        ['autolisten',       t('Autolisten'), 3],
        ['geteilt',          t('Was andere mit dir teilen'), 3],
        ['gemeinsame-listen', t('Gemeinsame Listen'), 3],
        ['exkursionen-leiste', t('Exkursionen in der Seitenleiste'), 3],
        ['punkte',           t('Der Reiter „Punkte“'), 3],
        ['filter',           t('Der Filter'), 3],
        ['fenster',          t('Das Punktfenster am Handy'), 2],
        ['aufsammlung',      t('Aufsammlungen'), 2],
        ['ohne-empfang',     t('Ohne Empfang'), 2],

        ['fundbrowser',      t('Der Fundbrowser'), 1],
        ['kacheln',          t('Funde suchen und durchblättern'), 2],
        ['fund',             t('Ein geöffneter Fund'), 2],
        ['angaben',          t('Die Angaben zum Fund'), 2],
        ['art',              t('Das Feld „Art“'), 3],
        ['fundfelder',       t('Die Fundfelder'), 3],
        ['nummer-zeit-ort',  t('Fundnummer, Fundzeit, Koordinaten'), 3],
        ['fotos',            t('Fotos'), 2],
        ['motivnamen',       t('Motivnamen und Reihenfolge'), 3],
        ['dateien',          t('Dateien und Sequenzen'), 2],
        ['fundpunkt',        t('Der Fundpunkt'), 2],
        ['fotofenster',      t('Das Fotofenster'), 2],
        ['massstab',         t('Der Maßstab'), 3],
        ['messwerkzeuge',    t('Messen und Zählen'), 3],
        ['statistik',        t('Die Statistik'), 3],
        ['bearbeiten',       t('Ein Foto bearbeiten'), 3],
        ['masken',           t('Masken'), 3],
        ['ausbessern',       t('Ausbessern und Entfernen'), 3],
        ['zuschneiden',      t('Zuschneiden und Erweitern'), 3],
        ['bildebenen',       t('Mehrere Bilder übereinander'), 3],
        ['bearbeitungen',    t('Mehrere Bearbeitungen'), 3],
        ['exportieren',      t('Ein Foto exportieren'), 3],
        ['tafeln',           t('Tafeln'), 2],
        ['mikroskop',        t('Mikroskopieren'), 2],
        ['bestimmung',       t('Bestimmung'), 2],
        ['mitbesitz',        t('Ein Fund mit mehreren Besitzern'), 2],
        ['loeschen',         t('Einen Fund löschen'), 2],

        ['verwaltung',       t('Die Verwaltung'), 1],
        ['einstellungen',    t('Einstellungen'), 2],
        ['konto',            t('Konto'), 3],
        ['oberflaeche',      t('Oberfläche'), 3],
        ['arten',            t('Arten'), 3],
        ['fundnummer',       t('Fundnummer'), 3],
        ['messen',           t('Fotos'), 3],
        ['dgfm',             t('DGfM-Kartierung'), 3],
        ['geraete',          t('Geräte'), 3],
        ['kontakte',         t('Kontakte'), 2],
        ['freunde',          t('Freunde'), 3],
        ['gruppen',          t('Arbeitsgruppen'), 3],
        ['offline',          t('Offline'), 2],
        ['gebiete',          t('Offline-Gebiete'), 3],
        ['daten',            t('Offline-Daten'), 3],
        ['gemeinsam',        t('Gemeinsam'), 2],
        ['freigaben',        t('Geteilt'), 3],
        ['direkt',           t('Direkt geteilt'), 3],
        ['exkursionen',      t('Exkursionen'), 3],
        ['organisieren',     t('Organisieren'), 2],
        ['auswahl',          t('Mehrere Funde auf einmal ändern'), 3],
        ['export',           t('Export und Fundbericht'), 3],
        ['cloud',            t('Cloud'), 2],
        ['sicherung',        t('Datensicherung'), 3],
        ['bildarchive',      t('Bildarchive'), 2],
        ['import',           t('Import'), 2],
        ['papierkorb',       t('Papierkorb'), 2],
    ];
    // A module's chapter (hook 'help', includes/modules.php).
    foreach (array_filter(module_each('help', $user)) as $chapter) {
        array_push($outline, ...$chapter['outline']);
    }
    return $outline;
}

/** What the page being written knows: numbers, titles, open sections, links. */
function &help_state(): array
{
    static $state = null;
    if ($state === null) {
        $state = ['numbers' => [], 'titles' => [], 'levels' => [], 'open' => [], 'links' => [], 'written' => [], 'marks' => null];
    }
    return $state;
}

/** Take an outline up: id => number („1.4.2"), title, level. */
function help_begin(array $outline): void
{
    $s = &help_state();
    $s = ['numbers' => [], 'titles' => [], 'levels' => [], 'open' => [], 'links' => [], 'written' => [], 'marks' => null];
    $counter = [0, 0, 0, 0, 0];
    foreach ($outline as [$id, $title, $level]) {
        $counter[$level - 1]++;
        for ($k = $level; $k < 5; $k++) {
            $counter[$k] = 0;
        }
        if (isset($s['numbers'][$id])) {
            throw new LogicException('help section twice in the outline: ' . $id);
        }
        $s['numbers'][$id] = implode('.', array_slice($counter, 0, $level));
        $s['titles'][$id] = $title;
        $s['levels'][$id] = $level;
    }
}

/** A sentence with its signs (**bold**, {key}, `file`, [[section]]) as HTML. */
function help_text(string $text): string
{
    $s = &help_state();
    $out = h($text);
    $out = (string) preg_replace_callback('/`([^`]+)`/u',
        static fn($m) => '<code>' . strtr($m[1], ['{' => '&#123;', '}' => '&#125;', '*' => '&#42;', '[' => '&#91;']) . '</code>', $out);
    $out = (string) preg_replace_callback('/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/u', static function ($m) use (&$s) {
        $id = $m[1];
        if ($id !== 'mantra' && $id !== 'app-browser') {
            if (!isset($s['numbers'][$id])) {
                throw new LogicException('the help links to a section it does not have: ' . $id);
            }
            $from = array_key_last($s['written']);
            if ($from !== null) {
                $s['links'][$from][$id] = true;
            }
        }
        return '<a href="#' . $id . '">' . ($m[2] ?? h($s['numbers'][$id] ?? $id)) . '</a>';
    }, $out);
    $out = (string) preg_replace('/\{([^{}]+)\}/u', '<kbd>$1</kbd>', $out);
    return (string) preg_replace('/\*\*(.+?)\*\*/su', '<strong>$1</strong>', $out);
}

/**
 * A heading and the section around it. NESTED, so the text steps in under its
 * heading (decided 15.09.2026: „so dass wir wirklich einen hierarchischen
 * Aufbau haben"): each call closes every open section of the same or a deeper
 * level and opens its own; help_end() closes what is left.
 */
function help_section(string $id): void
{
    $s = &help_state();
    if (!isset($s['numbers'][$id])) {
        throw new LogicException('help section not in the outline: ' . $id);
    }
    $level = $s['levels'][$id];
    while ($s['open'] !== [] && end($s['open']) >= $level) {
        echo "</section>\n";
        array_pop($s['open']);
    }
    $s['open'][] = $level;
    $s['written'][$id] = true;
    $tag = 'h' . ($level + 1);
    printf('<section class="help-section help-level-%d">' . "\n", $level);
    printf('<%s id="%s"><span class="help-number">%s</span> %s</%s>' . "\n",
        $tag, h($id), h($s['numbers'][$id]), h($s['titles'][$id]), $tag);
    // The way back (help_ways_back) takes this comment's place.
    echo '<!--back:', $id, "-->\n";
}

function help_end(): void
{
    $s = &help_state();
    while ($s['open'] !== []) {
        echo "</section>\n";
        array_pop($s['open']);
    }
}

/**
 * Every section with the line that leads back to whoever spoke of it.
 *
 * NOT THE CHAPTER ABOVE IT: an overview names all its parts, and „siehe
 * auch 1" under every heading of chapter 1 says nothing. And not a section
 * this one already links to in its own text — that is the way back.
 */
function help_ways_back(string $page): string
{
    $s = &help_state();
    return (string) preg_replace_callback('/<!--back:([a-z0-9-]+)-->\n/', static function ($m) use (&$s) {
        $id = $m[1];
        $number = $s['numbers'][$id];
        $from = [];
        foreach ($s['links'] as $source => $targets) {
            $n = $s['numbers'][$source];
            if (isset($targets[$id]) && $source !== $id && !isset($s['links'][$id][$source])
                && !str_starts_with($number . '.', $n . '.') && !str_starts_with($n . '.', $number . '.')) {
                $from[] = '<a href="#' . $source . '">' . h($n . ' ' . $s['titles'][$source]) . '</a>';
            }
        }
        return $from === [] ? '' : '<p class="help-see">' . h(t('Siehe auch:')) . ' ' . implode(' · ', $from) . "</p>\n";
    }, $page);
}

/* --- What a chapter is written with --------------------------------------- */

function help_p(string ...$texts): void
{
    foreach ($texts as $text) {
        echo '<p>', help_text($text), "</p>\n";
    }
}

/** An aside: a limit, a source — quieter than the text it stands under. */
function help_hint(string $text): void
{
    echo '<p class="hint-text">', help_text($text), "</p>\n";
}

/** A small head inside a section, for a topic too small for a number. */
function help_point(string $title): void
{
    echo '<p class="help-point">', help_text($title), "</p>\n";
}

function help_list(array $items, bool $numbered = false): void
{
    $tag = $numbered ? 'ol' : 'ul';
    echo "<$tag class=\"help-list\">\n";
    foreach ($items as $item) {
        echo '<li>', help_text($item), "</li>\n";
    }
    echo "</$tag>\n";
}

/**
 * The numbered sentences under a picture, counting in the marks' red. An
 * entry with a picture or a list of its own is a function that writes it.
 * $prefix and $from are for a legend inside such an entry: '3.' and 4 count
 * on as 3.5, 3.6 (decided 18.09.2026: „dass man sieht, dass das dazugehört
 * und nicht wieder bei 1 beginnt").
 */
function help_legend(array $items, string $prefix = '', int $from = 0): void
{
    echo '<ol class="help-legend"', $prefix === '' && $from === 0 ? ''
        : ' style="--help-legend-prefix: \'' . h($prefix) . '\'; counter-reset: help ' . $from . '"', ">\n";
    foreach ($items as $item) {
        echo '<li>';
        if (is_string($item)) {
            echo help_text($item);
        } else {
            $item();
        }
        echo "</li>\n";
    }
    echo "</ol>\n";
}

/** Two or more columns; the first row is the head. */
function help_table(array $rows): void
{
    echo "<div class=\"help-table\"><table class=\"list no-stack\">\n<thead><tr>";
    foreach (array_shift($rows) as $cell) {
        echo '<th>', help_text($cell), '</th>';
    }
    echo "</tr></thead>\n<tbody>\n";
    foreach ($rows as $row) {
        echo '<tr>';
        foreach ($row as $cell) {
            echo '<td>', help_text($cell), '</td>';
        }
        echo "</tr>\n";
    }
    echo "</tbody></table></div>\n";
}

/**
 * A picture with its numbers.
 *
 * THE NUMBERS ARE NOT IN THE PICTURE. Burnt in, every reworded sentence
 * would need an image editor; as elements over it they can be translated,
 * stay sharp at every zoom and lead into their section when clicked
 * (decided 15.09.2026: „die Nummern anklickbar machen, dass wir gleich ins
 * Kapitel springen können").
 *
 * THE PICTURES AND THE PLACES OF THE NUMBERS come from admin/help_shots.mjs,
 * in one go: it takes the picture, asks the page where the button is, and
 * writes both — assets/help/<name>.webp and a line in assets/help/marks.json.
 * Nobody measures per cent by hand, and a button that moved takes its number
 * along at the next run. admin/help_views.mjs says what is on which picture.
 *
 * A PICTURE THAT IS NOT THERE PRINTS NOTHING: the text stands on its own.
 *
 * @param string $name  the view's name, without an ending
 * @param string $alt   what the picture shows, for whoever cannot see it
 * @param array  $links [number => section id] — which number leads where
 */
function help_shot(string $name, string $alt, array $links = []): void
{
    $s = &help_state();
    $folder = PROJECT_PATH . '/assets/help/';
    $s['marks'] ??= json_decode((string) @file_get_contents($folder . 'marks.json'), true) ?: [];
    $picture = $s['marks'][$name] ?? null;
    if ($picture === null || !is_file($folder . $name . '.webp')) {
        return;
    }
    printf('<figure class="help-shot"><img src="%s" width="%d" height="%d" alt="%s" loading="lazy">',
        h(asset_url('assets/help/' . $name . '.webp')), $picture['width'], $picture['height'], h($alt));
    foreach ($picture['marks'] as $number => [$x, $y]) {
        $to = $links[$number] ?? null;
        $place = sprintf('style="--x: %s%%; --y: %s%%"', (float) $x, (float) $y);
        if ($to === null) {
            printf('<span class="help-mark" %s aria-hidden="true">%s</span>', $place, h((string) $number));
        } else {
            $title = t('Zu Abschnitt %s', ($s['numbers'][$to] ?? $to) . ' ' . ($s['titles'][$to] ?? ''));
            printf('<a class="help-mark" href="#%s" %s title="%s" aria-label="%s">%s</a>',
                h($to), $place, h($title), h($title), h((string) $number));
        }
    }
    echo "</figure>\n";
}

/** Several pictures side by side: [[name, alt, links?], …]; $phones = the screens of a phone. */
function help_shots(array $shots, bool $phones = false): void
{
    echo '<div class="help-shots', $phones ? ' help-shots-phones' : '', "\">\n";
    foreach ($shots as $shot) {
        help_shot(...$shot);
    }
    echo "</div>\n";
}

/** The contents column: the outline as nested lists. */
function help_contents(array $outline): void
{
    $s = &help_state();
    $depth = 0;
    foreach ($outline as [$id, $title, $level]) {
        while ($depth < $level) { echo '<ol>'; $depth++; }
        while ($depth > $level) { echo '</ol></li>'; $depth--; }
        printf('<li><a href="#%s"><span class="help-number">%s</span> %s</a>', h($id), h($s['numbers'][$id]), h($title));
    }
    while ($depth > 0) { echo '</li></ol>'; $depth--; }
}

/** The whole text of the help — every chapter, in the outline's order. */
function help_write(?array $user, array $outline): string
{
    help_begin($outline);
    ob_start();
    try {
        foreach (['start', 'map', 'finds', 'photos', 'administration'] as $chapter) {
            require __DIR__ . '/help/' . $chapter . '.php';
        }
        foreach (array_filter(module_each('help', $user)) as $chapter) {
            ($chapter['write'])();
        }
        help_end();
    } catch (Throwable $e) {
        ob_end_clean();
        throw $e;
    }
    return help_ways_back((string) ob_get_clean());
}
