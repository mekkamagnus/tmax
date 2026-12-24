#!/usr/bin/env bun
/**
 * @file translate-agent-manifests.ts
 * @description THE MANIFESTS OF THE AGENTS OF HERDR, TRANSLATED TO DATA OF T-LISP (#811 piece 1b,
 *              SPEC-811-agent-state-by-manifest.md). Reads the folder of herdr (READ ONLY — nothing is
 * *              written there), writes one file of data by agent under src/tlisp/core/agents/, and
 *              prints how many rules it carried by agent.
 *
 *              herdr is Apache 2.0 (herdr.dev): the rules carried are a translation of its data, and
 *              every file written says so.
 *
 *              What is carried: the four keys of the head of a rule (id, state, priority, region), and
 *              the match — regex, line_regex, contains, any, all, not. Every region the 22 manifests of the
 *              fixture name is read by tmax (#884): `osc_title` → title; `osc_progress` → progress (the last
 *              OSC 9;4 the program wrote); `whole_recent` → screen; `bottom_non_empty_lines(N)` → (bottom N);
 *              and the other seven under the name herdr gives them: top_non_empty_lines(N),
 *              after_last_prompt_marker, before_current_prompt_marker,
 *              whole_recent_without_current_prompt_marker, prompt_box_body, last_non_empty_above_prompt_box
 *              and after_last_horizontal_rule.
 *              The keys visible_blocker, visible_working, visible_idle and skip_state_update are hints of
 *              the state machine of herdr: not carried.
 *              A rule is NEVER dropped silently (#884): when its region is not read or one of its patterns
 *              cannot be written for the RegExp of JavaScript, the translator NAMES each rule it cannot
 *              carry and why, writes NO file and exits 1. The count of the rules carried is a row of the
 *              suite against the fixture: 144 carried, 0 dropped.
 *              The patterns are written for the `u` flag: \x{…} becomes \u{…}; a flag given at the head of a
 *              pattern becomes the flags of the RegExp, and the extended mode (x) is removed from the pattern
 *              itself (its whitespace and its comments are not patterns); \A becomes ^ and \z becomes $, and
 *              under the multi-line flag (m), where ^ and $ match at every line, the two look-arounds that hold
 *              at the start and at the end of the text alone; and a backslash is written four times in the file
 *              (the escapes of a string are decoded twice).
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

/** A pattern that needs the flag u: an escape of a character of the Unicode or a class of one. */
const needsU = /\\u\{|\\p\{/;
/** The regions herdr names and tmax reads under the SAME name (the engine of editor/agents/state cuts them). */
const SAME_REGIONS = ["after_last_prompt_marker", "before_current_prompt_marker", "whole_recent_without_current_prompt_marker", "prompt_box_body", "last_non_empty_above_prompt_box", "after_last_horizontal_rule"];
const REGION_OF = (region: string): string | undefined => {
  if (region === "osc_title") return "title";
  if (region === "osc_progress") return "progress";
  if (region === "whole_recent") return "screen";
  const bottom = /^bottom_non_empty_lines\((\d+)\)$/.exec(region);
  if (bottom) return `(bottom ${bottom[1]})`;
  if (/^top_non_empty_lines\(\d+\)$/.test(region) || SAME_REGIONS.includes(region)) return region;
  return undefined;
};

/**
 * A pattern without the extended mode (x): the whitespace that is not escaped and the comments that start with #
 * are not patterns — outside a class of characters. A whitespace that IS escaped is a character.
 */
const unextend = (pattern: string): string => {
  let out = "";
  let inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i]!;
    if (ch === "\\") { out += ch + (pattern[i + 1] ?? ""); i++; continue; }
    if (inClass) { out += ch; if (ch === "]") inClass = false; continue; }
    if (ch === "[") { inClass = true; out += ch; continue; }
    if (ch === "#") { const end = pattern.indexOf("\n", i); if (end < 0) break; i = end; continue; }
    if (/\s/.test(ch)) continue;
    out += ch;
  }
  return out;
};

/** A pattern for the RegExp of JavaScript with the `u` flag, and the flags it keeps. `undefined` when it cannot be written. */
const patternOf = (source: string): { pattern: string; flags: string } | undefined => {
  let pattern = source;
  let flags = "";
  const head = /^\(\?([imsx]+)\)/.exec(pattern);
  if (head) {
    flags = head[1]!.replace("x", "");
    pattern = head[1]!.includes("x") ? unextend(pattern.slice(head[0].length)) : pattern.slice(head[0].length);
  }
  const multi = flags.includes("m");
  if (pattern.includes("(?")) {
    const rest = pattern.replace(/\(\?[ims]+:[\s\S]*\)/g, "").replace(/\(\?:/g, "").replace(/\(\?[!=]/g, "");
    if (/\(\?[a-z]+/.test(rest)) return undefined;
  }
  // under m, ^ and $ match at every line: the two anchors of the WHOLE text are look-arounds
  pattern = pattern.replaceAll("\\A", multi ? "(?<![\\s\\S])" : "^").replaceAll("\\z", multi ? "(?![\\s\\S])" : "$");
  // A class that holds `\u2500-\x27 (a character of the plane of symbols, then a dash before the end of the
  // class) is an out-of-order range in JavaScript under u: MEASURED 2026-12-24 (GRADE/811e/), it matches ONLY
  // its two ends — the same thing the regex of Rust reads (a dash that ends a class is a member, not a range).
  // Nothing is rewritten for it; the rows of kiro/tool_approval_edit pin it (F-9 of round 1).
  if (/\\Z/.test(pattern)) return undefined;
  pattern = pattern.replace(/\\x\{([0-9A-Fa-f]{1,5})\}/g, (_all, hex: string) => `\\u{${hex}}`);
  // u is ALWAYS kept: an escape \u{…} keeps its range ([\x{2800}-\x{28FF}] of the titles of the spinners).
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

/** The keys of a match the translator reads; another key of a rule (a key of a later herdr) REFUSES the rule:
 * a rule carried with a key nothing reads would match more than the agent draws. */
const MATCH_KEYS = ["regex", "line_regex", "contains", "any", "all", "not"];
const unreadKeyOf = (condition: Condition): string | undefined => {
  for (const key of Object.keys(condition)) {
    if (!MATCH_KEYS.includes(key)) return key;
    for (const child of (condition[key] as Condition[] | undefined) ?? []) if (key === "any" || key === "all" || key === "not") { const inner = unreadKeyOf(child); if (inner) return inner; }
  }
  return undefined;
};

/** The keys of the HEAD of a rule (not its match). */
const HEAD_KEYS = ["id", "state", "priority", "region", "visible_blocker", "visible_working", "visible_idle", "skip_state_update"];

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
    ";; Regions: title (the title the program set on the terminal); progress (the last OSC 9;4 the program set on it);",
    ";; (bottom N) (the last N lines of the screen that are not blank); screen (every line that is not blank);",
    ";; and the seven of #884, cut from the rows of the screen as the terminal holds them: top_non_empty_lines(N),",
    ";; after_last_prompt_marker, before_current_prompt_marker, whole_recent_without_current_prompt_marker,",
    ";; prompt_box_body, last_non_empty_above_prompt_box, after_last_horizontal_rule.",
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
    // #884 (F-2 of round 1): the three screens of a TURN that wait for a key on Claude Code 2.1.329, measured in
    // this piece (test/fixtures/terminal-884/claude-real-884.json). herdr asks the lower-case footers and reads
    // none of them (its `contains` keeps the case); tmax carries the footers 2.1.329 writes, as the rules of the
    // first run do. Each asks for the sentence of ITS dialog AND the footer of its own line.
    // - the prompt of permission of Bash: `Do you want to proceed?` with `Esc to cancel` and `Tab to amend`
    // - the prompt of permission of WebFetch: `Do you want to allow` with an `esc` in the third option
    // - a question of AskUserQuestion: `Enter to select · ↑/↓ to navigate · Esc to cancel`
    rules: [{ id: "tmax_turn_done", state: "done", priority: 500, region: "bottom_non_empty_lines(12)", line_regex: ["· done \\d{1,2}:\\d\\d"], not: [{ contains: ["esc to interrupt"] }] },
    { id: "tmax_trust_dialog", state: "blocked", priority: 980, region: "whole_recent", contains: ["trust this folder", "Enter to confirm", "Esc to cancel"] },
    { id: "tmax_first_run_continue", state: "blocked", priority: 900, region: "whole_recent", contains: ["Security notes:", "Press Enter to continue"] },
    { id: "tmax_first_run_welcome", state: "blocked", priority: 890, region: "whole_recent", contains: ["Let's get started.", "To change this later, run /theme"] },
    { id: "tmax_bash_permission", state: "blocked", priority: 960, region: "whole_recent", contains: ["Do you want to proceed?", "Esc to cancel"] },
    { id: "tmax_fetch_permission", state: "blocked", priority: 960, region: "whole_recent", contains: ["Do you want to allow"], any: [{ contains: ["esc)"] }, { contains: ["Esc to cancel"] }] },
    { id: "tmax_ask_question", state: "blocked", priority: 960, region: "whole_recent", contains: ["Enter to select", "to navigate", "Esc to cancel"] }],
  },
  codebuddy: { program: "codebuddy", aliases: [], rules: [] },
};

const files = readdirSync(DIR).filter((name) => name.endsWith(".toml")).sort();
// TWO passes: every manifest is read before one file is written — a rule that cannot be carried stops the run
const read: { id: string; lines: Parameters<typeof writeManifest>[1]; aliases: string[]; carried: number }[] = [];
const lost: string[] = [];
for (const file of files) {
  const manifest = Bun.TOML.parse(readFileSync(join(DIR, file), "utf8")) as Manifest;
  const kept: Rule[] = [];
  for (const rule of manifest.rules) {
    if (!REGION_OF(rule.region)) { lost.push(`${manifest.id}/${rule.id}: the region ${rule.region} is not read by tmax`); continue; }
    const { id: _i0, state: _i1, priority: _i2, region: _i3, visible_blocker: _i4, visible_working: _i5, visible_idle: _i6, skip_state_update: _i7, ...ruleMatch } = rule;
    const unread = unreadKeyOf(ruleMatch);
    if (unread !== undefined) { lost.push(`${manifest.id}/${rule.id}: the match key ${unread} is not read by tmax`); continue; }
    if (conditionText(rule) === undefined) { lost.push(`${manifest.id}/${rule.id}: a pattern that cannot be written for the RegExp of JavaScript`); continue; }
    kept.push(rule);
  }
  const own = TMAX_OWN[manifest.id];
  // an alias with a space in it can never be the name of a program (a command line is cut on its spaces): said, not carried
  const aliases = [...(manifest.aliases ?? []), ...(own?.aliases ?? [])].filter((a, i, l) => l.indexOf(a) === i && !a.startsWith("herdr:") && !/\s/.test(a));
  for (const alias of manifest.aliases ?? []) if (/\s/.test(alias)) console.log(`${manifest.id.padEnd(10)}   alias not carried: "${alias}" (a name with a space)`);
  read.push({
    id: manifest.id, aliases, carried: kept.length,
    lines: {
      program: manifest.id, aliases,
      source: `herdr ${manifest.version}, ${LICENSE}`,
      rules: [...kept, ...(own?.rules ?? [])], own: own?.rules.length ?? 0, dropped: [],
      note: `a TRANSLATION of ${file} of herdr ${manifest.version}; its copyright is its authors${own ? "; its rules of tmax (tmax_…) are the marker of the first piece and the three screens of a first run, measured in a real client" : ""}`,
    },
  });
}
if (lost.length > 0) {
  // NEVER silent (#884): each rule is named with its reason, and NO file is written — a rule that disappears from the
  // data of an agent is a state tmax reads wrong
  console.error(`REFUSED: ${lost.length} rule(s) of herdr cannot be carried; nothing is written:`);
  for (const line of lost) console.error(`  ${line}`);
  process.exit(1);
}
let carried = 0;
for (const { id, lines, carried: count } of read) { writeManifest(id, lines); carried += count; }
writeManifest("codebuddy", { program: "codebuddy", aliases: [], source: "tmax (herdr has no manifest of it; idle by the fallback, said so)", rules: [], own: 0, dropped: [], note: "tmax's own: no rule — idle by the fallback, said so" });
console.log(`${files.length} manifests of herdr: ${carried} rules carried, 0 dropped; 1 manifest of tmax (codebuddy)`);
