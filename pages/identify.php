<?php
/**
 * THE FIND'S „BESTIMMUNG", AS EVERY ACCOUNT HAS IT — the Internet-Links to
 * the name of a find and the finds of that species with a picture.
 *
 * (24.11.2026: the button at the find „ist ja viel mehr Bestimmung … bei
 * denen, die das Modul nicht freigegeben haben, eben nur die Links"; and
 * „diese beiden Sachen, Links und die Funde, könnten wir quasi immer
 * anzeigen".) Neither holds anything that is not the installation's own:
 * the links are written from the name (includes/web_links.php), the finds
 * are the Fundbrowser's stock (includes/species_finds.php). Where a module
 * offers a key tool for the account (includes/modules.php, key_tool), ITS
 * page is opened instead of this one and shows the same two beside its own
 * content — so this page reads the same parameters as that contract:
 *
 *   find   the find one comes from — its tile is marked among the finds,
 *          and outside a frame it is where „Zurück zum Fund" leads
 *   name   the species as it stands in the find's field
 *   embed  1 = inside another page's frame: no header bar, no way back
 *          (the find's own bar stands above the frame)
 *
 * resume, user, way and look belong to a key tool and are passed over:
 * nothing here is ever written to a find.
 *
 * AND ONE OF ITS OWN: ask, the name typed into the search field below. A
 * find nobody has named yet had only a sentence here („Trag bei ‚Art' einen
 * Namen ein") — but at a friend's find one may not write one, and whoever
 * does not know the fungus wants to look at what it COULD be before writing
 * anything (23.12.2026). So where the find names no species, a field asks
 * for one, and the links and the finds come for what is typed — the find
 * keeps its name, or none. Beside a find that names its species there is no
 * field: its own is what one came for.
 *
 * NOTHING HERE TALKS TO A FOREIGN SERVER: a link is an address that opens
 * in a tab of its own when one clicks it (assets/js/weblinks.js) — no
 * preview, no icon of the site is fetched before.
 */

declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/page.php';
require_once __DIR__ . '/../includes/species_finds.php';
require_once __DIR__ . '/../includes/figure_window.php';

$me = login_required();

$embed = ($_GET['embed'] ?? '') === '1';
$find  = max(0, (int) ($_GET['find'] ?? 0));
$own   = mb_substr(trim((string) ($_GET['name'] ?? '')), 0, 190);
$typed = mb_substr(trim((string) ($_GET['ask'] ?? '')), 0, 190);
// Typed small, as one does: „boletus edulis" is asked for as „Boletus edulis".
$title = $typed !== '' ? mb_strtoupper(mb_substr($typed, 0, 1)) . mb_substr($typed, 1) : $own;

/* THE CODE GOES LIVE BEFORE THE MIGRATIONS: without the taxonomy tables the
   name is taken as it stands, and the links that need no number still come. */
$lists   = table_exists($pdo, 'map_tax_gbif') && table_exists($pdo, 'map_tax_dgfm');
$asked   = species_asked($title);
$unknown = $lists && $asked['name'] !== '' && !$asked['species'] && !species_genus_known($pdo, $asked['name']);
/* WHAT IS TYPED IS NOT YET A NAME: „Steinpilz" or „Boletus edu" and Enter, no
   suggestion picked. The suggestions know both, so „die Listen kennen das
   nicht" would be wrong, and links to „Boletus edu" would lead nowhere. The
   species that is called exactly so, in either language, or the only one the
   text finds, is taken; where several stay they stand there to choose from.
   A name the lists know as it is typed is left alone, a genus too. */
$several = [];
if ($typed !== '' && $lists && ($asked['name'] === '' || $unknown || $asked['species'])) {
    require_once __DIR__ . '/../includes/species.php';
    $found  = species_search($pdo, $typed)['hits'];
    $called = static fn(string $key): array => array_values(array_filter($found,
        static fn(array $s): bool => mb_strtolower((string) ($s[$key] ?? '')) === mb_strtolower($typed)));
    $known  = $asked['species'] && ($called('name') !== [] || array_filter(species_numbers($pdo, $asked['name'])) !== []);
    if (!$known) {
        $named = $called('german');
        $pick  = count($named) === 1 ? $named[0] : (count($found) === 1 ? $found[0] : null);
        $asked = species_asked((string) ($pick['name'] ?? ''));
        $unknown = $asked['name'] === '';
        $several = $unknown ? $found : [];
    }
}
$numbers = $lists && $asked['species'] ? species_numbers($pdo, $asked['name']) : ['gbif' => null, 'dgfm' => null];

page_header(t('Bestimmung'), ['wide' => true, 'embed' => $embed]);

$back = !$embed && $find > 0
    ? '<a class="button subtle small" href="' . h(url('pages/finds.php') . '#fund=' . $find) . '">' . icon('arrow-left') . ' ' . h(t('Zurück zum Fund')) . '</a>'
    : '';

/* THE SEARCH — an ordinary form, so „Suchen" and Enter work without the
   suggestions too; identify.js hangs those on the field. Its button is loud
   where searching is all there is to do, and quiet over links and finds. */
$search = static function (bool $quiet) use ($find, $own, $typed, $embed): void { ?>
    <form class="identify-search" id="identify-search" method="get" action="<?= h(url('pages/identify.php')) ?>">
        <?php if ($find > 0): ?><input type="hidden" name="find" value="<?= $find ?>"><?php endif; ?>
        <input type="hidden" name="name" value="<?= h($own) ?>">
        <?php if ($embed): ?><input type="hidden" name="embed" value="1"><?php endif; ?>
        <div class="field">
            <label for="identify-ask"><?= h(t('Welche Art könnte es sein?')) ?></label>
            <div class="identify-search-row">
                <input type="search" id="identify-ask" name="ask" maxlength="190" value="<?= h($typed) ?>"
                       placeholder="<?= h(t('Name eingeben, mindestens 3 Buchstaben')) ?>" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list">
                <button type="submit" class="button<?= $quiet ? ' subtle' : '' ?>"><?= icon('magnifier') ?> <?= h(t('Suchen')) ?></button>
            </div>
            <ul class="species-suggestions" id="identify-names" hidden></ul>
        </div>
    </form>
<?php };
$searchable = $typed !== '' || $asked['name'] === '' || $unknown || !$asked['species'];

if ($asked['name'] === '' || $unknown): ?>
<div class="identify">
    <div class="identify-head"><h2><?= h(t('Bestimmung')) ?></h2><?= $back ?></div>
    <?php /* What stands here and why, then the field that answers it. */ ?>
    <p><?= $several !== []
        ? h(t('Zu „%s" passen mehrere Arten. Klicke auf die, die du meinst.', $typed))
        : ($title === ''
        ? h(t('Dieser Fund hat noch keinen Namen. Such hier nach einer Art. Dann siehst du die Internet-Links und die Funde dazu. Am Fund ändert sich dadurch nichts.'))
        : h(t('„%s" ist kein Art- oder Gattungsname, den die Listen kennen. Deshalb gibt es dazu keine Links und keine Funde.', $title))) ?></p>
    <?php if ($several !== []): ?>
    <ul class="identify-several">
        <?php foreach ($several as $s): ?>
        <li><a class="button subtle small" href="<?= h(url('pages/identify.php') . '?' . http_build_query(
            ['find' => $find, 'name' => $own, 'ask' => $s['name']] + ($embed ? ['embed' => 1] : []))) ?>"><em><?= h($s['name']) ?></em><?php
            if (($s['german'] ?? '') !== '' && $s['german'] !== null): ?> <span class="hint-text small"><?= h($s['german']) ?></span><?php endif; ?></a></li>
        <?php endforeach; ?>
    </ul>
    <?php endif; ?>
    <?php $search($several !== []); ?>
</div>
<script>
    // Before the module: api.js reads the base URL the moment it loads.
    window.START_DATA = { baseUrl: <?= json_encode(BASE_URL) ?>, csrf: <?= json_encode(csrf_token()) ?> };
</script>
<?php
    page_footer(['scripts' => ['assets/js/identify.js']]);
    exit;
endif;
?>
<div class="identify" id="identify"
     data-name="<?= h($asked['name']) ?>" data-species="<?= $asked['species'] ? '1' : '0' ?>"
     data-gbif="<?= (int) ($numbers['gbif'] ?? 0) ?>" data-dgfm="<?= (int) ($numbers['dgfm'] ?? 0) ?>"
     data-find="<?= $find ?>" data-embedded="<?= $embed ? '1' : '0' ?>">
    <div class="identify-head"><h2><em><?= h($asked['name']) ?></em></h2><?= $back ?></div>
    <?php if (!$asked['species']): ?>
    <?php /* The finds are matched by the species in a find's title; a genus alone has none to show. */ ?>
    <p><?= h(t('Das ist nur eine Gattung. Such nach einer Art, dann siehst du auch die Funde dazu.')) ?></p>
    <?php endif; ?>
    <?php if ($searchable) $search(true); ?>
</div>
<?php figure_window_render(); ?>
<script>
    // START_DATA before the modules: api.js (behind archiveexport.js) reads the
    // base URL and the form token the moment it loads.
    window.START_DATA = {
        baseUrl: <?= json_encode(BASE_URL) ?>,
        csrf: <?= json_encode(csrf_token()) ?>,
        // FOR „EXPORTIEREN" on an older picture (archiveexport.js): the account's
        // export templates and name pattern, and the name an own archive's pictures carry.
        <?php require_once __DIR__ . '/../includes/photos.php'; ?>
        measure_style: <?= json_encode(column_exists($pdo, 'map_users', 'measure_style')
            ? measure_style_read($me['measure_style'] ?? null) : measure_style_read(null),
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>,
        user: <?= json_encode(['name' => user_display_name($me),
            'finder' => user_full_name($me) !== '' ? user_full_name($me) : user_display_name($me)],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>,
        // The circle the names on this page are told apart in („Finn H." beside „Finn B.", names.js personName).
        <?php require_once __DIR__ . '/../includes/friends.php'; ?>
        friends: <?= json_encode(friends_ready($pdo)
            ? array_map(static fn(array $f): array => ['name' => $f['display_name']], friends_overview($pdo, (int) $me['id'])['friends'])
            : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>,
    };
</script>
<?php
page_footer(['scripts' => ['assets/js/identify.js']]);
