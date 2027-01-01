/**
 * THE MENUS OF OUR OWN — a button that says what is chosen and a list under
 * it, in groups on grounds of their own, side by side where there is room:
 * „Motivname", „Maßstab", „Messung" and „Medium" in the photo window's head
 * (photowindow.js, since 04.11.2026), and since 01.01.2027 the three choices
 * of the window for several photos (picturepick.js), which were plain
 * <select>s until then — „ein einfaches, ungestyltes Dropdown-Menü. Wir
 * haben ja in der Kopfzeile schöne gestylte". Out of photowindow.js with that
 * second caller; the words came along. Styles: photowindow.css, .photo-pick.
 *
 * THE MARKUP both bring along: a .photo-pick around a .photo-pick-button and
 * a hidden .photo-pick-menu (photo_window.php, gallery_windows.php). What the
 * list holds the caller draws (pickRow), what a pick does is his too.
 *
 * data-field ON A PICK: it stands in a form as a field does — as wide as the
 * form, opened by a click alone, on the phone as well. Its list is laid over
 * the page (position: fixed) and not into the window: a window scrolls what
 * is taller than itself, and a list of eighty names in four columns is wider
 * and taller than any form.
 */

import { icon } from './icons.js';

/* data-multi on a pick: its rows are ticks (the medium) — the list stays
   open while one ticks and is drawn anew after each, and draw marks the
   ticked rows itself. A list that draws nothing does not open (a
   picture one may not change, with nothing to show). */
/* WIDER, NOT A SCROLLBAR (20.11.2026: „bei kleineren
   Bildschirmen zum Beispiel die Mikrospalte zweispaltig … dass man den
   Scrollbalken, den vertikalen, versucht zu vermeiden, dass es eher in
   die Breite wächst … zwischen den Spalten, wenn die umbrechen, eine
   kleine, dezente Trennlinie"). A menu ends at the window's lower edge
   (pickMount) and scrolled beyond it — on a laptop the micro names ran
   past the edge. Measured with the menu open: while it still scrolls,
   the tallest list of words (.photo-pick-rows — the Motivname's Makro
   and Mikro) takes one column more, up to four; its head stays one
   across them, the group's ground holds them together, a hairline
   stands between (photowindow.css). Where four do not suffice, it
   scrolls after all. Undone at each opening, so a taller window gets
   its single columns back. */
function pickFold(menu) {
    const lists = [...menu.querySelectorAll('.photo-pick-rows, .photo-pick-parts')];
    for (const list of lists) list.style.columnCount = '';
    // Not on the phone: there is no width to grow into, and a thumb scrolls. Its two columns stand in photowindow.css.
    if (window.matchMedia('(max-width: 860px)').matches) return;
    // Some stand in several from the start: the parts of the Basidiomyceten, the further media (photowindow.css).
    const count = (list) => Number(list.style.columnCount) || Number(getComputedStyle(list).columnCount) || 1;
    while (menu.scrollHeight > menu.clientHeight + 1) {
        const tallest = lists.filter((list) => count(list) < 4).sort((a, b) => b.offsetHeight - a.offsetHeight)[0];
        if (!tallest) break;
        const before = tallest.style.columnCount;
        tallest.style.columnCount = String(count(tallest) + 1);
        // Never wider than the window: a list that scrolls down is read, one that runs out at the side is not.
        // Both asked: a list with a width of its own (data-field) stops growing and runs over inside.
        if (menu.offsetWidth > document.documentElement.clientWidth - 16 || menu.scrollWidth > menu.clientWidth + 1) {
            tallest.style.columnCount = before;
            break;
        }
    }
}
export function pickMount(pick, { draw, choose, within = null }) {
    const multi = pick.hasAttribute('data-multi');
    const field = pick.hasAttribute('data-field');
    const button = pick.querySelector('.photo-pick-button');
    const menu = pick.querySelector('.photo-pick-menu');
    pick._draw = draw;
    let timer = null;
    const open = (yes) => {
        clearTimeout(timer);
        if (menu.hidden === !yes) return;
        if (yes) {
            menu.textContent = '';
            draw(menu);
            pickWidth(pick, menu);
            if (!menu.querySelector('[data-value]')) return;
            if (!multi) pickMarkActive(pick);
            if (field) {
                const at = button.getBoundingClientRect();
                Object.assign(menu.style, { top: `${at.bottom}px`, left: `${at.left}px`, minWidth: `${at.width}px` });
            }
            // To the window's lower edge and no further — a long list scrolls inside.
            menu.style.maxHeight = Math.max(160, window.innerHeight - button.getBoundingClientRect().bottom - 16) + 'px';
        }
        menu.hidden = !yes;
        button.setAttribute('aria-expanded', String(yes));
        if (yes) pickFold(menu);
        /* A WIDE LIST STAYS IN THE WINDOW: from a button far right it moves
           left as far as it must, else its last column hung over the edge. */
        menu.style.marginLeft = menu.style.marginRight = '';
        if (yes) {
            const box = menu.getBoundingClientRect();
            const over = Math.min(box.right - (document.documentElement.clientWidth - 8), box.left - 8);
            if (over > 0) menu.style.marginLeft = `${-over}px`;
            // One that hangs from the button's right edge (the medium) runs out at the other side: back by as much.
            else if (box.left < 8) menu.style.marginRight = `${box.left - 8}px`;
        }
        if (yes) menu.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
    };
    /* data-click: opened by a click only, never by passing over it —
       the Motivname, a name changed seldom and read often, would drop
       its list over the picture whenever the pointer crossed the bar.
       Asked at each pass, not once: Maßstab and Medium carry it only
       while the picture has one (scalePickLabel, mediumPickLabel). */
    const byHover = () => !field && !pick.hasAttribute('data-click');
    pick.addEventListener('pointerenter', (e) => { if (byHover() && e.pointerType === 'mouse') open(true); });
    pick.addEventListener('pointerleave', (e) => {
        if (!byHover() || e.pointerType !== 'mouse') return;
        clearTimeout(timer);
        timer = setTimeout(() => open(false), 250);
    });
    button.addEventListener('click', (e) => {
        e.preventDefault();   // inside a <label>: no click passed on to its field
        open(menu.hidden);
    });
    menu.addEventListener('click', (e) => {
        e.preventDefault();
        const row = e.target.closest('[data-value]');
        if (!row || row.disabled) return;
        if (!multi) {
            open(false);
            choose(row.dataset.value);
            return;
        }
        choose(row.dataset.value);
        const scroll = menu.scrollTop;
        menu.textContent = '';
        draw(menu);
        pickFold(menu);
        menu.scrollTop = scroll;
        // The row pressed is a new one now: the keyboard stays on it, and Escape in here.
        menu.querySelector(`[data-value="${CSS.escape(row.dataset.value)}"]`)?.focus({ preventScroll: true });
    });
    pick.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !menu.hidden) {
            e.stopPropagation();
            e.preventDefault();
            open(false);
            button.focus();
        }
    });
    document.addEventListener('pointerdown', (e) => {
        if (!menu.hidden && !pick.contains(e.target)) open(false);
    });
    within?.addEventListener('close', () => open(false));
    if (field) {
        // Laid over the page, it would stay behind when what it hangs from moves.
        within?.addEventListener('scroll', (e) => { if (!menu.contains(e.target)) open(false); }, true);
        window.addEventListener('resize', () => open(false));
        // Escape closes the list and not the window under it, wherever the focus is.
        within?.addEventListener('cancel', (e) => {
            if (menu.hidden) return;
            e.preventDefault();
            open(false);
        });
    }
}

/**
 * EVERY MENU AS WIDE AS ITS LONGEST ENTRY (18.11.2026:
 * „Können die Dropdowns so breit sein wie ihr längster Text, damit ich
 * bei einem Wechsel nicht einen Versprung der danach stehenden Einträge
 * habe?"). The button took the width of what stood chosen, so a switch
 * from „Sporen" to „Cheilozystiden" pushed the quick switches, the
 * medium and everything after it sideways under the pointer. Now its
 * words take at least the width of the widest entry one can choose,
 * measured in the button's own font. What only leads somewhere is left
 * out — „Eigener Name …", „+ Neue Beschriftungsebene …", the red
 * „Maßstab entfernen", a row that waits for the original —, or one long
 * action would widen the bar for good. Taken when the button's words
 * change and whenever the list opens (`drawn`, the list just drawn);
 * a name typed longer than all of them still widens it, it never cuts.
 */
function pickWidth(pick, drawn = null) {
    const button = pick.querySelector('.photo-pick-button');
    const words = button?.querySelector('.photo-pick-text');
    /* NOT THE MEDIUM (data-multi): its words are the ticked list, not one
       entry, and it stands last in the bar — nothing after it jumps, and
       its width was what pushed the quick switches into two rows at a
       narrower desk (measured at 1400 px with the gallery open). */
    /* NOR THE TEXT WITH A PENCIL (data-click): the pencil follows the
       name it edits; a width of the widest entry left it standing apart. */
    // Nor a field in a form, as wide as the form.
    if (pick.hasAttribute('data-multi') || pick.hasAttribute('data-click') || pick.hasAttribute('data-field')) {
        pick._wordsWidth = '';
        return;
    }
    if (!words || !pick._draw) return;
    let list = drawn;
    if (list === null) {
        list = document.createElement('div');
        try { pick._draw(list); } catch { return; }
    }
    const texts = [...list.querySelectorAll('[data-value]')]
        .filter((r) => !r.disabled && !r.classList.contains('is-danger') && !r.textContent.trim().endsWith('…'))
        .map((r) => r.textContent.trim());
    const style = getComputedStyle(words);
    // On the function, not a const beside it: pickSay may run before the lines around it (see there).
    const ruler = (pickWidth.ruler ??= document.createElement('canvas').getContext('2d'));
    ruler.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const widest = Math.max(0, ...texts.map((x) => ruler.measureText(x).width));
    pick._wordsWidth = widest > 0 ? Math.ceil(widest) + 'px' : '';
    words.style.minWidth = pick._wordsWidth;
}

/** A row of a menu (draw), or a group's head when value is null. */
export function pickRow(menu, value, text, { disabled = false, danger = false } = {}) {
    const el = document.createElement(value === null ? 'span' : 'button');
    el.textContent = text;
    if (value === null) {
        el.className = 'photo-pick-head';
    } else {
        el.type = 'button';
        el.className = 'photo-pick-row' + (danger ? ' is-danger' : '');
        el.setAttribute('role', 'option');
        el.dataset.value = value;
        el.disabled = disabled;
    }
    menu.append(el);
    return el;
}

/** The groups side by side, each on its own ground (pickColumn). */
export function pickColumns(menu) {
    const el = document.createElement('span');
    el.className = 'photo-pick-columns is-titles';
    menu.append(el);
    return el;
}
/** A group: its head, and the box its rows go into — which pickFold may break into columns. */
export function pickColumn(into, head) {
    const box = document.createElement('span');
    box.className = 'photo-pick-column';
    into.append(box);
    if (head) pickRow(box, null, head);
    const rows = document.createElement('span');
    rows.className = 'photo-pick-rows';
    box.append(rows);
    return rows;
}

/* The button's words, and the row of what stands chosen (data-chosen on
   the pick). It looks its elements up itself: layerChipsSync and
   scaleTopbarSync call it, possibly before the picks are mounted. */
export function pickSay(id, text, chosen = null, lead = null) {
    const pick = document.getElementById(id);
    if (!pick) return;
    const button = pick.querySelector('.photo-pick-button');
    // Drawn anew when the words change, or the pencil comes or goes (data-click).
    const click = String(pick.hasAttribute('data-click'));
    if (button.dataset.text !== text || button.dataset.click !== click || pick._wordsWidth === undefined) {
        button.dataset.text = text;
        button.dataset.click = click;
        const words = document.createElement('span');
        words.className = 'photo-pick-text';
        words.textContent = text;
        // A small sign in front where the bar has no word for the menu (Motivname, Maßstab).
        // A pick opened by a click (data-click) ends in a pencil, not a select's arrow.
        button.replaceChildren(...(lead ? [icon(lead, { class: 'photo-pick-lead' })] : []), words,
            pick.hasAttribute('data-click') ? icon('pencil', { class: 'photo-pick-edit' })
                : icon('fold-triangle', { class: 'photo-pick-arrow' }));
        // As wide as the widest entry (pickWidth) — measured anew, the list may have changed with the words.
        pickWidth(pick);
    }
    pick.dataset.chosen = chosen ?? '';
    pickMarkActive(pick);
}
function pickMarkActive(pick) {
    if (pick.hasAttribute('data-multi')) return;
    for (const row of pick.querySelectorAll('.photo-pick-menu [data-value]')) {
        const on = row.dataset.value === pick.dataset.chosen;
        row.classList.toggle('is-active', on);
        row.setAttribute('aria-selected', String(on));
    }
}

