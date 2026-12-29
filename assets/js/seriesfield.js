/**
 * THE FIELD ONE NAMES A MEASURING SERIES IN (29.12.2026, measureseries.js) —
 * a text field with a list under it that offers what fits the letters typed:
 * the names of one's earlier finds, then the category's usual ones.
 *
 * THE FIRST FITTING NAME IS ALREADY CHOSEN WHILE ONE TYPES A SINGLE WORD, so
 * „che" and Enter is „Cheilocystidia". From the second word on one is writing
 * a name of one's own, and Enter takes it as it stands: „Spores large" must
 * not become the „Spores large, smooth" of an earlier find. The list still
 * offers that one; the arrow keys and a click reach it, as they reach the
 * typed letters where a name is chosen. An empty field chooses nothing.
 *
 * WHAT STANDS IN THE FIELD AT THE START IS NOT SELECTED: the caret stands
 * behind „Spores", and one writes on — „ without Perispor". Selected, the
 * first key took the word away that says what is measured.
 *
 * Enter takes the chosen row, Escape leaves everything as it was. LEAVING THE
 * FIELD takes the typed letters and never the chosen row: a click beside it is
 * no yes to a word one may not even have seen.
 *
 * ONE FIELD FOR THREE PLACES in the photo window — the head's switches at the
 * desk, the statistics' row on the phone, the line over the picture —, so it
 * behaves the same wherever a series gets its name.
 */

import { seriesSuggest, SERIES_NAME_MAX } from './measureseries.js';
import { t } from './i18n.js';

/**
 * Puts the field in place of the holder's content and hands it the focus.
 *
 * @param {HTMLElement} holder its content goes; whoever called draws it anew when done
 * @param {{value?: string, fresh?: boolean, label: string, names: string[], more?: ?Promise<string[]>, done: (typed: ?string) => void}} o
 *        value what stands in it at the start, the caret behind; fresh a new
 *        name, so the list opens at once and leaving the field untouched is
 *        „as it was"; label what the field is, for a
 *        screen reader and as its placeholder; names what the list offers at
 *        once; more what comes from the server later — nobody waits for it;
 *        done gets the name, or null for „as it was"
 */
export function seriesField(holder, { value = '', fresh = false, label, names, more = null, done }) {
    const box = document.createElement('span');
    box.className = 'photo-series-field';
    const field = document.createElement('input');
    field.type = 'text';
    field.maxLength = SERIES_NAME_MAX;
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.dataset.noClear = '';
    field.value = value;
    field.placeholder = label;
    field.setAttribute('aria-label', label);
    field.setAttribute('role', 'combobox');
    field.setAttribute('aria-autocomplete', 'list');
    const list = document.createElement('span');
    list.className = 'photo-series-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    box.append(field, list);

    let all = names;
    let chosen = -1;       // the row Enter takes; -1 the letters as they stand
    let touched = false;   // a name being changed opens no list before the first key
    let over = false;

    const finish = (typed) => {
        if (over) return;
        over = true;
        // Gone before the answer: whoever draws anew must not meet a field that is still being typed in.
        box.remove();
        done(typed);
    };
    const rows = () => [...list.children];
    const mark = (at) => {
        chosen = at;
        rows().forEach((r, i) => {
            r.classList.toggle('is-active', i === at);
            r.setAttribute('aria-selected', String(i === at));
        });
        rows()[at]?.scrollIntoView({ block: 'nearest' });
    };
    const draw = () => {
        if (over) return;
        const text = field.value.trim();
        const found = touched || fresh ? seriesSuggest(text, all) : [];
        const own = text !== '' && !found.some((n) => n.toLowerCase() === text.toLowerCase());
        list.textContent = '';
        for (const name of found.length > 0 && own ? [...found, text] : found) {
            const row = document.createElement('button');
            row.type = 'button';
            row.tabIndex = -1;
            row.setAttribute('role', 'option');
            row.dataset.name = name;
            row.textContent = own && name === text ? t('„%s" so übernehmen', text) : name;
            row.addEventListener('click', () => finish(name));
            list.append(row);
        }
        list.hidden = list.childElementCount === 0;
        mark(touched && text !== '' && text !== value.trim() && !text.includes(' ') && found.length > 0 ? 0 : -1);
    };

    // The list is part of the field: a press in it must not take the focus, or the field would end before the click.
    list.addEventListener('pointerdown', (e) => e.preventDefault());
    list.addEventListener('mousedown', (e) => e.preventDefault());
    field.addEventListener('input', () => { touched = true; draw(); });
    field.addEventListener('keydown', (e) => {
        // The window's own keys (tools, layers, the next photo) must not hear the letters.
        e.stopPropagation();
        if (e.key === 'Enter') {
            e.preventDefault();
            finish(chosen >= 0 ? rows()[chosen].dataset.name : field.value);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            finish(null);
        } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !list.hidden) {
            e.preventDefault();
            const n = list.childElementCount;
            mark(e.key === 'ArrowDown' ? (chosen + 1) % n : (chosen <= 0 ? n : chosen) - 1);
        }
    });
    // Taken out of the page by a redraw, it says nothing more; left by hand, it takes what was typed.
    field.addEventListener('blur', () => { if (box.isConnected) finish(touched || !fresh ? field.value : null); });
    for (const type of ['click', 'pointerdown']) box.addEventListener(type, (e) => e.stopPropagation());

    holder.replaceChildren(box);
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    draw();
    more?.then((later) => { all = [...later, ...all]; draw(); }).catch(() => { /* the names at hand do */ });
    return box;
}
