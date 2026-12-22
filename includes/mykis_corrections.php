<?php
/**
 * The correction list — what changed at finds a coordinator already has
 * (decided 21.12.2026: „Wir sollten den Koordinatoren Korrekturen auch
 * mitsenden, vielleicht in einer eigenen Korrekturliste, und diese eben zu
 * den halbjährlichen Terminen gesammelt … Bei Sachen, die wir schon gesendet
 * haben und die korrigiert wurden, sagen wir das explizit dem
 * Landeskoordinator"). Migration 0218 keeps the row each find went with
 * (mykis_sent_ready); this file holds it against the find of today.
 *
 * WHAT COUNTS AS A CORRECTION: the name, the day, the place, the finder and
 * the determiner — what makes the record another record. Substrate,
 * vegetation, voucher and picture do not: a finder tends his finds all year,
 * and every added tree would be a line for the coordinator to work off by
 * hand. THE PLACE ONLY WHERE THE FIND FALLS INTO ANOTHER FIELD OF THE MAP
 * SHEET — a point nudged by ten metres is the same place to a mapper.
 *
 * AND WHAT IS TO BE STRUCK, as its own part of the same list: a find that
 * would not go out any more — deleted, no longer sure, moved to another
 * state. Told WITH ITS REASON, so that the coordinator decides knowing it
 * and does not have to ask.
 *
 * A LIST TO WORK OFF, NOT A SHEET TO IMPORT, hence its own columns, its own
 * file name and its own mail: MykIS would take an imported correction for a
 * second find. On the left the find as it was delivered, because that is how
 * it is found again — the coordinator's record carries no number of ours —,
 * on the right only what is different now.
 *
 * WHO IS SILENT STAYS SILENT: a finder who took the consent back, a species
 * they excluded since, an account that is gone. Those are wishes about what
 * leaves this server, and a correction leaves it too.
 *
 * ONCE A HALF-YEAR, with the cron job's delivery, never with the button
 * „Jetzt senden" (mykis_deliver): „gesammelt" is the point of it.
 */

declare(strict_types=1);

require_once __DIR__ . '/person_names.php';

/**
 * The five things a correction can be about: what the list calls it, the
 * field time that tells of a change (MYKIS_SENT_FIELDS), and the columns of
 * the sheet it lives in — those are rewritten in the kept row once the
 * coordinator has been told.
 */
const MYKIS_CORRECTION_FIELDS = [
    'name'       => ['Name', 'title', ['GATTUNG', 'ART']],
    'day'        => ['Funddatum', 'found_at', ['BASIS_datum1', 'datum2']],
    'place'      => ['Fundort', 'position', ['BASIS_ort', 'BASIS_ortslage', 'name_provinz', '    MTB', 'hoehe',
                     'geolgrad1', 'geolminute1', 'geolsekunde1', 'geobgrad1', 'geobminute1', 'geobsekunde1',
                     'Ungenauigkeit']],
    'finder'     => ['Finder', 'extra.Finder', ['sammler']],
    'determiner' => ['Bestimmer', 'extra.Bestimmer', ['bestimmer']],
];

/** The list's head: what to do and why, the find as delivered, what is new. */
const MYKIS_CORRECTION_COLUMNS = [
    'Bitte', 'Warum',
    'Geliefert am', 'Erfasser', 'Datum', 'MTB', 'Ort', 'Ortslage', 'Name', 'Finder', 'Bestimmer', 'Beleg-Nr.',
    'Name neu', 'Datum neu', 'MTB neu', 'Ort neu', 'Ortslage neu', 'Koordinaten neu', 'Höhe neu',
    'Finder neu', 'Bestimmer neu',
];

/** Stands where the old value is not known (sent_changed) — never today's value in its place. */
const MYKIS_CORRECTION_UNKNOWN = 'nicht festgehalten';

/** Stands on the right where a value was delivered and there is none any more. */
const MYKIS_CORRECTION_GONE = 'entfällt';

/**
 * Two spellings of the same person: „Schröder, Sebastian" and „Sebastian
 * Schroeder". THE INITIALS COUNT HERE, which person_name_tokens() leaves
 * out: „A. Meyer" and „B. Meyer" are two people.
 */
function mykis_same_person(string $a, string $b): bool
{
    $words = static function (string $name): array {
        preg_match_all('/(?<!\p{L})\p{L}(?!\p{L})/u', mb_strtolower($name), $initials);
        $words = array_merge(person_name_tokens($name), $initials[0]);
        sort($words);
        return $words;
    };
    return trim($a) === trim($b) || ($words($a) !== [] && $words($a) === $words($b));
}

/**
 * Whether two sheet references name different fields. „5815" and „5815,4"
 * do not contradict each other — the one only knows less —, and a reference
 * that is missing contradicts nothing.
 */
function mykis_other_field(string $a, string $b): bool
{
    return $a !== '' && $b !== '' && !str_starts_with($a, $b) && !str_starts_with($b, $a);
}

/** The coordinates of a sheet row in one readable cell, or '' without any. */
function mykis_correction_coordinates(array $row): string
{
    if (($row['geobgrad1'] ?? '') === '' || ($row['geolgrad1'] ?? '') === '') {
        return '';
    }
    return sprintf('%s°%s\'%s" N, %s°%s\'%s" O',
        $row['geobgrad1'], $row['geobminute1'] ?? '0', $row['geobsekunde1'] ?? '0',
        $row['geolgrad1'], $row['geolminute1'] ?? '0', $row['geolsekunde1'] ?? '0');
}

/** A coordinator's area by name — „Baden-Württemberg (Süd)". */
function mykis_area_name(array $coordinator): string
{
    return (MYKIS_STATES[$coordinator['region']] ?? (string) $coordinator['region'])
        . (($coordinator['part'] ?? null) ? ' (' . $coordinator['part'] . ')' : '');
}

/**
 * ONE DELIVERED FIND AGAINST THE FIND OF TODAY — null when the coordinator
 * has nothing to do.
 *
 * AT THE COARSER OF TWO STEPS: the one it was delivered at and the one its
 * finder has today. A finder who went from the quadrant to exact places has
 * corrected nothing; one who went the other way wants less told, and a
 * correction must not hand over what a delivery would withhold.
 *
 * WHERE THE OLD VALUE IS LOST (sent_changed, the deliveries of December 2026
 * from before 0218) the kept row already holds the new one. The list then
 * says THAT it changed and what it is now, and „nicht festgehalten" where
 * the old value would stand. ONE EXCEPTION: a person who is the account
 * itself today is not told — nearly always an empty field filled in with
 * one's own name, which is the very row that went.
 *
 * @param array $d            the booking: sent_row, sent_step, sent_changed,
 *                            coordinator_id, delivered_at, point_id
 * @param array|null $p       the find as mykis_points() gives it; null when
 *                            it lies in the trash or is gone
 * @param array $finder       the account that holds it
 * @param array[] $coordinators  mykis_coordinators()
 * @return array|null  'point_id', 'strike' (bool), 'cells' (by
 *         MYKIS_CORRECTION_COLUMNS), and for a change 'row', 'step',
 *         'changed' and 'coordinator_id' — the booking once it is told
 */
function mykis_correction(array $d, ?array $p, array $finder, array $coordinators): ?array
{
    $sent  = mykis_sent_unpack($d['sent_row'] ?? null);
    $there = array_column($coordinators, null, 'id')[(int) $d['coordinator_id']] ?? null;
    if ($sent === [] || $there === null) {
        return null;   // nothing kept to find the record by, or nobody to tell
    }
    $was    = static fn(string $column): string => $sent[$column] ?? '';
    $lost   = array_filter(explode(',', (string) ($d['sent_changed'] ?? '')));
    /* AN EMPTY BESTIMMER IS THE FINDER'S (mykis_row), so with the finder's
       old value the determiner's is lost too. */
    if (in_array('extra.Finder', $lost, true) && $was('bestimmer') === $was('sammler')) {
        $lost[] = 'extra.Bestimmer';
    }
    $holder = mykis_holder($finder);
    $rules  = mykis_rules_read($finder['mykis_rules'] ?? null);
    if (mykis_excluded($p ?? ['title' => $was('GATTUNG') . ' ' . $was('ART')], $rules)) {
        return null;
    }

    // The find of today at the step both allow — and what of it differs.
    $now = [];
    $step = (string) $d['sent_step'];
    $changed = [];   // what => whether the old value is lost
    if ($p !== null) {
        $step = mykis_coarsest([mykis_precision($step), mykis_step($p, $rules, mykis_precision($finder['mykis_precision'] ?? null))]);
        $title = trim((string) preg_replace('/\s+/u', ' ', (string) ($p['title'] ?? '')));
        // mykis_row() needs a name; a find that has none any more is struck below.
        $now = array_combine(MYKIS_COLUMNS, mykis_row((mykis_name($title) === null ? ['title' => 'Species nulla'] : []) + $p, $holder, $step));
        $extra = (array) ($p['extra'] ?? []);
        $empty = static fn(string $field): bool => trim((string) ($extra[$field] ?? '')) === '';

        if (trim($was('GATTUNG') . ' ' . $was('ART')) !== $title) {
            $changed['name'] = false;
        }
        if ($was('BASIS_datum1') !== $now['BASIS_datum1']) {
            $changed['day'] = false;
        }
        // The delivered reference cut to the step, so both speak of the same size.
        [$sheet, $digits] = explode(',', $was('    MTB')) + [1 => ''];
        if (mykis_other_field(mykis_mtb($sheet, $digits, MYKIS_PRECISIONS[$step]['digits']), $now['    MTB'])) {
            $changed['place'] = false;
        }
        /* A NAME THAT IS ONLY THE ACCOUNT'S is no statement about who found
           it. With an empty field the sheet names the holder, and the holder
           can change without the finder doing so: a new surname, a find
           handed over to its co-owner. So such a value counts only while the
           account is the one that delivered it. */
        $sameHolder = mykis_same_person($was('erfasser'), $holder);
        foreach (['finder' => $empty('Finder'), 'determiner' => $empty('Bestimmer') && $empty('Finder')] as $who => $onlyHolder) {
            $column = MYKIS_CORRECTION_FIELDS[$who][2][0];
            if (!mykis_same_person($was($column), $now[$column]) && ($sameHolder || !$onlyHolder)) {
                $changed[$who] = false;
            }
        }
        $self = person_name_tokens($holder);
        foreach (MYKIS_CORRECTION_FIELDS as $what => [, $time, $columns]) {
            if (!in_array($time, $lost, true)) {
                continue;
            }
            unset($changed[$what]);
            if (!in_array($what, ['finder', 'determiner'], true) || !person_names_self($now[$columns[0]], $self)) {
                $changed[$what] = true;
            }
        }
    }
    // What was delivered, for finding the record again — a lost value says so.
    $old = static fn(string $time, string $value): string =>
        in_array($time, $lost, true) ? MYKIS_CORRECTION_UNKNOWN : $value;
    $cells = [
        'Geliefert am' => date('d.m.Y', (int) strtotime((string) $d['delivered_at'])),
        'Erfasser'     => $was('erfasser'),
        'Datum'        => $old('found_at', $was('BASIS_datum1')),
        'MTB'          => $old('position', $was('    MTB')),
        'Ort'          => $old('position', $was('BASIS_ort')),
        'Ortslage'     => $old('position', $was('BASIS_ortslage')),
        'Name'         => $old('title', trim($was('GATTUNG') . ' ' . $was('ART'))),
        'Finder'       => $old('extra.Finder', $was('sammler')),
        'Bestimmer'    => $old('extra.Bestimmer', $was('bestimmer')),
        'Beleg-Nr.'    => $old('extra.Beleg-Nr.', $was('beleg_nr')),
    ];

    $why = mykis_strike_reason($p, $changed, $there, $finder, $coordinators);
    if ($why === null) {
        return null;
    }
    if ($why !== '') {
        return ['point_id' => (int) $d['point_id'], 'strike' => true, 'cells' => ['Bitte' => 'streichen', 'Warum' => $why] + $cells];
    }
    if ($changed === []) {
        return null;
    }

    // The right side: only what differs — an empty cell means „stays".
    $new = static fn(string $what, string $before, string $after): string => match (true) {
        !isset($changed[$what])                    => '',
        $after === ''                              => $before === '' ? '' : MYKIS_CORRECTION_GONE,
        $changed[$what] || $after !== $before      => $after,
        default                                    => '',
    };
    $cells += [
        'Name neu'        => $new('name', trim($was('GATTUNG') . ' ' . $was('ART')), trim($now['GATTUNG'] . ' ' . $now['ART'])),
        'Datum neu'       => $new('day', $was('BASIS_datum1'), $now['BASIS_datum1']),
        'MTB neu'         => $new('place', $was('    MTB'), $now['    MTB']),
        'Ort neu'         => $new('place', $was('BASIS_ort'), $now['BASIS_ort']),
        'Ortslage neu'    => $new('place', $was('BASIS_ortslage'), $now['BASIS_ortslage']),
        'Koordinaten neu' => $new('place', mykis_correction_coordinates($sent), mykis_correction_coordinates($now)),
        'Höhe neu'        => $new('place', $was('hoehe'), $now['hoehe']),
        'Finder neu'      => $new('finder', $was('sammler'), $now['sammler']),
        'Bestimmer neu'   => $new('determiner', $was('bestimmer'), $now['bestimmer']),
    ];
    $told = array_intersect_key(MYKIS_CORRECTION_FIELDS, $changed);
    $why  = implode(', ', array_column($told, 0)) . ' geändert'
          . (in_array(true, $changed, true) ? '. Der alte Wert ist nicht festgehalten, bitte mit Ihrem Eintrag vergleichen' : '');

    /* THE BOOKING HOLDS WHAT THE COORDINATOR HAS NOW: the told columns
       anew, everything else as it was delivered — nobody said that the
       substrate changed, so the kept row must not claim it. */
    $kept = $sent;
    foreach ($told as [, , $columns]) {
        foreach ($columns as $column) {
            $kept[$column] = $now[$column];
        }
    }
    $here = mykis_coordinator_for($coordinators, $p) ?? $there;
    return [
        'point_id'       => (int) $d['point_id'],
        'strike'         => false,
        'cells'          => ['Bitte' => 'ändern', 'Warum' => $why] + $cells,
        'row'            => mykis_sent_pack(array_map(static fn(string $column): string => $kept[$column] ?? '', MYKIS_COLUMNS)),
        'step'           => isset($changed['place']) ? $step : (string) $d['sent_step'],
        // Whatever of the five was lost is known again from here on.
        'changed'        => implode(',', array_diff($lost, array_column(MYKIS_CORRECTION_FIELDS, 1))),
        'coordinator_id' => isset($changed['place']) ? (int) $here['id'] : (int) $d['coordinator_id'],
    ];
}

/**
 * Why a delivered find is to be struck — or '' when it is not, or null when
 * nothing at all is to be said about it.
 *
 * NOT mykis_eligible() TURNED ROUND. That one asks what may be sent and has
 * a dozen reasons to say no; striking somebody's record takes more than one
 * of them failing. A find whose link to the reference list got lost but
 * whose name stands as delivered is still that find, and so is one whose
 * sheet is being looked up again.
 */
function mykis_strike_reason(?array $p, array $changed, array $there, array $finder, array $coordinators): ?string
{
    if ($p === null) {
        return 'Der Finder hat den Fund gelöscht';
    }
    $title     = trim((string) ($p['title'] ?? ''));
    $certainty = trim((string) (((array) ($p['extra'] ?? []))['Bestimmungssicherheit'] ?? ''));
    $self      = mykis_self($finder);
    if ($self !== null && !mykis_whose_goes($p, $self)) {
        /* SOMEBODY ELSE'S FIND NOW, and the account does not report those
           (0133). Struck when it turned into one — the name stays out of it,
           nobody ticked that it may go. When only the tick was taken out
           since, the record is as right as it was, and nothing is said. */
        return isset($changed['finder']) ? 'Den Fund hat jemand anderes gemacht' : null;
    }
    if (!empty($p['is_collection'])) {
        return 'Das ist eine Aufsammlung, kein einzelner Fund';
    }
    if (!in_array(strtoupper(trim((string) ($p['country'] ?? ''))), ['', 'DE'], true)) {
        return 'Der Fundort liegt nicht in Deutschland';
    }
    /* IN ANOTHER COORDINATOR'S AREA: struck here, and with its booking gone
       it goes to the other one as a new find. Only where the state or the
       field changed — a line redrawn between two coordinators moves no find. */
    $here = mykis_coordinator_for($coordinators, $p);
    if ($here !== null && strcasecmp((string) $here['email'], (string) $there['email']) !== 0
        && ($here['region'] !== $there['region'] || isset($changed['place']))) {
        return 'Der Fundort liegt in ' . mykis_area_name($here);
    }
    if (mykis_name($title) === null) {
        return 'Der Fund hat keinen Artnamen mehr';
    }
    if (!in_array($certainty, MYKIS_CERTAIN, true) && ($certainty !== '' || mykis_hedged($title))) {
        return 'Die Bestimmung ist nicht mehr sicher' . (isset($changed['name']) ? ', jetzt „' . $title . '“' : '');
    }
    if (isset($changed['name']) && !mykis_taxref($p['extra_species'] ?? null)) {
        return 'Der Name ist jetzt „' . $title . '“ und steht nicht in der Referenzliste der DGfM';
    }
    if (preg_match('/^\d{4}-\d{2}-\d{2}/', (string) ($p['found_at'] ?? '')) !== 1) {
        return 'Das Funddatum ist nicht mehr bekannt';
    }
    return '';
}

/**
 * All corrections that wait — per coordinator address, per finder, only for
 * finders who still agree and coordinators who do.
 *
 * ASKED OF THE BOOKKEEPING FIRST, so that the finds are read only where
 * there can be something: touched since the delivery, in the trash, gone,
 * or with a lost value. THE HOUR BEFORE THE DELIVERY COUNTS AS AFTER IT —
 * the run reads the finds, sends and books, and an edit in between is older
 * than the booking and still not in the sheet.
 *
 * A FIND GONE FOR GOOD has no holder to ask any more. Its kept row names
 * the account that delivered it; where exactly one finder who agrees bears
 * that name, it is theirs. A deleted account's finds match nobody, and
 * nothing more is said about them.
 *
 * @param string|null $before  only finds delivered before it — the ones
 *        that went in the very same half-year's run are no corrections yet
 * @return array<string, array>  by address in lower case: 'email',
 *         'coordinators' (the rows concerned), 'finders' => [['finder' =>
 *         row, 'items' => [mykis_correction(), …]], …] in the order of names
 */
function mykis_corrections(PDO $pdo, ?string $before = null): array
{
    if (!mykis_sent_ready($pdo)) {
        return [];
    }
    $stmt = $pdo->prepare(
        "SELECT d.point_id, d.coordinator_id, d.delivered_at, d.sent_row, d.sent_step, d.sent_changed,
                p.user_id, p.deleted_at
           FROM map_mykis_deliveries d LEFT JOIN map_points p ON p.id = d.point_id
          WHERE d.sent_row IS NOT NULL AND (? IS NULL OR d.delivered_at < ?)
            AND (p.id IS NULL OR p.deleted_at IS NOT NULL OR d.sent_changed <> ''
                 OR p.updated_at > d.delivered_at - INTERVAL 1 HOUR)
          ORDER BY d.point_id");
    $stmt->execute([$before, $before]);
    $open = $stmt->fetchAll();
    if ($open === []) {
        return [];
    }
    $finders = array_column(mykis_finders($pdo), null, 'id');
    $byName = [];
    foreach ($finders as $id => $finder) {
        $byName[mykis_holder($finder)][] = $id;
    }
    $perFinder = [];
    foreach ($open as $d) {
        $id = $d['user_id'] !== null ? (int) $d['user_id'] : 0;
        if ($id === 0) {
            $names = $byName[mykis_sent_unpack($d['sent_row'])['erfasser'] ?? ''] ?? [];
            $id = count($names) === 1 ? (int) $names[0] : 0;
        }
        if (isset($finders[$id])) {
            $perFinder[$id][] = $d;
        }
    }

    $coordinators = mykis_coordinators($pdo);
    $byId = array_column($coordinators, null, 'id');
    $all = [];
    foreach ($perFinder as $id => $deliveries) {
        $points = array_column(mykis_points($pdo, $id), null, 'id');
        foreach ($deliveries as $d) {
            $there = $byId[(int) $d['coordinator_id']] ?? null;
            if ($there === null || $there['consented_at'] === null) {
                continue;
            }
            $gone = $d['user_id'] === null || $d['deleted_at'] !== null;
            $p = $points[(int) $d['point_id']] ?? null;
            if (!$gone && $p === null) {
                continue;   // thrown away in the moment between the two questions
            }
            $item = mykis_correction($d, $gone ? null : $p, $finders[$id], $coordinators);
            if ($item === null) {
                continue;
            }
            $key = strtolower((string) $there['email']);
            $all[$key]['email'] = (string) $there['email'];
            $all[$key]['coordinators'][(int) $there['id']] = $there;
            $all[$key]['finders'][$id]['finder'] = $finders[$id];
            $all[$key]['finders'][$id]['items'][] = $item;
        }
    }
    foreach ($all as &$address) {
        $address['coordinators'] = array_values($address['coordinators']);
        $address['finders'] = array_values($address['finders']);
        usort($address['finders'], static fn(array $a, array $b): int =>
            strcmp(mb_strtolower(mykis_holder($a['finder'])), mb_strtolower(mykis_holder($b['finder']))));
    }
    unset($address);
    return $all;
}

/** How many finds are to be changed and how many struck. @return array{change: int, strike: int} */
function mykis_corrections_count(array $finders): array
{
    $strike = 0;
    $all = 0;
    foreach ($finders as $entry) {
        $all += count($entry['items']);
        $strike += count(array_filter($entry['items'], static fn(array $i): bool => $i['strike']));
    }
    return ['change' => $all - $strike, 'strike' => $strike];
}

/** The list as a file: all that is to be changed first, then all that is to be struck, each by finder. */
function mykis_corrections_csv(array $finders): string
{
    $rows = [];
    foreach ([false, true] as $strike) {
        foreach ($finders as $entry) {
            foreach ($entry['items'] as $item) {
                if ($item['strike'] === $strike) {
                    $rows[] = array_map(static fn(string $column): string => (string) ($item['cells'][$column] ?? ''),
                        MYKIS_CORRECTION_COLUMNS);
                }
            }
        }
    }
    return mykis_csv($rows, MYKIS_CORRECTION_COLUMNS);
}

/**
 * The mail around the list — German always, like the delivery's own
 * (mykis_coordinator_mail), and as plain: what this is, what to do with it,
 * who changed something, whom to ask.
 *
 * @param array[] $coordinators  the rows this list is for, sharing an address
 * @param array[] $finders       mykis_corrections() of that address
 */
function mykis_corrections_mail(array $coordinators, array $finders, string $file, ?array $operator): array
{
    $names  = implode(' und ', array_unique(array_map(static fn(array $c): string => (string) $c['name'], $coordinators)));
    $states = implode(', ', array_unique(array_map('mykis_area_name', $coordinators)));
    $finds  = static fn(int $n): string => $n === 1 ? 'ein Fund' : number_format($n, 0, ',', '.') . ' Funde';
    $both   = static fn(array $n): string => implode(', ', array_filter([
        $n['change'] > 0 ? $finds($n['change']) . ' zu ändern' : '',
        $n['strike'] > 0 ? $finds($n['strike']) . ' zu streichen' : '',
    ]));
    $count = mykis_corrections_count($finders);
    $total = $count['change'] + $count['strike'];
    $done  = implode(' oder ', array_filter([$count['change'] > 0 ? 'berichtigt' : '', $count['strike'] > 0 ? 'zurückgezogen' : '']));
    $list  = '';
    foreach ($finders as $entry) {
        $list .= '  ' . mykis_holder($entry['finder']) . ' <' . $entry['finder']['email'] . '> — '
            . $both(mykis_corrections_count([$entry])) . "\n";
    }
    $who  = trim((string) ($operator['first_name'] ?? '') . ' ' . (string) ($operator['last_name'] ?? ''));
    $at   = trim((string) ($operator['email'] ?? ''));
    $whom = $who === '' ? $at : ($at === '' ? $who : "$who ($at)");

    return [
        'subject' => 'Korrekturen zu gelieferten Pilzfunden — ' . $states . ' (' . $finds($total) . ')',
        'body'    => "Guten Tag $names,\n\n"
            . "Sie haben von YASAIMAPP schon Pilzfunde aus Ihrem Zuständigkeitsgebiet ($states) bekommen. "
            . ($total === 1 ? 'Einer davon wurde' : 'Einige davon wurden') . " danach $done. "
            . "Was sich geändert hat, steht in der Tabelle im Anhang ($file).\n\n"
            . $list . "\n"
            . "Bitte lesen Sie die Tabelle nicht in MykIS ein. Sie ist eine Liste zum Nacharbeiten, ein Fund je Zeile:\n\n"
            . "  - Ganz vorn steht, ob der Fund zu ändern oder zu streichen ist, und warum.\n"
            . "  - Danach steht der Fund so, wie Sie ihn bekommen haben. Damit finden Sie ihn wieder.\n"
            . "  - In den Spalten mit „neu“ steht, was jetzt gilt. Ist eine davon leer, bleibt der Wert, wie er war.\n\n"
            . "Gemeldet werden nur Änderungen an Name, Funddatum, Fundort, Finder und Bestimmer. "
            . "Der Fundort steht nur dabei, wenn der Fund jetzt in einem anderen Feld des Messtischblatts liegt.\n\n"
            . "Fragen zu einem Fund richten Sie bitte direkt an den Finder, unter der Adresse oben. "
            . ($whom !== '' ? "Eine Antwort auf diese Mail geht an $whom, zuständig für den Versand.\n\n" : "\n\n")
            . "Viele Grüße\nYASAIMAPP\n",
    ];
}
