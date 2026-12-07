/**
 * The weather stations' dots (includes/stations.php) — drawn on either
 * map, and the window a click on one opens.
 *
 * ONE DOT PER STATION IN THE RAIN PICTURE'S COLOURS: the server names the
 * colour (stations_rain_colour), so a dot and the ground around it speak
 * one scale, and one that stands out shows where gauge and radar
 * disagree. A station without a fortnight's rain stays a grey ring.
 *
 * TWO DRAWINGS, ONE LIST. On the vector map the dots are one GeoJSON
 * source with one circle layer (vectorlayers.js asks stationFeatures) —
 * 550 Leaflet circles would have been 550 sources there, each its own
 * style layer. On the Leaflet map they are circle markers on a canvas.
 * Neither is clickable itself: map.js asks stationReasons() on a click
 * with nothing else to do, which finds the nearest dot on the screen,
 * the same way on both maps.
 */

import { t, lang } from './i18n.js';
import { groundWord } from './growth.js';

const NO_RAIN = '#8c8c8c';
const HIT_PX = 12;      // how near a click must land to take a dot

const number = (value, digits = 0) => Number(value).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB',
    { minimumFractionDigits: digits, maximumFractionDigits: digits });
const day = (iso) => { const [, m, d] = iso.split('-'); return `${d}.${m}.`; };

/* THE GROUND IN THE GUESS'S WORDS. The station speaks % of the usable
   field capacity, the guess m³/m³; the words are what both can be told
   in. Limits as STATIONS_GROUND in stations.php: under 30 the plants are
   short of water, from 90 the ground holds all it can. */
function stationGroundWord(percent) {
    if (percent < 30) return t('trocken');
    if (percent < 60) return t('mäßig feucht');
    if (percent < 90) return t('feucht');
    return t('nass');
}

const lists = new Map();    // address → the promise of its answer

/** The day's stations, fetched once per page. Null when there is no answer. */
export function stationsData(baseUrl, entry) {
    const url = baseUrl + entry.url;
    if (!lists.has(url)) {
        lists.set(url, fetch(url, { cache: 'no-cache' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null));
    }
    return lists.get(url);
}

/** The picker's words once the list is there: the fortnight, then the hint. */
function describe(layer, entry, data, map) {
    if (!data?.from || !data?.to) return;
    layer.mapHint = t('Regen vom %s bis %s', day(data.from), day(data.to)) + ' ' + (entry.hint ?? '');
    layer.mapLegendNote = `${day(data.from)}–${day(data.to)}`;
    map.fire('layerdescribed');
}

/** The stations as GeoJSON for the vector map's circle layer. */
export function stationFeatures(data) {
    return {
        type: 'FeatureCollection',
        features: (data?.stations ?? []).map((s) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
            properties: { color: s.color ?? NO_RAIN, filled: s.color ? 1 : 0 },
        })),
    };
}

/** The circle layer's look on the vector map — radius growing with the zoom. */
export const STATION_PAINT = {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 3.5, 9, 5.5, 13, 8],
    'circle-color': ['get', 'color'],
    'circle-opacity': ['get', 'filled'],
    'circle-stroke-color': ['case', ['==', ['get', 'filled'], 1], '#ffffff', ['get', 'color']],
    'circle-stroke-width': 1.5,
};

/**
 * Hand the list to a layer of either map and describe it in the picker —
 * ON ITS FIRST SWITCHING ON, not when the map is built: a hundred
 * kilobytes nobody looks at would otherwise come with every visit.
 */
export function stationsLoad(layer, entry, baseUrl, map, draw) {
    layer.once('add', () => stationsData(baseUrl, entry).then((data) => {
        layer.stationData = data;
        describe(layer, entry, data, map);
        draw(data);
    }));
}

/** The Leaflet map's layer: circle markers on one canvas, filled on first sight. */
export function stationsLeafletLayer(entry, baseUrl, map, pane) {
    const group = L.layerGroup([], { attribution: entry.attribution });
    const renderer = L.canvas({ pane, padding: 0.5 });
    group.mapName = entry.name;
    group.mapHint = entry.hint;
    group.mapLegend = entry.legend;
    group.mapLegendNote = '';
    group.mapNoPrefetch = entry.noPrefetch;
    stationsLoad(group, entry, baseUrl, map, (data) => {
        for (const s of data?.stations ?? []) {
            L.circleMarker([s.lat, s.lon], {
                renderer, pane, radius: 5, weight: 1.5, interactive: false,
                color: s.color ? '#ffffff' : NO_RAIN,
                fillColor: s.color ?? NO_RAIN, fillOpacity: s.color ? 1 : 0,
            }).addTo(group);
        }
    });
    return group;
}

/** The station nearest a click on the screen, within HIT_PX — or null. */
function stationNear(map, layer, latlng) {
    const list = layer?.stationData?.stations;
    if (!list?.length) return null;
    const at = map.latLngToContainerPoint(latlng);
    let best = null;
    let bestDistance = HIT_PX;
    for (const s of list) {
        const p = map.latLngToContainerPoint([s.lat, s.lon]);
        const distance = Math.hypot(p.x - at.x, p.y - at.y);
        if (distance <= bestDistance) {
            best = s;
            bestDistance = distance;
        }
    }
    return best;
}

function line(box, text, className = '') {
    const row = document.createElement('div');
    if (className) row.className = className;
    row.textContent = text;
    box.append(row);
}

/**
 * One value measured, and the guess beside it when there is one. The
 * sentences are whole, measured alone and both together, so a language
 * can order them as it needs.
 */
function pair(box, both, alone, measured, guessed) {
    if (measured === null || measured === undefined) return;
    line(box, guessed === null || guessed === undefined ? t(alone, measured) : t(both, measured, guessed));
}

/** The window's content for one station. */
function stationContent(s) {
    const box = document.createElement('div');
    box.className = 'area-profile growth-reasons';
    const head = document.createElement('strong');
    head.textContent = s.name;
    box.append(head);
    const g = s.guess ?? {};
    const mm = (v) => (v === null || v === undefined ? v : number(v));

    pair(box, 'Regen vor 8–21 Tagen: gemessen %s mm, geschätzt %s mm', 'Regen vor 8–21 Tagen: gemessen %s mm',
        mm(s.rain), mm(g.rain));
    pair(box, 'Regen in den letzten 30 Tagen: gemessen %s mm, geschätzt %s mm', 'Regen in den letzten 30 Tagen: gemessen %s mm',
        mm(s.rain30), mm(g.rain30));
    pair(box, 'Frostnächte in der letzten Woche: gemessen %s, geschätzt %s', 'Frostnächte in der letzten Woche: gemessen %s',
        s.nights, g.nights);
    pair(box, 'Boden: gemessen %s, geschätzt %s', 'Boden: gemessen %s',
        s.moisture === null || s.moisture === undefined ? null : stationGroundWord(s.moisture),
        g.moisture === null || g.moisture === undefined ? null : groundWord(g.moisture));
    pair(box, 'Boden in 5 cm Tiefe: gemessen im Schnitt %s °C, geschätzt %s °C', 'Boden in 5 cm Tiefe: gemessen im Schnitt %s °C',
        s.soil === null || s.soil === undefined ? null : number(s.soil, 1),
        g.soil === null || g.soil === undefined ? null : number(g.soil, 1));

    // The date inside the sentence, not at its end: it brings its own full stop („06.12.").
    line(box, s.guess
        ? t('Bis %s gemessen. „Geschätzt“ ist, was die Karte hier aus Radar und Wettermodell rechnet.', day(s.last))
        : t('Bis %s gemessen.', day(s.last)), 'growth-note');
    return box;
}

/**
 * Open the window of the station under a click, when the layer is on and
 * a dot is near enough. Returns whether it took the click — the caller
 * then leaves it alone.
 */
export function stationReasons(map, layer, latlng) {
    if (!layer || !map.hasLayer(layer)) return false;
    const station = stationNear(map, layer, latlng);
    if (!station) return false;
    L.popup({ maxWidth: 320 })
        .setLatLng([station.lat, station.lon])
        .setContent(stationContent(station))
        .openOn(map);
    return true;
}
