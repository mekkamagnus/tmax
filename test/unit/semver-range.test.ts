import { describe, test, expect } from "bun:test";
import { parseSemver, parseRange, satisfies, versionSatisfiesRange, type Semver, compareSemver } from "../../src/utils/semver-range.ts";
import { Either } from "../../src/utils/task-either.ts";

/** Unwrap an Either<string, boolean>, failing the test on a parse error. */
const yes = (version: string, range: string): boolean => {
  const verdict = versionSatisfiesRange(version, range);
  if (Either.isLeft(verdict)) throw new Error(`parse error: ${verdict.left}`);
  return verdict.right;
};

/**
 * #279: the SHARED semver-range engine (tlpa manifests now; #283's catalog
 * consumes the same module — one implementation). Range grammar: exact,
 * wildcards, caret/tilde, comparator lists, `||` alternatives.
 */

describe("#279: semver + range engine", () => {
  test("parse: valid triples, rejects junk", () => {
    expect(Either.isRight(parseSemver("1.2.3"))).toBe(true);
    expect(Either.isLeft(parseSemver("1.2"))).toBe(true);
    expect(Either.isLeft(parseSemver("v1.2.3"))).toBe(true);
    expect(Either.isLeft(parseSemver("1.2.3.4"))).toBe(true);
    expect(Either.isLeft(parseSemver("banana"))).toBe(true);
  });

  test("exact and comparators", () => {
    expect(yes("0.2.0", "0.2.0")).toBe(true);
    expect(yes("0.2.1", "0.2.0")).toBe(false);
    expect(yes("1.5.0", ">=1.0.0 <2.0.0")).toBe(true);
    expect(yes("2.0.0", ">=1.0.0 <2.0.0")).toBe(false);
    expect(yes("2.0.0", ">1.9.9")).toBe(true);
    expect(yes("1.9.9", ">1.9.9")).toBe(false);
    expect(yes("1.0.0", "<=1.0.0")).toBe(true);
  });

  test("caret: major, minor-zero, and patch-zero semantics", () => {
    expect(yes("1.9.9", "^1.2.3")).toBe(true);
    expect(yes("2.0.0", "^1.2.3")).toBe(false);
    expect(yes("1.2.2", "^1.2.3")).toBe(false);
    expect(yes("0.2.9", "^0.2.3")).toBe(true);
    expect(yes("0.3.0", "^0.2.3")).toBe(false);
    expect(yes("0.0.3", "^0.0.3")).toBe(true);
    expect(yes("0.0.4", "^0.0.3")).toBe(false);
  });

  test("tilde and wildcards", () => {
    expect(yes("1.2.9", "~1.2.3")).toBe(true);
    expect(yes("1.3.0", "~1.2.3")).toBe(false);
    expect(yes("1.4.7", "1.2.x")).toBe(false);
    expect(yes("1.4.7", "1.x")).toBe(true);
    expect(yes("2.0.0", "1.x")).toBe(false);
    expect(yes("9.9.9", "*")).toBe(true);
  });

  test("|| alternatives", () => {
    expect(yes("0.2.0", "^0.2.0 || ^1.0.0")).toBe(true);
    expect(yes("1.4.0", "^0.2.0 || ^1.0.0")).toBe(true);
    expect(yes("2.0.0", "^0.2.0 || ^1.0.0")).toBe(false);
  });

  test("invalid RANGES parse-error (never silently match)", () => {
    expect(Either.isLeft(parseRange(">=1.0.0 <"))).toBe(true);
    expect(Either.isLeft(parseRange("^^1.0.0"))).toBe(true);
    expect(Either.isLeft(parseRange(""))).toBe(true);
    expect(Either.isLeft(versionSatisfiesRange("1.0.0", "not-a-range"))).toBe(true);
    expect(Either.isLeft(versionSatisfiesRange("junk", "^1.0.0"))).toBe(true);
  });

  test("parse + satisfies composition (the shape #283 will consume)", () => {
    const version = parseSemver("0.2.0");
    const range = parseRange(">=0.1.0 <1.0.0");
    expect(Either.isRight(version) && Either.isRight(range)).toBe(true);
    if (Either.isRight(version) && Either.isRight(range)) {
      expect(satisfies(version.right, range.right)).toBe(true);
    }
  });
});

describe("#279 valve r1: semver rigor (prereleases, partials, *-mixing)", () => {
  test("prerelease versions parse; build metadata ignored", () => {
    expect(Either.isRight(parseSemver("1.2.3-beta.1"))).toBe(true);
    expect(Either.isRight(parseSemver("1.2.3-alpha.7+build.5"))).toBe(true);
  });

  test("prerelease precedence: release > prerelease; identifier rules", () => {
    const v = (input: string): Semver => {
      const parsed = parseSemver(input);
      if (Either.isLeft(parsed)) throw new Error(`parse error: ${parsed.left}`);
      return parsed.right;
    };
    expect(compareSemver(v("1.0.0"), v("1.0.0-alpha"))).toBeGreaterThan(0);
    expect(compareSemver(v("1.0.0-alpha"), v("1.0.0-alpha.1"))).toBeLessThan(0);
    expect(compareSemver(v("1.0.0-alpha.1"), v("1.0.0-alpha.beta"))).toBeLessThan(0); // numeric < alpha
    expect(compareSemver(v("1.0.0-2"), v("1.0.0-10"))).toBeLessThan(0); // numeric compare, not lex
  });

  test("npm prerelease opt-in: stable ranges never match prereleases", () => {
    expect(yes("1.0.0-beta", "^1.0.0")).toBe(false);
    expect(yes("1.2.0-beta", ">=1.0.0 <2.0.0")).toBe(false);
    // Same-triple prerelease comparator opts that triple in.
    expect(yes("1.0.1-beta", "^1.0.1-beta")).toBe(true);
    expect(yes("1.0.0-beta.2", "^1.0.0-beta.1")).toBe(true);
  });

  test("bare partials in RANGES are ranges; as VERSIONS still invalid", () => {
    expect(yes("1.2.9", "1.2")).toBe(true);
    expect(yes("1.3.0", "1.2")).toBe(false);
    expect(yes("1.9.9", "1")).toBe(true);
    expect(yes("2.0.0", "1")).toBe(false);
    expect(Either.isLeft(parseSemver("1.2"))).toBe(true);
  });

  test("* mixed with other comparators is a parse error (never silently match-all)", () => {
    expect(Either.isLeft(parseRange(">=2.0.0 *"))).toBe(true);
    expect(Either.isLeft(parseRange("* <1.0.0"))).toBe(true);
    expect(Either.isLeft(versionSatisfiesRange("1.0.0", ">=2.0.0 *"))).toBe(true);
  });
});

describe("#279 valve r2: range-engine edge rigor", () => {
  test("wildcard tokens with junk parts are parse errors (never match-all)", () => {
    expect(Either.isLeft(parseRange("x.bogus"))).toBe(true);
    expect(Either.isLeft(parseRange("1.x.y"))).toBe(true);
    expect(Either.isLeft(versionSatisfiesRange("0.2.0", "x.bogus"))).toBe(true);
  });

  test("leading zeroes are invalid semver (numeric parts and prerelease)", () => {
    expect(Either.isLeft(parseSemver("01.2.3"))).toBe(true);
    expect(Either.isLeft(parseSemver("1.02.3"))).toBe(true);
    expect(Either.isLeft(parseSemver("1.2.3-01"))).toBe(true);
    expect(Either.isRight(parseSemver("1.2.3-0"))).toBe(true);
    expect(Either.isRight(parseSemver("1.2.3-alpha01"))).toBe(true);
  });

  test("build metadata is accepted in versions AND range comparators (ignored for precedence)", () => {
    expect(Either.isRight(parseSemver("1.0.0+build.5"))).toBe(true);
    expect(yes("1.0.0", "=1.0.0+build.7")).toBe(true);
    expect(yes("1.0.0+mine", "^1.0.0+their.build")).toBe(true);
  });

  test("partial caret and tilde bounds are npm-correct", () => {
    expect(yes("0.0.9", "^0.0")).toBe(true);
    expect(yes("0.1.0", "^0.0")).toBe(false);
    expect(yes("1.9.9", "~1")).toBe(true);
    expect(yes("2.0.0", "~1")).toBe(false);
    expect(yes("1.2.9", "~1.2")).toBe(true);
    expect(yes("1.3.0", "~1.2")).toBe(false);
  });
});

describe("#279 valve r3: classification and bound rigor", () => {
  test("an 'x' INSIDE a version/prerelease is not a wildcard marker", () => {
    expect(yes("0.1.5", ">=0.1.0-next")).toBe(true);
    expect(yes("0.2.0", "0.2.0+exp")).toBe(true);
    expect(yes("0.3.0", "^0.2.0-next.1")).toBe(false);
  });

  test("^0 (major-only) means <1.0.0", () => {
    expect(yes("0.2.0", "^0")).toBe(true);
    expect(yes("0.9.9", "^0")).toBe(true);
    expect(yes("1.0.0", "^0")).toBe(false);
  });

  test("malformed shorthands: leading zeroes and 4-part wildcards reject", () => {
    expect(Either.isLeft(parseRange("^01.2.3"))).toBe(true);
    expect(Either.isLeft(parseRange("~1.02"))).toBe(true);
    expect(Either.isLeft(parseRange("01.2"))).toBe(true);
    expect(Either.isLeft(parseRange("1.x.x.x"))).toBe(true);
  });
});

describe("#279 valve r4: syntax completeness", () => {
  test("wildcard marker followed by a numeric part is malformed", () => {
    expect(Either.isLeft(parseRange("x.1"))).toBe(true);
    expect(Either.isLeft(parseRange("1.x.2"))).toBe(true);
    expect(Either.isRight(parseRange("x"))).toBe(true);
    expect(Either.isRight(parseRange("x.x"))).toBe(true);
  });

  test("build metadata segments must be non-empty (no '..')", () => {
    expect(Either.isLeft(parseSemver("1.2.3+bad..build"))).toBe(true);
    expect(Either.isLeft(parseRange("^1.2.3+bad..build"))).toBe(true);
    expect(Either.isRight(parseSemver("1.2.3+build.5"))).toBe(true);
  });
});
