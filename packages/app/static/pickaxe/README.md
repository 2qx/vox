# Pickaxe browser engine

These files are the WebGPU PHOTON miner from [Pickaxe](https://github.com/CyberAshven/pickaxe-miner), licensed AGPL-3.0 (see `LICENSE`). `SOURCE_COMMIT.txt` names the Pickaxe commit they were built from.

They are copied unchanged from the `pickaxe-browser.tar.gz` bundle that the Pickaxe CI builds for that commit, without the Pickaxe page itself (`index.html`, `app.js`, `element.js`, `style.css`) and without `photon-generator-table.bin`. Without that 64 MiB file the engine builds the same table in a worker the first time someone starts GPU mining (about 15 seconds) and the browser keeps it in Cache Storage. The engine checks its SHA-256 either way.

The energy page calls only `workSplit` and `mine` from `embed.js`. To update, take the same files from a newer Pickaxe release bundle, check the bundle against that release `SHA256SUMS.txt`, and replace them here. The embedding guide is [docs/embedding.md](https://github.com/CyberAshven/pickaxe-miner/blob/dev/docs/embedding.md).
