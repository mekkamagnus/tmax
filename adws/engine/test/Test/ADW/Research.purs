-- Test.ADW.Research — the structured part of the answer of the research (#561, #563), on answers
-- written here: what stands, what is refused and why, what the step that writes is told of it, and
-- the report of a blocker. The commands, with the stand-in of a provider, are
-- test/unit/adw-flow.test.ts.
module Test.ADW.Research (cases) where

import Prelude

import Data.Array (head, length)
import Data.Either (Either(..))
import Effect (Effect)
import Effect.Exception (throwException, error)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (contains) as Str
import Data.String.Common (joinWith)
import Data.String.Pattern (Pattern(..))

import ADW.Flow.Research (Research, firstPiece, oversized, parseResearch, toMeasure)
import ADW.Flow.Research (blockerText, researchText) as R
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- A fact as a research may write it: measured, with what the measure gave.
measured :: String
measured =
  "{\"named\":\"project-search takes two arguments\",\"how\":\"read src/editor/api/project-ops.ts:86\",\"measured\":true,\"found\":\"line 86: requires exactly 2 arguments\"}"

-- A fact named and not measured, with how to measure it.
notMeasured :: String
notMeasured = "{\"named\":\"the real client sends one key and waits\",\"how\":\"read src/client/input.ts:40\",\"measured\":false,\"found\":\"\"}"

-- A size under the bound: one piece, none named.
small :: String
small = "{\"files\":2,\"lines\":80,\"pieces\":[]}"

-- A size over the bound, with the pieces given.
big :: String -> String
big pieces = "{\"files\":14,\"lines\":900,\"pieces\":" <> pieces <> "}"

piece :: String -> Array String -> String
piece name files = "{\"name\":\"" <> name <> "\",\"files\":[" <> joinWith "," (map (\f -> "\"" <> f <> "\"") files) <> "]}"

blocker :: String
blocker =
  "{\"what\":\"project-search-cmd gives three arguments to project-search\",\"where\":\"src/tlisp/core/commands/project.tlisp:68\",\"issue\":\"SPC p s fails after its prompt: the command gives a third argument the primitive refuses.\"}"

-- An answer of the research: prose, then the object in a fence, as a model writes it.
answer :: String -> String -> String -> String
answer facts size blockers =
  "## What is there\n\n`read-string` writes the prompt to the status line (src/editor/tlisp-api.ts:4120).\n\n"
    <> "```json\n{\"research\":{\"facts\":"
    <> facts
    <> ",\"size\":"
    <> size
    <> ",\"blockers\":"
    <> blockers
    <> "}}\n```\n"

-- The object of `answer` (a fact measured, a fact not measured, the small size, one blocker), as a model prints it
-- with indentation: a brace by fact and by blocker, a line by field. Made from the same literals.
prettyObject :: String
prettyObject =
  "{\n  \"research\": {\n    \"facts\": [\n      {\n        \"named\": \"project-search takes two arguments\",\n        \"how\": \"read src/editor/api/project-ops.ts:86\",\n        \"measured\": true,\n        \"found\": \"line 86: requires exactly 2 arguments\"\n      },\n      {\n        \"named\": \"the real client sends one key and waits\",\n        \"how\": \"read src/client/input.ts:40\",\n        \"measured\": false,\n        \"found\": \"\"\n      }\n    ],\n    \"size\": {\n      \"files\": 2,\n      \"lines\": 80,\n      \"pieces\": []\n    },\n    \"blockers\": [\n      {\n        \"what\": \"project-search-cmd gives three arguments to project-search\",\n        \"where\": \"src/tlisp/core/commands/project.tlisp:68\",\n        \"issue\": \"SPC p s fails after its prompt: the command gives a third argument the primitive refuses.\"\n      }\n    ]\n  }\n}"

-- Whether an answer is refused, saying a part of why.
refused :: String -> String -> Boolean
refused text part = case parseResearch text of
  Left why -> Str.contains (Pattern part) why
  Right _ -> false

-- An answer that stands, or the test fails.
parsed :: String -> Effect Research
parsed text = case parseResearch text of
  Right r -> pure r
  Left why -> throwException (error ("the answer was refused: " <> why))

cases :: Array Case
cases = describe "the structured part of the research (#561, #563)"
  [ it "an answer that ends with the object, after prose, is read: its facts, its size and its blockers" do
      r <- parsed (answer ("[" <> measured <> "," <> notMeasured <> "]") small ("[" <> blocker <> "]"))
      expectEq "two facts" 2 (length r.facts)
      expectEq "the one not measured" [ "the real client sends one key and waits" ] (map (_.named) (toMeasure r))
      expectEq "with how to measure it" [ "read src/client/input.ts:40" ] (map (_.how) (toMeasure r))
      expectEq "not over the bound" false (oversized r)
      expectEq "the size" { files: 2, lines: 80, pieces: [] } r.size
      expectEq "a blocker, with where and its issue"
        { what: "project-search-cmd gives three arguments to project-search"
        , at: "src/tlisp/core/commands/project.tlisp:68"
        , issue: "SPC p s fails after its prompt: the command gives a third argument the primitive refuses."
        }
        (fromMaybe { what: "", at: "", issue: "" } (head r.blockers))
  , it "refused, saying why: no object at the end; no `research` in it; a fact measured that says nothing it found; a fact not measured that says not how; a negative size; a piece over the bound with no piece; a blocker without its issue; a piece without a file" do
      expectTrue "prose only" (refused "Only prose, and no object." "no line of it begins")
      -- an object with no fence around it is read as one in a fence
      _ <- parsed ("## What is there\n\n" <> "{\"research\":{\"facts\":[],\"size\":" <> small <> ",\"blockers\":[]}}" <> "\n")
      expectTrue "an object of another kind" (refused "{\"verdict\":{\"score\":9}}\n" "no `research`")
      expectTrue "a field missing" (refused ("{\"research\":{\"size\":" <> small <> ",\"blockers\":[]}}\n") "`facts`")
      expectTrue "measured, nothing found" (refused (answer ("[" <> measured <> "," <> "{\"named\":\"x\",\"how\":\"\",\"measured\":true,\"found\":\" \"}" <> "]") small "[]") "is measured and says nothing")
      expectTrue "not measured, no how" (refused (answer ("[" <> "{\"named\":\"x\",\"how\":\" \",\"measured\":false,\"found\":\"\"}" <> "]") small "[]") "says not how to measure it")
      expectTrue "a negative size" (refused (answer "[]" "{\"files\":-1,\"lines\":80,\"pieces\":[]}" "[]") "is negative")
      expectTrue "over the bound, no piece" (refused (answer "[]" (big "[]") "[]") "gives no piece")
      expectTrue "a blocker without its issue" (refused (answer "[]" small ("[" <> "{\"what\":\"a defect\",\"where\":\"a:1\",\"issue\":\"\"}" <> "]")) "`issue` is empty")
      expectTrue "a piece without a file" (refused (answer "[]" (big ("[" <> piece "the primitive" [] <> "]")) "[]") "names no file")
      -- at the bound exactly, one piece is enough
      expectTrue "at the bound of files" (refused (answer "[]" "{\"files\":6,\"lines\":10,\"pieces\":[]}" "[]") "gives no piece")
      _ <- parsed (answer "[]" "{\"files\":5,\"lines\":200,\"pieces\":[]}" "[]")
      pure unit
  , it "a piece over the bound is split: the run does the first, and the first alone is named as its piece" do
      r <- parsed (answer "[]" (big ("[" <> piece "the primitive" [ "src/editor/api/x.ts" ] <> "," <> piece "the callers" [ "a.tlisp", "b.tlisp" ] <> "]")) "[]")
      expectEq "over the bound" true (oversized r)
      expectEq "two pieces" 2 (length r.size.pieces)
      expectEq "the first" (Just "the primitive") (map (_.name) (firstPiece r))
      -- over the bound by its lines alone
      byLines <- parsed (answer "[]" ("{\"files\":1,\"lines\":201,\"pieces\":[" <> piece "one" [ "a" ] <> "]}") "[]")
      expectEq "over by the lines" true (oversized byLines)
  , it "what the step that writes is told: each fact not measured with how to measure it; the size; the piece this run does, its files, and the others as out of this run" do
      r <- parsed (answer ("[" <> measured <> "," <> notMeasured <> "]") small ("[" <> blocker <> "]"))
      let
        text = R.researchText r
      expectTrue "the facts to measure, by heading" (Str.contains (Pattern "## Things to measure before you fix") text)
      expectTrue "the fact not measured, with its how" (Str.contains (Pattern "- the real client sends one key and waits. To measure it: read src/client/input.ts:40") text)
      expectTrue "the fact measured is not carried as one to measure" (not (Str.contains (Pattern "project-search takes two arguments") text))
      expectTrue "the size, by heading" (Str.contains (Pattern "## The size of the piece") text)
      expectTrue "one piece under the bound" (Str.contains (Pattern "sized this change at 2 file(s) and 80 line(s): one piece") text)
      split <- parsed (answer "[]" (big ("[" <> piece "the primitive" [ "src/editor/api/x.ts" ] <> "," <> piece "the callers" [ "a.tlisp", "b.tlisp" ] <> "]")) "[]")
      let
        told = R.researchText split
      expectTrue "the piece this run does" (Str.contains (Pattern "THIS RUN DOES PIECE 1 OF 2: `the primitive`, and its files alone:") told)
      expectTrue "its file" (Str.contains (Pattern "- `src/editor/api/x.ts`") told)
      expectTrue "the others as out of it" (Str.contains (Pattern "Out of this run, for runs of their own: `the callers` (a.tlisp, b.tlisp)") told)
      -- nothing measured, everything to measure: said so
      none <- parsed (answer "[]" small "[]")
      expectTrue "every fact measured" (Str.contains (Pattern "The research measured every fact it named.") (R.researchText none))
  , it "the report of a blocker: what, where, and the text of the issue to file" do
      r <- parsed (answer "[]" small ("[" <> blocker <> "]"))
      let
        text = R.blockerText { workspace: "d60f71f3", run: "b30cd8e3", worktree: "/src.adw-b30cd8e3", base: "8207b55a6d5ea76c641215f03b57b27a5fd4869e" } r
      expectTrue "the run" (Str.contains (Pattern "run b30cd8e3 of the workspace d60f71f3 stopped before anything was written") text)
      expectTrue "the checkout and its commit" (Str.contains (Pattern "`/src.adw-b30cd8e3` (from the commit 8207b55a6d5e)") text)
      expectTrue "what" (Str.contains (Pattern "## project-search-cmd gives three arguments to project-search") text)
      expectTrue "where" (Str.contains (Pattern "- Where: `src/tlisp/core/commands/project.tlisp:68`") text)
      expectTrue "the issue" (Str.contains (Pattern "- The issue to file:\n\nSPC p s fails after its prompt: the command gives a third argument the primitive refuses.") text)
  , it "an object printed on SEVERAL LINES is read as the one on a line (SPEC-560, round 1, F-3): by its balance, from the brace that opens the object which closes the last of the answer; in a fence and without one" do
      let
        oneLine = answer ("[" <> measured <> "," <> notMeasured <> "]") small ("[" <> blocker <> "]")

        -- The same object as a model prints it with indentation: a brace by fact and by blocker, a line by field.
        several = "## What is there\n\nThe change stands on two facts.\n\n```json\n" <> prettyObject <> "\n```\n"

        bare = "## What is there\n\n" <> prettyObject <> "\n"
      fromSeveral <- parsed several
      fromOneLine <- parsed oneLine
      expectEq "the same research as on one line" fromOneLine fromSeveral
      _ <- parsed bare
      -- A brace inside a value is no brace of the object: the object is the one that closes the last of the answer.
      braced <- parsed (answer ("[" <> "{\"named\":\"a call\",\"how\":\"read it\",\"measured\":true,\"found\":\"the call is {x} on line 4, and } again\"}" <> "]") small ("[" <> blocker <> "]"))
      expectEq "the fact with braces in its value" [ "a call" ] (map (_.named) braced.facts)
  , it "nothing follows the object but a closing fence: prose after the object, and prose after its closing fence, refuse the answer (SPEC-560, round 1)" do
      expectTrue "prose after the closing fence" (refused (answer "[]" small "[]" <> "So that is the plan.\n") "does not end with a JSON object")
      expectTrue "prose after the object, without a fence" (refused ("## What is there\n\n" <> "{\"research\":{\"facts\":[],\"size\":" <> small <> ",\"blockers\":[]}}\n" <> "So that is the plan.\n") "does not end with a JSON object")
      expectTrue "a closing fence alone stands" (not (refused (answer "[]" small "[]") "does not end with a JSON object"))
  ]
