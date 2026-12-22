#!/usr/bin/env bun
/**
 * @file translate-agent-manifests.ts
 * @description THE MANIFESTS OF THE AGENTS OF HERDR, TRANSLATED TO DATA OF T-LISP (#811 piece 1b,
 *              SPEC-811-agent-state-by-manifest.md). Reads the folder of herdr (READ ONLY — nothing is
 *              written there), writes one file of data by agent under src/tlisp/core/agents/, and
 *              prints what it carried and what it dropped.
 *
 *              herdr is Apache 2.0 (herdr.dev): the rules carried are a translation of its data, and
 *              every file written says so.
 *
 *              What is carried: the four keys of the head of a rule (id, state, priority, region), and
 *              the match — regex, line_regex, contains, any, all, not. Three regions are read by tmax:
 *              `osc_title` → title; `bottom_non_empty_lines(N)` → (bottom N); `whole_recent` → screen.
 *              The keys visible_blocker, visible_working, visible_idle and skip_state_update are hints of
 *              the state machine of herdr: not carried.
 *              A rule is DROPPED whole, and printed, when its region is not read or one of its patterns
 *              cannot be written for the RegExp of JavaScript (a flag given in the middle of a pattern,
 *              the extended mode, an anchor that needs the two meanings of `^`).
 *              The patterns are written for the `u` flag: \x{…} becomes \u{…}, \A becomes ^, \z becomes $; and a
 *              backslash is written four times in the file (the escapes of a string are decoded twice).
 *
 *              An ALIAS with a space in it ("letta code" beside "letta-code") is a name a program can never
 *              have: it is not carried, and it is printed.
 *
 *              The rules of tmax itself (TMAX_OWN) are written by this script too: the files are never
 *              edited by hand — a rule of a user goes in the init of the user, on the variable. A row of the
 *              suite runs this script on the fixture of the manifests (test/fixtures/terminal-811b/herdr-remote,
 *              a copy of the folder of herdr) and reads that the files of the tree are what it writes.
 *
 *   bun scripts/translate-agent-manifests.ts [<the folder of the manifests of herdr>] [<the folder the files are written to>]
 *   (without the second folder the files are written under src/tlisp/core/agents/)
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DIR = process.argv[2] ?? join(process.env.HOME ?? "", ".local/state/herdr/agent-detection/remote");
const OUT = process.argv[3] ?? join(import.meta.dir, "../src/tlisp/core/agents");
const LICENSE = "Apache 2.0 (herdr.dev: \"The app, herdr-core and Herdr TUI are open source under Apache 2.0\")";

type Condition = Record<string, unknown>;
type Rule = { id: string; state: string; priority: number; region: string } & Condition;
type Manifest = { id: string; version: string; aliases?: string[]; rules: Rule[] };

const REGION_OF = (region: string): string | undefined => {
  if (region === "osc_title") return "title";
  if (region === "whole_recent") return "screen";
  const bottom = /^bottom_non_empty_lines\((\d+)\)$/.exec(region);
  return bottom ? `(bottom ${bottom[1]})` : undefined;
};

/** A pattern for the RegExp of JavaScript with the `u` flag, and the flags it keeps. `undefined` when it cannot be written. */
const patternOf = (source: string): { pattern: string; flags: string } | undefined => {
  let pattern = source;
  let flags = "";
  const head = /^\(\?([imsx]+)\)/.exec(pattern);
  if (head) {
    flags = head[1]!.replace("x", "");
    if (head[1]!.includes("x")) return undefined;
    pattern = pattern.slice(head[0].length);
  }
  const multi = flags.includes("m");
  if (pattern.includes("(?")) {
    const rest = pattern.replace(/\(\?[ims]+:[\s\S]*\)/g, "").replace(/\(\?:/g, "").replace(/\(\?[!=]/g, "");
    if (/\(\?[a-z]+/.test(rest)) return undefined;
  }
  if (pattern.includes("\\A")) { if (multi) return undefined; pattern = pattern.replaceAll("\\A", "^"); }
  if (pattern.includes("\\z")) { if (multi) return undefined; pattern = pattern.replaceAll("\\z", "$"); }
  if (/\\Z/.test(pattern)) return undefined;
  pattern = pattern.replace(/\\x\{([0-9A-Fa-f]{1,5})\}/g, (_all, hex: string) => `\\u{${hex}}`);
  try { new RegExp(pattern, `u${flags}`); } catch { return undefined; }
  return { pattern, flags };
};

const tcl = (text: string): string => JSON.stringify(text);
/** A PATTERN as the text of a string of T-Lisp. The escapes of a string are decoded TWICE on the way to its value (a
 * backslash before a letter): a backslash a pattern keeps is written four times, as the modules of the editor write theirs. */
const tclPattern = (pattern: string): string => JSON.stringify(pattern.replace(/\\/g, "\\\\"));

/** The match of a condition as the text of its keys, or `undefined` when a pattern of it cannot be written. */
const conditionText = (condition: Condition): string | undefined => {
  const parts: string[] = [];
  for (const key of ["regex", "line_regex"] as const) {
    const sources = condition[key] as string[] | undefined;
    if (!sources) continue;
    const patterns: string[] = [];
    const flagList: string[] = [];
    for (const source of sources) {
      const written = patternOf(source);
      if (!written) return undefined;
      patterns.push(tclPattern(written.pattern));
      flagList.push(tcl(written.flags));
    }
    const name = key === "regex" ? "regex" : "line-regex";
    parts.push(`${tcl(name)} (list ${patterns.join(" ")}) ${tcl(`${name}-flags`)} (list ${flagList.join(" ")})`);
  }
  const contains = condition.contains as string[] | undefined;
  if (contains) parts.push(`"contains" (list ${contains.map(tcl).join(" ")})`);
  for (const key of ["any", "all", "not"] as const) {
    const children = condition[key] as Condition[] | undefined;
    if (!children) continue;
    const texts: string[] = [];
    for (const child of children) {
      const text = conditionText(child);
      if (text === undefined) return undefined;
      texts.push(`(hashmap ${text})`);
    }
    parts.push(`${tcl(key)} (list ${texts.join(" ")})`);
  }
  return parts.join("\n               ");
};

const ruleText = (rule: Rule, region: string): string => {
  const { id, state, priority, region: _region, visible_blocker: _b, visible_working: _w, visible_idle: _i, skip_state_update: _s, ...match } = rule;
  const body = conditionText(match) ?? "";
  return `      (hashmap "id" ${tcl(id)} "state" ${tcl(state)} "priority" ${priority} "region" ${tcl(region)}\n               ${body})`;
};

const writeManifest = (id: string, lines: { program: string; aliases: string[]; source: string; rules: Rule[]; own: number; dropped: string[]; note: string }): void => {
  // the rules of tmax are not "carried": the count of the header names them apart
  const carried = lines.rules.length - lines.own;
  const head = [
    `(defmodule editor/agents/${id}`,
    `  (export ${id}-manifest)`,
    "",
    `;; ${id}.tlisp --- the manifest of ${lines.program}: the rules that tell its state from what it draws`,
    `;; (${lines.note}).`,
    ";; A file of DATA, read by editor/agents/state. WRITTEN BY scripts/translate-agent-manifests.ts: never",
    `;; edited by hand — a rule of your own goes in your init (SPEC-811-agent-state-by-manifest.md, C-7).`,
    `;; ${carried} rules carried${lines.own ? ` and ${lines.own} of tmax` : ""}, in the order of their priority.${lines.dropped.length ? ` Dropped: ${lines.dropped.join("; ")}.` : ""}`,
    ";; Regions: title (the title the program set on the terminal); (bottom N) (the last N lines of the screen",
    ";; that are not blank); screen (every line of the screen that is not blank).",
    "",
    `(defvar ${id}-manifest`,
    `  (hashmap "program" ${tcl(lines.program)} "aliases" (list ${lines.aliases.map(tcl).join(" ")})`,
    `          "source" ${tcl(lines.source)}`,
    `          "rules" (list`,
  ];
  const rules = [...lines.rules].sort((a, b) => b.priority - a.priority).map((rule) => ruleText(rule, REGION_OF(rule.region)!));
  writeFileSync(join(OUT, `${id}.tlisp`), [...head, ...rules, "            )))", ")", ""].join("\n"));
  console.log(`${id.padEnd(10)} ${String(carried).padStart(2)} carried${lines.own ? ` + ${lines.own} of tmax` : ""}${lines.dropped.length ? `  dropped: ${lines.dropped.join(", ")}` : ""}`);
};

const TMAX_OWN: Record<string, { program: string; aliases: string[]; rules: Rule[] }> = {
  claude: {
    program: "claude", aliases: ["claude-code"],
    // The marker of the first piece (SPEC-811-agent-of-terminal.md): a turn that ended; it stays until the line leaves the screen.
    // The THREE screens of a FIRST run (a HOME that never ran it), measured in a real client (SPEC-811-agent-state-by-manifest.md,
    // C-8; test/fixtures/terminal-811b/claude-real-811b.json): no rule of herdr knows them, and each WAITS for a key — the
    // welcome, the selector of the theme, too (measured on 2026-12-23 with nothing typed: it stood for 82 seconds; RECORD-811, M-4).
    // Each asks for two strings of ITS screen: a rule of `blocked` is strict on purpose.
    rules: [{ id: "tmax_turn_done", state: "done", priority: 500, region: "bottom_non_empty_lines(12)", line_regex: ["· done \\d{1,2}:\\d\\d"], not: [{ contains: ["esc to interrupt"] }] },
    { id: "tmax_trust_dialog", state: "blocked", priority: 980, region: "whole_recent", contains: ["trust this folder", "Enter to confirm", "Esc to cancel"] },
    { id: "tmax_first_run_continue", state: "blocked", priority: 900, region: "whole_recent", contains: ["Security notes:", "Press Enter to continue"] },
    { id: "tmax_first_run_welcome", state: "blocked", priority: 890, region: "whole_recent", contains: ["Let's get started.", "To change this later, run /theme"] }],
  },
  codebuddy: { program: "codebuddy", aliases: [], rules: [] },
};

const files = readdirSync(DIR).filter((name) => name.endsWith(".toml")).sort();
let carried = 0;
let dropped = 0;
for (const file of files) {
  const manifest = Bun.TOML.parse(readFileSync(join(DIR, file), "utf8")) as Manifest;
  const kept: Rule[] = [];
  const lost: string[] = [];
  for (const rule of manifest.rules) {
    const region = REGION_OF(rule.region);
    const rest = { ...rule };
    if (!region) { lost.push(`${rule.id} (the region ${rule.region})`); continue; }
    if (conditionText(rest) === undefined) { lost.push(`${rule.id} (a pattern)`) ; continue; }
    kept.push(rule);
  }
  const own = TMAX_OWN[manifest.id];
  const all = [...kept, ...(own?.rules ?? [])];
  writeManifest(manifest.id, {
    // an alias with a space in it can never be the name of a program (a command line is cut on its spaces): said, not carried
    program: manifest.id, aliases: [...(manifest.aliases ?? []), ...(own?.aliases ?? [])].filter((a, i, l) => l.indexOf(a) === i && !a.startsWith("herdr:") && !/\s/.test(a)),
    source: `herdr ${manifest.version}, ${LICENSE}`,
    rules: all, own: own?.rules.length ?? 0, dropped: lost,
    note: `a TRANSLATION of ${file} of herdr ${manifest.version}; its copyright is its authors'${own ? "; its rules of tmax (tmax_…) are the marker of the first piece and the three screens of a first run, measured in a real client" : ""}`,
  });
  for (const alias of manifest.aliases ?? []) if (/\s/.test(alias)) console.log(`${manifest.id.padEnd(10)}   alias not carried: "${alias}" (a name with a space)`);
  carried += kept.length;
  dropped += lost.length;
}
writeManifest("codebuddy", { program: "codebuddy", aliases: [], source: "tmax (herdr has no manifest of it; idle by the fallback, said so)", rules: [], own: 0, dropped: [], note: "tmax's own: no rule — idle by the fallback, said so" });
console.log(`${files.length} manifests of herdr: ${carried} rules carried, ${dropped} dropped; 1 manifest of tmax (codebuddy)`);
