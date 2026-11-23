/**
 * @file semver-range.ts
 * @description The SHARED semver + range engine (#279 tlpa core; #283's
 * catalog consumes the same module — one implementation, no forks).
 *
 * Full semver 2.0.0 precedence INCLUDING prereleases (build metadata
 * parsed-and-ignored per spec §10). Range grammar: exact versions,
 * wildcards, caret/tilde shorthands, comparator lists, `||` alternatives.
 * npm-consistent semantics:
 *  - a bare partial in a RANGE ("1.2") means `>=1.2.0 <1.3.0` (as a
 *    VERSION it is invalid — versions must be full triples);
 *  - `*` mixed with other comparators in one alternative is a parse error
 *    (never silently match-all);
 *  - a prerelease version only satisfies a range whose matching
 *    alternative contains a comparator with a prerelease of the SAME
 *    triple (semver.org §9 / npm behavior — opt-in instability).
 */

import { Either } from "./task-either.ts";

/** A parsed semver triple + optional prerelease (build metadata ignored). */
export interface Semver {
  major: number;
  minor: number;
  patch: number;
  /** Dot-separated prerelease identifiers (numeric ones stay strings here; comparison is rule-aware). */
  prerelease?: string[];
}

export type RangeComparator = { op: ">=" | ">" | "<=" | "<" | "=" ; version: Semver };

/** One alternative of a range: ALL comparators must match. */
export type RangeAlternative = { comparators: RangeComparator[] };

export type SemverRange = { alternatives: RangeAlternative[] };

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+(?:[0-9A-Za-z-]+)(?:\.[0-9A-Za-z-]+)*)?$/;

const noLeadingZero = (numeric: string): boolean =>
  numeric.length === 1 || !numeric.startsWith("0");

/** semver §9: numeric identifiers MUST NOT include leading zeroes. */
const validNumericParts = (major: string, minor: string, patch: string): boolean =>
  noLeadingZero(major) && noLeadingZero(minor) && noLeadingZero(patch);

/** Prerelease numeric identifiers carry the same rule (non-numeric may not start with 0 unless zero itself… only numeric ones checked). */
const validPrerelease = (prerelease: string[]): boolean =>
  prerelease.every((identifier) => !/^\d+$/.test(identifier) || noLeadingZero(identifier));

export const parseSemver = (input: string): Either<string, Semver> => {
  const match = SEMVER_RE.exec(input.trim());
  if (!match) return Either.left(`invalid semver '${input}'`);
  if (!validNumericParts(match[1]!, match[2]!, match[3]!)) {
    return Either.left(`invalid semver '${input}' (leading zeroes)`);
  }
  const prerelease = match[4] !== undefined ? match[4]!.split(".") : undefined;
  if (prerelease !== undefined && !validPrerelease(prerelease)) {
    return Either.left(`invalid semver '${input}' (leading zeroes in prerelease)`);
  }
  return Either.right({
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    ...(prerelease !== undefined ? { prerelease } : {}),
  });
};

/** semver.org §11 precedence for one prerelease identifier pair. */
const compareIdentifier = (left: string, right: string): number => {
  const leftNumeric = /^\d+$/.test(left);
  const rightNumeric = /^\d+$/.test(right);
  if (leftNumeric && rightNumeric) return Number(left) - Number(right);
  if (leftNumeric) return -1; // numeric < alphanumeric
  if (rightNumeric) return 1;
  return left < right ? -1 : left > right ? 1 : 0;
};

export const compareSemver = (left: Semver, right: Semver): number => {
  if (left.major !== right.major) return left.major - right.major;
  if (left.minor !== right.minor) return left.minor - right.minor;
  if (left.patch !== right.patch) return left.patch - right.patch;
  const leftPre = left.prerelease ?? [];
  const rightPre = right.prerelease ?? [];
  if (leftPre.length === 0 && rightPre.length === 0) return 0;
  if (leftPre.length === 0) return 1; // release > prerelease
  if (rightPre.length === 0) return -1;
  const shared = Math.min(leftPre.length, rightPre.length);
  for (let i = 0; i < shared; i += 1) {
    const ordering = compareIdentifier(leftPre[i]!, rightPre[i]!);
    if (ordering !== 0) return ordering;
  }
  return leftPre.length - rightPre.length; // larger set wins when prefix-equal
};

const parseComparator = (token: string): Either<string, RangeComparator> => {
  const match = /^(>=|<=|>|<|=)?\s*(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)$/.exec(token.trim());
  if (!match) return Either.left(`invalid comparator '${token}'`);
  const op = (match[1] ?? "=") as RangeComparator["op"];
  const version = parseSemver(match[2]!);
  if (Either.isLeft(version)) return Either.left(`invalid comparator '${token}'`);
  return Either.right({ op, version: version.right });
};

/**
 * Expand a caret/tilde/wildcard shorthand into comparator lists.
 *  ^1.2.3 → >=1.2.3 <2.0.0   ^0.2.3 → >=0.2.3 <0.3.0   ^0.0.3 → >=0.0.3 <0.0.4
 *  ~1.2.3 → >=1.2.3 <1.3.0   ~1.2 → >=1.2.0 <1.3.0
 *  1.2.x / 1.x / * → the dotted-wildcard forms
 * Caret/tilde on prereleases keep the prerelease on the lower bound
 * (^1.2.3-beta → >=1.2.3-beta <2.0.0 — npm behavior).
 */
/** Shorthand numeric segments carry semver's no-leading-zero rule ("^01.2.3" is malformed). */
const validShorthandSegments = (segments: string[]): boolean =>
  segments.every((segment) => /^\d+$/.test(segment) ? noLeadingZero(segment) : true);

const expandShorthand = (token: string): Either<string, string[]> => {
  const trimmed = token.trim();
  if (trimmed === "*" || trimmed === "x" || trimmed === "X") return Either.right(["*"]);
  const caret = /^(\^)\s*(\d+(?:\.\d+)?(?:\.\d+)?(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)$/.exec(trimmed);
  if (caret) {
    const withoutBuild = caret[2]!.split("+")[0]!;
    const rawSegments = withoutBuild.split("-")[0]!.split(".");
    if (!validShorthandSegments(rawSegments)) return Either.left(`invalid range token '${token}' (leading zeroes)`);
    const parts = rawSegments.map(Number);
    const pre = withoutBuild.includes("-") ? `-${withoutBuild.split("-").slice(1).join("-")}` : "";
    const [major, minor = 0, patch = 0] = parts as [number, number, number];
    const base = `>=${major}.${minor}.${patch}${pre}`;
    // PARTIAL carets (codex r2): ^1 → <2.0.0; ^0.0 → <0.1.0 (only a full
    // ^0.0.N triple pins the patch).
    if (parts.length < 3) {
      if (parts.length === 1) return Either.right([base, `<${major + 1}.0.0`]);
      if (major > 0) return Either.right([base, `<${major + 1}.0.0`]);
      return Either.right([base, `<0.${minor + 1}.0`]);
    }
    if (major > 0) return Either.right([base, `<${major + 1}.0.0`]);
    if (minor > 0) return Either.right([base, `<0.${minor + 1}.0`]);
    return Either.right([base, `<0.0.${patch + 1}`]);
  }
  const tilde = /^(~)\s*(\d+(?:\.\d+)?(?:\.\d+)?(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)$/.exec(trimmed);
  if (tilde) {
    const withoutBuild = tilde[2]!.split("+")[0]!;
    const rawSegments = withoutBuild.split("-")[0]!.split(".");
    if (!validShorthandSegments(rawSegments)) return Either.left(`invalid range token '${token}' (leading zeroes)`);
    const parts = rawSegments.map(Number);
    const pre = withoutBuild.includes("-") ? `-${withoutBuild.split("-").slice(1).join("-")}` : "";
    const [major, minor = 0, patch = 0] = parts as [number, number, number];
    // PARTIAL tilde (codex r2): ~1 → <2.0.0 (only a major); ~1.2 → <1.3.0.
    if (parts.length < 2) {
      return Either.right([`>=${major}.${minor}.${patch}${pre}`, `<${major + 1}.0.0`]);
    }
    return Either.right([`>=${major}.${minor}.${patch}${pre}`, `<${major}.${minor + 1}.0`]);
  }
  if (/[xX*]/.test(trimmed)) {
    const parts = trimmed.split(".");
    // Every part must be numeric or a wildcard marker — `x.bogus` is not a
    // range, it is a typo, and must not match everything (codex r2).
    const partOk = parts.every((part) => /^\d+$/.test(part) || /^[xX*]$/.test(part));
    if (!partOk || parts.length > 3) return Either.left(`invalid range token '${token}'`);
    // A wildcard marker must be a SUFFIX: a numeric part AFTER a marker
    // ("x.1", "1.x.2") is malformed, not a range (codex r4).
    const firstMarker = parts.findIndex((part) => /^[xX*]$/.test(part));
    if (firstMarker !== -1) {
      const tailIsMarkers = parts.slice(firstMarker).every((part) => /^[xX*]$/.test(part));
      if (!tailIsMarkers) return Either.left(`invalid range token '${token}'`);
      if (firstMarker === 0) return Either.right(["*"]);
    }
    if (!validShorthandSegments(parts)) return Either.left(`invalid range token '${token}'`);
    const major = Number(parts[0]);
    if (Number.isNaN(major)) return Either.left(`invalid range token '${token}'`);
    if (parts.length === 1 || /^[xX*]$/.test(parts[1] ?? "")) {
      return Either.right([`>=${major}.0.0`, `<${major + 1}.0.0`]);
    }
    const minor = Number(parts[1]!);
    if (Number.isNaN(minor)) return Either.left(`invalid range token '${token}'`);
    if (parts.length === 2 || /^[xX*]$/.test(parts[2] ?? "")) {
      return Either.right([`>=${major}.${minor}.0`, `<${major}.${minor + 1}.0`]);
    }
    return Either.left(`invalid range token '${token}'`);
  }
  // A bare partial ("1.2") in a RANGE is npm-style: >=1.2.0 <1.3.0.
  const partial = /^(\d+(?:\.\d+)?)$/.exec(trimmed);
  if (partial) {
    const rawSegments = partial[1]!.split(".");
    if (!validShorthandSegments(rawSegments)) return Either.left(`invalid range token '${token}' (leading zeroes)`);
    const parts = rawSegments.map(Number);
    if (parts.length === 1) {
      const major = parts[0]!;
      return Either.right([`>=${major}.0.0`, `<${major + 1}.0.0`]);
    }
    const [major, minor] = parts as [number, number];
    return Either.right([`>=${major}.${minor}.0`, `<${major}.${minor + 1}.0`]);
  }
  return Either.left(`invalid range token '${token}'`);
};

/** Parse a full range expression (comparators + shorthands, `||` alternatives). */
export const parseRange = (input: string): Either<string, SemverRange> => {
  const alternativesRaw = input.split("||").map((part) => part.trim()).filter((part) => part.length > 0);
  if (alternativesRaw.length === 0) return Either.left("empty range");
  const alternatives: RangeAlternative[] = [];
  for (const alternativeRaw of alternativesRaw) {
    const tokens = alternativeRaw.split(/\s+/).filter((token) => token.length > 0);
    const comparators: RangeComparator[] = [];
    let starSeen = false;
    let otherSeen = false;
    for (const token of tokens) {
      // COMPARATOR-FIRST classification (codex r3): an "x" INSIDE a
      // version or prerelease (">=0.1.0-next", "0.2.0+exp") is not a
      // wildcard marker — only tokens that fail the comparator grammar
      // reach the shorthand expander.
      const comparator = parseComparator(token);
      if (Either.isRight(comparator)) {
        otherSeen = true;
        comparators.push(comparator.right);
        continue;
      }
      const expanded = expandShorthand(token);
      if (Either.isLeft(expanded)) return Either.left(comparator.left);
      for (const piece of expanded.right) {
        if (piece === "*") {
          starSeen = true;
          continue;
        }
        otherSeen = true;
        const pieceComparator = parseComparator(piece);
        if (Either.isLeft(pieceComparator)) return Either.left(pieceComparator.left);
        comparators.push(pieceComparator.right);
      }
    }
    if (starSeen && otherSeen) {
      return Either.left(`'*' mixed with other comparators in '${alternativeRaw}' — write the intent explicitly`);
    }
    alternatives.push({ comparators });
  }
  return Either.right({ alternatives });
};

/** Does VERSION satisfy RANGE? */
export const satisfies = (version: Semver, range: SemverRange): boolean =>
  range.alternatives.some((alternative) => {
    if (!alternative.comparators.every((comparator) => {
      const ordering = compareSemver(version, comparator.version);
      switch (comparator.op) {
        case "=": return ordering === 0;
        case ">": return ordering > 0;
        case ">=": return ordering >= 0;
        case "<": return ordering < 0;
        case "<=": return ordering <= 0;
      }
    })) {
      return false;
    }
    // Prerelease opt-in (npm behavior): a prerelease version only matches
    // when some comparator in THIS alternative carries a prerelease of the
    // same triple — stable ranges never opt into unstable versions.
    if (version.prerelease !== undefined && version.prerelease.length > 0) {
      return alternative.comparators.some((comparator) =>
        comparator.version.prerelease !== undefined
        && comparator.version.major === version.major
        && comparator.version.minor === version.minor
        && comparator.version.patch === version.patch
      );
    }
    return true;
  });

/** Convenience: parse-and-satisfy in one step (left = the parse error). */
export const versionSatisfiesRange = (version: string, range: string): Either<string, boolean> => {
  const parsedVersion = parseSemver(version);
  if (Either.isLeft(parsedVersion)) return parsedVersion;
  const parsedRange = parseRange(range);
  if (Either.isLeft(parsedRange)) return parsedRange;
  return Either.right(satisfies(parsedVersion.right, parsedRange.right));
};
