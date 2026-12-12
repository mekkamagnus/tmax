// entry-stage.js — the JavaScript entry of the gate stage (RFC-056 phase 2).
// `bun build --target=bun` bundles this file and the compiled PureScript modules
// under output/ into bundle/adw-gate.js (see build.sh). The phase-one replay has
// its own entry (entry.js) and its own bundle.
import { main } from "./output/ADW.Gate.CLI/index.js";

main();
