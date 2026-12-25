/**
 * Runs the tests a change needs, and only those.
 *
 *   node tests/touched.mjs                      what differs from origin/main, saved or not
 *   node tests/touched.mjs --list               only say which, run nothing
 *   node tests/touched.mjs --since <commit>     what differs from that commit instead
 *   node tests/touched.mjs --commit <commit>    what that one commit changed
 *   node tests/touched.mjs --wide               also where a change is used by more than MANY tests
 *
 * WHY THIS EXISTS (decided 25.12.2026: „nur die nötigsten Tests"). There are
 * over a hundred tests, and which of them has anything to say about a change
 * was a guess made anew each time — mostly answered by running too many.
 *
 * NOBODY KEEPS A LIST. What belongs together is read out of the files at
 * every start, so a new script, a new include and a new test are in it the
 * moment they exist:
 *
 *   PHP   the functions whose lines changed, and the tests that call them.
 *         Where no test does, the functions that call THEM, and so outwards
 *         up to three steps — the nearest tests, not all that could be.
 *   JS    the tests that name the script, else those that IMPORT one which
 *         imports it, two steps out.
 *   all   a test that reads a file as text (services.php, symbols.php) asks
 *         about its wording and runs whenever that file changed.
 *
 * A CHANGED COMMENT IS NO CHANGE: only lines that hold code count.
 *
 * ONE LINE IS WRITTEN BY HAND, in a test that goes through whole folders —
 * nothing in it names the files it means:
 *
 *   // @for <pattern> <pattern> … | <regular expression>
 *
 * It runs when a file fitting a pattern changed and, where there is an
 * expression, a changed line fits that. „**" stands for folders to any
 * depth. For the files it fits, such a line decides alone; for all others
 * the test is found as above. A test that needs one and has none is
 * reported here, so it cannot be forgotten. Two more:
 * "// @names" hands the test the changed files' names, "// @by-hand <why>"
 * only mentions it.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename, posix } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* A function or a file that more tests than this use says nothing about any
   of them: bootstrap.php stands at the head of eighty. */
const MANY = 12;

const args  = process.argv.slice(2);
const flag  = (name) => args.includes(name);
const value = (name) => (flag(name) ? args[args.indexOf(name) + 1] ?? '' : null);
const known = ['--list', '--wide', '--since', '--commit'];
for (const [i, a] of args.entries()) {
    if (known.includes(a) || ['--since', '--commit'].includes(args[i - 1])) continue;
    console.log(`Unknown: ${a} — one of ${known.join(', ')}`);
    process.exit(2);
}

const git = (list, cwd = ROOT) => execFileSync('git', list, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const read = (path) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), 'utf8') : '');

// --- Source without its comments, line for line ------------------------------

/** PHP's own reader takes PHP apart; one call for all of them. */
function phpCode(sources) {
    const run = spawnSync('php', ['-d', 'memory_limit=1G', '-r', `
        $out = [];
        foreach (json_decode(stream_get_contents(STDIN), true) as $k => $s) {
            $t = '';
            foreach (token_get_all($s) as $x) {
                if (!is_array($x)) { $t .= $x; continue; }
                $t .= in_array($x[0], [T_COMMENT, T_DOC_COMMENT], true) ? str_repeat("\\n", substr_count($x[1], "\\n")) : $x[1];
            }
            $out[$k] = $t;
        }
        echo json_encode((object) $out, JSON_INVALID_UTF8_SUBSTITUTE);`],
    { input: JSON.stringify(sources), encoding: 'utf8', maxBuffer: 1 << 28 });
    if (run.status !== 0) throw new Error('php could not read the sources: ' + run.stderr);
    return JSON.parse(run.stdout);
}

/** Scripts and stylesheets: strings are stepped over, comments blanked. */
const COMMENT = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|(?<![:\\\w])\/\/[^\n]*/g;
const otherCode = (text) => text.replace(COMMENT, (all, string) => string ?? all.replace(/[^\n]/g, ''));

/** { key: source } → { key: code }, by the ending of the path the key begins with. */
function codeOf(sources) {
    const php = {}, out = {};
    for (const [key, text] of Object.entries(sources)) {
        const path = key.split(' ')[0];
        if (path.endsWith('.php')) php[key] = text;
        else out[key] = /\.(js|mjs|css)$/.test(path) ? otherCode(text) : text;
    }
    return Object.assign(out, Object.keys(php).length ? phpCode(php) : {});
}

// --- What changed --------------------------------------------------------------

/** path → { now: Set of changed lines, was: Set of removed ones, whole } */
const changed = new Map();
const before  = {};   // path → the source as it was
const after   = {};   // path → the source as it is

function collect(repo, prefix) {
    const commit = value('--commit');
    let from, to = null;
    if (commit) { from = commit + '^'; to = commit; }
    else {
        const base = value('--since') ?? 'origin/main';
        from = git(['merge-base', 'HEAD', base], repo).trim();
    }
    const diff = git(['diff', '-U0', '--no-renames', '--no-color', '--no-ext-diff', from, ...(to ? [to] : [])], repo);
    let path = null;
    for (const line of diff.split('\n')) {
        const file = /^diff --git a\/(.+) b\/\1$/.exec(line);
        if (file) {
            path = prefix + file[1];
            changed.set(path, { now: new Set(), was: new Set(), whole: false });
            continue;
        }
        const at = path && /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
        if (!at) continue;
        const c = changed.get(path);
        for (let i = 0; i < Number(at[2] ?? 1); i++) c.was.add(Number(at[1]) + i);
        for (let i = 0; i < Number(at[4] ?? 1); i++) c.now.add(Number(at[3]) + i);
    }
    if (!to) {
        for (const file of git(['ls-files', '-o', '--exclude-standard'], repo).split('\n').filter(Boolean)) {
            changed.set(prefix + file, { now: new Set(), was: new Set(), whole: true });
        }
    }
    const show = (rev, file) => { try { return git(['show', `${rev}:${file}`], repo); } catch { return ''; } };
    for (const [p, c] of changed) {
        if (!p.startsWith(prefix) || p in after || /\.(webp|png|jpe?g|ico|woff2?|pmtiles|onnx|wasm|zip)$/.test(p)) continue;
        const file = p.slice(prefix.length);
        before[p] = c.whole ? '' : show(from, file);
        after[p]  = to ? show(to, file) : read(p);
    }
}
collect(ROOT, '');
// A module is a repository of its own (CLAUDE.md, „Layout"); one commit of ours says nothing about it.
if (!flag('--commit')) {
    for (const name of existsSync(join(ROOT, 'modules')) ? readdirSync(join(ROOT, 'modules')) : []) {
        if (!existsSync(join(ROOT, 'modules', name, '.git'))) continue;
        try { collect(join(ROOT, 'modules', name), `modules/${name}/`); } catch { /* without that branch there */ }
    }
}

const codeBefore = codeOf(before), codeAfter = codeOf(after);
/** The changed lines that hold code, as text — and the lines themselves, to find their functions. */
for (const [path, c] of changed) {
    const now = (codeAfter[path] ?? '').split('\n'), was = (codeBefore[path] ?? '').split('\n');
    if (c.whole) now.forEach((_, i) => c.now.add(i + 1));
    c.now = [...c.now].filter((n) => (now[n - 1] ?? '').trim() !== '');
    c.was = [...c.was].filter((n) => (was[n - 1] ?? '').trim() !== '');
    c.text = [...c.now.map((n) => now[n - 1]), ...c.was.map((n) => was[n - 1])].join('\n');
    c.binary = !(path in after);
    c.gone = !c.binary && after[path] === '';
}
const touched = [...changed].filter(([, c]) => c.binary || c.now.length || c.was.length);

// --- What the project looks like ---------------------------------------------

const SKIP = new Set(['.git', '.claude', 'node_modules', 'vendor', 'data', 'uploads']);
function* walk(folder) {
    for (const e of readdirSync(join(ROOT, folder), { withFileTypes: true })) {
        if (SKIP.has(e.name) || e.name.startsWith('.')) continue;
        const path = folder === '' ? e.name : `${folder}/${e.name}`;
        if (e.isDirectory()) yield* walk(path);
        else yield path;
    }
}
const files = [...walk('')];
const isTest = (p) => /^(modules\/[^/]+\/)?tests\/[^/]+\.(php|mjs)$/.test(p);
const sources = {};
for (const p of files) if (/\.(php|js|mjs)$/.test(p) && !p.includes('/lang/')) sources[p] = read(p);
const code = codeOf(sources);

/* WHAT IS A TEST says so with its last line; the rest of the folder are its
   helpers (fake_pcloud.php). This file is neither. */
const tests = files.filter((p) => isTest(p) && p !== 'tests/touched.mjs' && /All good/.test(code[p]));

const byName = new Map();
for (const p of files) byName.set(basename(p), [...(byName.get(basename(p)) ?? []), p]);
const all = new Set([...files, ...changed.keys()]);

/** The project's files a source names: as a path of ours, beside itself, or by a name that is there once.
    Only at the end of a string — „map.js reads it under that name" in a message means nothing. */
function named(path) {
    const out = new Set();
    for (const m of code[path].matchAll(/(?<=['"`\/}])[\w./-]*[\w-]\.(?:php|js|mjs|css|json|sql|txt|sh|yml)(?=['"`?])/g)) {
        const plain = m[0].replace(/^(\.{0,2}\/)+/, '');
        const beside = posix.normalize(posix.join(posix.dirname(path), m[0]));
        const once = byName.get(basename(plain)) ?? [];
        const hit = all.has(plain) ? plain : all.has(beside) ? beside : once.length === 1 ? once[0] : null;
        if (hit && hit !== path) out.add(hit);
    }
    return out;
}

const pattern = (glob) => new RegExp('^' + glob.split('**').map((part) => part.split('*')
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');

const about = new Map();   // test → { files, loads, calls, rules, names, byHand }
for (const t of tests) {
    const raw = sources[t];
    const loads = new Set();
    for (const m of code[t].matchAll(/\b(?:require|include)(?:_once)?\b[^;]*?([\w-]+\.php)/g)) loads.add(m[1]);
    const rules = [...raw.matchAll(/^\/\/ @for (.+)$/gm)].map((m) => {
        const [globs, ...when] = m[1].split(' | ');
        return { globs: globs.trim().split(/\s+/).map(pattern), when: when.length ? new RegExp(when.join(' | ').trim()) : null };
    });
    about.set(t, {
        files: named(t),
        imports: new Set([...code[t].matchAll(/\b(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"?]+)/g)]
            .map((m) => posix.normalize(posix.join(posix.dirname(t), m[1])))),
        loads,
        calls: new Set([...code[t].matchAll(/\b([a-z_]\w*)\s*\(|['"]([a-z_]\w*)['"]/g)].map((m) => m[1] ?? m[2])),
        rules,
        names: /^\/\/ @names\b/m.test(raw),
        byHand: /^\/\/ @by-hand (.+)$/m.exec(raw)?.[1] ?? null,
    });
}

/* THE TRIPWIRE: a test that goes through our folders and does not say for
   what would silently never run again. Its own scratch folder does not count. */
const mute = tests.filter((t) => about.get(t).rules.length === 0
    && code[t].split('\n').some((line) => /\breaddirSync\s*\(|\bls-files\b/.test(line)
        || (/\b(glob|scandir|\w*DirectoryIterator)\s*\(/.test(line) && /root|__DIR__|installed/i.test(line))));

// --- PHP: from a function outwards to the tests that call it --------------------

/** [name, first line, last line] of every function written at the edge of a file. */
function functionsIn(text) {
    const out = [];
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const name = /^(?:abstract |final )?function &?(\w+)/.exec(lines[i])?.[1];
        if (!name) continue;
        let end = i;
        while (end < lines.length - 1 && !/^\}/.test(lines[end]) && !/\{.*\}\s*$/.test(lines[i])) end++;
        out.push([name, i + 1, end + 1]);
    }
    return out;
}
const callers = new Map();   // function → who names it: functions, and '@path' for code outside any
{
    const bodies = [], declared = new Set();
    // A function just renamed or taken out: whoever still calls it is exactly who breaks.
    for (const [p, text] of Object.entries(codeBefore)) if (p.endsWith('.php')) for (const [name] of functionsIn(text)) declared.add(name);
    for (const p of Object.keys(code)) {
        if (!p.endsWith('.php') || isTest(p)) continue;
        const lines = code[p].split('\n');
        for (const [name, from, to] of functionsIn(code[p])) {
            declared.add(name);
            bodies.push([name, lines.slice(from, to).join('\n')]);
            for (let i = from - 1; i < to; i++) lines[i] = '';
        }
        bodies.push(['@' + p, lines.join('\n')]);
    }
    for (const [who, body] of bodies) {
        for (const m of body.matchAll(/\b([a-z_]\w*)\s*\(|'([a-z_]\w*)'/g)) {
            const name = m[1] ?? m[2];
            if (!declared.has(name) || name === who) continue;
            if (!callers.has(name)) callers.set(name, new Set());
            callers.get(name).add(who);
        }
    }
}
/* An endpoint is a step outwards too, for a test that asks it. A page is
   none: whoever names login.php reads it, and page_header() is in all of them. */
const wants = (test, who) => (who[0] === '@'
    ? who.startsWith('@api/') && about.get(test).files.has(who.slice(1))
    : about.get(test).calls.has(who));
/** A hand-written line fits this file, so it alone decides. */
const ruled = (test, path) => about.get(test).byHand !== null || about.get(test).rules.some((r) => r.globs.some((g) => g.test(path)));

/** The nearest tests around a name in $path, going outwards by $next; each with the way it was reached. */
function nearest(path, start, next, steps, asks) {
    let ring = new Map(start.map((name) => [name, name]));
    const seen = new Set(start);
    for (let step = 0; step <= steps; step++) {
        const hits = new Map();
        for (const t of tests) {
            if (ruled(t, path)) continue;
            for (const [name, way] of ring) if (asks(t, name)) { hits.set(t, way); break; }
        }
        if (hits.size) return hits;
        const out = new Map();
        for (const [name, way] of ring) {
            for (const n of next(name)) if (!seen.has(n)) { seen.add(n); out.set(n, `${n} → ${way}`); }
        }
        ring = out;
    }
    return new Map();
}

const importers = new Map();
for (const p of Object.keys(code)) {
    if (!/\.js$/.test(p)) continue;
    for (const m of code[p].matchAll(/\b(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
        const to = posix.normalize(posix.join(posix.dirname(p), m[1]));
        if (!importers.has(to)) importers.set(to, new Set());
        importers.get(to).add(p);
    }
}

// --- Which tests ----------------------------------------------------------------

const chosen = new Map();   // test → why
const quiet  = [];          // what no test has anything to say about
const wide   = [];          // what too many use
const choose = (test, why) => { if (!chosen.has(test)) chosen.set(test, why); };

for (const [path, c] of touched) {
    let hit = false;
    const take = (t, why) => { choose(t, why); hit = true; };
    const takeAll = (hits, what) => {
        if (hits.size > MANY && !flag('--wide')) { wide.push(`${what} — used by ${hits.size} tests`); hit = true; return; }
        for (const [t, way] of hits) take(t, way);
    };

    if (tests.includes(path)) take(path, 'changed itself');
    for (const t of tests) {
        const a = about.get(t);
        if (a.rules.some((r) => r.globs.some((g) => g.test(path)) && (!r.when || r.when.test(c.text)))) take(t, path);
        // Read as text, not loaded: its wording is the question.
        else if (!ruled(t, path) && a.files.has(path) && path.endsWith('.php') && !isTest(path) && !a.loads.has(basename(path))) take(t, `reads ${path}`);
    }

    if (path.endsWith('.php') && !isTest(path)) {
        const inside = (text, lines) => {
            const all = functionsIn(text), names = new Set();
            let outside = false;
            for (const n of lines) {
                const f = all.find(([, from, to]) => n >= from && n <= to);
                if (f) names.add(f[0]); else outside = true;
            }
            return [names, outside];
        };
        const [now, looseNow] = inside(codeAfter[path] ?? '', c.now);
        const [was, looseWas] = inside(codeBefore[path] ?? '', c.was);
        for (const name of new Set([...now, ...was])) {
            takeAll(nearest(path, [name], (n) => callers.get(n) ?? [], 3, wants), `${name}()`);
        }
        if (looseNow || looseWas) {
            const loading = tests.filter((t) => !ruled(t, path) && about.get(t).files.has(path));
            takeAll(new Map(loading.map((t) => [t, path])), path);
        }
    } else if (!path.endsWith('.php') || isTest(path)) {
        takeAll(nearest(path, [path], (p) => importers.get(p) ?? [], /\.js$/.test(path) ? 2 : 0,
            (t, p) => (p === path ? about.get(t).files : about.get(t).imports).has(p)), path);
    }
    if (!hit && /\.(php|js|mjs|sql)$/.test(path) && path !== 'tests/touched.mjs') quiet.push(path);
}

// --- Say it, and run --------------------------------------------------------------

let failed = 0;
console.log(touched.length === 0 ? 'Nothing that runs has changed.' : `${touched.length} changed file(s) with more than comments in them`);

for (const t of mute) {
    failed++;
    console.log(`  FAILED: ${t} goes through whole folders and does not say for which files it runs (// @for …, see tests/touched.mjs)`);
}

/* THE SYNTAX, always: it costs nothing and is all a reworded label needs.
   The scripts go through node as modules in tests/module.mjs. */
const php = touched.filter(([p, c]) => p.endsWith('.php') && !c.gone).map(([p]) => p);
if (php.length && !flag('--commit') && !flag('--list')) {
    let bad = 0;
    for (const p of php) {
        const run = spawnSync('php', ['-l', join(ROOT, p)], { encoding: 'utf8' });
        if (run.status !== 0) { bad++; failed++; console.log(`  FAILED: ${p} — ${(run.stdout + run.stderr).trim().split('\n')[0]}`); }
    }
    if (!bad) console.log(`  ok    ${php.length} PHP file(s) parse`);
}

/* THE CONFIGURATION is not in the repository, so a worktree has none; the
   main checkout's is taken (MAP_CONFIG, includes/bootstrap.php). */
const env = { ...process.env };
if (!env.MAP_CONFIG && !existsSync(join(ROOT, 'config.php'))) {
    const main = /^worktree (.+)$/m.exec(git(['worktree', 'list', '--porcelain']))?.[1];
    if (main && existsSync(join(main, 'config.php'))) env.MAP_CONFIG = join(main, 'config.php');
}

/* ONE AFTER THE OTHER: several write the same rows of the local database and
   break each other side by side (block.php and gather.php, 25.12.2026). */
for (const [t, why] of [...chosen].sort(([a], [b]) => a.localeCompare(b))) {
    const a = about.get(t);
    const tool = t.endsWith('.php') ? 'php' : 'node';
    if (a.byHand) { console.log(`  hand  ${t} — ${a.byHand}`); continue; }
    const names = a.names ? touched.filter(([p, c]) => !c.gone && a.rules.some((r) => r.globs.some((g) => g.test(p)))).map(([p]) => basename(p)) : [];
    if (flag('--list')) { console.log(`  test  ${tool} ${[t, ...names].join(' ')}   (${why})`); continue; }
    const start = Date.now();
    const run = spawnSync(tool, [join(ROOT, t), ...names], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 1 << 28 });
    const lines = (run.stdout + run.stderr).trimEnd().split('\n');
    const good = run.status === 0 && /All good/.test(lines.at(-1));
    console.log(`  ${good ? 'ok   ' : 'FAILED:'} ${t}  ${((Date.now() - start) / 1000).toFixed(1)} s   (${why})`);
    if (good) continue;
    failed++;
    const told = lines.filter((l) => /FAILED|Fatal|Error|Exception/.test(l));
    for (const l of (told.length ? told : lines.slice(-8)).slice(0, 20)) console.log('          ' + l.trim());
}

for (const w of wide) console.log(`  wide  ${w}; not run, --wide does`);
if (quiet.length) console.log(`  no test looks at: ${quiet.join(', ')}`);

console.log(failed === 0 ? '\nAll good.' : `\n${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
