-- Test.ADW.Baseline — a failure that main also has, allowed by name (the user, 2026-12-17): the failing
-- tests read from what a command printed, the names of a file of the baseline, and those that are new.
-- The commands, with the stand-ins, are test/unit/adw-baseline.test.ts.
module Test.ADW.Baseline (cases) where

import Prelude

import Data.Array (length)

import ADW.Flow.Baseline (failuresOf, fresh, namesOf, normalize)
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
    ]
