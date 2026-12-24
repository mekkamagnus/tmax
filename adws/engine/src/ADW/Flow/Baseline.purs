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
  , fileOf
  , escapeRegex
  , patternsFor
  , ranOf
  , AloneKey
  , aloneText
  , aloneIdOf
  ) where

import Prelude

import Data.Array ((:), all, any, catMaybes, drop, elem, filter, last, length, nub, sort, uncons)
import Data.Int (fromString)
import Data.Maybe (Maybe(..))
import Data.String (drop, endsWith, indexOf, lastIndexOf, length, startsWith, take) as Str
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..))
import ADW.Workspace (isHexOf)

-- The name of a failing test, as the line gives it after `(fail)`: the TIME in brackets a reporter
-- adds is dropped (`[3ms]`, `[12.34ms]`), so is a colon that ends it and a `./` that begins it.
-- A bracket group at the end that is not a time is part of the name: the rows of #497 end in
-- `cells [ ] and [l]`. Until 2026-12-22 any bracket group was dropped, and a name read a second
-- time lost its own end (the file of its row was not found: #829, the run `b30cd8e3` at 07:19); and
-- a line of a file of the baseline that ended so was read as another name than the one the suite
-- prints, which then failed as one that main has not.
normalize :: String -> String
normalize s0 =
  let
    s1 = trim s0

    s2 = case Str.lastIndexOf (Pattern " [") s1 of
      Just at | isTime (Str.drop (at + 2) s1) -> Str.take at s1
      _ -> s1

    s3 = trim s2

    s4 = if Str.endsWith (Pattern ":") s3 then Str.take (Str.length s3 - 1) s3 else s3
  in
    if Str.startsWith (Pattern "./") s4 then Str.drop 2 s4 else s4
  where
  -- `12.34ms]`, at the very end: the time a reporter adds. Nothing else in brackets is dropped.
  isTime text = Str.endsWith (Pattern "ms]") text && digits (Str.take (Str.length text - 3) text)

  digits text = Str.length text > 0 && all (\c -> elem c (split (Pattern "") "0123456789.")) (split (Pattern "") text)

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

-- -- -- a failure that the baseline has not, run ALONE
--
-- The rule of scripts/main-baseline.ts alone, as the engine keeps it (the word of the user of 2026-12-22 on question 11:
-- "Fix the engine first"): a name that is new is run alone once before it is called new. The engine knows no runner:
-- the OPERATOR gives the command of a row alone (`--check-alone`), and these say what goes in it.

-- The file a log names for a failing test: the last line before its `(fail)` line that is a file of the unit tests,
-- as the runner prints it before the rows of a file (`test/unit/<name>.test.ts:` alone on its line; a folder before
-- `test/unit/` is dropped). "" when the log names none: the row cannot be run alone, and the name stays new.
fileOf :: String -> String -> String
fileOf text name = go "" (split (Pattern "\n") text)
  where
  -- Read once more, for a name given as a line prints it; `normalize` drops a TIME alone, so a name read
  -- twice is the same name (until 2026-12-22 one that ended in a bracket group lost its end).
  wanted = normalize name


  go file lines = case uncons lines of
    Nothing -> ""
    Just { head: l, tail: rest }
      | Just f <- fileLine l -> go f rest
      | failuresOf l == [ wanted ] -> file
      | otherwise -> go file rest

-- A line that is a file of the unit tests, alone: nothing but the path and a colon; no space in it.
fileLine :: String -> Maybe String
fileLine l
  | not (Str.endsWith (Pattern ":") l) = Nothing
  | otherwise =
      let
        s = Str.take (Str.length l - 1) l

        -- Every place `test/unit/` begins in it: at its head, or after a slash. The last is the file (the
        -- rule of the script: what precedes is the folder the command was given from).
        places = go 0

        go from = case Str.indexOf (Pattern "test/unit/") (Str.drop from s) of
          Nothing -> []
          Just i -> (from + i) : go (from + i + 1)

        begins =
          filter
            (\i -> i == 0 || Str.take 1 (Str.drop (i - 1) s) == "/")
            places
      in
        if Str.length s == 0 || blank s || not (Str.endsWith (Pattern ".test.ts") s) then Nothing
        else map (\i -> Str.drop i s) (last begins)
  where
  blank s = any (\c -> elem c (split (Pattern "") " \t\r")) (split (Pattern "" ) s)

-- A name as a pattern that names its row and no other for `bun test -t`: every character of a regular
-- expression is escaped (`tab-g$-cut` named no row on 2026-12-21: a dollar unescaped is the end of the name).
escapeRegex :: String -> String
escapeRegex text = joinWith "" (map one (split (Pattern "") text))
  where
  one c = if elem c special then "\\" <> c else c

  special = split (Pattern "") ".*+?^${}()|[]\\"

-- The patterns that may name ONE row for `bun test --test-name-pattern`, the most exact first. A log prints the
-- name of a row with ` > ` between its suite and it; the runner matches its pattern against the name with
-- ANOTHER separator there (measured 2026-12-19 and 2026-12-22: `a > b` names no row, `a.*b` names the row).
-- So a name under suites is tried as printed, then with the separator made wide.
patternsFor :: String -> Array String
patternsFor name = case split (Pattern " > ") name of
  [ one ] -> [ escapeRegex one ]
  parts -> [ escapeRegex name, joinWith ".*" (map escapeRegex parts) ]

-- How many rows a run of the runner says it ran: its line of summary (`Ran <n> tests across …`). Nothing where
-- the output says none: a pattern that named no row ends before any summary, and its exit alone says nothing
-- of the row (it is 1, as a red row's is).
ranOf :: String -> Maybe Int
ranOf text = case filter (Str.startsWith (Pattern "Ran ")) (split (Pattern "\n") text) of
  [ l ] -> case uncons (drop 1 (split (Pattern " ") l)) of
    Just { head: n, tail: words }
      | length words >= 2 -> fromString n -- `<n> test(s) across …`: a number, then the word of the runner
    _ -> Nothing
  _ -> Nothing

-- -- -- the id of a run alone (#881, 2026-12-24): a run alone is known by WHAT IT RUNS

-- What a run alone is: one row, asked one way, on one tree, in one pass. `words` is the command AS IT IS RUN
-- (the words of the operator with the row's file, name and pattern in place: ADW.Flow.CLI builds them, with
-- `aloneWord`). `candidate` says on what and in which pass: the number of holds of the task when the pass
-- opened, a new line, and the tree the check ran on (ADW.Flow.CLI, `aloneAll`: why a hold begins another pass).
type AloneKey =
  { name :: String -- the name of the row, as the log of the check prints it
  , file :: String -- the file of the row
  , pattern :: String -- the pattern that names it
  , words :: Array String -- the command as it is run
  , candidate :: String -- the pass and the tree: `<holds>\n<candidate>`
  }

-- The TEXT whose Git id names the run: one field by line, each under its own name, so that no character of a
-- name (a space, a ` > `, a new line) can make two runs read as one. The same text gives the same id on every
-- machine (the id is of the content alone: `ADW.Host.hashText`); another row, another pattern, another command
-- or another tree gives another text, and so another id.
aloneText :: AloneKey -> String
aloneText k =
  joinWith "\n"
    ( [ "name: " <> k.name, "file: " <> k.file, "pattern: " <> k.pattern, "candidate: " <> k.candidate ]
        <> map (\w -> "word: " <> w) k.words
    )
    <> "\n"

-- The id of a request of a run alone, from the id Git gives the text: `alone.<check>.<twelve signs>`. Nothing
-- when Git gave no id of forty signs: the run is then not made at all (never under a number of a pass: that
-- is the defect of #881).
aloneIdOf :: String -> String -> Maybe String
aloneIdOf check text =
  let
    sha = trim text
  in
    if isHexOf 40 sha then Just ("alone." <> check <> "." <> Str.take 12 sha)
    else Nothing
