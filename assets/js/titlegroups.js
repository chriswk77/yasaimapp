/**
 * THE PICTURE NAMES IN GROUPS, for every list that shows them all at once —
 * the photo window's „Motivname" menu and its list on the phone, the dropdown
 * for several pictures (picturepick.js). 25.12.2026: „stehen mir bei den
 * Mikromerkmalen die Ascomyceten und die Basidiomyceten Namen zusammen. Das
 * ist, da wir schon ziemlich viele haben, leicht unübersichtlich".
 *
 * ONE ORDER, the server's (photos.php, PHOTO_TITLES_MICRO_GROUPS), which the
 * microscope's naming window shows as tabs and a rail. There a word may stand
 * in several groups, because one sees a single group at a time. HERE EVERY
 * GROUP IS IN SIGHT, so each word stands once, at the first home that fits:
 * - with the hyphae, if it is one of them — or a clamp without a place;
 * - under „Mikro allgemein", if both tabs know it or it names no place;
 * - else under Ascomyceten, or under its part of the Basidiomyceten.
 * What is left under the polypores and the puffballs is theirs alone.
 *
 * Within a part the server's order holds, top to bottom as on the fruit body;
 * Makro, the general names and one's own go by the alphabet of the word one
 * READS, for there is no other order to look them up by.
 */

import { t } from './i18n.js';
import { vocab } from './vocabulary.js';

/** The heads over the micro names' groups (photos.php keys them). */
export const GROUP_HEADS = {
    general:   () => t('Allgemein'),
    hymenium:  () => t('Hymenium'),
    excipulum: () => t('Excipulum und Rand'),
    cap:       () => t('Hut'),
    stem:      () => t('Stiel'),
    hyphae:    () => t('Hyphen'),
    polypores: () => t('Porlinge und Rindenpilze'),
    gasteroid: () => t('Bauchpilze'),
};

const asIs = (word) => String(word ?? '').trim();
const abc = (words, shown) => [...words].sort((a, b) => shown(a).localeCompare(shown(b), 'de', { sensitivity: 'base', numeric: true }));

/**
 * @param {object} style  the account's measure style
 * @returns {{key: string, head: string, within: ?string, words: string[], shown: (word: string) => string}[]}
 *          the groups that hold a name; `within` the head several share, `shown` how a word is written
 */
export function titleGroups(style) {
    const macro = style?.photo_titles_macro;
    const micro = style?.photo_titles_micro;
    // An account from before the two lists has the one.
    if (!macro && !micro) {
        const words = abc(style?.photo_titles ?? [], vocab);
        return words.length ? [{ key: 'all', head: t('Motivnamen'), within: null, words, shown: vocab }] : [];
    }
    const out = [];
    const add = (key, head, words, { within = null, shown = vocab } = {}) => {
        if (words.length) out.push({ key, head, within, words, shown });
    };
    // The macro names are German words, shown as they are stored.
    add('macro', t('Makro'), abc(macro ?? [], asIs), { shown: asIs });

    const asco = Object.entries(style.photo_titles_micro_groups?.asco ?? {});
    const basidio = Object.entries(style.photo_titles_micro_groups?.basidio ?? {});
    if (!asco.length && !basidio.length) {
        add('micro', t('Mikro'), abc(micro ?? [], vocab));
        return out;
    }
    const left = new Set(micro ?? []);
    const take = (words) => [...new Set(words)].filter((w) => left.delete(w));
    const all = (tab) => tab.flatMap(([, words]) => words);
    const of = (tab, key) => tab.find(([k]) => k === key)?.[1] ?? [];

    const hyphae = take([...of(basidio, 'hyphae'), ...of(asco, 'hyphae')]);
    const shared = all(asco).filter((w) => all(basidio).includes(w));
    const general = take([...shared, ...of(asco, 'general'), ...of(basidio, 'general')]);
    const cups = take(all(asco));
    const parts = basidio.map(([key, words]) => [key, take(words)]);

    add('general', t('Mikro allgemein'), abc(general, vocab));
    add('hyphae', GROUP_HEADS.hyphae(), hyphae);
    add('asco', t('Ascomyceten'), cups);
    for (const [key, words] of parts) add(key, GROUP_HEADS[key]?.() ?? key, words, { within: t('Basidiomyceten') });
    // The account's own, and whatever the groups do not know.
    add('rest', t('Weitere'), abc([...left], vocab));
    return out;
}
