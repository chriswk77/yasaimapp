/**
 * Tests the categories and series of the measures
 * (assets/js/measureseries.js, 29.12.2026): what a typed name becomes, how a
 * series is shown, and what a plate does when one is renamed. The names are
 * held by tests/measures.php too, the plate's following by tests/plates.php —
 * the server's twins.
 *
 *   node tests/measureseries.mjs
 */

import {
    CATEGORIES, categoryOf, seriesKey, seriesSplit, seriesOf, seriesSet, seriesName, seriesTyped, seriesWords, seriesBegin,
    seriesSuggest, seriesSort, seriesIn, seriesTick, seriesTicked, seriesTickSet, plateSeriesFollow, platePartFollow,
} from '../assets/js/measureseries.js';

let failed = 0;
function check(b, what) {
    if (b) { console.log(`  ok    ${what}`); } else { failed++; console.log(`  FAILED: ${what}`); }
}
const is = (got, want, what) => check(JSON.stringify(got) === JSON.stringify(want), `${what}${JSON.stringify(got) === JSON.stringify(want) ? '' : ` — got ${JSON.stringify(got)}`}`);

console.log('Categories');
check(CATEGORIES.length === 13 && new Set(CATEGORIES).size === 13, 'thirteen of them');
is(['Cheilozystiden', 'Huthaare', 'Myzel', 'Skeletthyphen', 'Sporen'].map(categoryOf), ['Zystiden', 'Haare', 'Hyphen', 'Hyphen', 'Sporen'],
    'the labels of before stand in their category');
is([categoryOf('Beschriftung'), categoryOf('Mein Merkmal')], [null, null], 'a writing layer and a word of one\'s own have none');

console.log('\nThe name of a series — the same words as tests/measures.php');
for (const [label, mark, shown] of [
    ['Sporen', '', 'Spores'], ['Sporen', 'without Perispor', 'Spores without Perispor'],
    ['Sporen', '=without peri-spore', 'without peri-spore'], ['Cheilozystiden', 'Seta', 'Cheilocystidia · Seta'],
    ['Cheilozystiden', '', 'Cheilocystidia'], ['Cheilozystiden', 'Lamprozystide', 'Cheilocystidia · Lamprocystidium'],
    ['Zystiden', '=Lamprozystiden', 'Lamprocystidia'], ['Cheilozystiden', '=Pleuro mit Kristallen', 'Pleuro mit Kristallen'],
    ['Mein Merkmal', 'groß', 'Mein Merkmal groß'],
]) is(seriesName(seriesKey(label, mark)), shown, `„${shown}"`);
is(seriesSplit(seriesKey('Sporen', 'a · b')), { label: 'Sporen', mark: 'a · b' }, 'key and back');
is(seriesOf({ type: 'rect' }), 'Sporen', 'a measure of before the labels is a spore');
is(seriesOf({ type: 'crop', label: 'Asci', mark: 'x' }), 'Ausschnitte', 'a cutout belongs to no series');
is(seriesSet(seriesSet({ type: 'line' }, 'Sporen\nlarge'), 'Asci'), { type: 'line', label: 'Asci' }, 'moved into an unnamed series, the mark goes');

console.log('\nA new series, typed');
const fresh = (typed, category, existing = []) => seriesTyped(typed, category, { existing });
is(fresh('Spores without Perispor', 'Sporen'), 'Sporen\n=Spores without Perispor', 'the name is what was typed');
is(fresh('without peri-spore', 'Sporen'), 'Sporen\n=without peri-spore', '… nothing is put in front of it');
is(fresh('mature spores', 'Sporen'), 'Sporen\n=mature spores', '… and nothing asked of where the word stands');
is(fresh('Spores - losing Perispor', 'Sporen'), 'Sporen\n=Spores - losing Perispor', 'a dash is a dash');
is(fresh('Cheilocystidia', 'Zystiden'), 'Cheilozystiden', 'a finer label is that label: new measures join the old ones');
is([fresh('Metuloids', 'Zystiden'), categoryOf('Metuloide')], ['Metuloide', 'Zystiden'], '… the metuloids too, a cystidium by its kind');
is(fresh('cheilozystiden', 'Zystiden', ['Cheilozystiden']), 'Cheilozystiden', '… in German and small letters too');
is([fresh('sporen', 'Sporen'), fresh('spores', 'Sporen', ['Sporen\n=large'])], ['Sporen', 'Sporen'], 'small letters make no second series of the same name');
is(fresh('Cheilocystidia with crystals', 'Zystiden'), 'Cheilozystiden\n=Cheilocystidia with crystals', '… and what begins with it lies under it');
is(fresh('Lamprocystidia', 'Zystiden'), 'Zystiden\n=Lamprozystiden', 'a kind, stored as the table has it');
is(fresh('  = large   ones ', 'Asci'), 'Asci\n=large ones', 'the sign itself cannot be typed, blanks are one');
is([fresh('', 'Asci'), fresh('   ', 'Asci'), fresh(' = ', 'Asci')], [null, null, null], 'nothing typed is no name');
is(fresh('spores without perispor', 'Sporen', ['Sporen', 'Sporen\nwithout Perispor']), 'Sporen\nwithout Perispor', 'a name the find has already is that series, an old one too');
is(fresh('Spores', 'Sporen', ['Sporen\n=large']), 'Sporen', 'the category\'s word is the unnamed series');
is(fresh('Lamprocystidia', 'Zystiden', ['Cheilozystiden\n=Lamprozystiden']), 'Cheilozystiden\n=Lamprozystiden', '… by the name one reads, whatever lies beneath');
check([...seriesSplit(fresh('x'.repeat(200), 'Sporen')).mark].length === 60, 'as long as the server keeps it');
is([seriesBegin('Sporen'), seriesBegin('Asci'), seriesBegin('Zystiden')], ['Spores ', 'Asci ', ''], 'the field begins with the word to write on from, or with the list');

console.log('\nOne renamed keeps its label');
const renamed = (typed, label, existing = []) => seriesTyped(typed, categoryOf(label), { label, existing });
is(renamed('Spores without Perispor', 'Sporen'), 'Sporen\n=Spores without Perispor', 'the ordinary spore series gets its name');
is(renamed('Spores', 'Sporen'), 'Sporen', '… and loses it again');
is(renamed('Lamprocystidia', 'Cheilozystiden'), 'Cheilozystiden\n=Lamprozystiden', 'another name, the same label below');
is(renamed('Pleurocystidia', 'Cheilozystiden'), 'Cheilozystiden\n=Pleurozystiden', '… even another place\'s name');
is(renamed('Pleurocystidia', 'Cheilozystiden', ['Pleurozystiden']), 'Pleurozystiden', 'the name of another series joins it');

console.log('\nSuggestions while typing');
const words = ['ohne Kristalle', ...seriesWords('Zystiden')];
is(seriesSuggest('che', words)[0], 'Cheilocystidia', '„che" and Enter');
is(seriesSuggest('kris', words), ['ohne Kristalle'], 'a word inside a name of one\'s own is found');
is(seriesSuggest('lep', words)[0], 'Leptocystidia', '… and the beginning goes before the middle');
is(seriesSuggest('', ['a', 'A', 'b'], 8), ['a', 'b'], 'an empty field shows them all, each once');
is(seriesSuggest('xyz', words), [], 'nothing fits: no list');

console.log('\nTheir order');
is(seriesSort(['Hyphen Stiel', 'Zystiden\n=X', 'Cheilozystiden\nLamprozystide', 'Sporen\nb', 'Cheilozystiden', 'Mein Merkmal', 'Sporen', 'Sporen\na', 'Beschriftung', 'Pileozystiden']),
    ['Sporen', 'Sporen\nb', 'Sporen\na', 'Zystiden\n=X', 'Pileozystiden', 'Cheilozystiden', 'Cheilozystiden\nLamprozystide', 'Hyphen Stiel', 'Mein Merkmal', 'Beschriftung'],
    'by category, the places from the outside in, the unnamed first, the rest as met');
is(seriesIn([{ type: 'line', label: 'Asci', mark: 'large' }, { type: 'crop', label: 'Asci' }, { type: 'rect' }]), ['Sporen', 'Asci\nlarge'], 'the series of a picture, its cutouts aside');

console.log('\nWhat a plate\'s picture ticks');
const M = (label, mark) => ({ type: 'rect', label, ...(mark ? { mark } : {}) });
check(seriesTicked(['Sporen'], M('Sporen', 'large')) && seriesTicked(['Sporen'], M('Sporen')), 'an old entry goes on meaning the whole label');
check(seriesTicked(['Sporen\n='], M('Sporen')) && !seriesTicked(['Sporen\n='], M('Sporen', 'large')), 'the unnamed series alone');
const here = ['Sporen', 'Sporen\nlarge', 'Asci'];
is(seriesTickSet(['Sporen', 'Beschriftung'], 'Sporen\nlarge', false, here), ['Sporen\n=', 'Beschriftung'], 'one switched off: the old entry is taken apart first');
is(seriesTickSet([], 'Asci', true, here), ['Asci\n='], 'one switched on');
is(seriesTickSet(['Asci\n='], 'Asci', true, here), ['Asci\n='], '… once');

console.log('\nA plate follows — the same cases as tests/plates.php');
const page = () => ({ pages: [{ root: { t: 'split', kids: [
    { t: 'cell', block: { kind: 'row', layer: 'Sporen', mark: null }, items: [
        { kind: 'values', layer: 'Sporen', mark: '' }, { kind: 'inset', cell: { t: 'cell', block: { kind: 'plot', layer: 'Sporen', mark: 'large' } } }] },
    { t: 'cell', pic: 'photo:1', block: null, notes: ['Beschriftung'], measures: ['Sporen', 'Asci\nlarge'], labelMarks: ['large'], items: [] },
    { t: 'cell', block: { kind: 'row', layer: 'Ausschnitte', crop: 'Sporen' }, items: [] },
] } }] });
const kids = (l) => l.pages[0].root.kids;
let l = page();
check(plateSeriesFollow(l, { from: 'Sporen', to: 'Sporen\nwithout Perispor', alone: true })
    && kids(l)[0].block.mark === 'without Perispor' && kids(l)[0].items[0].mark === 'without Perispor'
    && kids(l)[0].items[1].cell.block.mark === 'large', 'the only series renamed: a row of the whole label and the unnamed values follow, another mark stays');
is([kids(l)[1].measures, kids(l)[1].notes, kids(l)[2].block.crop], [['Sporen\nwithout Perispor', 'Asci\nlarge'], ['Beschriftung'], 'Sporen'], '… the picture\'s tick too, the writing and the cutouts stay');
l = page();
check(plateSeriesFollow(l, { from: 'Sporen', to: 'Sporen\nwithout Perispor', alone: false })
    && kids(l)[0].block.mark === null && kids(l)[0].items[0].mark === 'without Perispor' && kids(l)[1].measures[0] === 'Sporen',
'one of several renamed: what shows the whole label goes on showing all of it');
l = page();
check(plateSeriesFollow(l, { from: 'Sporen', to: 'Sporen', alone: true }) && kids(l)[0].block.mark === '' && kids(l)[1].measures[0] === 'Sporen\n='
    && !plateSeriesFollow(l, { from: 'Sporen', to: 'Sporen', alone: true }), 'a second series beside the only one: „all of it" becomes „this one", and once is enough');
l = page();
check(plateSeriesFollow(l, { from: 'Sporen\nlarge', to: 'Sporen\n=Macrospores', alone: false })
    && kids(l)[0].items[1].cell.block.mark === '=Macrospores', 'an inset\'s block follows');
is(kids(l)[1].labelMarks, ['large', '=Macrospores'], 'the bracket behind a picture\'s name gets the new word beside the old');

// The last of one kind left its series, the series goes on („Gehört zu: …", 01.01.2027).
const kindPage = () => ({ pages: [{ root: { t: 'split', kids: [
    { t: 'cell', labelMarks: ['large', 'Keimporus'], block: { kind: 'row', layer: 'Sporen', mark: 'large', part: 'Keimporus' }, items: [
        { kind: 'values', layer: 'Sporen', mark: 'large', lines: ['range', 'part:Keimporus'] }, { kind: 'plot', layer: 'Sporen', mark: null, part: 'Keimporus' }] },
    { t: 'cell', block: { kind: 'plot', layer: 'Sporen', mark: 'large' }, items: [] },
    { t: 'cell', pic: 'photo:1', block: null, notes: [], measures: ['Sporen\nlarge'], labelMarks: ['large'], items: [] },
] } }] });
const kindsNow = (l) => [kids(l)[0].block.mark, kids(l)[0].items[0].mark, kids(l)[0].items[1].mark, kids(l)[1].block.mark, kids(l)[2].measures[0], kids(l)[0].labelMarks, kids(l)[2].labelMarks];
const kind = { from: 'Sporen\nlarge', to: 'Sporen\nsmall', alone: false };
l = kindPage();
plateSeriesFollow(l, { ...kind, part: 'Keimporus' });
is(kindsNow(l), ['small', 'large', null, 'large', 'Sporen\nlarge', ['large', 'Keimporus', 'small'], ['large']], 'the last germ pore left: its row follows, the spores\' curve, the numbers and the picture stay');
l = kindPage();
plateSeriesFollow(l, { ...kind, part: '' });
is(kindsNow(l), ['large', 'small', null, 'small', 'Sporen\nlarge', ['large', 'Keimporus'], ['large']], 'the last spore left: curve and numbers follow, the germ pore\'s row stays');
l = kindPage();
plateSeriesFollow(l, { from: 'Sporen\nlarge', to: 'Konidien', alone: true, part: 'Keimporus' });
is([kids(l)[0].block.layer, kids(l)[0].items[1].layer, kids(l)[0].items[1].mark, kids(l)[1].block.layer], ['Konidien', 'Konidien', '', 'Sporen'], 'into another label, and none of its kind left: what shows all of the label follows too');

console.log('\nA plate follows a part measure — the same cases as tests/plates.php');
const partPage = () => ({ pages: [{ root: { t: 'split', kids: [
    { t: 'cell', labelMarks: ['large', 'Keimporus'], block: { kind: 'row', layer: 'Sporen', mark: null, part: 'Keimporus' }, items: [
        { kind: 'values', layer: 'Sporen', mark: 'large', lines: ['range', 'part:Keimporus', 'part:Apikulus'] },
        { kind: 'inset', cell: { t: 'cell', block: { kind: 'plot', layer: 'Sporen', mark: '', part: 'Keimporus' } } }] },
    { t: 'cell', labelMarks: ['Keimporus'], block: { kind: 'row', layer: 'Asci', mark: null, part: 'Keimporus' }, items: [] },
    { t: 'cell', block: { kind: 'row', layer: 'Sporen', mark: '', part: null }, items: [] },
] } }] });
const partsNow = (l) => [kids(l)[0].block.part, kids(l)[0].items[1].cell.block.part, kids(l)[0].items[0].lines.slice(1), kids(l)[1].block.part, kids(l)[2].block.part];
const pore = { layer: 'Sporen', mark: '', from: 'Keimporus', to: 'Porus' };
l = partPage();
check(platePartFollow(l, { ...pore, alone: true }), 'the last line of the part in the layer: something follows');
is(partsNow(l), ['Porus', 'Porus', ['part:Porus', 'part:Apikulus'], 'Keimporus', null], '… the series\' own, what shows all of the layer, and a text that borrowed the part; another layer stays');
is([kids(l)[0].labelMarks, kids(l)[1].labelMarks], [['large', 'Porus'], ['Keimporus']], '… and the word ticked for the row\'s label');
l = partPage();
platePartFollow(l, { ...pore, alone: false });
is(partsNow(l), ['Keimporus', 'Porus', ['part:Keimporus', 'part:Apikulus'], 'Keimporus', null], 'another series still holds it: only the series\' own follows');
l = partPage();
platePartFollow(l, { ...pore, mark: 'large', to: 'Apikulus', alone: false });
is(partsNow(l), ['Keimporus', 'Keimporus', ['part:Apikulus'], 'Keimporus', null], 'joined into a part the text shows already: it stands there once');
check(!platePartFollow(l, { ...pore, from: 'Ornament', alone: true }), 'a part no plate shows changes nothing');

console.log(failed ? `\n${failed} failed.` : '\nAll good.');
process.exit(failed ? 1 : 0);
