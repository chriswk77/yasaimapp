<?php
/**
 * The help — one page, in the order the header names the areas: the map, the
 * Fundbrowser, the administration, and whatever a module adds.
 *
 * ONE PAGE AND NOT ONE PER CHAPTER: the browser's own search finds a word
 * wherever it stands, a cross reference is a jump and not a load, and the
 * contents column shows the whole at once. The pictures load as they come
 * into view.
 *
 * includes/help.php holds the outline and says how a chapter is written; the
 * chapters lie in includes/help/. THE HELP DESCRIBES WHAT IS (decided
 * 15.09.2026): no word on how something was before, or that it is gone.
 */

declare(strict_types=1);

require_once __DIR__ . '/../includes/bootstrap.php';
// page_header/page_footer — bootstrap does not bring them, every page names
// what it needs (see administration.php).
require_once __DIR__ . '/../includes/page.php';
require_once __DIR__ . '/../includes/help.php';

$me = login_required();
$outline = help_outline($me);
$text = help_write($me, $outline);

page_header(t('Hilfe'), ['wide' => true]);
?>

<?php /* THE CONTENTS STAND BESIDE THE TEXT (15.09.2026: „das
     Register selbst würde ich als Sidebar einblenden, so dass man nicht
     immer ganz nach oben scrollen muss"). On the desk a sticky column on
     the left that scrolls with the reader and marks the section under the
     eye (assets/js/help.js); on the phone it stays a block above the text. */ ?>
<div class="help-layout">
<nav class="help-toc" aria-label="<?= h(t('Inhalt')) ?>">
    <?php /* What the chapters rest on comes first and carries no number
             (15.09.2026: „bitte auch als Punkt in der Sidebar"). */ ?>
    <ol class="help-toc-mantra">
        <li><a href="#mantra"><?= h(t('So ist die App gedacht')) ?></a></li>
        <li><a href="#app-browser"><?= h(t('App oder Browser?')) ?></a></li>
    </ol>
    <?php help_contents($outline); ?>
</nav>
<div class="help-body">
<?= $text ?>
</div>
</div>
<?php
page_footer(['scripts' => ['assets/js/help.js']]);
