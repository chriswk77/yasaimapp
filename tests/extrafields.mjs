/**
 * Test of what the point window's find fields hold when they are saved —
 * the reading both ways of saving share (assets/js/extrafields.js).
 *
 *   node tests/extrafields.mjs
 *
 * THIS IS ABOUT TWO SILENT LOSSES. A checkbox's bare `value` is „on",
 * set or not, and a spore print's is its words without the colour. Read
 * that way, saving the note of a shared find claimed a voucher and threw
 * a colour away. The other direction counts as much: a change that is not
 * recognized as one is never sent.
 *
 * The elements are plain objects with exactly the properties the browser's
 * have — `value: 'on'` on every checkbox is not decoration, it is the trap.
 */

import { extraFieldValue, extraFieldValues, extraFieldsTouched } from '../assets/js/extrafields.js';

let failed = 0;
function check(name, seen, wanted) {
    if (JSON.stringify(seen) === JSON.stringify(wanted)) {
        console.log('  ok    ' + name);
    } else {
        console.log('  FAILED ' + name + '  ->  ' + JSON.stringify(seen) + ' instead of ' + JSON.stringify(wanted));
        failed++;
    }
}

const TICK = 'Beleg aufbewahrt', NUMBER = 'Beleg-Nr.', SPORE = 'Sporenpulverfarbe', SMELL = 'Geruch';
const COLOUR = 'Weiß – Ocker: blass ocker #EAC085';

const text = (field, value, more = {}) => ({ type: 'text', value, disabled: false, dataset: { field }, ...more });
const tick = (checked, more = {}) => ({ type: 'checkbox', value: 'on', checked, disabled: false,
    dataset: { field: TICK, tick: 'ja', reveals: NUMBER }, ...more });
const spore = (words, stored) => ({ type: 'text', value: words, disabled: false, dataset: { field: SPORE, stored } });

console.log('\nOne field as it is stored');
check('a set tick is its answer', extraFieldValue(tick(true)), 'ja');
check('an unset tick is nothing', extraFieldValue(tick(false)), '');
check('a spore print is its whole text, colour included', extraFieldValue(spore('blass ocker', COLOUR)), COLOUR);
check('a spore print emptied by hand is empty', extraFieldValue(spore('', '')), '');
check('any other field is what stands in it', extraFieldValue(text(SMELL, 'mehlig')), 'mehlig');

console.log('\nThe field a tick reveals');
check('set, the number stays', extraFieldValues([tick(true), text(NUMBER, 'T-1')]), { [TICK]: 'ja', [NUMBER]: 'T-1' });
check('unticked, the number goes with it', extraFieldValues([tick(false), text(NUMBER, 'T-1')]), { [TICK]: '', [NUMBER]: '' });
check('a revealed field that is not there is not invented', extraFieldValues([tick(false)]), { [TICK]: '' });

console.log('\nA foreign find: another field changed, tick and colour stay');
const stored = { [TICK]: 'ja', [NUMBER]: 'T-1', [SPORE]: COLOUR, [SMELL]: 'mehlig' };
check('nothing changed, nothing sent',
    extraFieldsTouched([tick(true), text(NUMBER, 'T-1'), spore('blass ocker', COLOUR), text(SMELL, 'mehlig')], stored), {});
check('only the smell changed, only the smell is sent',
    extraFieldsTouched([tick(true), text(NUMBER, 'T-1'), spore('blass ocker', COLOUR), text(SMELL, 'Anis')], stored), { [SMELL]: 'Anis' });
check('a tick never set stays unsaid',
    extraFieldsTouched([tick(false), text(NUMBER, ''), text(SMELL, 'Anis')], { [SMELL]: 'mehlig' }), { [SMELL]: 'Anis' });
check('a find without any stored field',
    extraFieldsTouched([tick(false), text(NUMBER, ''), spore('', '')], null), {});
check('a number without a tick: the window set it, nobody else did',
    extraFieldsTouched([tick(true), text(NUMBER, 'T-3'), text(SMELL, 'Anis')], { [NUMBER]: 'T-3', [SMELL]: 'mehlig' }), { [SMELL]: 'Anis' });
check('another stored word for a set tick is left alone',
    extraFieldsTouched([tick(true), text(NUMBER, '')], { [TICK]: 'on' }), {});
check('a value stored as a list is no change',
    extraFieldsTouched([text('Substrat / Wirt', 'Fagus, Quercus')], { 'Substrat / Wirt': ['Fagus', 'Quercus'] }), {});

console.log('\nA foreign find: changing them works');
check('tick set', extraFieldsTouched([tick(true), text(NUMBER, '')], {}), { [TICK]: 'ja' });
check('tick set, number given', extraFieldsTouched([tick(true), text(NUMBER, 'T-9')], {}), { [TICK]: 'ja', [NUMBER]: 'T-9' });
check('tick taken away, the number goes too',
    extraFieldsTouched([tick(false), text(NUMBER, 'T-1')], { [TICK]: 'ja', [NUMBER]: 'T-1' }), { [TICK]: '', [NUMBER]: '' });
check('tick taken away where only a number stood',
    extraFieldsTouched([tick(false), text(NUMBER, 'T-3')], { [NUMBER]: 'T-3' }), { [NUMBER]: '' });
check('the number taken out, the tick left set: that is said now',
    extraFieldsTouched([tick(true), text(NUMBER, '')], { [NUMBER]: 'T-3' }), { [TICK]: 'ja', [NUMBER]: '' });
check('another colour with the same words',
    extraFieldsTouched([spore('blass ocker', 'Weiß – Ocker: blass ocker #E0B070')], stored), { [SPORE]: 'Weiß – Ocker: blass ocker #E0B070' });
check('a word typed by hand has no colour',
    extraFieldsTouched([spore('rosa', 'rosa')], stored), { [SPORE]: 'rosa' });
check('a field emptied is sent as empty', extraFieldsTouched([text(SMELL, ' ')], stored), { [SMELL]: '' });

console.log('\nA locked field never travels');
check('neither text nor tick',
    extraFieldsTouched([tick(false, { disabled: true }), text(NUMBER, 'x', { disabled: true }), text(SMELL, 'x', { disabled: true })], stored), {});
check('a tick one may set, over a number one may not',
    extraFieldsTouched([tick(false), text(NUMBER, 'T-1', { disabled: true })], stored), { [TICK]: '' });

console.log(failed === 0 ? '\nAll good.' : `\n${failed} FAILED.`);
process.exit(failed === 0 ? 0 : 1);
