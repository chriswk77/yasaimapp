/**
 * CATEGORIES AND SERIES — how the measures of a find are sorted.
 *
 * THIRTEEN COARSE CATEGORIES, AND BELOW THEM NAMES OF ONE'S OWN
 * (29.12.2026: „Es wäre praktischer, wenn ich quasi genau diese Sachen selbst
 * dazufügen könnte, Lamprozystiden, oder was auch immer. Dass wir gar nicht
 * so sehr diese Vorauswahl machen, weil die ist sehr unübersichtlich. Sondern
 * dass wir komplett umstellen auf eigene Namen. Aber schon in der groben
 * Kategorie Zystiden bleiben … damit wir die richtigen Werkzeuge eben
 * haben"). Until that day the menu held twenty-two layers — a layer the PLACE
 * a structure sits (Cheilozystiden, Hyphen Stiel) —, and a list of fixed
 * marks under some of them the KIND (Chrysozystide). Whoever had two kinds of
 * spores, with and without a perispore, or an ascus with four large and four
 * small ones, had no place for the second row of numbers.
 *
 * Now the CATEGORY says only what is measured and which tools fit (layerTools
 * in photowindow.js); everything finer is a SERIES with a name the user gives
 * it. Each series has its own numbers, its own curve, its own switch in the
 * head; summed up are several only where one asks for it.
 *
 * NOTHING STORED WAS TOUCHED. A measure still carries what it always did, its
 * `label` and perhaps a `mark`, and THE TWO TOGETHER ARE ITS SERIES. An old
 * „Cheilozystiden" is the series „Cheilocystidia" in the category „Zystiden",
 * an old one with the mark „Lamprozystide" the series „Cheilocystidia ·
 * Lamprocystidium" beside it. The numbers of an old measure, its margin, its
 * reading of the length (measurestats.js, both by the label) and every plate
 * that names its row by the label stay what they were.
 *
 * TWO KINDS OF A NAME, told apart by one sign. „without Perispor" says
 * something about the spores and stands behind their word: „Spores · without
 * Perispor". „Lamprocystidia" is a whole name and stands alone. Which of the
 * two a typed name is gets decided ONCE, when it is typed (seriesTyped: does
 * it name the structure itself?), and is written into the mark: a mark that
 * begins with „=" is the whole name. Decided anew at every place that shows
 * it, the browser, the plate and the report would each have needed the same
 * list of word stems, and an old mark — „Chrysozystide" under two different
 * places — could not be told from a new name at all.
 *
 * RENAMING THEREFORE CHANGES THE MARK AND NEVER THE LABEL (seriesTyped with a
 * `label`). The other way would have moved a series to another label with
 * another margin and another reading of its bent lengths: a new name would
 * have changed the numbers.
 *
 * Pure functions only; photowindow.js, plateparts.js and plates.js build on
 * them. A SMALL TWIN: measure_series_name() in includes/measures.php, for the
 * report the server writes; tests/measureseries.mjs and tests/measures.php
 * hold the two to the same words.
 */

import { vocab, vocabStored } from './vocabulary.js';
import { measureLabel, measureMark, CROP_LAYER } from './measurestats.js';

/** The categories in the order the quick switches stand: what every
 *  description begins with, then the fruit body from the outside in. */
export const CATEGORIES = ['Sporen', 'Konidien', 'Lamellen', 'Poren', 'Velum', 'Basidien', 'Zystiden', 'Capillitium',
    'Asci', 'Paraphysen', 'Excipulum', 'Haare', 'Hyphen'];

/* The labels that are finer than a category, each in its place from the
   outside in — the layers of before 29.12.2026, and the names the user is
   offered first today. „Generative Hyphen", „Skeletthyphen", „Bindehyphen",
   „Hyphen Trama" and „Chrysozystiden" were layers for a few weeks in autumn
   2026 and some measures still carry them. */
const FINER = {
    Zystiden: ['Pileozystiden', 'Pleurozystiden', 'Cheilozystiden', 'Kaulozystiden', 'Chrysozystiden'],
    Haare: ['Huthaare', 'Stielhaare', 'Randhaare'],
    Hyphen: ['Hyphen Hutdeckschicht', 'Hyphen Kontext', 'Hyphen Trama', 'Hyphen hymenial', 'Hyphen Stiel', 'Myzel',
        'Generative Hyphen', 'Skeletthyphen', 'Bindehyphen'],
};
const CATEGORY = new Map([
    ...CATEGORIES.map((c) => [c, c]),
    ...Object.entries(FINER).flatMap(([c, labels]) => labels.map((l) => [l, c])),
]);

/** The category of a label — null for a writing layer, the cutouts, or a layer the app never had. */
export const categoryOf = (label) => CATEGORY.get(label) ?? null;

/* --- The key ---------------------------------------------------------------
   Label and mark in one string, so everything that goes by the layer on view
   (a Map, a <select>, a comparison) goes by the series now. A line break
   between them: no name typed on one line can hold it. */

/** The key of a label and a mark. */
export const seriesKey = (label, mark = '') => (mark ? label + '\n' + mark : label);

/** A key's {label, mark}. */
export function seriesSplit(key) {
    const at = String(key ?? '').indexOf('\n');
    return at < 0 ? { label: String(key ?? ''), mark: '' } : { label: key.slice(0, at), mark: key.slice(at + 1) };
}

/** The series a measure belongs to. A cutout has none: it is sorted by its own name (measureCrop). */
export const seriesOf = (m) => (m.type === 'crop' ? CROP_LAYER : seriesKey(measureLabel(m), measureMark(m)));

/** The category of a series' key, or null. */
export const seriesCategory = (key) => categoryOf(seriesSplit(key).label);

/** Write a series onto a measure. */
export function seriesSet(m, key) {
    const { label, mark } = seriesSplit(key);
    m.label = label;
    if (mark === '') delete m.mark;
    else m.mark = mark;
    return m;
}

/* --- The name ------------------------------------------------------------- */

/** Is the mark a whole name („=Lamprocystidia"), not an addition to the label? */
export const markWhole = (mark) => typeof mark === 'string' && mark.startsWith('=');

/** A mark's word as it is read, without its sign. */
export const markWord = (mark, word = vocab) => word(markWhole(mark) ? mark.slice(1) : String(mark ?? ''));

/** A series by its name: „Cheilocystidia", „Spores · without Perispor", „Lamprocystidia". */
export function seriesName(key, word = vocab) {
    const { label, mark } = seriesSplit(key);
    if (mark === '') return word(label);
    return markWhole(mark) ? markWord(mark, word) : `${word(label)} · ${markWord(mark, word)}`;
}

/** What one would type to get this series: the addition alone where the category's word stands in front by itself. */
export function seriesTypedAs(key) {
    const { label, mark } = seriesSplit(key);
    return mark !== '' && !markWhole(mark) && categoryOf(label) === label ? markWord(mark) : seriesName(key);
}

/* DOES A TYPED NAME NAME THE STRUCTURE ITSELF? „Lamprocystidia", „Pleuro mit
   Kristallen" and „Spores without Perispor" do and stand alone; „without
   Perispor", „large" do not, and the category's word goes in front of them.
   The word „Perispor" must not count as one that names the spores, hence the
   beginning of a word there. Both spellings, the German and the Latin one. */
const NAMES_ITSELF = {
    Sporen: /(^|[^\p{L}])(asco|basidio|chlamydo|blasto|arthro|zygo|uredo|teleuto|telio|aecidio)?spor/iu,
    Konidien: /[ck]onidi/iu,
    Lamellen: /lamell|(^|[^\p{L}])gills?([^\p{L}]|$)/iu,
    Poren: /(^|[^\p{L}])por(en?|us|i|es?)([^\p{L}]|$)/iu,
    Velum: /(^|[^\p{L}])vel(um|a|ar)/iu,
    Basidien: /basidi(a|en|um|ol)/iu,
    Zystiden: /[zc]ystid|(^|[^\p{L}])(cheilo|pleuro|[ck]aulo|pileo|lampro|chryso|gloeo|lepto|ma[ck]ro|met(a|ulo))|(^|[^\p{L}])set(a|ae|en)([^\p{L}]|$)|ex[ck]res/iu,
    Capillitium: /[ck]apilliti/iu,
    Asci: /(^|[^\p{L}])as[ck](i|us)([^\p{L}]|$)/iu,
    Paraphysen: /paraphys/iu,
    Excipulum: /ex[czk]ipul/iu,
    Haare: /haar|hair|(^|[^\p{L}])set(a|ae|en)([^\p{L}]|$)/iu,
    Hyphen: /hyph|my[zc]el|ex[ck]res/iu,
};

/** How long a series' name may be (photos.php and plates.php cut there). */
export const SERIES_NAME_MAX = 60;

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The series a typed name means.
 *
 *  - A name the find already has IS that series: typed twice, there are not
 *    two rows of the same name.
 *  - One of the finer labels of this category („Cheilocystidia") is that
 *    label, so new measures join the old ones — for a new series; one being
 *    renamed keeps its label (the head of this file says why).
 *  - The category's own word clears the name.
 *
 * @param {string} typed
 * @param {string} category one of CATEGORIES
 * @param {{existing?: string[], label?: ?string}} rest the keys of the find's
 *        series in this category (without the one being renamed), and the label
 *        to keep when renaming
 * @returns {?string} the key, or null for an empty name
 */
export function seriesTyped(typed, category, { existing = [], label = null } = {}) {
    const text = String(typed ?? '').replace(/\s+/g, ' ').trim().replace(/^=+\s*/, '').slice(0, SERIES_NAME_MAX).trim();
    if (text === '') return null;
    const known = (key) => existing.find((k) => same(seriesName(k), seriesName(key))) ?? key;
    const named = existing.find((k) => same(seriesName(k), text));
    if (named !== undefined) return named;
    const base = label ?? category;
    // The word in front typed along („Spores · with Perispor") is not typed twice.
    const front = [vocab(base), base].find((w) => text.toLowerCase().startsWith(w.toLowerCase() + ' · '));
    if (front !== undefined) {
        const rest = vocabStored(text.slice(front.length + 3));
        return known(seriesKey(base, rest));
    }
    if (same(text, vocab(base)) || same(text, base)) return known(base);
    const stored = vocabStored(text);
    if (label === null && stored !== category && categoryOf(stored) === category) return known(stored);
    return known(seriesKey(base, NAMES_ITSELF[category]?.test(text) ? '=' + stored : stored));
}

/* --- Suggestions while typing --------------------------------------------- */

/* The words a category is likely to want, beside its finer labels — as they
   are stored, shown international (vocabulary.js). They only feed the list
   under the field: nothing of them stands anywhere until it is typed. */
const WORDS = {
    Zystiden: ['Pleurozystiden', 'Cheilozystiden', 'Kaulozystiden', 'Pileozystiden', 'Lamprozystiden', 'Chrysozystiden',
        'Gloeozystiden', 'Leptozystiden', 'Seten', 'Exkreszenzen'],
    Haare: ['Huthaare', 'Stielhaare', 'Randhaare', 'Seten Hut', 'Seten Stiel'],
    Hyphen: ['Hyphen Hutdeckschicht', 'Hyphen Kontext', 'Hyphen hymenial', 'Hyphen Stiel', 'Myzel', 'Generative Hyphen',
        'Skeletthyphen', 'Bindehyphen', 'Setalhyphen', 'Exkreszenzen'],
    Velum: ['Velum Hut', 'Velum Stiel'],
};

/** The names a category offers of itself, as one reads them. */
export const seriesWords = (category) => (WORDS[category] ?? []).map((w) => vocab(w));

/**
 * What the list under the field shows for a typed beginning: names that begin
 * so, then those with a word that does, then those that hold it anywhere —
 * within each the order they came in (one's own before the stock's). An empty
 * field shows them all, or one would not know there is anything to pick.
 */
export function seriesSuggest(typed, names, max = 8) {
    const text = String(typed ?? '').trim().toLowerCase();
    const once = names.filter((n, i) => n !== '' && names.findIndex((x) => same(x, n)) === i);
    if (text === '') return once.slice(0, max);
    const rank = (n) => {
        const at = n.toLowerCase().indexOf(text);
        return at < 0 ? 3 : at === 0 ? 0 : /[\p{L}\p{N}]/u.test(n[at - 1]) ? 2 : 1;
    };
    return once.map((n) => [rank(n), n]).filter(([r]) => r < 3).sort((a, b) => a[0] - b[0]).map(([, n]) => n).slice(0, max);
}

/* --- Order, and the find's series ----------------------------------------- */

/** The keys in the order they stand: by category, a finer label by its place, the unnamed series before the named, those in the order met. */
export function seriesSort(keys) {
    const place = (key) => {
        const { label, mark } = seriesSplit(key);
        const c = categoryOf(label);
        const at = c === null ? CATEGORIES.length : CATEGORIES.indexOf(c);
        const finer = c === null ? 0 : (FINER[c] ?? []).indexOf(label) + 1;   // the category itself is 0
        return [at, finer, mark === '' ? 0 : 1];
    };
    return keys.map((k, i) => [...place(k), i, k])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3])
        .map((x) => x[4]);
}

/** Every series the given pictures' measures belong to, in their order (seriesSort). `keep` narrows to some measures. */
export function seriesIn(measures, keep = () => true) {
    const keys = new Set();
    for (const m of measures) if (m.type !== 'crop' && keep(m)) keys.add(seriesOf(m));
    return seriesSort([...keys]);
}

/* --- What a plate's picture ticks ------------------------------------------
   A picture cell on a plate says whose measures and whose writing it shows
   (cell.measures, cell.notes), by LABEL until 29.12.2026. Such an entry goes
   on meaning all of that label. A new tick names one series: the label, a line
   break, the mark — and „=" with nothing behind it for the unnamed one, which
   would otherwise read as the whole label. */

/** The entry for one series alone. */
export function seriesTick(key) {
    const { label, mark } = seriesSplit(key);
    return label + '\n' + (mark === '' ? '=' : mark);
}

/** Does the list show this measure? */
export const seriesTicked = (list, m) => list.includes(measureLabel(m)) || list.includes(seriesTick(seriesOf(m)));

/** The list with one series switched on or off. `here`: the picture's own series — an old entry for the whole label is taken apart into them first. */
export function seriesTickSet(list, key, on, here) {
    const { label } = seriesSplit(key);
    const apart = list.flatMap((entry) => (entry === label
        ? here.filter((k) => seriesSplit(k).label === label).map(seriesTick) : [entry]));
    const others = apart.filter((entry) => entry !== seriesTick(key));
    return on ? [...others, seriesTick(key)] : others;
}

/* --- A plate follows a renamed series -------------------------------------- */

/**
 * One layout after a series was renamed, joined into another, or stopped
 * being the only one of its label. In place; true where something changed.
 * THE TWIN of plate_series_follow() in includes/plates.php: the server does
 * the same to every stored plate of the find, this one to the plate that is
 * open and to what it counts as saved (plates.js).
 *
 * `alone`: it was the ONLY series of its label. A block without a mark means
 * „all of the label"; as long as there was one series, that was it, and the
 * block now says so — or the spores with a perispore, measured tomorrow, would
 * walk into the row of those without.
 */
export function plateSeriesFollow(layout, { from, to, alone }) {
    const a = seriesSplit(from), b = seriesSplit(to);
    let hit = false;
    const block = (d) => {
        if (!d || !['values', 'plot', 'row'].includes(d.kind) || typeof d.crop === 'string' || d.layer !== a.label) return;
        const all = typeof d.mark !== 'string';
        if (all ? !alone : d.mark !== a.mark) return;
        if (d.layer === b.label && d.mark === b.mark) return;
        d.layer = b.label;
        d.mark = b.mark;
        hit = true;
    };
    const ticks = (list) => {
        if (!Array.isArray(list)) return list;
        const out = [...new Set(list.map((entry) => (entry === seriesTick(from) || (alone && entry === a.label) ? seriesTick(to) : entry)))];
        if (JSON.stringify(out) !== JSON.stringify(list)) hit = true;
        return out;
    };
    const cell = (n) => {
        if (!n) return;
        if (n.t === 'split') { (n.kids ?? []).forEach(cell); return; }
        block(n.block);
        for (const key of ['notes', 'measures']) if (n[key] !== undefined) n[key] = ticks(n[key]);
        /* The bracket behind a name follows too. The old word stays beside
           the new one: a picture may hold it from another series, and what no
           measure carries is not shown (plateparts.js, pictureLabel). */
        if (a.mark !== '' && b.mark !== '' && a.mark !== b.mark && Array.isArray(n.labelMarks)
            && n.labelMarks.includes(a.mark) && !n.labelMarks.includes(b.mark)) {
            n.labelMarks = [...n.labelMarks, b.mark];
            hit = true;
        }
        for (const item of n.items ?? []) {
            if (item?.kind === 'inset') cell(item.cell);
            else block(item);
        }
    };
    for (const page of layout?.pages ?? []) cell(page?.root);
    return hit;
}
