/**
 * What a drag from the computer brings (assets/js/droppedfiles.js): folders
 * read through to the last file, and what counts as a photo.
 *
 *     node tests/droppedfiles.mjs
 */

// @for assets/js/droppedfiles.js

import { carriesFiles, droppedFiles, isPhotoFile, isSystemFile } from '../assets/js/droppedfiles.js';

let failed = 0;
const check = (ok, what) => {
    console.log(`  ${ok ? 'ok   ' : 'FAILED'} ${what}`);
    if (!ok) failed++;
};

const file = (name) => ({ isFile: true, name, file: (ok) => ok({ name }) });
/** A folder as the browser hands it out: at most `portion` entries at a time, then an empty list. */
const folder = (name, children, portion = 100) => ({ isDirectory: true, name, createReader() {
    let at = 0;
    return { readEntries: (ok) => { ok(children.slice(at, at + portion)); at += portion; } };
} });
const transfer = (...entries) => ({ types: ['Files'], items: entries.map((e) => ({ kind: 'file', webkitGetAsEntry: () => e })) });
const paths = async (t) => (await droppedFiles(t)).map((d) => (d.dir ? d.dir + '/' : '') + d.file.name).join(' ');

console.log('Files and folders');
check(await paths(transfer(file('a.jpg'), file('b.jpg'))) === 'a.jpg b.jpg', 'two files');
check(await paths(transfer(folder('Tour', [file('a.jpg'), folder('Mikro', [file('s.tif')])]))) === 'Tour/a.jpg Tour/Mikro/s.tif', 'a folder in a folder');
check((await droppedFiles(transfer(folder('Viele', Array.from({ length: 250 }, (_, i) => file(i + '.jpg')))))).length === 250, 'a folder of 250, handed out by the hundred');
check(await paths({ items: [{ kind: 'file' }], files: [{ name: 'alt.jpg' }] }) === 'alt.jpg', 'a browser without folders: the plain list');
check(carriesFiles({ dataTransfer: { types: ['Files'] } }) && !carriesFiles({ dataTransfer: { types: ['text/plain'] } }), 'words dragged through the page are no files');

console.log('What is a photo');
const all = (names, want) => names.every((name) => isPhotoFile({ name, type: '' }) === want);
check(all(['a.JPG', 'a.heic', 'stack.tif', 'IMG_1.CR3', 'x.nef', 'y.dng'], true), 'by the ending, raw files too');
check(isPhotoFile({ name: 'ohne-endung', type: 'image/png' }), 'by the type');
check(all(['notiz.pdf', 'liste.csv', 'jpg', 'seq.fasta', 'jpg.txt'], false), 'everything else is none');
check(['.DS_Store', '._a.jpg', 'Thumbs.db'].every((name) => isSystemFile({ name })) && !isSystemFile({ name: 'a.jpg' }), 'the computer\'s own files');

console.log(failed === 0 ? '\nAll good.' : `\n${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
