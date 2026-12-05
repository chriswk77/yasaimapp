/**
 * THE CLOCK IN THE HEADER — a face that runs, and under it the time in
 * digits, an egg timer and an alarm (05.12.2026; header_clock() in
 * includes/page.php draws the button and its flyout and says what was
 * asked for). Loaded on every page through page_footer() and by map.js;
 * where no .header-clock stands it does nothing.
 *
 * WHAT RUNS LIVES IN localStorage UNDER ITS OWN KEY, NOT IN THE SETTINGS
 * BUNDLE. The bundle is for settings and writes them 300 ms late, merged
 * with what other pages wrote (settings.js) — right for a theme, wrong
 * here: when a timer is due, every page that carries the clock sees it at
 * the same second (at the desk the map, the Fundbrowser and the
 * administration stand side by side in the frame page, each with its own
 * header), and exactly ONE of them may ring. That one is whoever takes the
 * item out of the store first, and taking out must be read-and-write in
 * one step, not a write that comes later. Frames of one tab share one
 * thread, so their step cannot interleave; two tabs could in theory, and
 * would then ring twice — the lesser fault than once too few.
 *
 * WHO MAY RING: a page in sight. Inside the frame page that is the area in
 * front (the others are inert, shell.js) — a window rung in a hidden frame
 * would be heard and never be found. Outside it every page may, also a tab
 * in the background: an egg timer must ring while one reads elsewhere.
 *
 * ON TIME IN A BACKGROUND TAB. The face is drawn by a chain of timeouts,
 * and browsers slow such chains down to once a minute in a tab out of
 * sight. The due moment therefore has a timeout of its OWN, set straight
 * to it and set anew whenever the list changes — a single timer is not
 * slowed like a chain. A phone that puts the whole page to sleep wakes it
 * only when one comes back; then whatever fell due meanwhile rings at once
 * (visibilitychange), and the window says since when. It rings only while
 * the app is open; the flyout once said so and lost the line on
 * 05.12.2026 („den Hinweistext … entfern den bitte").
 *
 * THE SOUND is made, not loaded (Web Audio, three short tones, again and
 * again for a minute) — no file to fetch, nothing to cache offline. A
 * browser lets a page sound only after a click in it; the context is made
 * at the click that sets a timer, and after a reload at the first click
 * anywhere while something is set. A page reloaded and never touched rings
 * silently, with its window all the same.
 */

import { t, lang } from './i18n.js';
import { ask } from './dialogs.js';
import { iconHtml } from './icons.js';
import { settings } from './settings.js';

const KEY = 'map.clock';
/* An alarm missed by more than this — the laptop was shut overnight — is
   let go without ringing: a window about yesterday's tea is noise. */
const TOO_LATE = 12 * 3600 * 1000;
const AGAIN = 5;   // minutes, the „noch einmal" of the ringing window

const boxes = [...document.querySelectorAll('.header-clock')];

/* DIGITS IN THE HEADER OR THE FACE (header_clock() in includes/page.php
   says what was asked for). A choice that outlives the visit, so it goes
   into the settings bundle — unlike what runs, nothing here has to be
   written at the same second. Every area of the frame page follows it
   through the storage event. */
const DIGITAL = 'clockDigital';
const digital = () => settings.get(DIGITAL, false) === true;

function applyLook() {
    const on = digital();
    for (const box of boxes) {
        box.classList.toggle('is-digital', on);
        box.querySelector('.clock-now').title = on
            ? t('In der Kopfzeile die Analoguhr zeigen')
            : t('In der Kopfzeile die Digitaluhr zeigen');
    }
}

// --- The store ---------------------------------------------------------------

function read() {
    try {
        const s = JSON.parse(localStorage.getItem(KEY) || 'null');
        return Array.isArray(s?.items) ? s.items.filter((i) => Number.isFinite(i?.due)) : [];
    } catch {
        return [];
    }
}
function write(items) {
    try {
        if (items.length) localStorage.setItem(KEY, JSON.stringify({ items }));
        else localStorage.removeItem(KEY);
    } catch { /* full or private: what runs lives as long as the page */ }
}

function add(item) {
    const items = read();
    items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), set: Date.now(), ...item });
    write(items);
    changed();
}
function remove(id) {
    write(read().filter((i) => i.id !== id));
    changed();
}

// --- Words -------------------------------------------------------------------

const pad = (n) => String(n).padStart(2, '0');
const clockTime = (ms) => new Date(ms).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });

/** What is left, as a kitchen timer shows it: 4:05, 1:02:30. */
function left(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

function dayWord(ms) {
    const day = (d) => new Date(d).toDateString();
    if (day(ms) === day(Date.now())) return '';
    if (day(ms) === day(Date.now() + 86400000)) return t('morgen');
    return new Date(ms).toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'numeric' });
}

/** The line in the list: what it is, and what is left. */
function describe(item) {
    if (item.kind === 'alarm') {
        const when = [dayWord(item.due), clockTime(item.due)].filter(Boolean).join(' ');
        return { what: item.label ? `${when} · ${item.label}` : when, rest: t('noch %s', left(item.due - Date.now())) };
    }
    return { what: item.label || t('%d Min.', item.minutes), rest: left(item.due - Date.now()) };
}

// --- The face ----------------------------------------------------------------

function turn(svg, selector, degrees) {
    svg.querySelector(selector)?.setAttribute('transform', `rotate(${degrees.toFixed(2)} 12 12)`);
}

/** A point on the face, at an angle from twelve, clockwise. */
function onFace(degrees, r) {
    const a = (degrees - 90) * Math.PI / 180;
    return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
}

/* THE SECTOR: the stretch the minute hand still has to travel until the
   next item is due — when the hand reaches its edge, it rings. Only for
   the coming hour; anything further would wrap round the face. */
function drawFace(svg, now, next) {
    const d = new Date(now);
    const sec = d.getSeconds();
    const min = d.getMinutes() + sec / 60;
    const hour = (d.getHours() % 12) + min / 60;
    turn(svg, '.clock-hour', hour * 30);
    turn(svg, '.clock-minute', min * 6);
    turn(svg, '.clock-second', sec * 6);
    const sector = svg.querySelector('.clock-timer');
    if (!sector) return;
    const rest = next ? (next.due - now) / 60000 : 0;
    if (rest <= 0 || rest >= 60) {
        sector.setAttribute('d', '');
        return;
    }
    const from = min * 6;
    const to = from + rest * 6;
    sector.setAttribute('d', `M12 12L${onFace(from, 8)}A8 8 0 ${rest > 30 ? 1 : 0} 1 ${onFace(to, 8)}Z`);
}

// --- The flyout --------------------------------------------------------------

function drawList(ul, items) {
    const want = items.map((i) => i.id).join();
    if (ul.dataset.ids !== want) {
        ul.dataset.ids = want;
        ul.replaceChildren(...items.map((item) => {
            const li = document.createElement('li');
            li.className = 'clock-item';
            li.dataset.id = item.id;
            li.innerHTML = '<span class="clock-item-what"></span><span class="clock-item-rest"></span>'
                + `<button type="button" class="symbol-button small" title="${t('Abbrechen')}" aria-label="${t('Abbrechen')}">${iconHtml('close')}</button>`;
            return li;
        }));
    }
    for (const li of ul.children) {
        const item = items.find((i) => i.id === li.dataset.id);
        if (!item) continue;
        const { what, rest } = describe(item);
        li.querySelector('.clock-item-what').textContent = what;
        li.querySelector('.clock-item-rest').textContent = rest;
    }
    ul.hidden = items.length === 0;
}

function drawFlyout(box, now, items) {
    const fly = box.querySelector('.clock-flyout');
    if (fly.hidden) return;
    const d = new Date(now);
    fly.querySelector('.clock-digits').textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    fly.querySelector('.clock-date').textContent = d.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    for (const ul of fly.querySelectorAll('.clock-items')) {
        drawList(ul, items.filter((i) => (i.kind === 'alarm') === (ul.dataset.kind === 'alarm')));
    }
}

function draw() {
    const now = Date.now();
    const items = read().sort((a, b) => a.due - b.due);
    const d = new Date(now);
    /* WHILE AN EGG TIMER RUNS, THE DIGITS COUNT IT DOWN (05.12.2026: „Läuft
       die Eieruhr, würde ich oben bei digital wirklich die Eieruhr
       anzeigen, also die ablaufende Zeit"), the one due first, with its
       seconds — a countdown without them would stand still for a minute.
       Otherwise the time of day, WITHOUT seconds: a number that changes
       every second pulls the eye. An alarm does not count down; it is a
       time of day itself, and the list says how far off it is. */
    const timer = items.find((i) => i.kind === 'timer' && i.due > now);
    const digits = timer ? left(timer.due - now) : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    for (const box of boxes) {
        drawFace(box.querySelector('.clock-entry svg'), now, items[0]);
        box.querySelector('.clock-entry-digits').textContent = digits;
        box.classList.toggle('is-counting', !!timer);
        if (!box.querySelector('.clock-flyout').hidden) drawFace(box.querySelector('.clock-big'), now, items[0]);
        box.classList.toggle('is-set', items.length > 0);
        drawFlyout(box, now, items);
    }
}

/* Once a second, on the second — so the digits and the hand step together
   and not half a second apart. */
function tick() {
    draw();
    setTimeout(tick, 1000 - (Date.now() % 1000) + 10);
}

// --- Ringing -----------------------------------------------------------------

function mayRing() {
    try {
        if (window.frameElement?.inert) return false;
    } catch { /* a foreign page around us: we are the page */ }
    return true;
}

let audio = null;
function sound() {
    if (!audio) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return null;
        audio = new Context();
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
}

/** Three short tones every second and a half, for a minute; the answer stops them. */
function beep() {
    const ctx = sound();
    if (!ctx) return () => {};
    const out = ctx.createGain();
    out.gain.value = 0.25;
    out.connect(ctx.destination);
    const start = ctx.currentTime + 0.05;
    for (let round = 0; round < 40; round++) {
        for (let k = 0; k < 3; k++) {
            const at = start + round * 1.5 + k * 0.18;
            const tone = ctx.createOscillator();
            tone.frequency.value = 880;
            const env = ctx.createGain();
            env.gain.setValueAtTime(0, at);
            env.gain.linearRampToValueAtTime(1, at + 0.01);
            env.gain.setValueAtTime(1, at + 0.1);
            env.gain.linearRampToValueAtTime(0, at + 0.12);
            tone.connect(env).connect(out);
            tone.start(at);
            tone.stop(at + 0.13);
        }
    }
    return () => out.disconnect();
}

let ringing = false;

/** Take what is due out of the store — whoever takes it, rings it (the head says why). */
function takeDue(now) {
    const items = read();
    const due = items.filter((i) => i.due <= now);
    if (!due.length) return [];
    write(items.filter((i) => i.due > now));
    return due.filter((i) => now - i.due < TOO_LATE);
}

async function ring(due) {
    ringing = true;
    for (const box of boxes) box.classList.add('is-ringing');
    const stop = beep();
    const now = Date.now();
    const lines = due.map((item) => {
        const late = now - item.due > 90000 ? ' ' + t('(fällig um %s)', clockTime(item.due)) : '';
        if (item.kind === 'alarm') return (item.label || t('Wecker %s', clockTime(item.due))) + late;
        return (item.label || (item.minutes === 1 ? t('1 Minute ist um.') : t('%d Minuten sind um.', item.minutes))) + late;
    });
    const timersOnly = due.every((i) => i.kind !== 'alarm');
    const answer = await ask({
        title: timersOnly ? t('Die Eieruhr ist abgelaufen') : t('Der Wecker klingelt'),
        text: lines.join(' · '),
        buttons: [
            { label: t('In %d Minuten noch einmal', AGAIN), value: 'again', subtle: true },
            { label: t('Aus'), value: 'off' },
        ],
    });
    stop();
    for (const box of boxes) box.classList.remove('is-ringing');
    ringing = false;
    if (answer === 'again') {
        for (const item of due) {
            add({ kind: item.kind, minutes: AGAIN, label: item.label, due: Date.now() + AGAIN * 60000 });
        }
    }
    check();
}

let armed = null;
function check() {
    clearTimeout(armed);
    armed = null;
    if (ringing) return;
    const now = Date.now();
    if (mayRing()) {
        const due = takeDue(now);
        if (due.length) {
            draw();
            ring(due);
            return;
        }
    }
    const next = read().reduce((min, i) => Math.min(min, i.due), Infinity);
    /* A page that may not ring now (a frame out of sight) looks again in a
       few seconds: it may be the one in front by then. */
    const wait = mayRing() ? next - now : Math.min(next - now, 5000);
    // setTimeout overflows past 24.8 days; a check a day is plenty for anything further.
    if (Number.isFinite(wait)) armed = setTimeout(check, Math.min(Math.max(wait, 0) + 20, 86400000));
}

function changed() {
    draw();
    check();
}

// --- Wiring ------------------------------------------------------------------

/** The next moment the clock shows this time — today, or tomorrow when it has passed. */
function nextAt(value) {
    const [h, m] = value.split(':').map(Number);
    const at = new Date();
    at.setHours(h, m, 0, 0);
    if (at.getTime() <= Date.now()) at.setDate(at.getDate() + 1);
    return at.getTime();
}

function bind(box) {
    const button = box.querySelector('.clock-entry');
    const fly = box.querySelector('.clock-flyout');
    const close = () => {
        fly.hidden = true;
        button.setAttribute('aria-expanded', 'false');
    };
    button.addEventListener('click', (e) => {
        e.stopPropagation();
        for (const other of boxes) {
            if (other !== box) other.querySelector('.clock-flyout').hidden = true;
        }
        fly.hidden = !fly.hidden;
        button.setAttribute('aria-expanded', String(!fly.hidden));
        draw();
    });
    // A click elsewhere or Escape closes it — a menu, not a window (as the chat's).
    document.addEventListener('click', (e) => {
        if (!fly.hidden && !box.contains(e.target)) close();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !fly.hidden) close();
    });

    fly.querySelector('.clock-now').addEventListener('click', () => {
        settings.set(DIGITAL, !digital());
        applyLook();
    });
    fly.addEventListener('click', (e) => {
        const quick = e.target.closest('[data-minutes]');
        if (quick) {
            sound();   // the click is the permission to sound later
            const minutes = Number(quick.dataset.minutes);
            add({ kind: 'timer', minutes, due: Date.now() + minutes * 60000 });
            return;
        }
        const cancel = e.target.closest('.clock-item button');
        if (cancel) remove(cancel.closest('.clock-item').dataset.id);
    });
    fly.querySelector('.clock-timer-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const field = e.target.elements.minutes;
        const minutes = Math.round(Number(field.value));
        if (!(minutes >= 1)) return;
        sound();
        add({ kind: 'timer', minutes, due: Date.now() + minutes * 60000 });
        field.value = '';
    });
    fly.querySelector('.clock-alarm-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.target;
        if (!form.elements.at.value) return;
        sound();
        add({ kind: 'alarm', label: form.elements.label.value.trim(), due: nextAt(form.elements.at.value) });
        form.reset();
    });
}

if (boxes.length) {
    boxes.forEach(bind);
    applyLook();
    tick();
    check();
    // What another page of the app set or cancelled — another tab, or another area of the frame page.
    window.addEventListener('storage', (e) => {
        if (e.key === KEY || e.key === null) changed();
        // The settings take the new bundle over in their own listener, registered before this one.
        if (e.key === 'map.settings' || e.key === null) applyLook();
    });
    // Back from sleep or from another tab: whatever fell due meanwhile rings now.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    // After a reload the page may sound again from its first click on — while something is set.
    document.addEventListener('pointerdown', () => { if (read().length) sound(); }, true);
}
