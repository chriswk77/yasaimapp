<?php
/**
 * Tests the user help.
 *
 *   php tests/help.php
 *
 * WHY THIS TEST EXISTS: the help is long, and nobody opens all of it after
 * a change. What breaks in it breaks quietly —
 *
 *   A SECTION NOBODY WROTE. It stands in the contents column with its
 *   number, and the click leads nowhere.
 *
 *   A NUMBER WITHOUT ITS SENTENCE, or a sentence without its number. The
 *   numbers come from the picture tool (admin/help_views.mjs), the
 *   sentences from the chapter; whoever adds one forgets the other.
 *
 *   A PICTURE NOBODY SHOWS, or one that is named and does not exist —
 *   help_shot() prints nothing then, on purpose, and so nobody notices.
 *
 * A link to a section that does not exist needs no line of its own here:
 * the page stops at it (includes/help.php), and so does this test.
 */

// @for includes/help.php includes/help/*.php admin/help_views.mjs assets/help/*

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

define('PROJECT_PATH', dirname(__DIR__));
define('BASE_URL', '/');   // helpers.php builds every address on it; here it leads nowhere
require_once __DIR__ . '/../includes/helpers.php';
require_once __DIR__ . '/../includes/i18n.php';
require_once __DIR__ . '/../includes/modules.php';
require_once __DIR__ . '/../includes/help.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    if ($b) { echo "  ok    $what\n"; } else { $failed++; echo "  FAILED: $what\n"; }
}

$root = dirname(__DIR__);
$outline = help_outline();
try {
    $page = help_write(null, $outline);
} catch (Throwable $e) {
    check(false, 'the help is written to its end — ' . $e->getMessage());
    exit(1);
}
check(true, 'the help is written to its end');

$ids = array_column($outline, 0);
$written = array_keys(help_state()['written']);
check(array_diff($ids, $written) === [], 'every section of the outline is written'
    . (array_diff($ids, $written) ? ' — missing: ' . implode(', ', array_diff($ids, $written)) : ''));
check($ids === $written, 'and in the outline\'s order');

/* The signs of a chapter (**bold**, [[section]], `file`) are all translated.
   One that still stands there was closed wrongly. */
$words = html_entity_decode(strip_tags($page), ENT_QUOTES | ENT_HTML5, 'UTF-8');
check(!preg_match('/\*\*|\[\[|\]\]|`/', $words, $m), 'no sign of the writing is left in the text' . (isset($m[0]) ? ' — ' . $m[0] : ''));

/* The numbers in the pictures and the sentences under them. Several
   pictures may share one legend (the three screens of the phone), so their
   numbers are gathered until the next legend stands. */
$dom = new DOMDocument();
libxml_use_internal_errors(true);
$dom->loadHTML('<?xml encoding="utf-8"?><div>' . $page . '</div>');
$gathered = [];
$names = [];
$apart = [];
foreach ((new DOMXPath($dom))->query('//figure[contains(@class,"help-shot")] | //ol[@class="help-legend"]') as $el) {
    if ($el->nodeName === 'figure') {
        $name = pathinfo((string) parse_url($el->getElementsByTagName('img')->item(0)->getAttribute('src'), PHP_URL_PATH), PATHINFO_FILENAME);
        foreach ((new DOMXPath($dom))->query('.//*[@class="help-mark"]', $el) as $mark) {
            $gathered[] = (int) $mark->textContent;
            $names[$name] = true;
        }
        continue;
    }
    $sentences = 0;
    foreach ($el->childNodes as $li) {
        $sentences += $li->nodeName === 'li' ? 1 : 0;
    }
    sort($gathered);
    // A legend whose picture carries no number yet stands for itself.
    if ($gathered !== [] && $gathered !== range(1, $sentences)) {
        $apart[] = implode('+', array_keys($names)) . ' (' . implode(',', $gathered) . ' for ' . $sentences . ' sentences)';
    }
    $gathered = $names = [];
}
check($apart === [], 'every number in a picture has its sentence, and every sentence its number' . ($apart ? ' — ' . implode('; ', $apart) : ''));
check($gathered === [], 'no picture has numbers without a legend' . ($names ? ' — ' . implode(', ', array_keys($names)) : ''));

/* The pictures: named in the chapters, taken by a view, lying in the folder. */
$named = [];
foreach (glob($root . '/includes/help/*.php') as $file) {
    $source = file_get_contents($file);
    preg_match_all("/help_shot\\('([a-z0-9-]+)'|\\['([a-z0-9-]+)', t\\(/", $source, $m);
    array_push($named, ...array_filter([...$m[1], ...$m[2]]));
}
preg_match_all("/^view\\('([a-z0-9-]+)'/m", file_get_contents($root . '/admin/help_views.mjs'), $m);
$views = $m[1];
$files = array_map(static fn($f) => basename($f, '.webp'), glob($root . '/assets/help/*.webp'));
$marks = array_keys(json_decode((string) file_get_contents($root . '/assets/help/marks.json'), true) ?: []);
$diff = static fn(array $a, array $b): string => implode(', ', array_diff($a, $b));
check($diff($named, $files) === '', 'every picture a chapter names lies in assets/help/ ' . $diff($named, $files));
check($diff($files, $named) === '', 'every picture in assets/help/ is shown somewhere ' . $diff($files, $named));
check($diff($named, $views) === '' && $diff($views, $named) === '', 'the tool takes exactly these ' . $diff($named, $views) . $diff($views, $named));
check($diff($files, $marks) === '' && $diff($marks, $files) === '', 'marks.json knows exactly these ' . $diff($files, $marks) . $diff($marks, $files));

echo $failed === 0 ? "\nAll good.\n" : "\n$failed failed.\n";
exit($failed === 0 ? 0 : 1);
