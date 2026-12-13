// What: the 64 MiB PHOTON generator table for mine(). The file served beside
// this module is used when there is one. Otherwise the Rust engine builds it
// once in a worker (about 15 s) and the browser keeps it in Cache Storage.
// Why: a static host with file size limits can leave the file out.
// The engine checks the table's SHA-256 before any GPU work, whichever
// source it came from; a served file or cached copy that fails that check
// here is skipped, so the table is built instead.
// Look here if: a start without the file is slow every time (Cache Storage
// unavailable) or the table cannot be built.
const CACHE = 'pickaxe-photon-table';
async function sha256Hex(bytes) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}
function build() {
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./table-worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = (event) => {
            worker.terminate();
            if (event.data.table)
                resolve(new Uint8Array(event.data.table));
            else
                reject(new Error(`GPU table could not be built: ${event.data.error ?? 'unknown error'}`));
        };
        worker.onerror = event => { worker.terminate(); reject(new Error(`GPU table could not be built: ${event.message}`)); };
        worker.postMessage('build');
    });
}
export async function photonTable(expected, status) {
    // A host that answers a missing file with its HTML page (single-page app
    // fallbacks do, with status 200) must not count as having the file.
    const served = await fetch(new URL('./photon-generator-table.bin', import.meta.url)).catch(() => undefined);
    if (served?.ok && !served.headers.get('content-type')?.includes('text/html')) {
        const bytes = new Uint8Array(await served.arrayBuffer());
        if (await sha256Hex(bytes) === expected)
            return bytes;
    }
    const key = new URL(`./photon-generator-table-${expected}.bin`, import.meta.url).href;
    const cache = await globalThis.caches?.open(CACHE).catch(() => undefined);
    const kept = await cache?.match(key);
    if (kept) {
        const bytes = new Uint8Array(await kept.arrayBuffer());
        if (await sha256Hex(bytes) === expected)
            return bytes;
        await cache?.delete(key);
    }
    status('Building the GPU table in this browser; this happens once and takes about 15 s…');
    const bytes = await build();
    await cache?.put(key, new Response(bytes)).catch(() => undefined);
    return bytes;
}
