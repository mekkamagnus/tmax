-- Test.ADW.Printed — the window of what a check printed (#556), on outputs written here: the whole
-- of a short one, the head, the lines before and after each failure and the end of a long one, and
-- the count of what was left out. The commands, with the stand-in of a provider, are
-- test/unit/adw-flow.test.ts.
module Test.ADW.Printed (cases) where

import Prelude

import Data.Array (all, any, drop, elem, filter, length, take, (..))
import Data.String (contains) as Str
import Data.String.Pattern (Pattern(..))

import ADW.Flow.Printed (apartOf, headerOf, wholeLimit, windowOf)
import Test.Support (Case, describe, expectEq, expectTrue, it)

cases :: Array Case
cases = describe "what a prompt carries of what a check printed (#556)"
  [ it "nothing printed: nothing carried, and the line says so" do
      let w = windowOf [] (\_ -> false)
      expectEq "no line" { lines: [], kept: 0, total: 0, anchors: 0, shown: 0 } w
      expectEq "the line" "What it printed (0 line(s), the whole of it):" (headerOf w "<log>")
  , it "short: the whole of it, in its order, even when a line names a failure" do
      let
        ls = [ "bun test v1.4.5", "(fail) a row is red", " 1 fail" ]

        w = windowOf ls (\l -> l == "(fail) a row is red")
      expectEq "the lines" ls w.lines
      expectEq "all kept" 3 w.kept
      expectEq "the line" "What it printed (3 line(s), the whole of it):" (headerOf w "<log>")
  , it "at the limit the whole is carried; one line more makes a window of the head and the end" do
      let
        ls n = map (\i -> "L" <> show i) (1 .. n)

        atLimit = windowOf (ls wholeLimit) (\_ -> false)

        oneMore = windowOf (ls (wholeLimit + 1)) (\_ -> false)
      expectEq "at the limit" wholeLimit atLimit.kept
      expectEq "one line more: the head and the end" 80 oneMore.kept
      expectEq "the head, then the cut, then the end" [ "L40", "… 321 lines left out here …", "L362" ] (take 3 (drop 39 oneMore.lines))
      expectEq "its last line" [ "L401" ] (drop 80 oneMore.lines)
  , it "long: the head, 30 lines before and 10 after each line that is an anchor, and the end; the rest is left out, counted, and said" do
      let
        ls = map (\i -> "L" <> show i) (1 .. 1200)

        anchor l = elem l [ "L500", "L501", "L1100" ] || l == "L700"

        w = windowOf ls anchor
      expectEq "kept" 204 w.kept
      expectEq "left out" 996 (w.total - w.kept)
      expectEq "the head, then the first cut" [ "L40", "… 429 lines left out here …", "L470" ] (take 3 (drop 39 w.lines))
      expectEq "the last cut, then the end" [ "… 50 lines left out here …", "L1161" ] (take 2 (drop 167 w.lines))
      expectEq "its last line" [ "L1200" ] (drop 207 w.lines)
      expectTrue "each anchor, with its 30 lines before and its 10 after" (all (\l -> elem l w.lines) [ "L470", "L500", "L501", "L511", "L670", "L700", "L710", "L1070", "L1100", "L1110" ])
      expectTrue "none of what was left out" (not (any (\l -> elem l [ "L41", "L300", "L469", "L512", "L900", "L1069", "L1111", "L1160" ]) w.lines))
      expectEq "four cuts are said" 4 (length (filter (\l -> Str.contains (Pattern "lines left out") l) w.lines))
      expectEq "the line" "What it printed (204 of 1200 lines: its head, 30 lines before and 10 after each line that names a failure or carries `error`, and its end; 996 lines left out. The whole of it is in <log>):" (headerOf w "<log>")
  , it "many failures: the window has an UPPER BOUND (SPEC-560, round 3). 1,200 lines with a failure every 30: the anchors are taken in their order while the window stays within 400 lines, and the header says how many are not in it" do
      let
        ls = map (\i -> "L" <> show i) (1 .. 1200)

        every30 = map (\k -> "L" <> show (30 * k)) (1 .. 40)

        w = windowOf ls (\l -> elem l every30)
      expectEq "the anchors of the whole" 40 w.anchors
      -- the head (40), eleven anchors of 41 lines 30 apart (ten of them adding 30 lines each), the end (40)
      expectEq "the anchors in the window" 11 w.shown
      expectEq "kept: under the bound" 380 w.kept
      expectEq "left out" 820 (w.total - w.kept)
      expectEq "the last line kept, the cut, the end" [ "L340", "… 820 lines left out here …", "L1161" ] (take 3 (drop 339 w.lines))
      expectEq "its last line" [ "L1200" ] (drop 380 w.lines)
      expectTrue "the last anchor in the window is there with its lines" (all (\l -> elem l w.lines) [ "L300", "L330", "L340" ])
      expectTrue "the first anchor left out is not there" (not (any (\l -> elem l [ "L360", "L370", "L1200 is red" ]) w.lines))
      expectTrue "the header says how many are not in the window" (Str.contains (Pattern "(380 of 1200 lines:") (headerOf w "<log>"))
      expectTrue "the count of what is not in the window" (Str.contains (Pattern ("820 lines left out; 29 more of the 40 lines that name a failure or carry `error` are not in the window")) (headerOf w "<log>"))
  , it "a gap of one or two lines between two kept runs is not cut out: the lines say more than a cut" do
      let
        ls = map (\i -> "L" <> show i) (1 .. 500)

        -- L201 keeps 171..211 and L243 keeps 213..253: one line between them.
        w = windowOf ls (\l -> l == "L201" || l == "L243")
      expectTrue "the one line is kept" (all (\l -> elem l w.lines) [ "L211", "L212", "L213" ])
      expectEq "two cuts are said" 2 (length (filter (\l -> Str.contains (Pattern "lines left out") l) w.lines))
  , it "the failing tests are listed apart UNDER a window that leaves lines out (SPEC-560, round 4): every name, in their order; nothing when the whole is carried or when none is named" do
      let
        ls = map (\i -> "L" <> show i) (1 .. 1200)

        window = windowOf ls (\_ -> false)

        whole = windowOf [ "a", "b" ] (\_ -> false)

        names = [ "row 30 is red", "row 60 is red" ]
      expectEq "under a window that leaves lines out: a blank line, then every name" [ "", "The failing tests this check names (2), every one of them: row 30 is red; row 60 is red" ] (apartOf window names)
      expectEq "the whole is carried: its lines hold every name already" [] (apartOf whole names)
      expectEq "no failing test named" [] (apartOf window [])
  ]
