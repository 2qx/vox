// What: builds the PHOTON generator table off the page thread for table.ts.
// Why: it takes about 15 s of WebAssembly, which would freeze the page.
import init, { generate_photon_table } from './pkg/pickaxe_miner.js';
const scope = globalThis;
scope.onmessage = async () => {
    try {
        await init();
        const table = generate_photon_table();
        scope.postMessage({ table: table.buffer }, [table.buffer]);
    }
    catch (error) {
        scope.postMessage({ error: String(error) });
    }
};
