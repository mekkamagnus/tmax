-- ADW.Flow.Printed — what of what a check printed is carried into a prompt (#556). Pure.
--
-- No step of a model has a shell: what a check printed is all a correction, a coach or a review
-- will ever read of it. Until 2026-12-20 the prompts of the loop carried its last 60 lines: a
-- typecheck that fails at its first file, or a test run whose failure is in its middle, was
-- told by its summary alone. Now what a check printed is carried WHOLE while it is short, and
-- beyond that as a window: the head, the lines before and after each line that names a failure
-- or carries `error`, and the end — and a line that says how many lines were left out and
-- where the whole of it is. Nothing is summed and nothing is judged here.
module ADW.Flow.Printed
  ( Window
  , wholeLimit
  , windowOf
  , headerOf
  , apartOf
  ) where

import Prelude

import Data.Array ((:), concatMap, cons, filter, length, mapMaybe, nub, sort, uncons, (!!), (..))
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String.Common (joinWith)

-- The most lines a prompt carries whole.
wholeLimit :: Int
wholeLimit = 400

headLines :: Int
headLines = 40

beforeLines :: Int
beforeLines = 30

afterLines :: Int
afterLines = 10

endLines :: Int
endLines = 40

-- A run of fewer lines than this, between two lines that are kept, is kept too: a cut of one or
-- two lines says less than the lines themselves.
joinedGap :: Int
joinedGap = 3

-- What a prompt carries of what a check printed: its lines (with a line `… n lines left out …`
-- where lines were), how many were kept and how many there are.
type Window =
  { lines :: Array String
  , kept :: Int
  , total :: Int
  , anchors :: Int -- the lines of the whole that are anchors
  , shown :: Int -- the anchors in the window
  }

-- The window of what a check printed. A line is an anchor when `isAnchor` says so (one that
-- names a failing test, or carries `error`). The window has an UPPER BOUND (SPEC-560, round 3):
-- every anchor keeps 41 lines, and anchors 41 lines apart or nearer would keep the whole log. The
-- anchors are taken in their order while the window stays within the bound; the others are left
-- out, and `headerOf` says how many (their names are all listed to the coach and the correction
-- apart: the failing tests each check names).
windowOf :: Array String -> (String -> Boolean) -> Window
windowOf ls isAnchor =
  if n <= wholeLimit then { lines: ls, kept: n, total: n, anchors: length all, shown: length all }
  else { lines: withGaps kept, kept: length kept, total: n, anchors: length all, shown: length shown }
  where
  n = length ls

  all = mapMaybe (\i -> if isAnchor (fromMaybe "" (ls !! i)) then Just i else Nothing) (0 .. (n - 1))

  around i = filter (\k -> k >= 0 && k < n) ((i - beforeLines) .. (i + afterLines))

  headOf = 0 .. (headLines - 1)

  endOf = (n - endLines) .. (n - 1)

  -- The lines kept once the small gaps are filled: here the count is the count of the lines.
  fill idx = case uncons idx of
    Nothing -> []
    Just { head: a, tail: rest } -> case uncons rest of
      Nothing -> [ a ]
      Just { head: b, tail: more }
        | b - a - 1 < joinedGap -> [ a ] <> filter (\k -> k > a && k < b) (a .. b) <> fill (cons b more)
        | otherwise -> cons a (fill (cons b more))

  -- The anchors taken, in their order, while the window stays within its bound.
  shown = go all []

  go rest acc = case uncons rest of
    Nothing -> acc
    Just { head: i, tail: more }
      | length (fill (nub (sort (headOf <> endOf <> concatMap around (acc <> [ i ]))))) <= wholeLimit -> go more (acc <> [ i ])
      | otherwise -> acc

  kept = fill (nub (sort (headOf <> endOf <> concatMap around shown)))

  withGaps idx = case uncons idx of
    Nothing -> []
    Just { head: a, tail: rest } -> case uncons rest of
      Nothing -> [ at a ]
      Just { head: b, tail: more } ->
        [ at a ]
          <> (if b - a > 1 then [ "… " <> show (b - a - 1) <> " lines left out here …" ] else [])
          <> withGaps (cons b more)

  at i = fromMaybe "" (ls !! i)

-- The line that introduces the window in a prompt: what is whole, and what is a window of what.
-- A window that leaves anchors out says how many (SPEC-560, round 3).
headerOf :: Window -> String -> String
headerOf w file
  | w.total <= wholeLimit = "What it printed (" <> show w.total <> " line(s), the whole of it):"
  | otherwise =
      "What it printed ("
        <> show w.kept
        <> " of "
        <> show w.total
        <> " lines: its head, "
        <> show beforeLines
        <> " lines before and "
        <> show afterLines
        <> " after each line that names a failure or carries `error`, and its end; "
        <> show (w.total - w.kept)
        <> " lines left out"
        <> hidden
        <> ". The whole of it is in "
        <> file
        <> "):"
  where
  hidden
    | w.shown >= w.anchors = ""
    | otherwise =
        "; " <> show (w.anchors - w.shown) <> " more of the " <> show w.anchors
          <> " lines that name a failure or carry `error` are not in the window (every failing test the check names is listed apart)"

-- The failing tests a check names, listed apart UNDER its window: the header promises them, and
-- until SPEC-560 (round 4) the coach alone was told. Nothing when the whole is carried (every
-- line is there) or when the check names none. Every reader of the window gets the same list.
apartOf :: Window -> Array String -> Array String
apartOf w names
  | w.total > wholeLimit && length names > 0 =
      [ "", "The failing tests this check names (" <> show (length names) <> "), every one of them: " <> joinWith "; " names ]
  | otherwise = []
