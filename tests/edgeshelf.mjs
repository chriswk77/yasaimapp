/**
 * Tests the shelf of a plate's filled edges (assets/js/edgeshelf.js) and
 * the desk's store it lies in (assets/js/originalcache.js) — 27.12.2026:
 * „nur neu rechnet, wenn sich wirklich die Fenstergröße oder die
 * Ausschnittsgröße ändert".
 *
 *   node tests/edgeshelf.mjs
 *
 * What the model computes and how a fill is drawn needs a browser. Here:
 * what is found again, what is not, and that the store counts right.
 */

// The browser as far as the two files ask for it: a store, an index, a wide window.
const entries = new Map();
let puts = 0;
const slow = () => new Promise((r) => setTimeout(r, 1));
const store = {
    async match(key) { await slow(); return entries.get(key)?.clone(); },
    async put(key, answer) { await slow(); puts++; entries.set(key, answer); },
    async delete(key) { await slow(); return entries.delete(key); },
};
globalThis.caches = { open: async () => store, delete: async () => { entries.clear(); return true; }, has: async () => true };
const local = new Map();
globalThis.localStorage = { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, String(v)), removeItem: (k) => local.delete(k) };
globalThis.location = { origin: 'https://example.test' };
globalThis.window = Object.assign(globalThis.window ?? {}, { matchMedia: () => ({ matches: true }), isSecureContext: true });
globalThis.fetch = async (url) => new Response(new Blob([new Uint8Array(1000)]), { headers: { 'Content-Type': 'image/jpeg' } });

const { signOf, signNear, shelfTake, shelfLay } = await import('../assets/js/edgeshelf.js');
const again = await import('../assets/js/edgeshelf.js?visit=2');   // the page loaded anew: its own memory, the same store
const cache = await import('../assets/js/originalcache.js');

let failed = 0;
function check(b, what) {
    if (b) { console.log(`  ok    ${what}`); } else { failed++; console.log(`  FAILED: ${what}`); }
}
const S = 512;
/** A square as the model gets it: a ground with a spot, empty past `edge`. */
function square({ ground = [200, 190, 170], spot = null, edge = 400, noise = 0 } = {}) {
    const data = new Uint8ClampedArray(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < edge; x++) {
        const on = spot && Math.hypot(x - spot[0], y - spot[1]) < spot[2];
        const n = noise ? (x * 7 + y * 13) % (2 * noise + 1) - noise : 0;
        data.set((on ? [60, 40, 30] : ground).map((v) => v + n).concat(255), (y * S + x) * 4);
    }
    return { data, width: S, height: S };
}
const png = (n, by) => new Blob([new Uint8Array(n).fill(by)], { type: 'image/png' });
const holds = async (blob, n, by) => blob !== null && blob.size === n && new Uint8Array(await blob.arrayBuffer()).every((v) => v === by);
const index = () => JSON.parse(local.get('yasaimapp.originals.v1') ?? '{}');

console.log('The sign of a square');
const plain = signOf(square());
check(plain.length === 768 && plain[0] === 200 && plain[1] === 190 && plain[2] === 170, 'a field\'s mean is its colour');
check(plain[(15 * 3)] === 0, 'past the picture\'s edge there is none');
check(signNear(plain, signOf(square({ noise: 3 }))), 'the same picture with a little noise is the same');
check(!signNear(plain, signOf(square({ ground: [208, 190, 170] }))), 'another colour is another picture');
check(!signNear(plain, signOf(square({ spot: [100, 100, 6] }))), 'a crumb that came or went is another picture');
check(!signNear(plain, signOf(square({ edge: 360 }))), '… and so is another cut');

console.log('Laid down and found again');
await shelfLay('cloud:34/1', '10,20,256', plain, png(900, 7));
check(await holds(await shelfTake('cloud:34/1', '10,20,256', plain), 900, 7), 'in the same visit');
check(await holds(await again.shelfTake('cloud:34/1', '10,20,256', signOf(square({ noise: 2 }))), 900, 7), 'in the next one, from the device');
check(await again.shelfTake('cloud:34/1', '11,20,256', plain) === null, 'a measure moved: not the kept fill');
check(await again.shelfTake('cloud:34/1', '10,20,384', plain) === null, 'a cutout grown past its step: not the kept fill');
check(await again.shelfTake('cloud:34/1', '10,20,256', signOf(square({ ground: [150, 150, 150] }))) === null, 'the picture developed anew: not the kept fill');
check(await again.shelfTake('cloud:35/1', '10,20,256', plain) === null, 'another picture: not the kept fill');

console.log('Several at once, and two pages side by side');
puts = 0;
await Promise.all(Array.from({ length: 12 }, (_, i) => shelfLay('photo:5/1', `${i}`, plain, png(100 + i, i))));
check(puts <= 3, `twelve fills are written together (${puts} times), not twelve times`);
await Promise.all([shelfLay('photo:6/1', 'a', plain, png(50, 1)), again.shelfLay('photo:6/1', 'b', plain, png(60, 2))]);
await again.shelfLay('photo:6/1', 'c', plain, png(70, 3));
const third = await import('../assets/js/edgeshelf.js?visit=3');
const got = await Promise.all(Array.from({ length: 12 }, (_, i) => third.shelfTake('photo:5/1', `${i}`, plain)));
check((await Promise.all(got.map((b, i) => holds(b, 100 + i, i)))).every(Boolean), 'all twelve are there after a reload');
check(await holds(await third.shelfTake('photo:6/1', 'c', plain), 70, 3), 'the other page\'s fill too');

console.log('What is no longer used goes');
for (let i = 0; i < 110; i++) await shelfLay('photo:7/1', `${i}`, plain, png(10, 1));
const fourth = await import('../assets/js/edgeshelf.js?visit=4');
check(await fourth.shelfTake('photo:7/1', '0', plain) === null && await fourth.shelfTake('photo:7/1', '109', plain) !== null,
    'of a hundred and ten fills of one picture the oldest are gone, the newest there');
check(await fourth.shelfTake('photo:7/1', '20', plain) !== null, 'ninety are kept: fifty spores at the edge, of the preview and of the original');

console.log('A parcel that cannot be read');
entries.set('https://example.test/__originals/aside/photo:8/1', new Response(new Blob(['nonsense'])));
check(await fourth.shelfTake('photo:8/1', 'a', plain) === null, 'nothing is found in it, and nothing breaks');
await fourth.shelfLay('photo:8/1', 'a', plain, png(20, 4));
const fifth = await import('../assets/js/edgeshelf.js?visit=5');
check(await holds(await fifth.shelfTake('photo:8/1', 'a', plain), 20, 4), '… and it is written over');

console.log('The desk\'s store of full pictures');
check(cache.originalCacheState().count === 0 && cache.originalCacheState().bytes > 0, 'filled edges take room and are no pictures');
await cache.originalCacheClear();
await Promise.all([1, 2, 3, 4].map((id) => cache.originalBlob({ id, size: 1000 }, `https://example.test/p?id=${id}`, 'cloud')));
await new Promise((r) => setTimeout(r, 60));
check(Object.keys(index()).length === 4 && entries.size === 4, 'four fetched together are all four counted');
check(cache.originalCacheState().count === 4 && cache.originalCacheState().bytes === 4000, '… as four pictures of 4 000 bytes');
await cache.originalKeepingSet(false);
await shelfLay('photo:9/1', 'a', plain, png(20, 4));
check(entries.size === 0 && await fifth.shelfTake('photo:9/1', 'a', plain) === null, 'the tick taken off: nothing lies here and nothing is laid down');

if (failed > 0) {
    console.log(`\n${failed} FAILED.`);
    process.exit(1);
}
console.log('\nAll good.');
