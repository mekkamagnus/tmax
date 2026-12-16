-- ADW.Flow.Baseline — a failure that main also has, allowed BY NAME (the user, 2026-12-17: "Allow, by
-- name"). A check that failed names its failing tests in what it printed (the reporters of the test
-- runner write `(fail)` and the name); the baseline of main is a file of such names, one by line, made by
-- running the same command once on origin/main. Pure: nothing is read or written here.
module ADW.Flow.Baseline
  ( failuresOf
  , namesOf
  , fresh
  , normalize
  , noneGiven
  , isNoneGiven
  ) where

import Prelude

import Data.Array (catMaybes, elem, filter, nub, sort)
import Data.Maybe (Maybe(..))
import Data.String (drop, endsWith, lastIndexOf, length, startsWith, take) as Str
import Data.String.Common (split, trim)
import Data.String.Pattern (Pattern(..))

-- The name of a failing test, as the line gives it after `(fail)`: the time in brackets a reporter
-- adds is dropped, so is a colon that ends it and a `./` that begins it.
normalize :: String -> String
normalize s0 =
  let
    s1 = trim s0

    s2 = case Str.lastIndexOf (Pattern " [") s1 of
      Just at | Str.endsWith (Pattern "]") s1 -> Str.take at s1
      _ -> s1

    s3 = trim s2

    s4 = if Str.endsWith (Pattern ":") s3 then Str.take (Str.length s3 - 1) s3 else s3
  in
    if Str.startsWith (Pattern "./") s4 then Str.drop 2 s4 else s4

-- The failing tests of what a command printed: every line that carries `(fail)` gives the name that
-- follows it; once each, in order.
failuresOf :: String -> Array String
failuresOf text = nub (sort (map normalize (catMaybes (map after (split (Pattern "\n") text)))))
  where
  after line = case Str.lastIndexOf (Pattern "(fail)") line of
    Just at -> Just (Str.drop (at + 6) line)
    Nothing -> Nothing

-- The names of a file of the baseline: one by line. An empty line is not a name; a comment is not: a
-- line that begins with `#` and a SPACE, or is `#` alone. Nothing else beginning with `#` is a comment —
-- the suite of a repository names its rows by the number of their issue (`#201 shell-mode …`), and on
-- 2026-12-17 fifteen of the twenty-three names of main of tmax did: read as comments, they blocked the
-- first rehearsal of the pilot with failures that main has.
namesOf :: String -> Array String
namesOf text = nub (sort (map normalize (filter isName (split (Pattern "\n") text))))
  where
  isName line = trim line /= "" && not (isComment (trim line))

  isComment s = s == "#" || Str.startsWith (Pattern "# ") s

-- The failures that are NOT in the baseline: the ones that block.
fresh :: Array String -> Array String -> Array String
fresh failures baseline = filter (\name -> not (elem name baseline)) failures

-- What the record of a run says when NO baseline was given: a failed check fails, as before. A run
-- whose record is not there at all is one that cannot be read.
noneGiven :: String
noneGiven = "# no baseline of main was given: a failed check fails\n"

isNoneGiven :: String -> Boolean
isNoneGiven text = trim text == trim noneGiven
