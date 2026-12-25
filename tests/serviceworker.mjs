/**
 * The rule by which a code file comes from the cache or from the network —
 * and, at the end, what a new worker leaves standing on the device.
 *
 *   node tests/serviceworker.mjs
 *
 * WHY EXACTLY THIS FUNCTION. It decides whether a correction reaches the
 * phone at all — and it got that wrong for a long time without anyone
 * being able to see it: an imported module ("./photos.js", no version in
 * the address, because there is no build step that could write one in) was
 * served cache-first, and its address never changes. Whatever was fetched
 * once stayed for ever. A fix could be deployed, the phone would go on
 * running the old file, and nothing anywhere would say so.
 *
 * That cannot be tested in the browser without deploying — which is
 * exactly the situation one wants to avoid. So the function is lifted out
 * of sw.js here and run against stubs.
 *
 * IT READS sw.js AS TEXT, deliberately: a copy of the function in the test
 * would be the same mistake one level up — it would go on passing while
 * the real one drifted away.
 */

// @for sw.js assets/js/legacy.js assets/js/areas.js
// @for **.js **.php | \bcaches\b|STORE_NAME

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(ROOT, 'sw.js'), 'utf8');

/** Cut one top-level function out of the file, brace for brace. */
function lift(name) {
    let at = source.indexOf(`async function ${name}(`);
    if (at < 0) at = source.indexOf(`function ${name}(`);
    if (at < 0) throw new Error(`sw.js no longer has ${name}() — has it been renamed?`);
    let depth = 0;
    for (let i = source.indexOf('{', at); i < source.length; i++) {
        if (source[i] === '{') depth++;
        else if (source[i] === '}' && --depth === 0) return source.slice(at, i + 1);
    }
    throw new Error(`${name}() is not closed`);
}

let failed = 0;
const check = (ok, what) => {
    if (ok) console.log('  ok    ' + what);
    else { failed++; console.log('  FAILED: ' + what); }
};

// --- Stubs ----------------------------------------------------------------

function makeStore(initial = {}) {
    const held = new Map(Object.entries(initial));
    return {
        held,
        match: async (request) => held.get(request.url) ?? undefined,
        put:   async (request, answer) => { held.set(request.url, answer); },
        keys:  async () => [...held.keys()].map(url => ({ url })),
        delete: async (request) => { held.delete(request.url); },
    };
}

/** Run getAppFile() in a world we control. */
async function run({ url, cached, network, name }) {
    const store = makeStore(cached === undefined ? {} : { [url]: cached });
    const waited = [];
    const asked  = [];

    const context = {
        caches: { open: async (opened) => { store.opened = opened; return store; } },
        fetch: async (request) => { asked.push(request.url); if (network instanceof Error) throw network; return network; },
        URL,
        PROGRAM: 'program',
    };

    const body = `${lift('evictOlderVersions')}\n${lift('getAppFile')}\nreturn getAppFile;`;
    const factory = new Function(...Object.keys(context), body);
    const getAppFile = factory(...Object.values(context));

    const event = { request: { url }, waitUntil: (p) => waited.push(p) };
    const answer = await (name ? getAppFile(event, name) : getAppFile(event));
    await Promise.allSettled(waited);
    return { answer, store, asked };
}

const fresh = (text) => ({ ok: true, body: text, clone() { return this; } });

// --- The cases ------------------------------------------------------------

console.log('An address with a version is immutable — cache, done');
{
    const r = await run({
        url: 'https://x/map/assets/js/map.js?v=99',
        cached: fresh('old'),
        network: fresh('new'),
    });
    check(r.answer.body === 'old', 'the stored copy is handed out');
    check(r.asked.length === 0,    'the network is not troubled at all');
}

console.log('\nAn address without a version may have changed');
{
    const url = 'https://x/map/assets/js/photos.js';
    const r = await run({ url, cached: fresh('old'), network: fresh('new') });
    check(r.answer.body === 'old',            'the start does not wait — the stored copy goes out first');
    check(r.asked[0] === url,                 'and a fresh one is fetched alongside');
    check(r.store.held.get(url).body === 'new', 'THE CORE: the next start gets the new file');
}

console.log('\nNothing stored yet');
{
    const url = 'https://x/map/assets/js/photos.js';
    const r = await run({ url, cached: undefined, network: fresh('new') });
    check(r.answer.body === 'new',              'comes from the network');
    check(r.store.held.get(url).body === 'new', 'and stays for the next time');
}

console.log('\nNo network in the woods');
{
    const url = 'https://x/map/assets/js/photos.js';
    const r = await run({ url, cached: fresh('old'), network: new Error('offline') });
    check(r.answer.body === 'old', 'the stored copy still goes out');
    check(r.store.held.get(url).body === 'old', 'and is not thrown away by the failed attempt');
}

console.log('\nA failed fetch does not overwrite');
{
    const url = 'https://x/map/assets/js/photos.js';
    const r = await run({ url, cached: fresh('old'), network: { ok: false, body: '404 page', clone() { return this; } } });
    check(r.store.held.get(url).body === 'old', 'an error page does not become the new module');
}

console.log('\nWhich files the rules take (30.09.2026, the vector map offline)');
{
    const rules = new Function('self', 'URL', `${lift('isApp')}\n${lift('isVectorAsset')}\nreturn { isApp, isVectorAsset };`)(
        { location: { origin: 'https://x' } }, URL);
    const u = (s) => new URL(s);
    check(rules.isApp(u('https://x/map/assets/vendor/maplibre/maplibre-gl.mjs')),
        'MapLibre\'s modules are app files — .mjs, or the vector map could not start without a line');
    check(rules.isApp(u('https://x/map/assets/vendor/maplibre/maplibre-gl-worker.mjs')), 'its worker too');
    check(rules.isApp(u('https://x/map/assets/js/pmtiles.js?v=3')), 'ordinary modules as before');
    check(!rules.isApp(u('https://elsewhere/map/assets/x.mjs')), 'but only from our own origin');
    check(!rules.isApp(u('https://x/map/assets/vendor/lama/ort.webgpu.bundle.min.mjs')),
        'the Entfernen tool\'s module is not — inpaint.js keeps it in a store of its own (11.11.2026)');
    check(!rules.isApp(u('https://x/map/assets/vendor/moebius/anything.js')),
        'nor anything of its strong model\'s folder (14.11.2026)');
    for (const [url, what] of [
        ['https://tiles.openfreemap.org/styles/liberty', 'the style'],
        ['https://tiles.openfreemap.org/sprites/ofm_f384/ofm@2x.json', 'the sprite'],
        ['https://tiles.openfreemap.org/fonts/Noto%20Sans%20Bold/0-255.pbf', 'a font range'],
        ['https://tiles.openfreemap.org/planet', 'the tile list'],
    ]) check(rules.isVectorAsset(u(url)), `${what} from OpenFreeMap is a vector-map file`);
    check(!rules.isVectorAsset(u('https://tiles.openfreemap.org/planet/20260927_001001_pt/14/8611/5520.pbf')),
        'a map tile is not — tiles go their own way (isTile, the area caches)');
    check(!rules.isVectorAsset(u('https://tiles.mapterhorn.com/15/17221/11040.webp')), 'nor is a terrain tile');
}

console.log('\nA vector-map file keeps its own cache');
{
    const url = 'https://tiles.openfreemap.org/styles/liberty';
    const r = await run({ url, cached: fresh('old'), network: fresh('new'), name: 'vector-assets' });
    check(r.store.opened === 'vector-assets', 'stored under vector-assets, not among the code versions');
    check(r.answer.body === 'old' && r.store.held.get(url).body === 'new',
        'the stored style at once, the fresh one for the next start');
}

console.log('\nThe patches of „Entfernen" are pictures, not pages (11.11.2026)');
{
    const rules = new Function('self', 'URL',
        `${lift('isPhoto')}\n${lift('isCloudFile')}\n${lift('isLayerMask')}\n${lift('isPage')}\nreturn { isPhoto, isPage };`)(
        { location: { origin: 'https://x' } }, URL);
    const patch = new URL('https://x/map/pages/develop_patch.php?kind=cloud&id=12&patch=1a2b3c4d5e6f7a8b');
    check(rules.isPhoto(patch), 'a patch is kept with the pictures');
    check(!rules.isPage({ mode: 'cors' }, patch), 'and never in the page cache');
    check(rules.isPage({ mode: 'cors' }, new URL('https://x/map/pages/finds.php')), 'a page is still a page');
    const mask = new URL('https://x/map/pages/layer_mask.php?set=5&key=cloud:12');
    check(!rules.isPhoto(mask) && !rules.isPage({ mode: 'cors' }, mask),
        'a layer\'s mask of „Ebenen" is neither kept nor a page — it changes with every save');
}

/* ---------------------------------------------------------------------------
 * EVERY STORE A SCRIPT OPENS OUTLIVES A NEW WORKER (24.12.2026).
 *
 * activate() in sw.js deletes every store that is not on its list, and the
 * scripts that open the stores stand somewhere else. Whoever adds one there
 * has no reason to look into sw.js, and nothing goes wrong that day: the
 * store is emptied weeks later, by the next change to the worker, on the
 * user's device. It nearly cost the full pictures (26.11.2026) and it did
 * cost the protected areas somebody had fetched per state for the woods.
 *
 * So the list is not compared by eye any more. The names are gathered from
 * the scripts — every caches.open() in the project, a module's included —
 * and the REAL activation runs over them.
 *
 * WHAT CANNOT BE READ OUT OF THE CODE HAS TO BE SAID HERE. Most calls carry
 * their name as a literal, a constant or areaCache(id). A name that arrives
 * in a variable does not say what it holds; such a call stands in HANDED_IN
 * with what it can be, or the test fails. Skipping it silently would leave
 * exactly the gap this is meant to close.
 * ------------------------------------------------------------------------- */

/** 'file: argument' → the file in whose words the names are said, then the names. */
const HANDED_IN = {
    // getAppFile(event, name) — its default, and the one other caller.
    'sw.js: name': ['sw.js', 'PROGRAM', 'VECTOR_ASSETS'],
    // A walk over the stores that are there, the areas' only.
    'assets/js/areas.js: name': ['assets/js/areas.js', 'areaCache(id)'],
    // The takeover of the old names: the old ones must last until it has run.
    'assets/js/legacy.js: name': ['assets/js/legacy.js', "'arten'", "'gebiet-12'"],
    'assets/js/legacy.js: newName': ['assets/js/legacy.js', "'species'", "'area-12'"],
    // The page tells its worker which store to read.
    'assets/js/inpaintworker.js: store': ['assets/js/inpaint.js', 'STORE_NAME'],
    'assets/js/inpaintstrongworker.js: store': ['assets/js/inpaint.js', 'STORE_NAME'],
};

/** Everything that can reach a browser. The libraries too: one that keeps
    a store of its own would lose it the same way. */
function* scripts(folder = ROOT) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || ['node_modules', 'tests', 'data'].includes(entry.name)) continue;
        const path = join(folder, entry.name);
        if (entry.isDirectory()) yield* scripts(path);
        else if (/\.(js|mjs|php|html)$/.test(entry.name)) yield relative(ROOT, path);
    }
}

const texts = new Map();
const textOf = (file) => {
    if (!texts.has(file)) texts.set(file, readFileSync(join(ROOT, file), 'utf8'));
    return texts.get(file);
};

/** The argument of every caches.open() in a text, brackets inside it included. */
function* opened(text) {
    for (const call of text.matchAll(/\bcaches\s*\.\s*open\s*\(/g)) {
        const line = text.slice(text.lastIndexOf('\n', call.index) + 1, call.index);
        if (/^\s*(\*|\/\*|\/\/)|\s\/\/\s/.test(line)) continue;     // a comment speaking of it
        const from = call.index + call[0].length;
        let depth = 1, to = from;
        while (to < text.length && depth > 0) {
            if (text[to] === '(') depth++;
            else if (text[to] === ')') depth--;
            to++;
        }
        yield text.slice(from, to - 1).trim();
    }
}

/** The store's name an expression stands for, or null where the code does not say it. */
function nameOf(expression, file) {
    const text = textOf(file);
    const literal = /^(['"`])([^'"`]*)\1$/.exec(expression);
    if (literal) {
        let known = true;
        const name = literal[1] !== '`' ? literal[2] : literal[2].replace(/\$\{([^}]*)\}/g, (_, inner) => {
            const part = nameOf(inner.trim(), file);
            if (part === null) known = false;
            return part;
        });
        return known ? name : null;
    }

    const word = /^([A-Za-z_$][\w$]*)(\([\s\S]*\))?$/.exec(expression);
    if (!word) return null;
    const [, name, call] = word;

    // Imported: the question goes on to the neighbour, under the name it has there.
    for (const [, list, from] of text.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*['"](\.[^'"]*)['"]/g)) {
        for (const entry of list.split(',')) {
            const [there, here = there] = entry.trim().split(/\s+as\s+/);
            if (here === name) return nameOf(there + (call ?? ''), join(dirname(file), from));
        }
    }
    if (call) {
        // A function that only puts something behind a prefix — areaCache(id).
        const made = new RegExp(`\\bfunction\\s+${name}\\s*\\((\\w+)\\)\\s*\\{\\s*return\\s+(\\w+)\\s*\\+\\s*\\1;?\\s*\\}`).exec(text);
        const prefix = made && nameOf(made[2], file);
        return prefix ? prefix + '12' : null;
    }
    const constant = new RegExp(`\\bconst\\s+${name}\\s*=\\s*([^;\\n]+)`).exec(text);
    return constant ? nameOf(constant[1].trim(), file) : null;
}

/** Start sw.js as it stands, let it take over a device holding these stores: which does it delete? */
async function deletedByANewWorker(names) {
    const there = new Set(names);
    const deleted = new Set();
    const listeners = {};
    const worker = {
        addEventListener: (type, listener) => { listeners[type] = listener; },
        skipWaiting() {},
        clients: { claim: async () => {} },
        location: { origin: 'https://x' },
    };
    const stores = {
        keys:   async () => [...there],
        open:   async () => makeStore(),
        delete: async (name) => { deleted.add(name); return there.delete(name); },
    };
    new Function('self', 'caches', 'fetch', source)(worker, stores,
        async () => { throw new Error('tidying up needs no network'); });
    const waited = [];
    listeners.activate({ waitUntil: (p) => waited.push(p) });
    await Promise.all(waited);
    return deleted;
}

console.log('\nEvery store a script opens outlives a new worker (24.12.2026)');
{
    const stores = new Map();       // name → the files that open it
    const unsaid = new Set();
    const used = new Set();
    for (const file of scripts()) {
        for (const expression of opened(textOf(file))) {
            const key = `${file}: ${expression}`;
            const [where, ...said] = HANDED_IN[key] ?? [file, expression];
            if (HANDED_IN[key]) used.add(key);
            for (const one of said) {
                const name = nameOf(one, where);
                if (name === null) unsaid.add(key);
                else stores.set(name, (stores.get(name) ?? new Set()).add(file));
            }
        }
    }

    for (const key of unsaid) {
        check(false, `${key} — which store that is cannot be read out of the code; say it in HANDED_IN`);
    }
    // This one also notices a search that has stopped finding anything.
    const stale = Object.keys(HANDED_IN).filter((key) => !used.has(key));
    check(stale.length === 0, stale.length === 0
        ? 'every name said by hand belongs to a call that is still there'
        : `HANDED_IN speaks of calls that are gone: ${stale.join(', ')}`);

    const deleted = await deletedByANewWorker(stores.keys());
    for (const [name, files] of [...stores].sort(([a], [b]) => a.localeCompare(b))) {
        check(!deleted.has(name), deleted.has(name)
            ? `the store '${name}' is DELETED by every new worker — add it to the list in sw.js, activate (opened in ${[...files].join(', ')})`
            : `'${name}' stays (${[...files].join(', ')})`);
    }

    const old = ['pages-v1', 'program-v1', 'tiles-volatile'];
    const gone = await deletedByANewWorker(old);
    check(old.every((name) => gone.has(name)), 'and what only an older worker used still goes');
}

console.log(failed === 0 ? '\nAll good.' : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
