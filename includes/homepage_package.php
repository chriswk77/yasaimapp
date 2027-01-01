<?php
/**
 * THE FUNDBUCH AS A DOWNLOAD, AND THE GUIDE FOR A SITE OF ONE'S OWN — the
 * two ways onto a homepage that Einstellungen → Homepage offers
 * (publication_content.php; 01.01.2027: „eigentlich wäre der Wunsch, das als
 * offene Schnittstelle zu machen").
 *
 * THE PACKAGE IS NOT IN THIS REPOSITORY. It has one of its own, which is
 * private („dass ich das erstmal privat pflege und es hier nur als Download
 * angeboten wird"); its deployment lays fundbuch.zip and fundbuch.json — the
 * package's word about itself, with its version — into data/packages/. That
 * folder serves nothing by itself (data/.htaccess); pages/homepage_package.php
 * hands the file out. WHERE IT IS MISSING, as in any other installation, the
 * settings offer the guide alone, and nothing else changes.
 *
 * THE KEY GOES INTO THE DOWNLOAD: inc/fundbuch-key.php with this
 * YASAIMAPP's address and the key of the homepage it was fetched for. So
 * whoever installs it uploads a folder and edits nothing. It can be written
 * only in the moment the key exists — afterwards this side keeps its hash
 * alone —, so a newer version is handed out without the file, to be laid
 * over the old one, which has it.
 */

declare(strict_types=1);

/** The key word of our own package (its fundbuch.json) — it kept the name it was born with. */
const HOMEPAGE_PACKAGE = 'tafelbuch';
const HOMEPAGE_PACKAGE_DIR = PROJECT_PATH . '/data/packages';

/** The package's version as it lies ready here, or null where there is none to offer. */
function homepage_package_version(): ?string
{
    static $version = false;
    if ($version === false) {
        $said = is_file(HOMEPAGE_PACKAGE_DIR . '/fundbuch.zip') && is_file(HOMEPAGE_PACKAGE_DIR . '/fundbuch.json')
            ? json_decode((string) file_get_contents(HOMEPAGE_PACKAGE_DIR . '/fundbuch.json'), true) : null;
        $version = is_array($said) && is_string($said['version'] ?? null) && preg_match('/^\d+(\.\d+)*$/', $said['version'])
            ? $said['version'] : null;
    }
    return $version;
}

/** Whether a homepage runs our package in an older version than the one that lies here. $package: find_books.php, `package`. */
function homepage_package_newer(?array $package): bool
{
    $here = homepage_package_version();
    return $here !== null && ($package['package'] ?? '') === HOMEPAGE_PACKAGE
        && version_compare((string) $package['version'], $here, '<');
}

/** This YASAIMAPP's address as a homepage has to call it. */
function homepage_own_address(): string
{
    require_once __DIR__ . '/mail.php';
    return absolute_url('');
}

/** What inc/fundbuch-key.php holds: the address and the key (the package's inc/config.php reads both). */
function homepage_package_connection(string $key): string
{
    return "<?php\n"
        . "/* Die Verbindung zu YASAIMAPP. Gib diese Datei nicht weiter: Der Schlüssel gehört zu deiner Homepage. */\n"
        . 'return ' . var_export(['yasaimapp' => homepage_own_address(), 'key' => $key], true) . ";\n";
}

/**
 * The zip's bytes — with the connection file where a key is given. null
 * where no package lies here, or where this PHP cannot write into a zip
 * (then the key is shown to copy, as for a site of one's own).
 */
function homepage_package_zip(?string $key = null): ?string
{
    if (homepage_package_version() === null) {
        return null;
    }
    $source = HOMEPAGE_PACKAGE_DIR . '/fundbuch.zip';
    if ($key === null) {
        return (string) file_get_contents($source);
    }
    if (!class_exists('ZipArchive')) {
        return null;
    }
    $temp = (string) tempnam(sys_get_temp_dir(), 'fb');
    try {
        $zip = new ZipArchive();
        if (!copy($source, $temp) || $zip->open($temp) !== true
            || !$zip->addFromString('fundbuch/inc/fundbuch-key.php', homepage_package_connection($key)) || !$zip->close()) {
            return null;
        }
        return (string) file_get_contents($temp);
    } finally {
        @unlink($temp);
    }
}

/**
 * The guide for whoever connects a site of his own — for himself or for an
 * AI he hands it to, like the microscope camera's (microscope_guide.php).
 * It names this YASAIMAPP's address, so the examples run as they stand.
 * WHOEVER CHANGES api/v1/publication.php CHANGES THE GUIDE in the same
 * step; tests/homepage_guide.php holds its lists against the code.
 */
function homepage_guide(): string
{
    return str_replace('{{YASAIMAPP}}', homepage_own_address(), (string) file_get_contents(__DIR__ . '/homepage_guide.txt'));
}
