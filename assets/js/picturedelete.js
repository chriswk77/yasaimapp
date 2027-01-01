/**
 * THE QUESTION BEFORE PHOTOS ARE DELETED, for one (photowindow.js) and for
 * several (picturepick.js, 01.01.2027: „dass ich mehrfach Bilder löschen
 * kann"). In one place, because it has to say truly where each of them is
 * gone and where it can still be brought back:
 *
 * a VOUCHER PHOTO has no trash at all. A RECORDING lies in the user's cloud —
 * pCloud, Google Drive and OneDrive keep what is deleted in a trash of their
 * own, S3 has none, and there the question must not promise one. The
 * questions must not sound alike, or the harmless one teaches you to click
 * the other away too.
 */

import { t } from './i18n.js';

/** The providers that keep a trash (storage_file_delete), by the name one knows them by. */
const TRASH_KEEPERS = { pcloud: 'pCloud', gdrive: 'Google Drive', onedrive: 'OneDrive' };

/**
 * @param {{kind: 'photo'|'cloud', obj: object}[]} list  what would be deleted
 * @param {number} kept  how many of the chosen stay, because somebody else took them
 * @returns {object} what confirm() (dialogs.js) takes
 */
export function deleteQuestion(list, kept = 0) {
    const clouds = list.filter((p) => p.kind === 'cloud');
    const keepers = [...new Set(clouds.map((p) => TRASH_KEEPERS[p.obj.provider || 'pcloud']).filter(Boolean))];
    const noTrash = clouds.some((p) => !TRASH_KEEPERS[p.obj.provider || 'pcloud']);
    const lines = [];
    if (list.length === 1) {
        const f = list[0].obj;
        lines.push(list[0].kind !== 'cloud' ? t('Das Foto wird sofort entfernt. Es gibt dafür keinen Papierkorb.')
            : keepers.length ? t('„%s" wird in der Cloud gelöscht. %s legt es in seinen Papierkorb, dort lässt es sich noch zurückholen — hier ist es sofort weg.', f.name, keepers[0])
                : t('„%s" wird in deinem S3-Speicher gelöscht. Dort gibt es keinen Papierkorb — es ist danach für immer weg, dort und hier.', f.name));
    } else {
        for (const name of keepers) {
            lines.push(t('Die Fotos werden auch in deiner Cloud gelöscht. %s legt sie in seinen Papierkorb. Dort kannst du sie noch zurückholen, hier sind sie sofort weg.', name));
        }
        if (noTrash) lines.push(t('Fotos in deinem S3-Speicher sind danach für immer weg. Dort gibt es keinen Papierkorb.'));
        if (clouds.length < list.length) lines.push(t('Belegfotos werden sofort entfernt. Für sie gibt es keinen Papierkorb.'));
    }
    // What one may not think of with thirty ticks, nor with one: the work that lies on them.
    const measured = list.filter((p) => (p.obj.measures ?? []).length > 0).length;
    if (measured > 1) lines.push(t('Auf %d dieser Fotos liegen Messungen. Sie gehen mit verloren.', measured));
    else if (measured) {
        lines.push(list.length === 1 ? t('Auf dem Foto liegen Messungen. Sie gehen mit verloren.')
            : t('Auf einem dieser Fotos liegen Messungen. Sie gehen mit verloren.'));
    }
    if (kept === 1) lines.push(t('1 ausgewähltes Foto hat jemand anderes aufgenommen. Es bleibt.'));
    if (kept > 1) lines.push(t('%d der ausgewählten Fotos hat jemand anderes aufgenommen. Sie bleiben.', kept));
    return {
        title: list.length === 1 ? t('Foto löschen?') : t('%d Fotos löschen?', list.length),
        text: lines.join('\n\n'),
        button: t('Löschen'),
        danger: true,
    };
}
