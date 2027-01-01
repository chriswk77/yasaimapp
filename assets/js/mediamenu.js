/**
 * THE MENU OF THE MEDIA — what one ticks in the photo window's head
 * (photowindow.js) and in the window for several photos (picturepick.js). The
 * common ones and „Weitere" side by side, each on its own ground, the further
 * ones in three columns: forty of them in one were a list to scroll. Drawn
 * for the several photos on 01.01.2027 and taken over by the head the same
 * day („mach das Medium-Menü auch breit"), from one place, so the two cannot
 * drift apart.
 */

import { t } from './i18n.js';
import { MEDIA, mediaAlphabetical } from './media.js';
import { pickColumn, pickColumns, pickRow } from './pickmenu.js';

/** The rows into `menu`, the keys in `chosen` ticked. */
export function mediaMenuDraw(menu, chosen = []) {
    const groups = pickColumns(menu);
    groups.classList.add('is-media');
    for (const [head, list] of [[t('Häufig'), MEDIA.filter((m) => m.common)], [t('Weitere'), MEDIA.filter((m) => !m.common)]]) {
        const rows = pickColumn(groups, head);
        rows.classList.toggle('is-wide', list.length > 12);
        // Each group alphabetically by its label (media.js, mediaAlphabetical); written out under the pointer.
        for (const m of [...list].sort(mediaAlphabetical)) pickRow(rows, m.key, m.short).title = m.name();
    }
    mediaMenuMark(menu, chosen);
}

/** The ticks — a menu of several draws them itself (pickmenu.js, data-multi). */
export function mediaMenuMark(menu, chosen) {
    for (const row of menu.querySelectorAll('[data-value]')) {
        const on = chosen.includes(row.dataset.value);
        row.classList.toggle('is-active', on);
        row.setAttribute('aria-selected', String(on));
    }
}

/** `key` ticked or unticked among `keys` — in the list's order, as the microscope stores them. */
export function mediaToggle(keys, key) {
    const now = new Set(keys ?? []);
    if (!now.delete(key)) now.add(key);
    return MEDIA.map((m) => m.key).filter((k) => now.has(k));
}
