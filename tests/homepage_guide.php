<?php
/**
 * Holds the guide for connecting a homepage against the code it describes
 * (includes/homepage_guide.txt, handed out by pages/homepage_guide.php),
 * and the download of the ready-made Fundbuch (includes/homepage_package.php).
 *
 *   php tests/homepage_guide.php        (from the project directory)
 *
 * WHY A TEST FOR A TEXT: whoever follows the guide is a stranger with a site
 * we never see. A name the code no longer knows, or a field the guide does
 * not mention, costs him an evening and nobody here notices.
 */

// @for includes/homepage_guide.txt
// @for includes/homepage_package.php
// @for includes/publication.php | publication_plan
// @for includes/find_books.php | find_book_package_clean

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$_SERVER['HTTP_HOST'] ??= 'localhost';
require_once __DIR__ . '/../includes/bootstrap.php';
require_once __DIR__ . '/../includes/publication.php';

$failed = 0;
function check(bool $b, string $what): void
{
    global $failed;
    echo '  ', $b ? 'ok    ' : 'FAIL  ', $what, "\n";
    if (!$b) $failed++;
}

$guide = homepage_guide();
$named = static fn(string $word): bool => str_contains($guide, '`' . $word . '`');
$missing = static fn(array $words): array => array_values(array_filter($words, static fn(string $w): bool => !$named($w)));

echo "The guide names what the code knows:\n";
check(!str_contains($guide, '{{') && str_contains($guide, homepage_own_address() . 'api/v1/publication.php'), 'this YASAIMAPP\'s address stands in it');
check(($m = $missing(FIND_BOOK_SUPPORTS)) === [], 'every setting a site may support ' . implode(', ', $m));
check(($m = $missing(array_keys(FIND_BOOK_LICENCES))) === [], 'every licence ' . implode(', ', $m));
$place = publication_find_place(['country' => 'DE', 'region' => 'HES', 'mtb' => '5716', 'mtb_quadrant' => '231', 'lat' => '50', 'lon' => '8'],
    ['area' => max(array_keys(FIND_BOOK_AREAS)), 'sheet' => max(array_keys(FIND_BOOK_SHEETS)), 'coordinate' => true]);
check(($m = $missing(array_keys($place))) === [], 'every part of the place ' . implode(', ', $m));
check(str_contains($guide, PUBLICATION_EDGE_SMALL . ' Pixel') && str_contains($guide, PUBLICATION_EDGE_LARGE . ' Pixel'), 'both picture sizes');
check(str_contains($guide, FIND_BOOK_COMMENT_NAME_MAX . ' Zeichen lang sein, der Text') && str_contains($guide, "\n" . FIND_BOOK_COMMENT_TEXT_MAX . '.'), 'how long a comment may be');

echo "Its examples:\n";
preg_match_all('/^```(json|php)\n(.*?)^```$/ms', $guide, $blocks, PREG_SET_ORDER);
$json = $php = [];
foreach ($blocks as [, $kind, $text]) {
    $kind === 'json' ? $json[] = json_decode($text, true) : $php[] = $text;
}
check(count($json) >= 3 && !in_array(null, $json, true), count($json) . ' pieces of JSON can be read');
$broken = array_filter($php, static function (string $code): bool {
    try {
        token_get_all($code, TOKEN_PARSE);
        return false;
    } catch (ParseError) {
        return true;
    }
});
check(count($php) === 3 && $broken === [], 'three PHP files without a syntax error');
$word = find_book_package_clean($json[0]);
check($word !== null && $word['api'] === [PUBLICATION_VERSION] && $word['supports'] === array_values(array_intersect(FIND_BOOK_SUPPORTS, $json[0]['supports'])),
    'the self-description is understood');
$fetch = implode('', array_filter($php, static fn(string $c): bool => str_contains($c, 'const SEITE')));
check(preg_match("~'refresh' => '([^']+)'~", $fetch, $m) === 1 && find_book_package_clean(['refresh' => $m[1]] + $json[0])['refresh'] === $m[1], 'its refresh address is accepted');

/* THE FIELDS OF A FIND, read out of the function that makes them: the example
   answer has to show each one. */
$f = new ReflectionFunction('publication_plan');
$source = implode('', array_slice(file($f->getFileName()), $f->getStartLine() - 1, $f->getEndLine() - $f->getStartLine() + 1));
preg_match('/\$find = \[\n(.*?)^\s{8}\];/ms', $source, $first);
preg_match_all("/^\s+'(\w+)'\s*=>/m", $first[1] ?? '', $a);
preg_match_all("/\\\$find(?:s\[\\\$i\])?\['(\w+)'\] =/", $source, $b);
$made = array_unique([...$a[1], ...$b[1]]);
$shown = array_keys($json[1]['finds'][0] ?? []);
check(count($made) >= 11 && array_diff($made, $shown) === [], 'the example answer shows every field of a find ' . implode(', ', array_diff($made, $shown)));
check(array_diff($shown, $made) === [], '… and none that does not exist ' . implode(', ', array_diff($shown, $made)));

echo "The Fundbuch as a download:\n";
$key = str_repeat('ab', 32);
$file = tempnam(sys_get_temp_dir(), 'hp');
file_put_contents($file, homepage_package_connection($key));
check((require $file) === ['yasaimapp' => homepage_own_address(), 'key' => $key], 'the connection file carries the address and the key');
unlink($file);
if (homepage_package_version() === null) {
    echo "  —     no package lies here (data/packages/) — the zip is unmeasured\n";
} else {
    $names = static function (?string $bytes) use ($file): array {
        file_put_contents($file, (string) $bytes);
        $zip = new ZipArchive();
        $out = [];
        if ($zip->open($file) === true) {
            for ($i = 0; $i < $zip->numFiles; $i++) $out[] = $zip->getNameIndex($i);
            $zip->close();
        }
        unlink($file);
        return $out;
    };
    $plain = $names(homepage_package_zip());
    check(in_array('fundbuch/index.php', $plain, true) && !in_array('fundbuch/inc/fundbuch-key.php', $plain, true), 'the package alone holds no key');
    check(array_values(array_diff($names(homepage_package_zip($key)), $plain)) === ['fundbuch/inc/fundbuch-key.php'], 'with a key exactly one file is added');
    $v = homepage_package_version();
    check(homepage_package_newer(['package' => HOMEPAGE_PACKAGE, 'version' => '1.0']) && !homepage_package_newer(['package' => HOMEPAGE_PACKAGE, 'version' => $v])
        && !homepage_package_newer(['package' => 'somebody-elses', 'version' => '1.0']) && !homepage_package_newer(null), 'a newer version is offered to our own package only');
}

echo $failed === 0 ? "All good.\n" : "$failed failed.\n";
exit($failed === 0 ? 0 : 1);
