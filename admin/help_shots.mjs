/**
 * Shoot the pictures of the help — pages/help.php reads them out of
 * assets/help/ and prints nothing where one is missing.
 *
 *   node admin/help_shots.mjs                  all of them
 *   node admin/help_shots.mjs karte tour       some of them
 *   node admin/help_shots.mjs --list           the names
 *
 * WHY A TOOL AND NOT A HAND (15.09.2026: „das Anlegen der
 * Hilfe hat nicht geklappt, es gibt keine Screenshots"). A picture shot by
 * hand has to be shot again after every changed button, and nobody does
 * that twice. This tool does: the same views, the same fixture, on every
 * run. The views themselves stand in admin/help_views.mjs.
 *
 * THE NUMBERS ARE MEASURED TOO (24.12.2026). They used to be per cents
 * written into the help by hand, and after the desk got its header row,
 * its new sharing window and its new map picker every one of them pointed
 * at nothing — while the page went on looking finished. Now a view names
 * the ELEMENT a number belongs to, the tool measures where it is and
 * writes the positions into assets/help/marks.json beside the pictures;
 * help_shot() reads them there. A number whose element is gone makes the
 * run fail, and so the change is noticed here and not by a reader.
 *
 * IT DRIVES THE CHROME ON THE MACHINE through the DevTools protocol, the
 * way tests/neighbours.mjs does, and needs the same three things: a local
 * server, Chrome in one of the usual places, and the demodata fixture
 * (php admin/demodata.php --new).
 *
 *   MAP_URL       the server's address (http://localhost:8888/map/)
 *   MAP_SESSIONS  where PHP keeps its sessions (MAMP's by default)
 *   MAP_CONFIG    the configuration the server runs with, so the ids asked
 *                 for here come from the same database
 *
 * NO PASSWORD PASSES THROUGH HERE. The session is SEEDED: a session file
 * with the account's id is written where PHP keeps them, and the cookie is
 * set on the browser.
 *
 * FOUR AT A TIME, each in a browser context of its own: settings live in
 * the browser's storage, and two views sharing one would overwrite each
 * other's.
 *
 * TWO PIXELS PER POINT, AS WEBP. The help shows a picture at its natural
 * size, and on today's screens a picture of one pixel per point is blurred
 * beside the sharp text around it — readers who need glasses notice first.
 * Lossy WebP at 88 per cent holds letters clean and is smaller than the
 * PNG of half the resolution was.
 */

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync, unlinkSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEWS, LIBRARY } from './help_views.mjs';

const ROOT     = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT      = process.env.MAP_HELP_OUT ?? join(ROOT, 'assets', 'help');
const BASE     = (process.env.MAP_URL ?? 'http://localhost:8888/map/').replace(/\/?$/, '/');
const SESSIONS = process.env.MAP_SESSIONS ?? '/Applications/MAMP/tmp/php';
const AT_ONCE  = Number(process.env.MAP_HELP_WORKERS ?? 4);
const SCALE    = 2;
const DESK     = { width: 1200, height: 800 };
const PHONE    = { width: 390, height: 800 };

const CHROMES = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
];

function stop(text) {
    console.error('\n  ' + text + '\n');
    process.exit(1);
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// --- A DevTools client, as small as it can be (tests/neighbours.mjs) --------
function connect(url, hear) {
    return new Promise((ok, no) => {
        const socket = new WebSocket(url);
        const waiting = new Map();
        let next = 0;
        socket.addEventListener('message', (e) => {
            const message = JSON.parse(e.data);
            if (message.method) hear?.(message);
            const seat = waiting.get(message.id);
            if (!seat) return;
            waiting.delete(message.id);
            message.error ? seat.no(new Error(message.error.message)) : seat.ok(message.result);
        });
        socket.addEventListener('error', () => no(new Error('DevTools connection failed')));
        socket.addEventListener('open', () => ok({
            send(method, params = {}, sessionId) {
                const id = ++next;
                return new Promise((ok2, no2) => {
                    waiting.set(id, { ok: ok2, no: no2 });
                    socket.send(JSON.stringify({ id, method, params, sessionId }));
                });
            },
            close: () => socket.close(),
        }));
    });
}

async function startChrome(binary) {
    const profile = mkdtempSync(join(tmpdir(), 'map-help-shots-'));
    const chrome = spawn(binary, [
        '--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile,
        '--no-first-run', '--no-default-browser-check',
        // The map is drawn with WebGL. A Mac lends the headless browser its
        // graphics card, elsewhere the software renderer has to do it — many
        // times slower, the same picture.
        ...(process.platform === 'darwin' ? ['--use-angle=metal']
            : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist',
        '--hide-scrollbars',
        // Four pages at once: none of them may doze off as a page in the back.
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--lang=de-DE', `--window-size=${DESK.width},${DESK.height}`,
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    const note = join(profile, 'DevToolsActivePort');
    const url = await new Promise((ok, no) => {
        const until = Date.now() + 20000;
        const look = () => {
            if (chrome.exitCode !== null) return no(new Error('Chrome quit at once'));
            if (existsSync(note)) {
                const [port, path] = readFileSync(note, 'utf8').split('\n');
                if (port && path) return ok(`ws://127.0.0.1:${port.trim()}${path.trim()}`);
            }
            if (Date.now() > until) return no(new Error('Chrome did not open a debugging port'));
            setTimeout(look, 150);
        };
        look();
    });
    return { chrome, url, profile };
}

// --- What is wanted ---------------------------------------------------------
const wanted = process.argv.slice(2);
if (wanted.includes('--list')) {
    console.log(Object.keys(VIEWS).join('\n'));
    process.exit(0);
}
for (const w of wanted) {
    if (!VIEWS[w]) stop(`No such picture: ${w}. „--list" names them.`);
}
const names = wanted.length ? wanted : Object.keys(VIEWS);

const binary = CHROMES.find(p => existsSync(p));
if (!binary) stop('No Chrome found. Looked in:\n  ' + CHROMES.join('\n  '));
if (!existsSync(SESSIONS)) stop(`No session directory at ${SESSIONS} — name it: MAP_SESSIONS=… node admin/help_shots.mjs`);
try {
    const answer = await fetch(BASE + 'login.php', { redirect: 'manual' });
    if (!answer.ok && answer.status !== 302) throw new Error('status ' + answer.status);
} catch (e) {
    stop(`The local server does not answer at ${BASE} (${e.message}).`);
}

/* THE IDS OF THE FIXTURE, asked for once: accounts by their address, lists
   and Mappen by owner and name, finds by owner and title. The fixture is
   rebuilt now and then, and every number changes with it — a view names
   what it means („anna/Pilze") and looks the number up here. */
const IDS = JSON.parse(execFileSync('php', ['-r', `
    require 'includes/bootstrap.php';
    $who = $pdo->query("SELECT id, SUBSTRING_INDEX(email, '@', 1) n FROM map_users WHERE email LIKE '%@demo.local'")->fetchAll(PDO::FETCH_KEY_PAIR);
    if ($who === []) { echo '{}'; exit; }
    $in = implode(',', array_keys($who));
    $ids = ['user' => array_flip($who), 'list' => [], 'folder' => [], 'point' => []];
    foreach ($pdo->query("SELECT id, user_id, name FROM map_lists WHERE user_id IN ($in) AND deleted_at IS NULL") as $r) $ids['list'][$who[$r['user_id']] . '/' . $r['name']] = (int) $r['id'];
    foreach ($pdo->query("SELECT id, user_id, name FROM map_list_folders WHERE user_id IN ($in)") as $r) $ids['folder'][$who[$r['user_id']] . '/' . $r['name']] = (int) $r['id'];
    foreach ($pdo->query("SELECT id, user_id, title FROM map_points WHERE user_id IN ($in) AND deleted_at IS NULL ORDER BY id DESC") as $r) $ids['point'][$who[$r['user_id']] . '/' . $r['title']] = (int) $r['id'];
    foreach ($pdo->query("SELECT id, user_id, name FROM map_areas WHERE user_id IN ($in)") as $r) $ids['area'][$who[$r['user_id']] . '/' . $r['name']] = (int) $r['id'];
    echo json_encode($ids);
`], { cwd: ROOT }).toString().trim() || '{}');
if (!IDS.user?.anna) stop('The demodata fixture is missing — run php admin/demodata.php --new first.');

const marksFile = join(OUT, 'marks.json');
const marks = {};   // of this run; the others' stay as they are in the file
const sessions = [];

const { chrome, url, profile } = await startChrome(binary);
let failed = 0;
try {
    /* WHEN IS A PAGE DONE? When nothing is on its way any more: every view
       begins with an empty cache, and a fixed time is too short for one and
       wasted on the next. So the open requests of each page are counted.
       The map's own tiles come through workers and are not among them —
       H.map() watches its canvas instead (help_views.mjs). */
    const open = new Map();   // sessionId → Map(requestId → since when)
    const browser = await connect(url, ({ method, params, sessionId: s }) => {
        if (!s) return;
        if (method === 'Network.requestWillBeSent') (open.get(s) ?? open.set(s, new Map()).get(s)).set(params.requestId, Date.now());
        else if (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') open.get(s)?.delete(params.requestId);
    });
    const settled = async (s, most = 9000) => {
        const until = Date.now() + most;
        for (let quiet = 0; quiet < 6 && Date.now() < until;) {
            // A request older than that is a line kept open, not a picture on its way.
            const busy = [...(open.get(s)?.values() ?? [])].some(t => Date.now() - t < 2500);
            quiet = busy ? 0 : quiet + 1;
            await sleep(150);
        }
    };
    const queue = [...names];
    console.log(`\nHelp pictures → ${OUT}\n`);

    async function worker() {
        while (queue.length) {
            const name = queue.shift();
            const view = VIEWS[name];
            const started = Date.now();
            const { browserContextId } = await browser.send('Target.createBrowserContext');
            const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
            const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
            const run = (method, params) => browser.send(method, params, sessionId);
            const evaluate = async (expression) => {
                const { result, exceptionDetails } = await run('Runtime.evaluate', {
                    expression, awaitPromise: true, returnByValue: true, userGesture: true,
                });
                if (exceptionDetails) throw new Error((exceptionDetails.exception?.description ?? 'page error').split('\n').slice(0, 2).join(' '));
                return result.value;
            };
            const sid = randomBytes(13).toString('hex');
            const file = join(SESSIONS, 'sess_' + sid);
            sessions.push(file);
            try {
                const user = IDS.user[view.user ?? 'anna'];
                if (!user) throw new Error(`no account „${view.user}" in the fixture`);
                if (view.user !== null) writeFileSync(file, `user_id|i:${user};`, { mode: 0o600 });
                await run('Page.enable');
                await run('Runtime.enable');
                await run('Network.enable');
                await run('Emulation.setFocusEmulationEnabled', { enabled: true });
                await run('Page.addScriptToEvaluateOnNewDocument', { source:
                    // One page alone, without the desk's frame around it.
                    (view.shell ? '' : "try { sessionStorage.setItem('shell.off', '1'); } catch {}\n") + LIBRARY });
                const vp = { ...(view.phone ? PHONE : DESK), ...(view.viewport ?? {}) };
                await run('Emulation.setDeviceMetricsOverride', {
                    width: vp.width, height: vp.height, deviceScaleFactor: SCALE, mobile: Boolean(view.phone),
                });
                if (view.phone) await run('Emulation.setTouchEmulationEnabled', { enabled: true });
                await run('Network.setCookie', { name: 'kartenapp', value: sid, url: BASE, path: new URL(BASE).pathname });
                /* THE SETTINGS FROM A QUIET PAGE, NOT FROM THE MAP: the map
                   keeps them in memory and writes the bundle back whenever
                   anything in it moves. The help is the same origin, so the
                   storage is the same, and nothing on it writes the bundle.
                   ONE LIST SHOWN, THE ONE MAPPED INTO (15.09.2026: „eigentlich
                   gehst du in den Wald und hast genau eine Liste an"). */
                await run('Page.navigate', { url: BASE + 'pages/help.php' });
                await evaluate(`new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r))`);
                const settings = { baseMap: 'OpenStreetMap', visibleIndividually: true,
                    visibleLists: [IDS.list['anna/Pilze']], ...(view.settings ? view.settings(IDS) : {}) };
                await evaluate(`localStorage.setItem('map.settings', ${JSON.stringify(JSON.stringify(settings))}); 'set'`);

                await run('Page.navigate', { url: BASE + (typeof view.page === 'function' ? view.page(IDS) : view.page) });
                await sleep(view.wait ?? 1200);
                await settled(sessionId);
                if (/login\.php/.test(await evaluate('location.pathname')) && view.user !== null) {
                    throw new Error('not logged in — the seeded session was not accepted');
                }

                /* A VIEW IS A FUNCTION THAT RUNS IN THE PAGE and answers with
                   what to keep: { clip, marks }. On the way there it may ask
                   for a real pointer — a click on the map, a hover, keys —
                   by answering { pointer: [...], then: 'name of its next
                   step' }; steps beyond the first stand in view.steps. */
                let answer = await evaluate(`(${view.prep})(${JSON.stringify(IDS)})`);
                for (const step of view.steps ?? []) {
                    for (const p of answer?.pointer ?? []) {
                        if (p.key) {
                            await run('Input.dispatchKeyEvent', { type: 'keyDown', key: p.key, text: p.text });
                            await run('Input.dispatchKeyEvent', { type: 'keyUp', key: p.key });
                        } else if (p.type) {
                            await run('Input.insertText', { text: p.type });
                        } else {
                            await run('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y });
                            if (p.drag) {
                                await run('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
                                for (let k = 1; k <= 12; k++) {
                                    await run('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1,
                                        x: p.x + (p.drag.x - p.x) * k / 12, y: p.y + (p.drag.y - p.y) * k / 12 });
                                    await sleep(16);
                                }
                                await run('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.drag.x, y: p.drag.y, button: 'left', clickCount: 1 });
                            } else if (p.hold) {   // pressed for so many milliseconds
                                await run('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
                                await sleep(p.hold);
                                await run('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
                            } else if (!p.hover) {
                                for (const type of ['mousePressed', 'mouseReleased']) {
                                    await run('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: p.right ? 'right' : 'left', clickCount: 1 });
                                }
                            }
                        }
                        await sleep(p.wait ?? 220);
                    }
                    answer = await evaluate(`(${step})(${JSON.stringify(IDS)})`);
                }

                await settled(sessionId);
                await sleep(view.after ?? 250);
                /* NO REAL ADDRESS IN A PICTURE THAT GOES PUBLIC. A test cloud
                   is connected with somebody's real account, and its page
                   says which (24.12.2026, caught by eye on the contact
                   sheet). What the page SHOWS is asked, fields included;
                   the sample accounts are the only addresses allowed. */
                const strange = await evaluate(`(() => {
                    const shown = document.body.innerText + ' ' + [...document.querySelectorAll('input, textarea')].filter(e => e.offsetParent && e.type !== 'hidden').map(e => e.value + ' ' + e.placeholder).join(' ');
                    return (shown.match(/[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+/g) ?? []).filter(a => !/@(demo\\.local|example\\.\\w+|beispiel\\.de)$/.test(a)).length;
                })()`);
                if (strange > 0) throw new Error(`${strange} address(es) on the page that belong to no sample account`);
                const clip = answer?.clip ?? { x: 0, y: 0, width: vp.width, height: vp.height };
                const { data } = await run('Page.captureScreenshot', {
                    format: 'webp', quality: view.quality ?? 88,
                    // Only where the piece is larger than the screen: it lays the
                    // page out anew, and the map answers with an empty canvas.
                    captureBeyondViewport: clip.x + clip.width > vp.width || clip.y + clip.height > vp.height,
                    clip: { ...clip, scale: 1 },
                });
                const bytes = Buffer.from(data, 'base64');
                writeFileSync(join(OUT, name + '.webp'), bytes);
                const at = {};
                for (const [n, m] of Object.entries(answer?.marks ?? {})) {
                    const x = (m.x - clip.x) / clip.width * 100, y = (m.y - clip.y) / clip.height * 100;
                    if (x < -2 || x > 102 || y < -2 || y > 102) throw new Error(`number ${n} lies outside the picture`);
                    at[n] = [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
                }
                marks[name] = { width: Math.round(clip.width), height: Math.round(clip.height), marks: at };
                console.log(`  ok    ${name}  ${Math.round(clip.width)}×${Math.round(clip.height)}  ${Math.round(bytes.length / 1024)} kB  ${Object.keys(at).length} numbers  ${((Date.now() - started) / 1000).toFixed(1)} s`);
            } catch (e) {
                failed++;
                console.log(`  FAIL  ${name} — ${e.message}`);
            }
            await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
        }
    }
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, names.length) }, worker));
    // In the order of the views, so a rerun of one changes one line.
    // Read again at the end: a second run beside this one may have written.
    const all = { ...(existsSync(marksFile) ? JSON.parse(readFileSync(marksFile, 'utf8')) : {}), ...marks };
    const known = Object.keys(VIEWS).filter(n => all[n]);
    writeFileSync(marksFile, '{\n' + known.map(n => `${JSON.stringify(n)}: ${JSON.stringify(all[n])}`).join(',\n') + '\n}\n');
    browser.close();
} finally {
    // Chrome writes its profile while it goes down — wait for it, or the
    // directory is „not empty" the moment it is removed.
    await new Promise(r => { chrome.once('exit', r); chrome.kill(); setTimeout(r, 4000); });
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    for (const file of sessions) try { unlinkSync(file); } catch { /* already gone */ }
}
console.log(failed ? `\n${failed} picture(s) missing.\n` : '\nAll good.\n');
process.exit(failed ? 1 : 0);
