/**
 * „Why here?" for the growth chance (includes/growth.php): a click on the
 * map while the layer „Wuchschance" is on opens a small window with the
 * step at that spot and the reasons behind it — the rain, the ground, the
 * warmth, the frost nights, the month's rain, the drying, and what holds
 * it back most (or how long ago frost or drought last stopped it).
 *
 * WHY A WINDOW AND NOT THE LEGEND (06.12.2026, step one of the growth
 * plan): the legend names the steps and nothing more (its rule), and a
 * colour alone cannot say whether a pale spot is pale for lack of rain or
 * for the frost. The window says it the way one would to a neighbour.
 *
 * ONLY WITH NOTHING ELSE TO DO: map.js asks here only when the click sets
 * no point and closes no window — the map's own meanings come first.
 * The reasons come from the server (pages/growth.php?what=at), because the
 * rain lies there at a kilometre; without a line the window says so.
 */

import { t, lang } from './i18n.js';

const number = (value, digits = 0) => Number(value).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB',
    { minimumFractionDigits: digits, maximumFractionDigits: digits });

const day = (iso) => { const [, m, d] = iso.split('-'); return `${d}.${m}.`; };

/* The words for the steps — the legend's (map_layers.php, GROWTH_NAMES). */
const STEPS = ['sehr gering', 'gering', 'mittel', 'gut', 'sehr gut'];

/* PLAIN WORDS FOR THE NUMBERS: m³/m³ and a water balance mean nothing to a
   beginner. The limits follow the factors in growth.php: from 0.30 the
   moisture counts fully, below 0.12 not at all. */
function groundWord(moisture) {
    if (moisture < 0.15) return t('trocken');
    if (moisture < 0.25) return t('mäßig feucht');
    if (moisture < 0.32) return t('feucht');
    return t('nass');
}
function dryingWord(balance) {
    if (balance >= -5) return t('wenig');
    if (balance >= -20) return t('mittel');
    return t('stark');
}
const BRAKES = {
    water:    'zu wenig Wasser',
    drying:   'das Austrocknen durch Wind und Sonne',
    warmth:   'der Boden ist zu kalt oder zu warm',
    frost:    'der Frost',
    // The way back after frost or drought is no brake here: sinceSentence says it.
};

/* THE WAY BACK (06.12.2026: „nach so einer Null-Chance … braucht es
   mindestens 1 Woche … erst nach 2 Wochen guten Bedingungen ein Hoch").
   Said as the time since, and what it means — not as a factor. */
function sinceSentence(at) {
    if (at.since === null || at.since === undefined) return '';
    if (at.since === 0) {
        return at.after === 'frost'
            ? t('Zu viel Frost in der letzten Woche. Gerade wachsen hier kaum Pilze.')
            : t('Zu lange trocken. Gerade wachsen hier kaum Pilze.');
    }
    const days = at.since === 1 ? t('einen Tag') : t('%d Tage', at.since);
    return (at.after === 'frost'
        ? t('Der letzte starke Frost ist erst %s her.', days)
        : t('Die lange Trockenheit ist erst %s vorbei.', days))
        + ' ' + t('Danach brauchen Pilze ein bis zwei Wochen.');
}

function line(box, text, className = '') {
    const row = document.createElement('div');
    if (className) row.className = className;
    row.textContent = text;
    box.append(row);
    return row;
}

/** The window's content from the server's answer. */
function reasons(at) {
    const box = document.createElement('div');
    box.className = 'area-profile growth-reasons';
    const head = document.createElement('strong');
    head.textContent = t('Wuchschance hier: %s', t(STEPS[at.step] ?? ''));
    box.append(head);

    line(box, t('Regen vor 8–21 Tagen: %s mm', number(at.rain)));
    line(box, t('Boden: %s', groundWord(at.moisture)));
    line(box, t('Boden in 6 cm Tiefe: im Schnitt %s °C', number(at.soil, 1)));
    line(box, t('Frostnächte in der letzten Woche: %s', number(at.nights)));
    line(box, t('Regen in den letzten 30 Tagen: %s mm', number(at.rain30)));
    line(box, t('Austrocknen durch Wind und Sonne: %s (Wind bis %s km/h)',
        dryingWord(at.rain7 - at.et0), number(at.wind)));
    const since = sinceSentence(at);
    if (since) line(box, since, 'growth-brake');
    else if (BRAKES[at.brake]) line(box, t('Am meisten bremst: %s', t(BRAKES[at.brake])), 'growth-brake');
    line(box, t('Wetter vom %s bis %s, grob geschätzt.',
        day(at.from_week), day(at.to_week)), 'growth-note');
    /* THE STATIONS (19.12.2026): their measurements are in the numbers
       above, not beside them — the line only says that they are, and
       which one is nearest. */
    if (at.station) {
        line(box, t('Abgeglichen mit Messungen von Wetterstationen. Die nächste: %s, %s km entfernt.',
            at.station.name, number(at.station.km)), 'growth-note');
    }
    return box;
}

/**
 * Open the window at a spot, when the growth layer is on. Returns whether
 * it was on — the caller then knows the click was taken.
 *
 * @param {object} map       the Leaflet map or the vector bridge
 * @param {object} entry     the registry's 'growth' entry
 * @param {object} layer     its overlay object
 * @param {string} baseUrl
 * @param {{lat: number, lng: number}} latlng
 */
export function growthReasons(map, entry, layer, baseUrl, latlng) {
    if (!entry?.at || !layer || !map.hasLayer(layer)) return false;
    const popup = L.popup({ maxWidth: 300 }).setLatLng(latlng);
    const wait = document.createElement('div');
    wait.className = 'area-profile';
    wait.textContent = t('Einen Moment …');
    popup.setContent(wait).openOn(map);

    const url = `${baseUrl}${entry.at}&lat=${latlng.lat.toFixed(4)}&lon=${latlng.lng.toFixed(4)}`;
    fetch(url, { cache: 'no-cache' })
        .then((r) => r.json())
        .then((at) => {
            if (!map.hasLayer(popup)) return;
            if (at?.step === undefined) {
                wait.textContent = t('Für diese Stelle gibt es keine Wuchschance.');
                return;
            }
            // The week the weather speaks of: the seven days before the picture's day.
            const end = new Date(`${at.day}T12:00:00`);
            const iso = (d) => d.toISOString().slice(0, 10);
            at.to_week = iso(new Date(end.getTime() - 864e5));
            at.from_week = iso(new Date(end.getTime() - 7 * 864e5));
            // Filled in place: the element is already in both maps' popups,
            // and neither has to be asked to take a new one.
            const filled = reasons(at);
            wait.className = filled.className;
            wait.replaceChildren(...filled.childNodes);
        })
        .catch(() => {
            if (map.hasLayer(popup)) wait.textContent = t('Ohne Netz gibt es die Gründe nicht.');
        });
    return true;
}
