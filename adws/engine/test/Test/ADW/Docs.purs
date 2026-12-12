-- Test.ADW.Docs — the rules of the documentation step (RFC-056; checkpoint 8), on answers
-- and journals written here: what an impact must be to stand, what may change, and what
-- each event of the journal makes of the next. The commands, with the stand-in of a
-- provider, are test/unit/adw-flow.test.ts.
module Test.ADW.Docs (cases) where

import Prelude

import Data.Array (length)
import Data.Either (Either(..))
import Effect (Effect)
import Effect.Exception (throwException, error)
import Data.String (contains) as Str
import Data.String.Common (joinWith)
import Data.String.Pattern (Pattern(..))

import ADW.Flow.Docs (Event, Phase(..), blankEvent, changedOffend, changesOf, emptyDocs, foldEvents, isAdrPath, isDocPath, isImpact, judge, parseImpact)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- An impact as a review may write it.
impactText :: Array String -> Boolean -> String
impactText paths adr =
  "{\"impact\":{\"documents\":["
    <> joinWith "," (map (\p -> "{\"path\":\"" <> p <> "\",\"change\":\"what changes\"}") paths)
    <> "],\"adr\":{\"proposed\":" <> (if adr then "true" else "false") <> ",\"title\":\"" <> (if adr then "a title" else "")
    <> "\",\"because\":\"" <> (if adr then "why" else "") <> "\"},\"because\":\"" <> (if length paths == 0 then "nothing a reader meets" else "the manual is wrong") <> "\"}}"

refused :: forall a. Either String a -> String -> Boolean
refused (Left why) part = Str.contains (Pattern part) why
refused (Right _) _ = false

at :: Int -> String -> (Event -> Event) -> Event
at n kind fill = (fill blankEvent) { seq = n, kind = kind }

phaseOf :: Array Event -> Effect Phase
phaseOf events = case foldEvents events of
  Right d -> pure d.phase
  Left why -> throwException (error ("the journal cannot stand: " <> why))

cases :: Array Case
cases =
  describe "the documentation step: an impact that stands"
    [ it "a document is a path of the repository that is a document: docs/, Markdown, Texinfo, a manual; never outside it, never `..`" do
        expectTrue "docs/" (isDocPath "docs/manual/count.md")
        expectTrue "a manual" (isDocPath "docs/tmax.texi" && isDocPath "docs/tmax.info")
        expectTrue "Markdown at the root" (isDocPath "README.md")
        expectTrue "not code" (not (isDocPath "src/count.ts"))
        expectTrue "not a build file in docs, not a picture" (not (isDocPath "docs/Makefile") && not (isDocPath "docs/image.png"))
        expectTrue "an ADR by its name, and nothing else" (isAdrPath "docs/adrs/ADR-0001-count.md" && not (isAdrPath "docs/adrs/notes.md") && not (isAdrPath "docs/adrs/ADR-x.md"))
        expectTrue "not outside" (not (isDocPath "../other/README.md") && not (isDocPath "/etc/passwd"))
        expectTrue "not empty" (not (isDocPath ""))
    , it "read strictly: documents named once with what changes, an ADR with a title and why or none, and the why of it all" do
        expectTrue "an impact that stands" (not (refused (parseImpact (impactText [ "docs/a.md" ] true)) ""))
        expectTrue "a path that is not a document" (refused (parseImpact (impactText [ "src/a.ts" ] false)) "not a path of documentation")
        expectTrue "not JSON" (refused (parseImpact "nothing is touched") "no JSON object")
        expectTrue "no why"
          (refused (parseImpact "{\"impact\":{\"documents\":[],\"adr\":{\"proposed\":false,\"title\":\"\",\"because\":\"\"},\"because\":\" \"}}") "says nothing of why")
        expectTrue "an ADR without a title"
          (refused (parseImpact "{\"impact\":{\"documents\":[],\"adr\":{\"proposed\":true,\"title\":\" \",\"because\":\"why\"},\"because\":\"x\"}}") "without a title")
        case parseImpact (impactText [ "docs/a.md", "docs/a.md" ] false) of
          Left why -> expectTrue "a document twice" (Str.contains (Pattern "named twice") why)
          Right im -> do
            expectTrue "it is an impact" (isImpact im)
            expectTrue "one document, an ADR not proposed: an impact all the same" (isImpact (im { documents = [], adr = im.adr { proposed = true } }))
    , it "only documents may differ from the verified candidate: one path of code is enough" do
        expectEq "documents only" [] (changedOffend [ "docs/a.md", "README.md", "docs/tmax.texi" ])
        expectEq "code" [ "count.c" ] (changedOffend [ "docs/a.md", "count.c" ])
    , it "what the writing job was allowed to change: the documents named (added or modified, never deleted) and, when one was proposed, a new ADR; each named one must change" do
        expectEq "a line of the diff: a letter and a path"
          [ { status: "A", path: "docs/a.md" }, { status: "D", path: "count.c" } ]
          (changesOf [ "A\tdocs/a.md", "D\tcount.c", "", "not a line" ])
        expectEq "nothing named, nothing changed: nothing missing, nothing overreach" ({ missing: [], overreach: [] }) (judge [] false [])
        expectEq "a named document modified, a new ADR with one proposed" ({ missing: [], overreach: [] })
          (judge [ "docs/a.md" ] true [ { status: "M", path: "docs/a.md" }, { status: "A", path: "docs/adrs/ADR-0001-x.md" } ])
        expectEq "a named document that did not change is missing; so is one when nothing changed at all"
          ({ missing: [ "docs/a.md", "docs/b.md" ], overreach: [] })
          (judge [ "docs/a.md", "docs/b.md" ] false [])
        expectEq "an ADR with none proposed, a document not named, a named document deleted, code moved into docs as a rename"
          ({ missing: [], overreach: [ "docs/adrs/ADR-0001-x.md", "docs/other.md", "docs/a.md", "count.c", "docs/count.c" ] })
          ( judge [ "docs/a.md" ] false
              [ { status: "A", path: "docs/adrs/ADR-0001-x.md" }, { status: "M", path: "docs/a.md" }, { status: "M", path: "docs/other.md" }
              , { status: "D", path: "docs/a.md" }, { status: "D", path: "count.c" }, { status: "A", path: "docs/count.c" }
              ]
          )
        expectEq "an ADR proposed and none written: the ADR is missing; a second new ADR, or another file under docs/adrs/: overreach"
          ({ missing: [ "a new ADR under docs/adrs/ (ADR-<number>-<name>.md)" ], overreach: [ "docs/adrs/notes.md" ] })
          (judge [ "docs/a.md" ] true [ { status: "M", path: "docs/a.md" }, { status: "A", path: "docs/adrs/notes.md" } ])
        expectEq "two new ADRs with one proposed" ({ missing: [], overreach: [ "docs/adrs/ADR-0002-b.md" ] })
          (judge [] true [ { status: "A", path: "docs/adrs/ADR-0001-a.md" }, { status: "A", path: "docs/adrs/ADR-0002-b.md" } ])
        expectEq "a build file in docs is not a document" ({ missing: [], overreach: [ "docs/Makefile" ] })
          (judge [] false [ { status: "M", path: "docs/Makefile" } ])
        expectEq "a new page under docs/ that is named: an addition is a change" ({ missing: [], overreach: [] })
          (judge [ "docs/new.md" ] false [ { status: "A", path: "docs/new.md" } ])
    ]
  <> describe "the documentation step: the journal"
    [ it "nothing begun: the impact is read" do
        expectEq "empty" ReadImpact emptyDocs.phase
    , it "the tree is written once when the step begins, and the impact is read from that same tree" do
        expectTrue "an impact before the beginning" (refused (foldEvents [ at 0 "impact" (_ { candidate = "aaaa" }) ]) "before the beginning")
        expectTrue "the tree changed while the impact was read"
          (refused (foldEvents [ at 0 "begin" (_ { candidate = "aaaa" }), at 1 "impact" (_ { candidate = "bbbb" }) ]) "changed while the impact was read")
        expectTrue "the beginning twice" (refused (foldEvents [ at 0 "begin" (_ { candidate = "aaaa" }), at 1 "begin" (_ { candidate = "aaaa" }) ]) "began already")
    , it "an impact that touches nothing is the end: no impact; an impact is written, then validated, then verified" do
        p <- phaseOf [ at 0 "begin" (_ { candidate = "aaaa" }), at 1 "impact" (_ { candidate = "aaaa" }) ]
        expectEq "no impact" (Over "none" "no-impact") p
        done <- phaseOf [ at 0 "begin" (_ { candidate = "aaaa" }), at 1 "impact" (_ { candidate = "aaaa", documents = [ "docs/a.md" ] }), at 2 "docs" (_ { candidate = "bbbb" }), at 3 "checked" identity ]
        expectEq "verified" (Over "verified" "verified") done
    , it "a documentation job that changed nothing, a validation that failed, what the driver found" do
        let
          begun = at 0 "begin" (_ { candidate = "aaaa" })

          hit = at 1 "impact" (_ { candidate = "aaaa", documents = [ "docs/a.md" ] })
        p <- phaseOf [ begun, hit, at 2 "docs" (_ { candidate = "aaaa" }) ]
        expectEq "nothing changed: documents missing" (Over "blocked" "docs-missing") p
        f <- phaseOf [ begun, hit, at 2 "docs" (_ { candidate = "bbbb" }), at 3 "checked" (_ { exitCode = 1 }) ]
        expectEq "failed" (Over "failed" "docs-check-failed") f
        o <- phaseOf [ begun, hit, at 2 "over" (_ { state = "blocked", rule = "docs-overreach", why = "count.c" }) ]
        expectEq "overreach" (Over "blocked" "docs-overreach") o
    , it "an event the phase does not wait for refuses the journal" do
        expectTrue "a documentation before an impact" (refused (foldEvents [ at 0 "begin" (_ { candidate = "aaaa" }), at 1 "docs" (_ { candidate = "bbbb" }) ]) "waited for the impact")
        expectTrue "a number skipped" (refused (foldEvents [ at 1 "begin" (_ { candidate = "aaaa" }) ]) "does not follow")
    ]
