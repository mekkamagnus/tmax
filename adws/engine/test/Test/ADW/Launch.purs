-- Test.ADW.Launch — the pure part of the door of a caller (RFC-056, the default switch; SPEC-885): what a
-- caller gave, the id of a workspace, the criteria read from a specification, the profile of the operator, the
-- words of `flow` for a start, the baseline of main, and the command of a tmux window. The command itself, with
-- the stand-ins, is test/unit/adw-default-switch.test.ts.
module Test.ADW.Launch (cases) where

import Prelude

import Data.Array (all, drop, elem, length, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.String (contains, length, take) as Str
import Data.String.Pattern (Pattern(..))

import ADW.Launch (Ask, IdKind(..), askOf, baselineNames, baselineText, criteriaOf, flagsForRecipe, idKindOf, jobFlags, looksLikePath, noProfile, oldOnly, oldWordsOf, operatorFlags, profileOf, shellQuote, startOf, tmuxCommand, windowName, withProfile)
import ADW.Route (utcMs)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- The kind of an id, as a word a row can compare.
kindWord :: IdKind -> String
kindWord EngineId = "engine"
kindWord LegacyId = "old"
kindWord NoId = "none"

-- Whether an answer is a refusal.
isLeft :: forall a. Either String a -> Boolean
isLeft (Left _) = true
isLeft (Right _) = false

-- Whether a refusal says a part of what it should: the cause matters more than the words around it.
leftHas :: forall a. String -> Either String a -> Boolean
leftHas part (Left why) = Str.contains (Pattern part) why
leftHas _ (Right _) = false

-- What the caller gave, as the door read it; a refusal is returned in the `input` of an empty ask, so that a
-- row which expected a reading fails on the words of the refusal.
ask :: Array String -> Ask
ask words' = case askOf words' of
  Right a -> a
  Left why -> emptyAsk { input = "REFUSED: " <> why }
  where
  emptyAsk =
    { plan: false
    , foreground: false
    , dryRun: false
    , help: false
    , session: ""
    , window: ""
    , profile: ""
    , baselineOf: ""
    , resume: ""
    , repo: ""
    , base: ""
    , input: ""
    , rest: []
    }

-- The last value of a flag among words of the engine as they were given.
lastOf :: String -> Array String -> String
lastOf k = go ""
  where
  go found rest = case uncons rest of
    Nothing -> found
    Just { head, tail } -> case uncons tail of
      Just { head: v, tail: more } | head == k -> go v more
      _ -> go found (drop 1 tail)

spec1 :: Maybe { path :: String, text :: String }
spec1 = Just { path: "docs/specs/SPEC-1.md", text: "## Criteria\n| ID | Criterion |\n|---|---|\n| C-1 | it works |\n| C-2 | it holds |\n" }

cases :: Array Case
cases =
  describe "launch: the door of a caller"
    [ it "what the caller gave: a specification, the flags of the door, and the flags of the engine kept as they were given"
        do
          expectEq "a specification" "docs/specs/SPEC-885-adw-default-switch.md" (ask [ "docs/specs/SPEC-885-adw-default-switch.md" ]).input
          let a = ask [ "--plan", "a feature", "--dry-run", "--session", "dev", "--window", "w", "--repo", "/r", "--base", "abc", "--foreground" ]
          expectEq "the flags of the door" { plan: true, dryRun: true, foreground: true, session: "dev", window: "w", repo: "/r", base: "abc" }
            { plan: a.plan, dryRun: a.dryRun, foreground: a.foreground, session: a.session, window: a.window, repo: a.repo, base: a.base }
          expectEq "the flags of the engine as given" [ "--issue", "9", "--calls", "7", "--graded" ] (ask [ "a feature", "--issue", "9", "--calls", "7", "--graded" ]).rest
          expectEq "a flag given twice keeps its last value" "7" (lastOf "--calls" (ask [ "x", "--calls", "40", "--calls", "7" ]).rest)
          expectEq "--input is the work" "the work" (ask [ "--input", "the work" ]).input
          expectEq "the defaults" { plan: false, dryRun: false, foreground: false, session: "", window: "", repo: "", base: "", resume: "", profile: "", baselineOf: "", input: "", rest: [] }
            { plan: (ask []).plan, dryRun: (ask []).dryRun, foreground: (ask []).foreground, session: (ask []).session, window: (ask []).window, repo: (ask []).repo, base: (ask []).base, resume: (ask []).resume, profile: (ask []).profile, baselineOf: (ask []).baselineOf, input: (ask []).input, rest: (ask []).rest }
    , it "what the caller gave is refused: a work given twice, a recipe named twice, a flag nobody reads, a value missing"
        do
          expectTrue "twice" (leftHas "given twice" (askOf [ "a", "b" ]))
          expectTrue "plan and recipe" (leftHas "name the recipe twice" (askOf [ "--plan", "--recipe", "bugfix", "x" ]))
          expectTrue "a resume beside a work" (leftHas "no specification and no description" (askOf [ "--resume", "0f0e0d0c", "x" ]))
          expectTrue "unknown" (leftHas "unknown argument `--zzz`" (askOf [ "--zzz" ]))
          expectTrue "needs a value" (leftHas "--session needs a value" (askOf [ "--session" ]))
          expectTrue "a flag of the old runner names the way back" (leftHas "ADW_RUNNER=typescript" (askOf [ "--remote", "host", "x" ]))
          expectEq "a refusal reaches the row" "REFUSED: unknown argument" (Str.take 25 (ask [ "--zzz" ]).input)
    , it "every flag of the old runner that the engine does not read is refused with the way back"
        (expectTrue "each of them" (all (\flag -> leftHas "ADW_RUNNER=typescript" (askOf [ flag ])) oldOnly))
    , it "an id: eight lowercase hexadecimal characters are a workspace of the engine, ten of a Crockford base32 ULID one of the old runner, anything else is none"
        do
          expectEq "the engine" (kindWord EngineId) (kindWord (idKindOf "0f0e0d0c"))
          expectEq "the engine, with digits only" (kindWord EngineId) (kindWord (idKindOf "12345678"))
          expectEq "the old runner" (kindWord LegacyId) (kindWord (idKindOf "01KVFS25X8"))
          expectEq "the old runner, with digits only" (kindWord LegacyId) (kindWord (idKindOf "0123456789"))
          expectEq "nine characters" (kindWord NoId) (kindWord (idKindOf "01KVFS25X"))
          expectEq "upper case hex is not the engine" (kindWord NoId) (kindWord (idKindOf "0F0E0D0C"))
          expectEq "empty" (kindWord NoId) (kindWord (idKindOf ""))
          expectEq "a slash" (kindWord NoId) (kindWord (idKindOf "adw/2ea7fd08"))
          expectEq "a letter the alphabet lacks" (kindWord NoId) (kindWord (idKindOf "01KVFS25IU"))
    , it "a word that looks like the path of a file"
        do
          expectTrue "a slash" (looksLikePath "docs/specs/SPEC-1.md")
          expectTrue "the end of a markdown file" (looksLikePath "README.md")
          expectTrue "a description is not" (not (looksLikePath "add a URL bar to the status line"))
    , it "the criteria of a specification: one by row of the table under `## Criteria`, its ID and its text; the column of the evidence is not pinned"
        do
          expectEq
            "two rows; the table of the section after is not read"
            (Right [ "C-1: the count starts at one", "C-2: nothing else changes (record)" ])
            (criteriaOf "# SPEC-1 — the count\n\n## Goal\n\nThe count.\n\n## Criteria\n\n| ID | Criterion | Evidence |\n|---|---|---|\n| C-1 | the count starts at one | `test/unit/count.test.ts` |\n| C-2 | nothing else changes (record) | an entry |\n\n## Open\n\n| ID | Criterion | Evidence |\n|---|---|---|\n| Q-1 | not a criterion | — |\n")
          expectEq "a `|` a cell escapes stays in its criterion" (Right [ "C-1: a | b" ]) (criteriaOf "## Criteria\n\n| ID | Criterion |\n|---|---|\n| C-1 | a \\| b |\n")
          expectEq "two columns" (Right [ "AC1: it works" ]) (criteriaOf "## Criteria\n| ID | Criterion |\n| --- | --- |\n| AC1 | it works |\n")
          expectEq "a table under a section of the heading is read too" (Right [ "C-1: it works" ]) (criteriaOf "## Criteria\n\n### The table\n\n| ID | Criterion | Evidence |\n|---|---|---|\n| C-1 | it works | a row |\n")
          expectTrue "no heading" (leftHas "no line `## Criteria`" (criteriaOf "# a file\n\n## Acceptance Criteria\n\n- it works\n"))
          expectTrue "a table of no row" (leftHas "no row under `## Criteria`" (criteriaOf "## Criteria\n\n| ID | Criterion | Evidence |\n|---|---|---|\n\n## Open\n"))
          expectTrue "a row without its criterion" (leftHas "no ID, or no criterion" (criteriaOf "## Criteria\n| ID | Criterion |\n|---|---|\n| C-1 |  |\n"))
          expectTrue "a row of another shape" (leftHas "does not have its ID" (criteriaOf "## Criteria\n| ID | Criterion |\n|---|---|\n| a | b | c | d |\n"))
    , it "the profile of the operator: `flags` (a flag of the operator and its value) and `baseline`; anything else is refused"
        do
          expectEq
            "a profile"
            (Right { flags: [ { k: "--calls", v: "40" }, { k: "--check-verify", v: "bun scripts/adw-verify.ts" }, { k: "--route", v: "glm-auto" } ], baseline: "../captures/baselines" })
            (profileOf "{ \"flags\": { \"--route\": \"glm-auto\", \"--calls\": \"40\", \"--check-verify\": \"bun scripts/adw-verify.ts\" }, \"baseline\": \"../captures/baselines\" }\n")
          expectEq "no baseline" (Right { flags: [], baseline: "" }) (profileOf "{ \"flags\": {} }")
          expectTrue "not JSON" (isLeft (profileOf "flags: 40"))
          expectTrue "a key of the scope" (leftHas "not a flag of the operator" (profileOf "{ \"flags\": { \"--input\": \"x\" } }"))
          expectTrue "a check no recipe has" (leftHas "not a flag of the operator" (profileOf "{ \"flags\": { \"--check-nonesuch\": \"true\" } }"))
          expectTrue "an empty value" (leftHas "an empty value" (profileOf "{ \"flags\": { \"--calls\": \"\" } }"))
          expectTrue "a value that is not a string" (leftHas "not a string" (profileOf "{ \"flags\": { \"--calls\": 40 } }"))
          expectTrue "a key nobody reads" (leftHas "has `flags` and `baseline`, nothing else" (profileOf "{ \"flags\": {}, \"timeout\": 4 }"))
          expectTrue "flags missing" (leftHas "field `flags`: missing" (profileOf "{ \"baseline\": \"/b\" }"))
          expectEq "no profile" { flags: [], baseline: "" } noProfile
          expectTrue "every flag a resume gives again is a flag of the operator" (all (\f -> elem f operatorFlags) jobFlags)
          expectTrue "the allowances are not given again at a resume" (all (\f -> not (elem f jobFlags)) [ "--calls", "--tokens", "--time-ms", "--check-verify", "--check-final" ])
    , it "a flag of the caller wins over the profile; the profile gives the rest"
        do
          expectEq
            "the calls of the caller, the route of the profile"
            [ "--calls", "7", "--route", "glm-auto" ]
            (withProfile [ { k: "--calls", v: "40" }, { k: "--route", v: "glm-auto" } ] [ "--calls", "7" ])
          expectEq "a check given by the caller is not given twice" [ "--check-verify", "true", "--check-final", "bun x" ] (withProfile [ { k: "--check-verify", v: "bun y" }, { k: "--check-final", v: "bun x" } ] [ "--check-verify", "true" ])
          expectEq "nothing given" [ "--calls", "40" ] (withProfile [ { k: "--calls", v: "40" } ] [])
    , it "the flags of the profile a recipe can take: a check goes only to the recipe that has it"
        do
          let
            flags =
              [ { k: "--calls", v: "40" }
              , { k: "--check-verify", v: "bun scripts/adw-verify.ts" }
              , { k: "--check-final", v: "bun scripts/run-bounded.ts" }
              , { k: "--check-alone", v: "bun scripts/adw-alone.ts {file} {pattern}" }
              , { k: "--check-docs", v: "make info" }
              ]
          expectEq "a planning has no check: only what is not a check is given" [ { k: "--calls", v: "40" } ] (flagsForRecipe "planning" false false flags)
          expectEq
            "a graded implement: its check, the final checks and the command of a row alone; not the validation of a documentation"
            [ { k: "--calls", v: "40" }, { k: "--check-verify", v: "bun scripts/adw-verify.ts" }, { k: "--check-final", v: "bun scripts/run-bounded.ts" }, { k: "--check-alone", v: "bun scripts/adw-alone.ts {file} {pattern}" } ]
            (flagsForRecipe "implement" true false flags)
          -- Since SPEC-886 (#911) a run that is not graded takes a row alone too: its check is judged by name.
          expectEq
            "an implement that is not graded: its check and the command of a row alone"
            [ { k: "--calls", v: "40" }, { k: "--check-verify", v: "bun scripts/adw-verify.ts" }, { k: "--check-alone", v: "bun scripts/adw-alone.ts {file} {pattern}" } ]
            (flagsForRecipe "implement" false false flags)
          expectEq "a bugfix that is not graded: the same two" 3 (length (flagsForRecipe "bugfix" false false flags))
          expectEq "a run that documents its change: the validation of its documentation too" 5 (length (flagsForRecipe "implement" true true flags))
          expectEq "a research gives nothing to a check" [ { k: "--calls", v: "40" } ] (flagsForRecipe "research" true false flags)
    , it "what the engine runs: a description with --plan is the recipe `planning`, not graded; a specification is a graded `implement` with its criteria"
        do
          expectEq "planning" (Right [ "--recipe", "planning", "--input", "a feature", "--issue", "9" ]) (startOf (ask [ "--plan", "a feature", "--issue", "9" ]) Nothing)
          expectEq
            "a specification"
            (Right
              [ "--graded"
              , "--recipe"
              , "implement"
              , "--spec"
              , "docs/specs/SPEC-1.md"
              , "--input"
              , "Implement the specification `docs/specs/SPEC-1.md`: its goal, and every criterion of its table `Criteria`."
              , "--criterion"
              , "C-1: it works"
              , "--criterion"
              , "C-2: it holds"
              ]
            )
            (startOf (ask [ "docs/specs/SPEC-1.md" ]) spec1)
          expectEq "with --recipe, the description is its input" (Right [ "--input", "fix it", "--recipe", "bugfix", "--criterion", "C1: fixed" ]) (startOf (ask [ "--recipe", "bugfix", "--criterion", "C1: fixed", "fix it" ]) Nothing)
          expectTrue "a description alone is refused: plan first" (leftHas "planned first" (startOf (ask [ "add a URL bar" ]) Nothing))
          expectTrue "a path that is not there" (leftHas "no file `docs/specs/SPEC-9.md`" (startOf (ask [ "docs/specs/SPEC-9.md" ]) Nothing))
          expectTrue "nothing given" (leftHas "no work was given" (startOf (ask [ "--issue", "9" ]) Nothing))
          expectTrue "--plan with a file" (leftHas "reviews a specification alone" (startOf (ask [ "--plan", "docs/specs/SPEC-1.md" ]) spec1))
          expectTrue "a specification without its table" (leftHas "no line `## Criteria`" (startOf (ask [ "docs/specs/SPEC-1.md" ]) (Just { path: "docs/specs/SPEC-1.md", text: "# a form before the rule\n" })))
    , it "the baseline of main: the names of the file scripts/main-baseline.ts writes, and the file the engine reads"
        do
          expectEq "two names" (Right [ "a > one", "b > two" ]) (baselineNames "{ \"sha\": \"abc\", \"failures\": [ { \"name\": \"a > one\", \"file\": \"test/unit/a.test.ts\" }, { \"name\": \"b > two\", \"file\": \"test/unit/b.test.ts\" } ] }\n")
          expectTrue "no failures field" (leftHas "field `failures`" (baselineNames "{ \"sha\": \"abc\" }"))
          expectEq
            "two comments, then a name by line"
            "# the baseline of main: abc\n# for a run that starts from def (2 failing name(s))\na > one\nb > two\n"
            (baselineText { sha: "abc", base: "def", names: [ "a > one", "b > two" ] })
    , it "tmux: the name of a window is the clock of UTC; every word of the command is quoted for the shell"
        do
          expectEq "the window" "adw-094000" (windowName (utcMs 2026 12 12 9 40))
          expectEq "a plain word" "'abc'" (shellQuote "abc")
          expectEq "a space" "'a b'" (shellQuote "a b")
          expectEq "a single quote is closed, escaped and opened again" "'it'\\''s'" (shellQuote "it's")
          expectEq
            "the command of the window"
            "cd '/r' && PATH='/p' exec '/bun' '/b.js' flow 'start' '--repo' '/r' '--input' 'it'\\''s'"
            (tmuxCommand "/r" "/p" "/bun" "/b.js" [ "start", "--repo", "/r", "--input", "it's" ])
    , it "the words for the old runner: --plan is the script it reads; the profile and the baseline by commit are the engine's"
        do
          expectEq "--plan" (Right [ "--script", "adw-plan-reviewspec.ts", "a feature", "--dry-run" ]) (oldWordsOf [ "--plan", "a feature", "--dry-run" ])
          expectEq "a resume" (Right [ "--resume", "01KVFS25X8" ]) (oldWordsOf [ "--resume", "01KVFS25X8" ])
          expectTrue "the profile" (leftHas "is the engine's" (oldWordsOf [ "--profile", "/p.json" ]))
          expectTrue "the baseline by commit" (leftHas "is the engine's" (oldWordsOf [ "--baseline-of", "abc" ]))
    ]
