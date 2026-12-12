// entry.js — the JavaScript entry of the read-only replay (RFC-056 phase 1).
// `bun build --target=bun` bundles this file and the compiled PureScript modules
// under output/ into bundle/adw-replay.js (see build.sh).
import { main } from "./output/ADW.CLI/index.js";

main();
