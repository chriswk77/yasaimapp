/**
 * Tests the archive several exported photos come in (assets/js/zipfile.js):
 * the checksum against the value every table names, and the whole archive
 * against a program that did not write it — unzip, where the machine has one.
 *
 *   node tests/zipfile.mjs
 */

// @for assets/js/zipfile.js

import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { zipWriter, crc32 } = await import('../assets/js/zipfile.js');

let failed = 0;
function check(b, what) {
    if (b) { console.log(`  ok    ${what}`); } else { failed++; console.log(`  FAILED: ${what}`); }
}

check(crc32(new TextEncoder().encode('123456789')) === 0xCBF43926, 'the checksum of „123456789" is cbf43926');
check(crc32(new Uint8Array()) === 0, 'of nothing: 0');

const files = {
    'Täubling 2027-01-01 Sporen.jpg': Uint8Array.from({ length: 300000 }, (_, i) => (i * 7919) & 0xFF),
    'Spores 2.jpg': new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]),
    'empty.jpg': new Uint8Array(),
};
const zip = zipWriter();
for (const [name, bytes] of Object.entries(files)) zip.add(name, bytes, new Date(2027, 0, 1, 15, 30, 20));
check(zip.count === 3, 'three files in it');
const archive = new Uint8Array(await zip.blob().arrayBuffer());
check(zip.size > 300004 && archive.length > zip.size, 'the directory comes after the files');

const dir = mkdtempSync(join(tmpdir(), 'zipfile-'));
try {
    writeFileSync(join(dir, 'a.zip'), archive);
    // ditto is what a double click does on a Mac.
    const tools = { unzip: (to) => ['-q', join(dir, 'a.zip'), '-d', to], ditto: (to) => ['-x', '-k', join(dir, 'a.zip'), to] };
    let opened = 0;
    for (const [tool, args] of Object.entries(tools)) {
        const to = join(dir, tool);
        try {
            execFileSync(tool, args(to), { stdio: ['ignore', 'ignore', 'pipe'] });
        } catch (e) {
            if (e.code === 'ENOENT') continue;
            check(false, `${tool}: ${String(e.stderr ?? e).trim()}`);
            continue;
        }
        opened++;
        const out = readdirSync(to);
        check(out.length === 3, `${tool} unpacks three files`);
        for (const [name, bytes] of Object.entries(files)) {
            const at = out.find((n) => n.normalize('NFC') === name);
            check(at !== undefined && Buffer.compare(readFileSync(join(to, at)), Buffer.from(bytes)) === 0, `${tool}, ${name}: byte for byte`);
        }
    }
    if (opened === 0) console.log('  (neither unzip nor ditto on this machine — the archive itself was not opened)');
} finally {
    rmSync(dir, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} failed.` : '\nAll good.');
process.exit(failed ? 1 : 0);
