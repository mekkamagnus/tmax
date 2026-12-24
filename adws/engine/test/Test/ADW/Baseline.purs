-- Test.ADW.Baseline — a failure that main also has, allowed by name (the user, 2026-12-17): the failing
-- tests read from what a command printed, the names of a file of the baseline, and those that are new.
-- The commands, with the stand-ins, are test/unit/adw-baseline.test.ts.
module Test.ADW.Baseline (cases) where

import Prelude

import Data.Array (length)
import Data.Maybe (Maybe(..))
import Data.String.Common (joinWith)

import ADW.Flow.Baseline (aloneIdOf, aloneText, escapeRegex, failuresOf, fileOf, namesOf, normalize, patternsFor, ranOf, fresh)
import Test.Support (Case, describe, expectEq, expectTrue, it)

cases :: Array Case
cases =
  describe "the baseline of main, by name"
    [ it "a name is what follows `(fail)`: the time in brackets, a colon at its end and a `./` at its head are dropped"
        do
          expectEq "the time" "test/unit/count.test.ts > adds" (normalize " test/unit/count.test.ts > adds [12.34ms] ")
          expectEq "a colon" "test/unit/count.test.ts" (normalize "test/unit/count.test.ts:")
          expectEq "a dot slash" "test/unit/count.test.ts > adds" (normalize "./test/unit/count.test.ts > adds")
          expectEq "nothing" "" (normalize "   ")
    , it "the failures of what a command printed: one by line that carries `(fail)`, once each; a line without it gives none"
        do
          expectEq
            "three lines, two names"
            [ "test/unit/a.test.ts > one", "test/unit/b.test.ts > two" ]
            (failuresOf "before\n(fail) test/unit/b.test.ts > two [3ms]\nok line\n(fail) ./test/unit/a.test.ts > one:\n(fail) test/unit/a.test.ts > one [4ms]\n")
          expectEq "none" [] (failuresOf "all passed\n0 fail\n")
          expectEq "nothing printed" [] (failuresOf "")
    , it "the names of a file of the baseline: one by line; an empty line and a comment are not names; a name may begin with the number of its issue"
        do
          expectEq "two" [ "test/unit/a.test.ts > one", "test/unit/b.test.ts > two" ] (namesOf "# the baseline of main\n\ntest/unit/a.test.ts > one\n  test/unit/b.test.ts > two  \n")
          expectEq "empty" [] (namesOf "")
          -- the suite of the repository names its rows `#201 …` (15 of the 23 names of main on 2026-12-17): a line
          -- that begins with `#` and a SPACE is a comment, a lone `#` is one; nothing else is.
          expectEq
            "the numbers of issues are names"
            [ "#201 shell-mode end-to-end > editor resize", "#210 confirmation/mediate > stale token" ]
            (namesOf "# the baseline of main\n#201 shell-mode end-to-end > editor resize\n#\n#210 confirmation/mediate > stale token\n")
    , it "a failure is new when the baseline has not its name; one the baseline has is not"
        do
          expectEq "one new" [ "test/unit/c.test.ts > three" ] (fresh [ "test/unit/a.test.ts > one", "test/unit/c.test.ts > three" ] [ "test/unit/a.test.ts > one" ])
          expectEq "none new" [] (fresh [ "test/unit/a.test.ts > one" ] [ "test/unit/a.test.ts > one", "test/unit/b.test.ts > two" ])
          expectTrue "an empty baseline allows nothing" (length (fresh [ "test/unit/a.test.ts > one" ] []) == 1)
    , it "the same test is the same name on both sides: a count is never compared"
        do
          expectEq "by name" ([] :: Array String) (fresh (failuresOf "(fail) test/unit/a.test.ts > one [9ms]\n") (namesOf "test/unit/a.test.ts > one\n"))
    -- a failure that main has not, run ALONE (the word of the user of 2026-12-22 on question 11: the rule of scripts/main-baseline.ts alone)
    , it "run alone — the file a log names for a failing test: the last line before its `(fail)` line that is a file of the unit tests, as the runner prints it before the rows of a file (a folder before it is dropped); nothing when the log names none"
        do
          let
            log =
              "bun test v1.4.5\n\ntest/unit/a.test.ts:\n(fail) test/unit/a.test.ts > one [3ms]\n\n/Users/x/test/unit/b.test.ts:\n(pass) test/unit/b.test.ts > other [1ms]\n(fail) ./test/unit/b.test.ts > two:\n"

          expectEq "the file of the line before it, as the command was given" "test/unit/b.test.ts" (fileOf log "./test/unit/b.test.ts > two")
          expectEq "the first file" "test/unit/a.test.ts" (fileOf log "test/unit/a.test.ts > one")
          expectEq "the same name under two files: the first one, as the script keeps a name once" "test/unit/a.test.ts" (fileOf "test/unit/a.test.ts:\n(fail) test/unit/x.test.ts > one\ntest/unit/b.test.ts:\n(fail) test/unit/x.test.ts > one\n" "test/unit/x.test.ts > one")
          expectEq "no line of a file before it" "" (fileOf "(fail) test/unit/c.test.ts > three [3ms]\n" "test/unit/c.test.ts > three")
          expectEq "the name is not in the log" "" (fileOf log "test/unit/zz.test.ts > nowhere")
          -- A line that says a file in passing is not the line of a file: the runner prints the file alone, then a colon.
          expectEq "not alone on its line" "" (fileOf "error: test/unit/d.test.ts: at line 3\n(fail) test/unit/d.test.ts > four [3ms]\n" "test/unit/d.test.ts > four")
    , it "run alone — a name as a pattern that names its row and no other for `bun test -t`: every character of a regular expression is escaped; a name printed with ` > ` is tried as printed, then with its separators made wide (the runner matches no ` > `, measured 2026-12-19 and again on 2026-12-22)"
        do
          expectEq "a dollar, a parenthesis, a bracket, a backslash" "tab-g\\$-cut \\(a tab\\): \"zlg\\$\" on \\[b\\] and a\\\\b" (escapeRegex "tab-g$-cut (a tab): \"zlg$\" on [b] and a\\b")
          expectEq "a name with no separator: one pattern, escaped" [ "refs/remotes: a remote-only ref" ] (patternsFor "refs/remotes: a remote-only ref")
          expectEq "a name under suites: as printed, then wide" [ "#290 — gate > refs/remotes: named", "#290 — gate.*refs/remotes: named" ] (patternsFor "#290 — gate > refs/remotes: named")
          expectEq "two suites" [ "a > b > c", "a.*b.*c" ] (patternsFor "a > b > c")
    , it "run alone — how many rows a run says it ran: its line of summary, `Ran <n> tests across …`; nothing where there is none (a pattern that named no row: the runner ends before any summary)"
        do
          expectEq "one" (Just 1) (ranOf " 1 pass\n 0 fail\nRan 1 test across 1 file. [799.00ms]\nrun-bounded: receipt: limit 4m\n")
          expectEq "many" (Just 137) (ranOf "Ran 137 tests across 9 files. [2.30s]\n")
          expectEq "no row named" Nothing (ranOf "error: regex \"x\" matched 0 tests. Searched 1 file (skipping 21 tests)\n")
          expectEq "nothing printed" Nothing (ranOf "")
    , it "run alone — a name is the same name read once and read twice: the time in brackets is dropped, and a bracket group that is the END of the name stays (the rows of #497 end in `cells [ ] and [l]`: on 2026-12-22, read twice, their end was cut, no file was found for them, and a correction was asked for two rows of chance)"
        do
          let
            name =
              "#497 — the real client: the keys of a row > tab-ts4-zs (the width of a tab set to 4: zs): \"zs\" on a line: first column 2, cursor at column 2, cells [ ] and [l]"

            log =
              "bun test v1.4.5\n\ntest/unit/other.test.ts:\n(fail) test/unit/other.test.ts > x > y [3ms]\ntest/unit/hscroll-497-client.test.ts:\n(fail) "
                <> name
                <> " [1535.17ms]\n"

          expectEq "read once" name (normalize (name <> " [1535.17ms]"))
          expectEq "read twice: the same name" name (normalize (normalize (name <> " [1535.17ms]")))
          expectEq "the file of the row" "test/unit/hscroll-497-client.test.ts" (fileOf log name)
          -- the other side of a comparison: such a line in a file of the baseline is the whole name
          expectEq "a name of the baseline" [ name ] (namesOf (name <> "\n"))
    , it "run alone — what is dropped at the end of a name: a time in brackets (`[3ms]`, `[12.34ms]`), a colon, a `./` at its head; a bracket group at the end that is not a time is part of the name, and the time after one is dropped alone"
        do
          expectEq "milliseconds" "a > b" (normalize "a > b [3ms]")
          expectEq "with a fraction" "a > b" (normalize "a > b [12.34ms]")
          expectEq "a bracket group, then the time" "a > b [x]" (normalize "a > b [x] [3ms]")
          expectEq "a bracket group that is no time" "a > b [3 tests]" (normalize "a > b [3 tests]")
    ]
  <>
  describe "the id of a run alone (#881, 2026-12-24): a run alone is known by what it runs"
    [ it "the text that names a run: one field by line — the row, its file, its pattern, the pass and the tree, a line by word of the command as it is run"
        do
          expectEq
            "the text"
            (joinWith "\n"
              [ "name: test/unit/a.test.ts > one"
              , "file: test/unit/a.test.ts"
              , "pattern: test/unit/a\\.test\\.ts > one"
              , "candidate: 0\naaaa"
              , "word: bun"
              , "word: x.ts"
              , "word: --alone"
              , "word: test/unit/a.test.ts"
              , ""
              ]
            )
            (aloneText { name: "test/unit/a.test.ts > one", file: "test/unit/a.test.ts", pattern: "test/unit/a\\.test\\.ts > one", words: [ "bun", "x.ts", "--alone", "test/unit/a.test.ts" ], candidate: "0\naaaa" })
    , it "the same run gives the same text; another row, another file, another pattern, another command, another pass or another tree gives another"
        do
          let
            run =
              { name: "test/unit/a.test.ts > one"
              , file: "test/unit/a.test.ts"
              , pattern: "test/unit/a\\.test\\.ts > one"
              , words: [ "bun", "x.ts", "--alone", "test/unit/a.test.ts" ]
              , candidate: "0\naaaa"
              }

            other f = aloneText (f run) /= aloneText run
          expectTrue "itself" (aloneText run == aloneText run)
          expectTrue "another row" (other (_ { name = "test/unit/a.test.ts > two" }))
          expectTrue "another file" (other (_ { file = "test/unit/b.test.ts" }))
          expectTrue "another pattern" (other (_ { pattern = "test/unit/a\\.test\\.ts.*one" }))
          expectTrue "another word of the command" (other (_ { words = [ "bun", "y.ts", "--alone", "test/unit/a.test.ts" ] }))
          expectTrue "the name of the row IN the command" (other (_ { words = [ "bun", "x.ts", "--alone", "test/unit/a.test.ts > one" ] }))
          expectTrue "another pass" (other (_ { candidate = "1\naaaa" }))
          expectTrue "another tree" (other (_ { candidate = "0\nbbbb" }))
    , it "a name with a new line or the word of a field in it cannot make two runs read as one: each field is one line, under its own name, and the words are last"
        do
          let
            one =
              { name: "a > one"
              , file: "f"
              , pattern: "a > one"
              , words: [ "w" ]
              , candidate: "0\nt"
              }

            two = one { name = "a > one\nfile: g", file = "f\npattern: a > one", pattern = "a > one" }
          expectTrue "not one text" (aloneText one /= aloneText two)
    , it "the id of the request: `alone.<check>.` and the first twelve signs of the forty Git gives; anything else is no id (the run is then not made)"
        do
          expectEq "the id" (Just "alone.final.3.422c2b7ab3b3") (aloneIdOf "final.3" "422c2b7ab3b3c668038da977e4e93a5fc623169c\n")
          expectEq "the empty text has an id of its own" (Just "alone.verify.1.e69de29bb2d1") (aloneIdOf "verify.1" "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391")
          expectEq "too short" Nothing (aloneIdOf "final.3" "422c2b7ab3b3")
          expectEq "not hexadecimal" Nothing (aloneIdOf "final.3" "zz2c2b7ab3b3c668038da977e4e93a5fc623169c")
          expectEq "an error of Git" Nothing (aloneIdOf "final.3" "fatal: not a git repository")
          expectEq "nothing" Nothing (aloneIdOf "final.3" "")
    ]
