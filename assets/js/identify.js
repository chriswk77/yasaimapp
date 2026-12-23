/**
 * THE FIND'S „BESTIMMUNG" WITHOUT A KEY TOOL (pages/identify.php) — what
 * every account may see to the name of a find: the Internet-Links
 * (weblinks.js) and the finds of the species with a picture
 * (speciesfinds.js).
 *
 * (24.11.2026: „Bestimmung hat ja Artporträts, hat Links und eben auch
 * Schlüssel … bei denen, die das Modul nicht freigegeben haben, eben nur
 * die Links … und die Funde könnten wir quasi immer anzeigen".) Where a
 * module offers a key tool for the account, its page stands in this one's
 * place (includes/modules.php, key_tool) and shows the same two beside its
 * own content.
 *
 * NOT identification.js: that one reads the open marks of a title (cf.,
 * aff., sp.) and has nothing to do with this page.
 *
 * THE TABS ARE DRAWN HERE, not printed by the page: tabs.js wires every
 * tab bar it finds at load and keeps its choice in the address and the
 * settings — right for the administration, wrong for a page inside a
 * frame. Two tabs need a click handler and nothing else. The links load at
 * once, they are the first tab; the finds are asked for at once too, so
 * their count stands on the tab before one looks („wenn hinter Funde
 * Klammer 0 steht, dann weiß ich, dass ich das nicht anklicken brauche",
 * 01.11.2026).
 */

import { api } from './api.js';
import { t } from './i18n.js';
import { iconHtml } from './icons.js';
import { toast } from './toast.js';
import { fillWebLinks } from './weblinks.js';
import { loadSpeciesFinds, speciesFindsCount, speciesFindsHtml, wireSpeciesFinds, olderPictureCaption } from './speciesfinds.js';
import { mountFigureWindow } from './figurewindow.js';
import { archiveExporter } from './archiveexport.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* THE SEARCH AT A FIND THAT NAMES NO SPECIES (23.12.2026; pages/identify.php
   says when it stands there). The form works by itself; this hangs the
   names under the field, as „Art" at the find has them.

   ONLY THE SERVER IS ASKED, not the name packages on the device: those are
   for the woods, and this page comes from the server anyway — loading
   several megabytes of names for one look would be the slower way.
   ALL GROUPS, because nobody knows yet what the find is. */
const searchForm = document.getElementById('identify-search');
if (searchForm) {
    const field = document.getElementById('identify-ask');
    const names = document.getElementById('identify-names');
    let timer = null;
    let at = -1;
    const close = () => {
        clearTimeout(timer);
        names.hidden = true;
        names.textContent = '';
        at = -1;
        field.setAttribute('aria-expanded', 'false');
    };
    const pick = (name) => {
        field.value = name;
        close();
        searchForm.requestSubmit();
    };
    const mark = (next) => {
        const rows = [...names.children];
        at = Math.max(-1, Math.min(next, rows.length - 1));
        rows.forEach((li, i) => li.classList.toggle('is-active', i === at));
        rows[at]?.scrollIntoView({ block: 'nearest' });
    };
    field.addEventListener('input', () => {
        clearTimeout(timer);
        const text = field.value.trim();
        if (text.length < 3) return close();
        timer = setTimeout(async () => {
            let hits;
            try {
                ({ hits } = await api.get('species', { q: text }));
            } catch {
                return close();   // „Suchen" still leads on, and says itself what went wrong
            }
            if (field.value.trim() !== text) return;   // typed on in the meantime
            names.innerHTML = hits.map((s) => `<li role="option" data-name="${esc(s.name)}"><em>${esc(s.name)}</em>${
                s.german ? ` <span class="hint-text small">${esc(s.german)}</span>` : ''}</li>`).join('');
            names.hidden = hits.length === 0;
            field.setAttribute('aria-expanded', String(hits.length > 0));
            at = -1;
        }, 180);
    });
    field.addEventListener('keydown', (e) => {
        if (names.hidden) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); mark(at + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); mark(at - 1); }
        else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); pick(names.children[at].dataset.name); }
        else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    names.addEventListener('click', (e) => {
        const row = e.target.closest('li[data-name]');
        if (row) pick(row.dataset.name);
    });
    // Closed by a touch outside, not on blur: a finger scrolling the list blurs the field.
    document.addEventListener('pointerdown', (e) => { if (!searchForm.contains(e.target)) close(); });
    // An answer still on its way must not open the list over the page that is leaving.
    searchForm.addEventListener('submit', close);
}

const root = document.getElementById('identify');
if (root) {
    const { name } = root.dataset;
    const species = root.dataset.species === '1';
    const embedded = root.dataset.embedded === '1' && window.parent !== window;
    const current = Number(root.dataset.find) || 0;

    /* A genus has links but no finds of its own to show: the finds are
       matched by the species in a find's title. One tab alone is no tab
       bar — a head over a single block names it twice. */
    const tabs = [['links', 'link', t('Internet-Links')], ...(species ? [['finds', 'photo', t('Funde')]] : [])];
    root.insertAdjacentHTML('beforeend', `
        ${tabs.length > 1 ? `<div class="tab identify-tabs" role="tablist" data-tabs="row">${tabs.map(([which, symbol, label], i) =>
            `<button type="button" role="tab" data-identify-tab="${which}" aria-selected="${i === 0}">${iconHtml(symbol)} <span>${esc(label)}</span></button>`).join('')}</div>` : ''}
        ${tabs.map(([which], i) => `<div role="tabpanel" data-identify-panel="${which}"${i === 0 ? '' : ' hidden'}></div>`).join('')}`);

    const panel = (which) => root.querySelector(`[data-identify-panel="${which}"]`);
    fillWebLinks(panel('links'), { name, gbif: Number(root.dataset.gbif) || undefined, dgfm: Number(root.dataset.dgfm) || undefined });

    if (species) {
        const window_ = document.getElementById('keys-figure-window');
        const figures = window_ ? mountFigureWindow(window_, { caption: olderPictureCaption, exportPicture: archiveExporter() }) : null;
        const finds = panel('finds');
        const fill = (answer) => {
            finds.innerHTML = speciesFindsHtml(answer, { name, embedded, current });
            wireSpeciesFinds(finds, figures);
            const label = root.querySelector('[data-identify-tab="finds"] span');
            if (label) label.textContent = t('Funde (%d)', speciesFindsCount(answer));
        };
        const ask = () => {
            finds.innerHTML = `<p class="hint-text small">${esc(t('Wird geladen …'))}</p>`;
            return loadSpeciesFinds(name).then(fill);
        };
        // At once, for the count; a failure waits for the first look and says then what went wrong.
        let failed = false;
        ask().catch(() => { failed = true; finds.innerHTML = ''; });

        root.addEventListener('click', (e) => {
            const tab = e.target.closest('[data-identify-tab]');
            if (!tab) return;
            for (const b of root.querySelectorAll('[data-identify-tab]')) b.setAttribute('aria-selected', String(b === tab));
            for (const p of root.querySelectorAll('[data-identify-panel]')) p.hidden = p.dataset.identifyPanel !== tab.dataset.identifyTab;
            if (tab.dataset.identifyTab === 'finds' && failed) {
                failed = false;
                ask().catch((err) => { failed = true; finds.innerHTML = ''; toast(err.message, 'error'); });
            }
        });
    }
}
