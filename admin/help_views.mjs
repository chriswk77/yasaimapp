/**
 * The views of the help — what admin/help_shots.mjs takes a picture of.
 *
 * ONE ENTRY PER PICTURE. `prep` runs INSIDE THE PAGE (it is handed over as
 * text, so it sees nothing of this file) and answers { clip, marks }:
 * the piece of the page to keep, and for every number the element it
 * belongs to. H is the small library below, put into every page first.
 *
 *   page      address below the application's root; or ids => address
 *   user      whose view: anna (default), ben, carla; null = nobody
 *   phone     true = a phone's screen and touch
 *   viewport  another size, where a window is taller than the desk's 800
 *   settings  ids => what differs in the browser's own settings
 *   wait      milliseconds before the page is looked at (1200) — the tool
 *             waits for its open requests by itself
 *   after     milliseconds before the picture is taken (250)
 *   steps     further functions, each run after the pointer moves the one
 *             before asked for ({ pointer: [{ x, y }, …] })
 *
 * A MISSING ELEMENT IS A FAILED PICTURE, on purpose: H.one() throws. The
 * help's numbers can only be right if their buttons are still there.
 */

export const LIBRARY = `
/* The map's canvas keeps what it drew, so H.map() can look at it: whether
   the tiles are in is nowhere to be read, only to be seen. */
{
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, more) {
        return real.call(this, kind, /^webgl/.test(kind) ? { ...more, preserveDrawingBuffer: true } : more);
    };
}
window.H = {
    sleep: (ms) => new Promise(r => setTimeout(r, ms)),
    /** The element, or a failure that names what is missing. */
    one(what, inside = document) {
        const el = typeof what === 'string' ? inside.querySelector(what) : what;
        if (!el) throw new Error('missing: ' + what);
        return el;
    },
    /** The first visible element whose text matches. */
    text(selector, match, inside = document) {
        const el = [...inside.querySelectorAll(selector)].find(e =>
            (match instanceof RegExp ? match.test(e.textContent.trim()) : e.textContent.trim() === match) && e.offsetParent !== null);
        if (!el) throw new Error('missing: ' + selector + ' „' + match + '"');
        return el;
    },
    async until(test, what = 'the page', ms = 9000) {
        const end = Date.now() + ms;
        for (;;) {
            let v = null;
            try { v = test(); } catch {}
            if (v) return v;
            if (Date.now() > end) throw new Error('waited in vain for ' + what);
            await H.sleep(80);
        }
    },
    async click(what, ms = 400) { const el = H.one(what); el.click(); await H.sleep(ms); return el; },
    box(el) { const r = H.one(el).getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; },
    /** Around one or several elements, with air. */
    around(els, air = 0) {
        const b = [].concat(els).map(e => 'width' in e && !(e instanceof Element) ? e : H.box(e));
        const a = typeof air === 'number' ? [air, air, air, air] : air;   // top, right, bottom, left
        const x = Math.min(...b.map(r => r.x)) - a[3], y = Math.min(...b.map(r => r.y)) - a[0];
        return { x: Math.max(0, x), y: Math.max(0, y),
            width: Math.max(...b.map(r => r.x + r.width)) + a[1] - Math.max(0, x),
            height: Math.max(...b.map(r => r.y + r.height)) + a[2] - Math.max(0, y) };
    },
    /**
     * Where a number stands at its element: 'left'/'right' beside it at
     * half height, 'top'/'bottom' centred, 'in' on it, 'tr' its top right
     * corner; by = how far away from the edge.
     */
    at(what, side = 'right', by = 15) {
        const r = H.box(what);
        const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        return side === 'left' ? { x: r.x - by, y: c.y } : side === 'right' ? { x: r.x + r.width + by, y: c.y }
            : side === 'top' ? { x: c.x, y: r.y - by } : side === 'bottom' ? { x: c.x, y: r.y + r.height + by }
            : side === 'tr' ? { x: r.x + r.width - 2, y: r.y + 2 } : side === 'tl' ? { x: r.x + 2, y: r.y + 2 } : c;
    },
    /** The boxes of an element's WORDS — the element itself is often as
        wide as its column. */
    words(what) {
        const el = H.one(what), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out = [];
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            if (!n.data.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(n);
            out.push(...[...range.getClientRects()].filter(q => q.width > 1));
        }
        return out.length ? out : [el.getBoundingClientRect()];
    },
    /** Behind the words, on their last line's height … */
    after(what, by = 16) {
        const r = H.words(what).sort((a, b) => b.right - a.right)[0];
        return { x: r.right + scrollX + by, y: r.top + scrollY + r.height / 2 };
    },
    /** … and in front of them. */
    before(what, by = 16) {
        const r = H.words(what).sort((a, b) => a.left - b.left)[0];
        return { x: r.left + scrollX - by, y: r.top + scrollY + r.height / 2 };
    },
    /** Notices over the map are news, not the subject of a picture. */
    quiet() {
        document.getElementById('map-badges')?.remove();
        for (const t of document.querySelectorAll('.toast')) t.remove();
        document.activeElement?.blur();
    },
    /** The map page stands: its finds are in, the map is painted and has
        stopped changing, its notices are gone. */
    async map(finds = true) {
        if (finds) await H.until(() => Number(document.getElementById('sidebar-tab-count')?.textContent) > 0, 'the finds');
        await H.painted('.maplibregl-canvas');
        H.quiet();
    },
    async painted(which, ms = 15000) {
        const look = document.createElement('canvas');
        look.width = look.height = 120;
        const pen = look.getContext('2d', { willReadFrequently: true });
        let last = '', same = 0;
        const end = Date.now() + ms;
        while (same < 3) {
            const c = document.querySelector(which);
            if (c?.width) {
                pen.clearRect(0, 0, 120, 120);
                pen.drawImage(c, 0, 0, 120, 120);
                const px = pen.getImageData(0, 0, 120, 120).data;
                const now = px.join(), bright = px.filter((v, i) => i % 4 === 3 && v > 200).length;
                same = bright > 13000 && now === last ? same + 1 : 0;
                last = now;
            }
            if (Date.now() > end) throw new Error('the map was not painted');
            await H.sleep(350);
        }
        await H.sleep(700);   // names fade in after the last tile
    },
    /** A dialog whole, not the slice its scrolling shows. */
    async whole(dialog) {
        const w = H.one(dialog);
        for (const el of [w, ...w.querySelectorAll('form, .dialog-body, .window-body')]) {
            el.style.maxHeight = 'none'; el.style.height = 'auto'; el.style.overflow = 'visible';
        }
        w.style.top = '0'; w.style.bottom = 'auto'; w.style.marginTop = '0';
        await H.sleep(250);
        return w;
    },
};
`;

export const VIEWS = {};
const view = (name, v) => { VIEWS[name] = { ...v, prep: String(v.prep), steps: (v.steps ?? []).map(String) }; };

/** Where the map stands in every picture that shows it. */
const PLACE = { view: { lat: 51.3655, lon: 9.978, zoom: 14 } };

/* ===== 1 · Die Karte ====================================================== */
view('karte', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    return { marks: {
        1: H.at('.app-tabs', 'right', 18),
        2: H.at('#coord-search', 'left', 14),
        3: H.at('.app-bar-tools', 'left', 14),
        4: H.at('.sidebar-tabs, [role=tablist]', 'right', -4),
        5: H.at('#sidebar-grip', 'right', 12),
        6: H.at('.maplibregl-canvas', 'in'),
        7: H.at('.leaflet-control-layers', 'left', 14),
        8: H.at('#tool-location', 'top', 12),
        9: H.at('#tool-point-set', 'top', 12),
        10: H.at('.turn-control', 'left', 14),
    } };
} });
view('kopfzeile', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    const tools = [...document.querySelectorAll('.app-bar-tools > *')].filter(e => e.offsetParent);
    const tabs = [...document.querySelectorAll('.app-tab')];
    const m = {}; let n = 1;
    for (const t of tabs) m[n++] = H.at(t, 'bottom', 16);
    m[n++] = H.at('#coord-search', 'bottom', 16);
    // Help and sign-out share the last number.
    for (const t of tools.slice(0, 4)) m[n++] = H.at(t, 'bottom', 16);
    const bar = H.box('.app-bar');
    return { clip: { x: 0, y: 0, width: innerWidth, height: bar.height + 28 }, marks: m };
} });
view('uhr', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    await H.click('.clock-entry', 600);
    return { clip: H.around([H.box('.clock-flyout'), H.box('.clock-entry')], 14), marks: {
        1: H.at('.clock-now', 'in'), 2: H.at('.clock-quick', 'left', 12), 3: H.at('.clock-alarm-form', 'left', 12) } };
} });
view('setzen', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    await H.click('#tool-point-set', 900);
    return { marks: {} };
} });
view('layer', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    const c = H.one('.leaflet-control-layers');
    (c.querySelector('button, a') ?? c).click();
    await H.sleep(700);
    return { clip: H.around(H.box('.leaflet-control-layers'), 16) };
} });

/* --- The sidebar --- */
view('leiste-listen', { page: 'index.php', viewport: { width: 1200, height: 1100 }, settings: () => PLACE, prep: async () => {
    await H.map();
    const side = H.box('#sidebar');
    const row = (name) => H.text('.list-row', new RegExp('^' + name));
    return { clip: { ...side, height: H.box('#sidebar').height }, marks: {
        1: H.after(H.text('.sidebar-subheading', /^Meine Listen/).querySelector('span')),
        2: H.after(row('Meine Funde').querySelector('.list-row-name'), 44),
        3: H.after(row('Pilze').querySelector('.list-row-name'), 44),
        4: H.after(row('Ohne Liste').querySelector('.list-row-name')),
        5: H.after(H.text('.sidebar-subheading', /^Geteilt/).querySelector('span')),
        6: H.after(H.text('.sidebar-subheading', /^Exkursionen/).querySelector('span')),
        7: H.at('#folder-new', 'right', 16),
    } };
} });
view('leiste-punkte', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    await H.click('#sidebar-tab-points', 700);
    // The pencil shows while the pointer is on the row.
    const r = H.box('.point-row');
    return { pointer: [{ x: r.x + r.width / 2, y: r.y + r.height / 2, hover: true }] };
}, steps: [async () => {
    document.activeElement?.blur();
    return { clip: H.box('#sidebar'), marks: {
        1: H.at('#filter-open', 'right', 16), 2: H.after('.point-header span'), 3: H.at('.sort-buttons', 'left', 14),
        4: H.after('.point-row-title'), 5: H.at('.point-row-edit', 'left', 14) } };
}] });
const filterGroup = (title, more = '') => `async () => {
    await H.map();
    await H.click('#sidebar-tab-points', 500);
    await H.click('#filter-open', 600);
    const all = [...document.querySelectorAll('#filter-section .filter-group')];
    for (const g of all) if (!g.classList.contains('is-collapsed')) { g.querySelector('.filter-title-button').click(); await H.sleep(120); }
    const g = H.one(all.find(g => g.querySelector('.filter-title-button').textContent.trim().startsWith('${title}')));
    g.querySelector('.filter-title-button').click();
    await H.sleep(500);
    ${more}
    document.activeElement?.blur();
    g.scrollIntoView({ block: 'nearest' });
    await H.sleep(200);
    return { clip: H.around(g, 8) };
}`;
view('filter-zeit', { page: 'index.php', viewport: { width: 1200, height: 1100 }, settings: () => PLACE, prep: filterGroup('Zeit') });
view('filter-ort', { page: 'index.php', viewport: { width: 1200, height: 1100 }, settings: () => PLACE, prep: filterGroup('Ort') });
view('filter-bestimmung', { page: 'index.php', viewport: { width: 1200, height: 1100 }, settings: () => PLACE, prep: filterGroup('Bestimmung') });

/* --- A new find --- */
view('chat', { page: (ids) => 'index.php?window=friend-chat&friend=' + ids.user.carla, settings: () => PLACE, prep: async () => {
    await H.map();
    const w = H.one('.chat-window[open]');
    await H.sleep(500);
    return { clip: H.around(w, 10) };
} });
view('tour', { page: 'index.php', viewport: { width: 1200, height: 900 }, settings: () => PLACE, prep: async () => {
    await H.map();
    await H.click('#tool-point-set', 700);
    return { pointer: [{ x: 640, y: 380, wait: 900 }] };
}, steps: [async () => {
    const w = await H.whole('#list-selection-window[open]');
    document.activeElement?.blur();
    return { clip: H.around(w, 10), marks: {
        1: H.at('#tour-name', 'left', 6), 2: H.at('#tour-new', 'right', 14), 3: H.at('#tour-none', 'left', 6),
        4: H.at('#point-as-collection', 'right', 14), 5: H.after(H.text('#list-selection-window h2', /Listen/)), 6: H.at('#list-selection-more', 'right', 14) } };
}] });
view('flaeche', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    const b = H.box('#tool-point-set');
    return { pointer: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, hold: 900, wait: 700 },
        { x: 700, y: 300 }, { x: 830, y: 260 }, { x: 905, y: 370 }, { x: 800, y: 470 }] };
}, steps: [async () => {
    H.one('#draw-bar:not([hidden])');
    await H.sleep(600);
    return { clip: { x: 0, y: 0, width: 1200, height: 600 } };
}] });
/* --- The markers --- */
view('schild', { page: (ids) => 'index.php?point=' + ids.point['anna/Boletus edulis'], settings: () => PLACE, wait: 2500, prep: async () => {
    await H.map();
    const tag = await H.until(() => document.querySelector('.point-peek'), 'the name tag');
    await H.until(() => tag.querySelector('img')?.naturalWidth > 0, 'its photo');
    return { clip: H.around(tag, [70, 90, 14, 90]), marks: { 1: H.after(tag.querySelector('span')), 2: H.at(tag.querySelector('button'), 'right', 24) } };
} });

/* --- The layers --- */
const layers = (names, more) => `async () => {
    await H.map();
    const c = H.one('.leaflet-control-layers');
    (c.querySelector('button, a') ?? c).click();
    await H.sleep(500);
    for (const n of ${JSON.stringify(names)}) { H.text('.leaflet-control-layers label', n, c).querySelector('input').click(); await H.sleep(300); }
    (c.querySelector('button, a') ?? c).click();
    document.querySelector('.maplibregl-canvas').parentElement.dispatchEvent(new MouseEvent('mouseleave'));
    await H.sleep(2500);
    await H.painted('.maplibregl-canvas');
    H.quiet();
    ${more}
}`;
view('ebenen', { page: 'index.php', settings: () => PLACE, prep: layers(['Gesteinstyp (Kalk/Silikat)'], `
    H.one('.legend');
    return { clip: { x: 340, y: 46, width: 860, height: 730 } };`) });
/* --- One list: its window, whom it is shared with --- */
const listWindow = (more) => `async () => {
    await H.map();
    const w = await H.until(() => document.querySelector('#list-window[open]'), 'the list window');
    await H.sleep(600);
    ${more}
}`;
view('liste', { page: (ids) => 'index.php?edit_list=' + ids.list['anna/Wegmarken'], settings: () => PLACE, prep: listWindow(`
    document.activeElement?.blur();
    return { clip: H.around(w, 10), marks: { 1: H.after('label[for=list-name]'),
        2: H.after(H.text('.list-window-col[data-part=content] label', 'Eigene Felder')), 3: H.after('.list-window-part-title') } };`) });
view('teilen', { page: (ids) => 'index.php?edit_list=' + ids.list['anna/Pilze'], viewport: { width: 1200, height: 1500 }, settings: () => PLACE, prep: listWindow(`
    document.activeElement?.blur();
    const box = H.one('#list-recipients-section'), row = H.one('.recipient-row.is-active', box);
    return { clip: H.around(box, 12), marks: { 1: H.at(H.one('.list-row-check', row), 'left', 14), 2: H.at('.recipient-gear', 'top', 13), 3: H.after(H.one('.recipient-what', row), 14) } };`) });
view('rechte', { page: (ids) => 'index.php?edit_list=' + ids.list['anna/Pilze'], viewport: { width: 1200, height: 900 }, settings: () => PLACE, prep: listWindow(`
    H.one('.recipient-gear').click();
    const r = await H.until(() => document.querySelector('#recipient-rights[open]'), 'the rights');
    await H.sleep(500);
    document.activeElement?.blur();
    return { clip: H.around(r, 10), marks: { 1: H.at('#recipient-filter-open', 'top', 13), 2: H.at('#recipient-all', 'right', 14),
        3: H.after(H.one('#recipient-rights-table th, #recipient-rights .recipient-rights-scroll th')), 4: H.at('#recipient-rights-ok', 'top', 13) } };`) });
view('einladung', { page: 'index.php', user: 'carla', viewport: { width: 1200, height: 1000 }, settings: () => PLACE, prep: async () => {
    const w = await H.until(() => document.querySelector('#gather-window[open]'), 'the invitation');
    await H.sleep(1500);
    document.activeElement?.blur();
    return { clip: H.around(w, 10) };
} });
view('leiste-geteilt', { page: 'index.php', viewport: { width: 1200, height: 1200 }, settings: () => PLACE, prep: async () => {
    await H.map();
    const head = H.text('.sidebar-subheading', /^Geteilt/), end = H.text('.sidebar-subheading', /^Exkursionen/);
    const a = H.box(head), b = H.box(end), side = H.box('#sidebar');
    const row = (n) => H.text('.list-row', new RegExp('^' + n));
    return { clip: { x: side.x, y: a.y - 6, width: side.width, height: b.y - a.y }, marks: {
        1: H.after(row('Von Ben').querySelector('.list-row-name')), 2: H.at(row('Bens Beobachtungen').querySelector('input, .tick-box, button'), 'left', 12),
        3: H.after(row('Bens Beobachtungen').querySelector('.list-row-name'), 44), 4: H.at(row('Von Ben').querySelector('.chat-entry, [class*=chat]') ?? row('Von Ben').lastElementChild, 'left', 12),
        5: H.after(row('Gemeinsame Listen').querySelector('.list-row-name')) } };
} });

/* --- The filter as a whole --- */
view('filter-gruppen', { page: 'index.php', settings: () => PLACE, prep: async () => {
    await H.map();
    await H.click('#sidebar-tab-points', 500);
    await H.click('#filter-open', 600);
    const all = [...document.querySelectorAll('#filter-section .filter-group')];
    for (const g of all) if (!g.classList.contains('is-collapsed')) { g.querySelector('.filter-title-button').click(); await H.sleep(150); }
    document.activeElement?.blur();
    const m = {};
    all.forEach((g, i) => { m[i + 1] = H.after(g.querySelector('.filter-title-button')); });
    return { clip: H.around([...all, H.one('#filter-open')], 10), marks: m };
} });
view('filter-text', { page: 'index.php', viewport: { width: 1200, height: 1100 }, settings: () => PLACE, prep: filterGroup('Text', `
    const field = H.one('input, textarea', g);
    field.value = 'Boletus edulis, Boletus reticulatus';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await H.sleep(500);`) });

/* --- The phone --- */
const phone = (more) => ({ page: 'index.php', phone: true, settings: () => ({ view: { ...PLACE.view, zoom: 13 } }), prep: more });
view('karte-handy', phone(async () => {
    await H.map(false);
    return { marks: { 1: H.at('#sidebar-expand', 'bottom', 14), 2: H.at('#friend-chat-entry-floating', 'bottom', 14), 3: H.at('.leaflet-control-layers', 'left', 14),
        4: H.at('#tool-location', 'left', 14), 5: H.at('#tool-point-set', 'right', 14) } };
}));
view('leiste-handy', phone(async () => {
    await H.map(false);
    await H.click('#sidebar-expand', 900);
    const bar = H.one('#sidebar');
    return { marks: { 6: H.at([...bar.querySelectorAll('.sidebar-head, .sidebar-header, header')].find(e => e.offsetParent) ?? bar, 'bottom', 4) } };
}));
const find = (which, more) => ({ page: (ids) => 'index.php?point=' + ids.point[which], phone: true, wait: 2500, settings: () => PLACE, prep: `async () => {
    await H.map(false);
    if (!document.querySelector('#detail[open], #detail.is-open')) {
        (document.querySelector('.point-peek button') ?? H.one('.point-peek')).click();
    }
    await H.until(() => document.getElementById('d-tab-text')?.offsetParent, 'the point window');
    await H.sleep(1200);
    document.activeElement?.blur();
    ${more}
}` });
view('punkt-text', find('anna/Boletus edulis', `
    const shown = (sel) => H.one([...document.querySelectorAll(sel)].find(e => e.offsetParent) ?? sel);
    return { marks: { 1: H.after(H.text('#detail h2, #detail .detail-title, #detail [id*=heading]', /^Boletus edulis/)), 2: H.at('#d-tab-photos', 'bottom', 3),
        3: H.after(H.text('#detail label', 'Art')), 4: H.at(H.text('#detail button', 'Schließen'), 'left', 16), 5: H.at(shown('#detail .danger, #detail [id*=delete]'), 'left', 14) } };`));
view('punkt-anhaenge', find('anna/Boletus edulis', `
    await H.click('#d-tab-photos', 1800);
    await H.until(() => [...document.querySelectorAll('#d-panel-photos img')].some(i => i.naturalWidth > 0 && i.offsetParent), 'the photos');
    await H.sleep(700);
    return { marks: { 6: H.at('#d-tab-photos', 'bottom', 3) } };`));
view('punkt-fundpunkt', find('anna/Boletus edulis', `
    await H.click('#d-tab-place', 1200);
    return { marks: { 7: H.at('#d-tab-place', 'bottom', 3) } };`));
view('aufsammlung', find('anna/Rehlosung am Waldrand', `return {};`));

/* --- Chapter 2: the Fundbrowser and what opens inside it ---
   Every page here is asked for BY ITSELF and not inside the desk's frame
   page (help_shots.mjs sets shell.off), so its own header stands on top. */
const DESK = { width: 1360, height: 860 };
view('fundbrowser', { page: 'pages/finds.php', viewport: DESK, wait: 2500, prep: async () => {
    await H.click('#finds-mode [data-mode=finds]', 2500);
    const tile = H.one('#finds-grid .finds-tile, #finds-grid button, #finds-grid a');
    H.quiet();
    return { marks: { 1: H.at('#finds-mode', 'bottom', 13), 2: H.at('#finds-search', 'right', -20), 3: H.at('#finds-bare', 'right', 14),
        4: H.at('#finds-side', 'in'), 5: H.at(tile, 'in'), 6: H.at('#finds-size', 'left', 40) } };
} });
/** The example find on one of its tabs; more gets nothing and returns the picture. */
const fund = (tab, more, viewport = DESK) => ({ page: (ids) => 'pages/finds.php#fund=' + ids.point['anna/Boletus edulis'] + '&tab=' + tab,
    viewport, wait: 2500, prep: `async () => {
    const tab = await H.until(() => { const t = document.querySelector('#finds-tabs [data-tab=${tab}]'); return t?.offsetParent ? t : null; }, 'the tab');
    if (tab.getAttribute('aria-selected') !== 'true') tab.click();
    await H.sleep(1500);
    H.quiet();
    ${more}
}` });
view('fund', fund('text', `
    const saved = H.one('#finds-saved');
    if (!saved.textContent.trim()) saved.textContent = 'Gespeichert';
    return { marks: { 1: H.at('#finds-back', 'bottom', 12), 2: H.after(H.text('#finds-fund-heading h1, #finds-fund-heading h2, #finds-fund-heading strong, #finds-fund-heading span, #finds-fund-heading button', /^Boletus edulis/)), 3: H.at('#finds-areas', 'left', 14),
        4: H.at('#finds-fund-actions', 'left', 14), 5: H.at('#finds-tabs-plus', 'right', 14), 6: H.after(H.text('.finds-fund-body label', /^Finder/)),
        7: H.at('#finds-face .finds-face-line', 'in'), 8: H.before(saved) } };`));
view('angaben', fund('text', `
    const label = (re) => H.text('.finds-fund-body label, .finds-fund-body .field-label, .finds-fund-body dt', re);
    return { clip: { x: 0, y: 100, width: 720, height: 1100 }, marks: { 1: H.after(label(/^Art/)), 2: H.after(label(/^Finder/)),
        3: H.after(label(/^Fundnummer/)) } };`, { width: 1360, height: 1300 }));
view('fotos', fund('pictures', `
    return { marks: { 1: H.at([...document.querySelectorAll('.finds-rail button[title]')].filter(b => b.offsetParent && b.querySelector('svg') && b.offsetWidth < 60).pop(), 'bottom', 16), 2: H.at(H.text('.finds-pictures button, .finds-fund-body button', 'Hochladen'), 'right', -14),
        3: H.at('#finds-pictures img', 'in'), 4: H.at('#finds-pictures input[type=checkbox], #finds-pictures .tick-box, #finds-pictures .list-row-check', 'left', 14), 5: H.at('#photo-image, #photo-develop-canvas', 'in') } };`));
view('fundpunkt', fund('place', `
    await H.painted('.maplibregl-canvas');
    H.quiet();
    const head = (t) => H.after(H.text('.finds-fund-body h3, .finds-fund-body h4, .finds-fund-body legend, .finds-fund-body label, .finds-fund-body strong', t));
    return { marks: { 1: H.at(H.text('.finds-fund-body button', 'Position setzen'), 'bottom', 12), 2: head('Richtung'), 3: head('Fläche'), 4: head('Direkt teilen'), 5: head('Listen') } };`));
/** One photo of the example find in one of the window's two ways of working. */
const photo = (group, mode, more, viewport = DESK) => fund('pictures', `
    const rail = [...document.querySelectorAll('.finds-rail button')].find(b => (b.title || b.getAttribute('aria-label') || '').startsWith('${group}'));
    if (!rail) throw new Error('no group ${group}: ' + [...document.querySelectorAll('.finds-rail button')].map(b => b.title || b.getAttribute('aria-label')).join(', '));
    rail.click(); await H.sleep(700);
    const pic = await H.until(() => [...document.querySelectorAll('#finds-pictures img')].find(i => i.offsetParent && i.closest('.finds-rail, .finds-strip, #finds-pictures') && !i.closest('#photo-window') && i.getBoundingClientRect().width > 20), 'a photo of the group');
    pic.click(); await H.sleep(1800);
    const mode = [...document.querySelectorAll('#photo-mode button')]['${mode}' === 'measure' ? 0 : 1];
    if (!mode.classList.contains('is-active') && mode.getAttribute('aria-pressed') !== 'true') { mode.click(); await H.sleep(1800); }
    H.quiet();
    ${more}`, viewport);
/** The statistics beside the photo — folded away on a narrow desk. */
const STATS = `
    if (!document.getElementById('photo-stats-values')?.offsetParent) await H.click('#photo-stats-toggle', 1200);
    await H.until(() => document.getElementById('photo-stats-values')?.offsetParent, 'the statistics');
    await H.sleep(800);
    H.quiet();`;
view('fotofenster', photo('Spores', 'measure', STATS + `
    return { marks: { 1: H.at('#photo-mode', 'bottom', 12), 2: H.at('#photo-title-pick', 'bottom', 12), 3: H.at(H.text('#photo-window button, #photo-window .photo-topbar *, #photo-topbar *', '100x'), 'bottom', 14), 4: H.at('#photo-stats-pick', 'bottom', 12),
        5: H.at([...document.querySelectorAll('#photo-tool-rail button')].filter(b => b.offsetParent)[2], 'right', 13), 6: H.at('#photo-stats-values', 'left', 0), 7: H.at('#photo-develop-export', 'top', 12) } };`));
view('statistik', photo('Spores', 'measure', STATS + `
    return { clip: H.around(H.one('#photo-stats'), 0), marks: { 1: H.at('#photo-stats-values', 'tl'), 2: H.at('#photo-stats-plot', 'tl'), 3: H.at('#photo-stats-thumbs', 'tl') } };`, { width: 1360, height: 1100 }));
view('bearbeiten', photo('Hauptmotiv', 'develop', `
    return { marks: { 1: H.at('#photo-versions', 'left', 14), 2: H.at('#photo-develop-tabs', 'left', 14), 3: H.after(H.text('#photo-develop *', 'Histogramm')),
        4: H.after(H.text('#photo-develop-sliders label, #photo-develop-sliders span', 'Temperatur')), 5: H.at([...document.querySelectorAll('#photo-develop nav, #photo-develop [class*=rail]')].filter(e => e.offsetParent).pop(), 'top', 12) } };`));
view('tafel', fund('plates', `
    await H.sleep(1500);
    return { marks: { 1: H.at('#plate-pages', 'bottom', 12), 2: H.at('#plate-strip', 'bottom', -60), 3: H.at('#plate-page', 'top', 14), 4: H.at('#plate-tab-general', 'right', 14), 5: H.at('#plate-export', 'left', 14) } };`));
/** A tab of „Bearbeiten“, by its place in the row; which = the photo of the group. */
const developTab = (n, which, more) => fund('pictures', `
    const pics = [...document.querySelectorAll('#finds-pictures img')].filter(i => i.offsetParent && !i.closest('#photo-window') && i.getBoundingClientRect().width > 20);
    pics[${which}].click(); await H.sleep(1500);
    await H.click('#photo-mode [data-mode=develop]', 2000);
    [...document.querySelectorAll('#photo-develop-tabs button')][${n}].click(); await H.sleep(1200);
    H.quiet();
    ${more}`);
/* The photo and its panel, without the find's head and strip. */
const PHOTO_PART = `{ x: 285, y: 128, width: 1075, height: 690 }`;
view('masken', developTab(2, 0, `
    const row = [...document.querySelectorAll('#photo-develop-masks *')].filter(e => e.offsetParent && /^Ellipse 1$/.test(e.textContent.trim())).pop();
    row.click(); await H.sleep(1500); H.quiet();
    return { clip: ${PHOTO_PART} };`));
view('ausbessern', developTab(3, 1, `
    const row = [...document.querySelectorAll('#photo-develop *')].filter(e => e.offsetParent && /^Angleichen 1$/.test(e.textContent.trim())).pop();
    row?.click(); await H.sleep(900);
    return { clip: ${PHOTO_PART} };`));
view('zuschneiden', developTab(1, 0, `
    H.text('#photo-develop button', /^Zuschneiden, Drehen/).click(); await H.sleep(1800); H.quiet();
    return {};`));
view('bildebenen', developTab(4, 1, `return { clip: { x: 0, y: 128, width: 1360, height: 690 } };`));
view('bearbeitungen', developTab(0, 0, `
    const b = H.box('#photo-versions');
    return { clip: { x: b.x - 16, y: b.y - 14, width: b.width + 24, height: b.height + 28 } };`));
view('motivname', { ...photo('Hauptmotiv', 'measure', `
    const b = H.box('#photo-title-pick');
    return { pointer: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, wait: 900 }] };`), steps: [`async () => {
    const m = await H.until(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && /Eigener Name/.test(e.textContent) && e.getBoundingClientRect().height > 200).pop(), 'the names');
    return { clip: H.around([m, H.one('#photo-title-pick')], 10) };
}`] });
view('massstab', photo('Cheilo', 'measure', `
    [...document.querySelectorAll('#photo-window button')].find(b => b.offsetParent && /Maßstab setzen|Neuer Maßstab|Länge kalibrieren/.test(b.title + b.textContent))?.click();
    const w = H.one('#photo-scale-window');
    if (!w.open) w.showModal();
    await H.sleep(900); document.activeElement?.blur();
    return { clip: H.around(w, 10) };`));
// The group's second photo: it has a scale and measures, so „Was steht auf dem Foto?" has something to offer.
view('exportfenster', photo('Spores', 'measure', `
    [...document.querySelectorAll('#finds-pictures [data-picture] img')].filter(i => i.offsetParent)[1].click();
    await H.sleep(1500);
    H.one('#photo-develop-export').click();
    const w = await H.until(() => document.querySelector('#photo-export-window[open]'), 'the export');
    await H.sleep(1800); document.activeElement?.blur();
    return { clip: H.around(w, 10) };`));
view('bestimmung', fund('text', `
    await H.click('#finds-areas [data-area=key]', 2500);
    H.quiet();
    return {};`));
view('art-vorschlaege', find('anna/Hydnum repandum', `
    const f = H.one('#d-title');
    f.focus(); f.value = 'bol'; f.dispatchEvent(new Event('input', { bubbles: true }));
    const row = (re) => [...document.querySelectorAll('#detail li, #detail [role=option], #detail [class*=suggestion]')].filter(e => e.offsetParent && re.test(e.textContent.trim()) && !/Bolbitius[^]*Bolbitius|edulis[^]*reticulatus/.test(e.textContent))[0];
    const other = await H.until(() => row(/^Bolbitius/), 'the names from the list');
    await H.sleep(900);
    return { marks: { 1: H.after(row(/^Boletus edulis/).firstElementChild ?? row(/^Boletus edulis/)), 2: H.after(other.firstElementChild ?? other) } };`));

/* --- Chapter 3: the administration ---
   The sample account is an ordinary user here: what only an administrator
   sees has no place in a help for everybody. */
const admin = (tab, sub, more, viewport = { width: 1240, height: 900 }) => ({ page: 'pages/administration.php', viewport, wait: 1200, prep: `async () => {
    await H.click('#tab-${tab}', 1500);
    ${sub ? `await H.click('#tab-${sub}', 1200);` : ''}
    H.quiet();
    const bars = [...document.querySelectorAll('[role=tablist]')].filter(e => e.offsetParent);
    const top = H.box(bars[0]).y - 8;
    /** From the tabs down to the bottom of an element — or so many pixels. */
    const down = (to) => { const b = typeof to === 'number' ? top + to : H.box(to).y + H.box(to).height + 14;
        return { x: 0, y: top, width: ${viewport.width}, height: Math.min(b, innerHeight) - top }; };
    ${more}
}` });
const page = (n) => `return { clip: down(${n}) };`;
view('verwaltung', admin('settings', '', `return { clip: down(bars[1] ?? bars[0]) };`));
view('oberflaeche', admin('settings', 'appearance', page(660)));
view('arten', admin('settings', 'species-groups', `
    const h = H.text('h2, h3, .list-label', /^Artenlisten/);
    const b = H.box(h);
    return { clip: { x: 0, y: b.y - 14, width: 1240, height: 560 } };`, { width: 1240, height: 1300 }));
view('fundnummer', admin('settings', 'find-number', `
    const f = H.text('label', /^Muster$/), to = H.text('label', /^Muster für Aufsammlungen/);
    const field = document.getElementById(f.htmlFor);
    field.value = 'AM-JJJJ-NNN'; field.dispatchEvent(new Event('input', { bubbles: true })); await H.sleep(900);
    const a = H.box(f), b = H.box(to);
    return { clip: { x: 0, y: a.y - 14, width: 1240, height: b.y - a.y + 90 } };`, { width: 1240, height: 1300 }));
const sub = (anchor, more) => `document.querySelector('#tab-${anchor}')?.click(); await H.sleep(1000); H.quiet(); ${more}`;
view('vorlagen', admin('settings', 'measure', sub('scale-presets', `
    const a = H.box(H.text('h2, h3, .list-label', /^Deine Vorlagen/i));
    return { clip: { x: 0, y: a.y - 14, width: 1240, height: 620 } };`), { width: 1240, height: 1500 }));
view('mikroskop-einrichten', admin('settings', 'measure', sub('microscope-camera', page(640))));
view('dgfm', admin('settings', 'dgfm', page(400)));
view('geraete', admin('settings', 'devices', page(700)));
view('freunde', admin('contacts', '', `
    const row = H.text('.item-row, li, tr, .person-row', /^Ben Mustermann/), [flag, block] = row.querySelectorAll('button, a.symbol-button, a.button');
    const heads = (re) => H.after(H.text('h2, h3', re));
    return { clip: down(H.text('.item-row, li, tr, .person-row', /^Carla Beispiel/)), marks: { 1: heads(/^Deine Freunde/), 2: H.at(flag, 'left', 12), 3: H.at(block, 'right', 12),
        4: H.at(H.text('button, a', /^Neu$/), 'left', 14), 5: heads(/^Anfragen/) } };`));
view('gebiete', admin('offline', '', `return { clip: down(H.text('.item-row, li, tr', /^Hausrevier/)) };`));
const LOWER = (re) => `[...document.querySelectorAll('[role=tab]')].find(t => t.offsetParent && ${re}.test(t.textContent))?.click(); await H.sleep(2000); H.quiet();`;
view('daten', admin('offline', '', LOWER('/Offline-Daten/') + `return { clip: down([...document.querySelectorAll('svg')].filter(e => e.offsetParent !== null || e.getBoundingClientRect().height > 200).sort((a, b) => b.getBoundingClientRect().height - a.getBoundingClientRect().height)[0]) };`, { width: 1240, height: 1300 }));
view('geteilt', admin('shared', '', page(640)));
view('exkursionen', admin('shared', '', LOWER('/Exkursionen/') + `return { clip: down(H.text('.excursion-row', /^Herbstexkursion/)) };`, { width: 1240, height: 900 }));
view('organisieren', admin('organize', '', `
    await H.until(() => [...document.querySelectorAll('tr')].some(r => /Boletus edulis/.test(r.textContent)), 'the finds');
    const rows = [...document.querySelectorAll('tbody tr')].filter(r => r.offsetParent);
    for (const r of rows.slice(1, 3)) (r.querySelector('input[type=checkbox]') ?? r.querySelector('button')).click();
    await H.sleep(900);
    H.quiet();
    const list = H.text('.list-row, .item-row, li, [class*=row]', /^Pilze\\s*\\d/);
    return { marks: { 1: H.after(H.text('button, h2, h3', /^Listen/)), 2: H.at([...list.querySelectorAll('button, a')].pop(), 'right', 13), 3: H.at(H.text('button, summary', /Filter$/), 'right', 14),
        4: H.at(document.querySelector('thead input:not([type=checkbox])'), 'top', 12), 5: H.after(H.text('tbody td *, tbody td', /^Boletus edulis$/)), 6: H.at(H.text('button', /^Fundbericht/), 'top', 12) } };`, DESK));
view('fundbericht', admin('organize', '', `
    await H.until(() => [...document.querySelectorAll('tr')].some(r => /Boletus edulis/.test(r.textContent)), 'the finds');
    const r = [...document.querySelectorAll('tbody tr')].filter(r => r.offsetParent)[0];
    (r.querySelector('input[type=checkbox]') ?? r.querySelector('button')).click();
    await H.sleep(700);
    H.text('button', /^Fundbericht/).click();
    const w = await H.until(() => document.querySelector('dialog[open]'), 'the report window');
    await H.sleep(900); document.activeElement?.blur();
    return { clip: H.around(w, 10) };`, DESK));
view('laden', { page: (ids) => 'index.php?window=areas&load=' + ids.area['anna/Hausrevier'], viewport: { width: 1100, height: 900 }, settings: () => PLACE, wait: 2500, prep: async () => {
    const w = await H.until(() => document.querySelector('#load-window[open]'), 'the window');
    await H.sleep(2500); document.activeElement?.blur();
    return { clip: H.around(w, 10) };
} });
view('cloud', admin('cloud', '', page(700)));
view('bildarchive', admin('archives', '', page(560)));
view('import', admin('import', '', page(560)));
view('papierkorb', admin('trash', '', page(250)));
