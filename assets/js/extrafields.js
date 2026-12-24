/**
 * What the find fields of the point window hold — read in ONE place.
 *
 * WHY A FILE OF ITS OWN. The window saves along two ways: one's own find
 * (saveDetail) and somebody else's (saveForeign, only what was touched).
 * Each read the inputs by itself, and when the tick and the spore print
 * came, only the first way learned what is special about them. The second
 * went on with the bare `value`: a checkbox answers „on" there whether it
 * is set or not, and a spore print answers the words without its colour.
 * So whoever changed the NOTE of a shared find also wrote „Beleg
 * aufbewahrt: on" into it — a voucher nobody had kept — and took the
 * colour out of „Sporenpulverfarbe", without a word on the screen (found
 * 24.12.2026). A field with a third way of answering is taught here, and
 * both ways know it.
 *
 * NO APPLICATION, NO DOCUMENT: the elements come in as a parameter, so
 * tests/extrafields.mjs can hand in plain objects.
 */

/**
 * One field as the text that is stored.
 *
 * A tick stores its answer („ja", data-tick) or nothing — never the box's
 * „on". A spore print shows only its words and keeps its whole text beside
 * them (data-stored, findtraits.js, sporeFieldBind).
 */
export function extraFieldValue(e) {
    if (e.type === 'checkbox') return e.checked ? e.dataset.tick : '';
    return e.dataset.stored ?? e.value;
}

/** All of them by name. Unticked, the field a tick reveals goes with it: no voucher, no number. */
export function extraFieldValues(elements) {
    const values = {};
    for (const e of elements) values[e.dataset.field] = extraFieldValue(e);
    for (const e of elements) {
        if (e.type === 'checkbox' && !e.checked && e.dataset.reveals in values) values[e.dataset.reveals] = '';
    }
    return values;
}

/**
 * The fields somebody really changed, against what the find has stored —
 * for a foreign find, where nothing else may travel. A locked field never
 * does.
 *
 * A TICK IS COMPARED AS IT WAS DRAWN, not by its text. The window sets it
 * for ANY stored value, and also where only the field it reveals holds
 * something (an older find with a „Beleg-Nr." and no tick, drawExtraFields).
 * Both are the state found and no change: compared by text, the first
 * would be rewritten and the second written by somebody who only opened
 * the find. The number carries the tick only as long as it still stands —
 * taken out while the tick stays set, the tick is a statement of its own
 * and is sent.
 */
export function extraFieldsTouched(elements, stored) {
    const now = extraFieldValues(elements);
    const before = (name) => {
        const v = stored?.[name];
        return (Array.isArray(v) ? v.join(', ') : String(v ?? '')).trim();
    };
    const touched = {};
    for (const e of elements) {
        if (e.disabled) continue;
        const name = e.dataset.field;
        const text = String(now[name] ?? '').trim();
        if (e.type === 'checkbox') {
            const reveals = e.dataset.reveals;
            const carried = before(reveals) !== '' && String(now[reveals] ?? '').trim() !== '';
            if (e.checked === (before(name) !== '' || carried)) continue;
        } else if (text === before(name)) {
            continue;
        }
        touched[name] = text;
    }
    return touched;
}
