// What: the one-call browser miner for a site with its own page:
//   const mining = mine({ address, host: { address: hostAddress, percent: 2 } });
// Why: runMiner (miner.ts) takes every page hook. Most sites only have the
// visitor's address and their own host fee, so this fills in the rest from
// the bundle itself: servers and script hash from the Rust engine, the GPU
// table (table.ts), localStorage for the pending-reward journal and one Web
// Lock per site. The Pickaxe page calls this same function.
// Look here if: an embedding site cannot start or stop, or gets a different
// default than the Pickaxe page.
import init, { browser_config, describe_browser_work } from './pkg/pickaxe_miner.js';
import { unsupportedReason } from './platform.js';
import { runMiner } from './miner.js';
import { photonTable } from './table.js';
const strings = (value) => Array.isArray(value) && value.every(v => typeof v === 'string');
export function parseConfig(raw) {
    const value = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || !('version' in value) || typeof value.version !== 'string'
        || !('tokens' in value) || !strings(value.tokens) || !('endpoints' in value) || !strings(value.endpoints)
        || !('scriptHash' in value) || typeof value.scriptHash !== 'string'
        || !('tableSha256' in value) || typeof value.tableSha256 !== 'string') {
        throw new Error('Invalid shared engine configuration');
    }
    return {
        version: value.version, tokens: value.tokens, endpoints: value.endpoints,
        scriptHash: value.scriptHash, tableSha256: value.tableSha256,
    };
}
/** Throws unless `percent` is a whole number from 10 to 100. */
export function checkIntensity(percent) {
    if (!Number.isInteger(percent) || percent < 10 || percent > 100) {
        throw new RangeError('Intensity must be a whole percent from 10 to 100');
    }
    return percent;
}
let engine;
/** Loads the Rust engine once per page. The WASM is fetched beside `pkg/pickaxe_miner.js`. */
export function load() {
    if (engine)
        return engine;
    const loading = init().catch((error) => { engine = undefined; throw error; });
    engine = loading;
    return loading;
}
/** The servers, script hash and tokens the engine uses for `network`. */
export async function config(network = 'mainnet') {
    await load();
    return parseConfig(browser_config(network));
}
/** The work split a page shows before mining, such as "Work: donation 4%, host 2%, miner 94%." */
export async function workSplit(network = 'mainnet', hostPercent = 0, donationPercent = 0, token = '') {
    await load();
    return describe_browser_work(network, donationPercent, hostPercent, token);
}
function defaultStorage() {
    try {
        const storage = globalThis.localStorage;
        if (storage)
            return storage;
    }
    catch { /* a sandboxed frame throws here */ }
    // A reward found just before a reload is only recoverable from this journal.
    throw new Error('This page cannot use localStorage, which keeps a found reward across reloads; pass `storage`');
}
/** Starts mining PHOTON on this browser's GPU. One call per page; a second tab on the same site waits its turn. */
export function mine(options) {
    let stopped = false;
    let intensity = checkIntensity(options.intensity ?? 50);
    const network = options.network ?? 'mainnet';
    const ignore = () => { };
    const status = options.onStatus ?? ignore;
    const done = (async () => {
        const unsupported = unsupportedReason();
        if (unsupported)
            throw new Error(unsupported);
        const storage = options.storage ?? defaultStorage();
        const settings = await config(network);
        const endpoints = [...new Set(options.endpoints?.length ? options.endpoints : settings.endpoints)];
        await navigator.locks.request('pickaxe-gpu', { ifAvailable: true }, async (lock) => {
            if (!lock)
                throw new Error('Another Pickaxe tab on this site is already mining');
            await runMiner({
                network,
                address: options.address,
                endpoints,
                scriptHash: settings.scriptHash,
                intensity: () => intensity,
                stopped: () => stopped,
                status,
                log: options.onLog ?? ignore,
                stats: options.onStats ?? ignore,
                ...(options.onProgress ? { progress: options.onProgress } : {}),
                onAddress: options.onAddress ?? ignore,
                load: key => storage.getItem(key),
                save: (key, value) => { storage.setItem(key, value); },
                remove: key => { storage.removeItem(key); },
                table: () => photonTable(settings.tableSha256, status),
                hostAddress: options.host?.address ?? '',
                hostPercent: options.host?.percent ?? 0,
                donationPercent: options.donationPercent ?? 0,
                token: options.token ?? '',
            });
        });
    })();
    return {
        done,
        stop() { if (!stopped) {
            stopped = true;
            status('Stopping after the current batch or submission…');
        } },
        setIntensity(percent) { intensity = checkIntensity(percent); },
    };
}
