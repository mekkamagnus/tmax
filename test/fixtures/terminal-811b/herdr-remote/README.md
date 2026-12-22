# The manifests of herdr, as they were read

The 22 files `*.toml` of this folder are a copy of the agent manifests that herdr 0.9.5 keeps in
`~/.local/state/herdr/agent-detection/remote/` on the machine where the copy was made (2026-12-23). Each file
carries its own `version`. They are not edited here: a refresh is a new copy of that folder, whole.

They are the SOURCE of the files of data under `src/tlisp/core/agents/` (`claude.tlisp`, `codex.tlisp`, …):
`scripts/translate-agent-manifests.ts` reads a folder of manifests and writes those files. A row of the suite
(`test/unit/agent-state-manifest-811b.test.ts`, C-3) runs the translator on THIS folder and reads that it writes
the files of the tree byte for byte: a file of data edited by hand, or a translator that changed what it writes,
makes that row red.

```
bun scripts/translate-agent-manifests.ts test/fixtures/terminal-811b/herdr-remote
```

herdr is open source under the Apache License 2.0 (herdr.dev: "The app, herdr-core and Herdr TUI are open source
under Apache 2.0"). The text of the licence is `LICENSE-2.0.txt` beside this file. The copyright of these 22 files
is its authors'; they are carried unchanged (SPEC-811-agent-state-by-manifest.md, "The license of herdr").
