<?php
/**
 * Small tools needed everywhere: escaping output, building URLs, CSRF
 * tokens, JSON responses.
 */

declare(strict_types=1);

/** Escape text for HTML output. Short, because it appears in templates all the time. */
function h(?string $text): string
{
    return htmlspecialchars($text ?? '', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * The version marker of ONE script or style: its own modification time.
 *
 * PER FILE SINCE 24.09.2026, and the reason is the phone. Until then one
 * number stood on every file — the newest modification time under assets/
 * — so every deployment that touched a single stylesheet renamed all forty
 * files at once, and the service worker, which caches a versioned address
 * for good (sw.js, getAppFile), fetched every one of them again: some
 * 2.4 MB, unpacked until the server learned gzip the same day. Now only
 * what changed gets a new address. The deployment uploads only changed
 * files, so an untouched file keeps its time on the server too.
 *
 * Locally as well — an edit changes the time, which is all the old
 * time()-per-request did, without busting forty files on every load.
 *
 * AND ITS SIZE (10.10.2026, when every page on the maintainer's phone and Mac
 * came without any style right after a deployment). The deployment's
 * sftp writes a file IN PLACE, and a 290 KB stylesheet is written within
 * one second — so a page asked for in that second already named the
 * final time, and the browser fetched a file still empty or half
 * written. The service worker keeps a versioned address for good
 * (sw.js, getAppFile): the broken copy stood under the right name and no
 * reload let go of it. A file only grows while it is written, so with
 * the size in the tag such a half copy lies under an address no later
 * page names again.
 */
function asset_version(string $path): string
{
    static $seen = [];
    $file = PROJECT_PATH . '/' . ltrim($path, '/');
    return $seen[$path] ??= ((int) @filemtime($file)) . '-' . ((int) @filesize($file));
}

/**
 * The address of a script or style with ITS version — for every tag that
 * loads one, and for the import map of index.php. ONE function for both,
 * because the entry script's address and the one the import map hands
 * out must be identical, or the module is loaded twice (CLAUDE.md, trap 5).
 */
function asset_url(string $path): string
{
    return url($path) . '?v=' . asset_version($path);
}

/**
 * WHICH VERSION RUNS HERE: ['sha' => '2d6916a', 'at' => timestamp], or null.
 * There is no version number; every change is a commit, and the deployment
 * leaves the last one it brought in .ht-deployed-sha (deploy.yml), written
 * after everything else has arrived — its own time is when that was. Shown as
 * the last line of the administration (01.01.2027), so that one sees whether a
 * change is there yet and can name the version with a fault. Null where
 * nothing was deployed this way, and the line is not there.
 */
function app_stand(): ?array
{
    $file = dirname(__DIR__) . '/.ht-deployed-sha';
    $sha = is_file($file) ? trim((string) @file_get_contents($file)) : '';
    return preg_match('/^[0-9a-f]{40}$/', $sha) === 1 ? ['sha' => substr($sha, 0, 7), 'at' => (int) filemtime($file)] : null;
}

/**
 * The import map that hands every module in assets/js/ its version tag.
 *
 * A tag on a <script> reaches only that one file: the modules it imports
 * stand as fixed paths in the source ('./layers.js') and would come bare,
 * so a changed layers.js arrived only when the cache let go of the old one.
 * The map rewrites every such path onto itself plus ?v=.
 *
 * EVERY PAGE, since 30.09.2026. Until then only the map had one, and on
 * the administration 30 of 44 modules loaded bare — and worse, dialogs.js
 * and toast.js ran TWICE there: once as the footer's versioned entry,
 * once as the bare import of administration.js, two copies with two
 * states. With the map both addresses are the same, because both come
 * from asset_url() — the one rule this function exists to keep: the
 * address a <script> tag names and the one the map hands out must be
 * IDENTICAL, or the module loads twice (CLAUDE.md, trap five).
 *
 * The list is built from the directory, not by hand. Maintained by hand,
 * dialogs.js was once missing — map.js had fetched it since the custom
 * dialogs, in the enumeration it never appeared. It must stand before
 * the first module script of the page.
 */
function asset_import_map(): string
{
    $mapping = [];
    foreach (glob(PROJECT_PATH . '/assets/js/*.js') ?: [] as $file) {
        $path = 'assets/js/' . basename($file);
        $mapping[url($path)] = asset_url($path);
    }
    /* A MODULE'S SCRIPTS TOO (modules/<name>/assets/js, 21.11.2026): they
       import the core's by a relative path that ends at the addresses
       above, and one another by './…' — the same rule for both, so no
       script of a module ever comes bare or twice. */
    foreach (glob(PROJECT_PATH . '/modules/*/assets/js/*.js') ?: [] as $file) {
        $path = substr($file, strlen(PROJECT_PATH) + 1);
        $mapping[url($path)] = asset_url($path);
    }
    return "<script type=\"importmap\">\n"
        . json_encode(['imports' => $mapping], JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)
        . "\n</script>\n";
}

/* THE SECOND MODEL OF „ENTFERNEN" IS A SLOT, AND IT STANDS EMPTY
   (11.12.2026, after the maintainer's own test: „das angeblich starke
   Modell … ist schlechter als das angeblich schwache … für das, was es
   leistet, ist es viel zu groß. Also das nehmen wir wieder raus … Die
   Grundfunktionalität, wie es momentan mit 2 Modellen abläuft, würde ich
   behalten … weil bestimmt noch mal ein Modell kommt"). Moebius (623 MB)
   filled worse than LaMa (66 MB) on his pictures. Everything a second
   model needs stays in place and is what the next one plugs into: the
   second bundle in the same store (inpaint.js, STRONG_FILES), its engine
   and worker (inpaintstrong.js, inpaintstrongworker.js, the loop in
   moebius.js), both fills kept per place with the switch between them,
   „Erweitern"'s choice per area, and the second row in Offline-Daten.
   Only this switch decides whether it is offered. A NEW MODEL: its files
   in STRONG_FILES and in the list below, its loop in place of moebius.js,
   and its name here. A place that was filled by the strong model keeps
   that fill and its switch — the stored pixels need no model. */
const INPAINT_STRONG_MODEL = null;   // 'moebius' would offer Moebius again

/**
 * Are the strong model's files on this server — the second model of the
 * photo window's „Entfernen" (assets/js/moebius.js)? Never while the slot
 * stands empty (INPAINT_STRONG_MODEL).
 *
 * THEY DO NOT COME WITH THE DEPLOYMENT (the choice of 14.11.2026):
 * the largest weighs 455 MB, more than a file may weigh on its way through
 * GitHub, so they are laid into assets/vendor/moebius by hand, once. Until
 * they are, and on any copy of the project that has none, the model is not
 * offered at all — a button that could only fail would be a lie. The exact
 * sizes are the browser's business (inpaint.js, STRONG_FILES): a file cut
 * short on its way up is caught there, by the download.
 */
function inpaint_strong_offered(): bool
{
    if (INPAINT_STRONG_MODEL === null) {
        return false;
    }
    static $there = null;
    if ($there === null) {
        $there = true;
        foreach (['moebius_encoder.onnx', 'moebius_decoder.onnx', 'moebius_unet.onnx'] as $name) {
            $file = dirname(__DIR__) . '/assets/vendor/moebius/' . $name;
            if (!is_file($file) || filesize($file) < 1024 * 1024) {
                $there = false;
                break;
            }
        }
    }
    return $there;
}

/** Application-internal URL from a path without a leading slash. */
function url(string $path = ''): string
{
    return BASE_URL . ltrim($path, '/');
}

/**
 * Redirect and terminate.
 *
 * Values with a leading slash are already complete paths and must not be
 * prefixed with BASE_URL a second time. This concerns above all the
 * login's 'next': it holds the REQUEST_URI, e.g. "/map/index.php" —
 * passed through url() that became "/map/map/…" and thus a 404 after every
 * login via a direct link.
 *
 * "//host/…" does not count as an own path here but as a foreign address,
 * and is treated as a relative value. Otherwise 'next' could be used to
 * redirect to a foreign page.
 */
function redirect_to(string $path): never
{
    $absolute = str_starts_with($path, 'http')
        || (str_starts_with($path, '/') && !str_starts_with($path, '//'));

    header('Location: ' . ($absolute ? $path : url($path)));
    exit;
}

// ---------------------------------------------------------------------------
// CSRF
// ---------------------------------------------------------------------------

/**
 * Token for the current session. Created on demand and then kept, so that
 * several open forms work side by side.
 */
function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

/** Hidden field for forms. */
function csrf_field(): string
{
    return '<input type="hidden" name="csrf" value="' . h(csrf_token()) . '">';
}

/**
 * Check the token of an incoming request. Aborts on failure — an invalid
 * value means either an expired session or an attack attempt, and in both
 * cases nothing may be written.
 */
function csrf_check(): void
{
    $sent = $_POST['csrf'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($sent) || !hash_equals($_SESSION['csrf'] ?? '', $sent)) {
        http_response_code(419);
        exit('Sitzung abgelaufen. Bitte die Seite neu laden und noch einmal versuchen.');
    }
}

// ---------------------------------------------------------------------------
// JSON
// ---------------------------------------------------------------------------

/** Send a JSON response and terminate. */
function json_response(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Error response in the uniform format. */
function json_error(string $message, int $status = 400): never
{
    json_response(['error' => $message], $status);
}

/**
 * WORK THAT FOLLOWS THE ANSWER (19.12.2026: „da darf nicht auf den Server
 * gewartet werden, sondern solche Sachen … nachträglich eingefügt werden").
 * What a request owes the person is its answer; what it looks up at
 * somebody else's server on the way — a height, a municipality, a protected
 * area — may arrive seconds later. fastcgi_finish_request() hands the
 * answer over and lets the request go on working (PHP-FPM; measured live at
 * the hoster on 04.10.2026 for the pictures' names, cloud_names_soon).
 *
 * THE SESSION IS LET GO FIRST, or the person's next click would wait for
 * its lock as long as the work takes — and the answer would have been early
 * for nothing.
 *
 * WHERE THE SERVER CANNOT LET AN ANSWER GO EARLY — the command line, the
 * built-in server, a host without PHP-FPM — the work runs RIGHT HERE,
 * before the answer, as it always did. The return value says which it was,
 * so the caller can tell its reader that something is still to come.
 *
 * @return bool true: put off until after the answer; false: done by now
 */
function after_answer(callable $work): bool
{
    static $waiting = null;
    if (!function_exists('fastcgi_finish_request')) {
        $work();
        return false;
    }
    if ($waiting === null) {
        $waiting = [];
        register_shutdown_function(static function () use (&$waiting): void {
            if (session_status() === PHP_SESSION_ACTIVE) {
                session_write_close();
            }
            ignore_user_abort(true);
            fastcgi_finish_request();
            // By number, not foreach: a piece of work may put off another.
            for ($i = 0; $i < count($waiting); $i++) {
                try {
                    $waiting[$i]();
                } catch (Throwable $e) {
                    error_log('after_answer: ' . $e->getMessage());
                }
            }
        });
    }
    $waiting[] = $work;
    return true;
}

// ---------------------------------------------------------------------------
// What a failure may tell the user
// ---------------------------------------------------------------------------

/**
 * A provider said no — with a detail for us and a short line for the user.
 *
 * THE DETAIL STAYS THE MESSAGE, because code reads it: gdrive.php looks
 * for „(404)", onedrive.php for „(itemNotFound)", cloud_full_error() for
 * the provider's words about a full store. The user gets only `said` —
 * who refused and the provider's code, which is findable in its
 * documentation and enough to ask with. The provider's free text stays in
 * the log (25.11.2026, on the way to a public repository: „direkte
 * Fehlermeldung, warum etwas wie falsch gelaufen ist, sind natürlich
 * Sicherheitsrisiken").
 */
class ProviderRefused extends RuntimeException
{
    public function __construct(string $detail, public readonly string $said)
    {
        parent::__construct($detail);
    }
}

/**
 * The text of a failure that may go to the user.
 *
 * THE RULE: only what we said ourselves, on purpose, in the user's words.
 * That is a RuntimeException, InvalidArgumentException or DomainException
 * thrown with t() at its throw site — „Die Gruppe braucht einen Namen.".
 * Everything else is the machine talking, and it talks about our insides:
 *
 * - PDOException IS a RuntimeException, which is why every `catch
 *   (RuntimeException $e)` used to hand SQL to the browser — table names,
 *   column names, „Duplicate entry '…' for key '…'".
 * - an Error (TypeError, ValueError, …) names the file and line on the
 *   server.
 * - UnexpectedValueException comes from the directory iterators with the
 *   path in it.
 *
 * Those are logged with file and line and answered with one plain
 * sentence. AS A SECOND NET, a message of our own that still carries the
 * server's path or an SQLSTATE goes the same way: a throw site that
 * builds its sentence from a path is a mistake, and this catches it
 * before the user sees it.
 *
 * A wrapper that only repeats its cause (`new CloudMoveBlocked($e->
 * getMessage(), 0, $e)`) is judged by that cause, so a provider's refusal
 * keeps its short line through the wrapping.
 *
 * THE ADMINISTRATION'S OWN TOOLS keep showing getMessage(): the operator
 * of the installation reads them, and there the detail is the help.
 */
function error_for_user(Throwable $e): string
{
    $cause = $e->getPrevious();
    if ($cause !== null && $cause->getMessage() === $e->getMessage()) {
        return error_for_user($cause);
    }
    if ($e instanceof ProviderRefused) {
        // Logged HERE and not where it is thrown: many a refusal is
        // expected and answered in code (a 404 that means „not there yet").
        error_log('Karte: ' . $e->getMessage());
        return $e->said;
    }

    $message = $e->getMessage();
    $ours = ($e instanceof RuntimeException || $e instanceof InvalidArgumentException || $e instanceof DomainException)
        && !$e instanceof PDOException
        && !$e instanceof UnexpectedValueException
        && $message !== ''
        && !str_contains($message, 'SQLSTATE')
        && !(defined('PROJECT_PATH') && PROJECT_PATH !== '' && str_contains($message, PROJECT_PATH));
    if ($ours) {
        return $message;
    }

    error_log('Karte: ' . get_class($e) . ': ' . $message . ' in ' . $e->getFile() . ':' . $e->getLine());
    return function_exists('t') ? t('Es ist ein Fehler aufgetreten.') : 'Es ist ein Fehler aufgetreten.';
}

/**
 * Read the JSON body of a request. The PWA sends JSON, the classic forms
 * send fields — both should be able to talk to the same endpoints.
 */
function request_data(): array
{
    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (str_contains($type, 'application/json')) {
        $raw = file_get_contents('php://input') ?: '';
        $data = json_decode($raw, true);
        return is_array($data) ? $data : [];
    }
    return $_POST;
}

// ---------------------------------------------------------------------------
// Checking values
// ---------------------------------------------------------------------------

/**
 * Read a coordinate pair from arbitrary inputs. Returns [lat, lon] or null
 * if something is wrong. Commas as decimal separators are allowed because
 * they constantly occur when copying from German sources.
 */
function coordinates_read(mixed $lat, mixed $lon): ?array
{
    $number = static function (mixed $value): ?float {
        if (is_float($value) || is_int($value)) {
            return (float) $value;
        }
        if (!is_string($value) || trim($value) === '') {
            return null;
        }
        $value = str_replace(',', '.', trim($value));
        return is_numeric($value) ? (float) $value : null;
    };

    $latNum = $number($lat);
    $lonNum = $number($lon);

    if ($latNum === null || $lonNum === null) {
        return null;
    }

    // is_finite BEFORE the limits, and that is not belt and braces: NAN
    // compares FALSE against everything, so both bounds let it through —
    // measured. A point with NAN as its coordinate is not a point, it is a
    // corrupted row that no map can draw and no filter can find. INF the
    // limits catch by themselves; NAN they cannot, by the definition of the
    // comparison.
    //
    // Not reachable through the interface today: JSON knows no NAN, and as
    // a string it fails is_numeric. But this function is also asked by the
    // imports, and there a number is COMPUTED — one division by zero in a
    // conversion and it would be in the database.
    if (!is_finite($latNum) || !is_finite($lonNum)) {
        return null;
    }
    if ($latNum < -90 || $latNum > 90 || $lonNum < -180 || $lonNum > 180) {
        return null;
    }

    // Round to six decimal places — that is the precision of the database
    // column, around eleven centimeters.
    return [round($latNum, 6), round($lonNum, 6)];
}

/** Current time in MySQL format. */
function now(): string
{
    return date('Y-m-d H:i:s');
}

