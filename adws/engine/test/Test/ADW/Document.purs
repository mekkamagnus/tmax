-- Test.ADW.Document — the mark of a workspace on a document, on texts written here
-- (RFC-056, checkpoint 4): the YAML at the head in every form it can take, an origin that
-- is never reassigned, lists that are only added to, and what is refused. The commands
-- (`ws stamp`, and a job that stamps what it made) are test/unit/adw-workspace.test.ts.
module Test.ADW.Document (cases) where

import Prelude

import Data.Array (all)
import Data.Either (Either(..))
import Data.String.Common (joinWith)

import ADW.Document (Stamped, documentsIn, stamp)
import Test.Support (Case, describe, expectEq, expectTrue, it)

-- What the stamp gives back as text; a refusal is said in its place.
textOf :: Either String Stamped -> String
textOf (Right s) = s.text
textOf (Left why) = "REFUSED: " <> why

changedOf :: Either String Stamped -> String
changedOf (Right s) = if s.changed then "changed" else "unchanged"
changedOf (Left why) = "REFUSED: " <> why

originOf :: Either String Stamped -> String
originOf (Right s) = if s.origin then "its own" else "another's"
originOf (Left why) = "REFUSED: " <> why

lines :: Array String -> String
lines = joinWith "\n"

cases :: Array Case
cases =
  describe "the document: the mark of the workspace"
    [ it "a document with no YAML at its head gets one, and nothing else of it changes" do
        let
          s = stamp "0f0e0d0c" [] (lines [ "# RFC-056", "", "The goal of it." ])
        expectEq "the text" (lines [ "---", "adw_id: 0f0e0d0c", "---", "# RFC-056", "", "The goal of it." ]) (textOf s)
        expectEq "changed" "changed" (changedOf s)
        expectEq "the origin" "its own" (originOf s)
    , it "the YAML that is there is kept line for line: number, title, any value, quoted or not" do
        let
          s = stamp "0f0e0d0c" [] (lines [ "---", "number: 56", "title: \"RFC-056: the PureScript runner\"", "estimate: 1.5", "owner: 'someone'", "---", "Body", "" ])
        expectEq "the text"
          (lines [ "---", "adw_id: 0f0e0d0c", "number: 56", "title: \"RFC-056: the PureScript runner\"", "estimate: 1.5", "owner: 'someone'", "---", "Body", "" ])
          (textOf s)
    , it "the parents of the workspace go among the related ones, under the origin" do
        let
          s = stamp "2a2a2a2a" [ "1b1b1b1b" ] (lines [ "# Spec", "Body" ])
        expectEq "the text" (lines [ "---", "adw_id: 2a2a2a2a", "related_adws:", "  - 1b1b1b1b", "---", "# Spec", "Body" ]) (textOf s)
    , it "to stamp again is to change nothing" do
        let
          once = stamp "0f0e0d0c" [ "1b1b1b1b" ] (lines [ "# Spec" ])

          twice = once >>= \s -> stamp "0f0e0d0c" [ "1b1b1b1b" ] s.text
        expectEq "the second time" "unchanged" (changedOf twice)
        expectEq "the same text" (textOf once) (textOf twice)
    , it "the origin of a document is never reassigned: another workspace goes among its related ones" do
        let
          s = stamp "2a2a2a2a" [ "3c3c3c3c" ] (lines [ "---", "adw_id: 1b1b1b1b", "title: T", "---", "Body" ])
        expectEq "the text" (lines [ "---", "adw_id: 1b1b1b1b", "related_adws:", "  - 2a2a2a2a", "title: T", "---", "Body" ]) (textOf s)
        expectEq "the origin" "another's" (originOf s)
        -- Quoted or numeric, the origin stays as it is written.
        expectEq "a quoted origin"
          (lines [ "---", "adw_id: \"1b1b1b1b\"", "related_adws: [2a2a2a2a]", "title: T", "---", "Body" ])
          (textOf (stamp "2a2a2a2a" [] (lines [ "---", "adw_id: \"1b1b1b1b\"", "related_adws: [2a2a2a2a]", "title: T", "---", "Body" ])))
        expectTrue "a numeric origin stays unquoted"
          ( case stamp "2a2a2a2a" [] (lines [ "---", "adw_id: 0123456789", "---", "B" ]) of
              Right st -> st.text == lines [ "---", "adw_id: 0123456789", "related_adws:", "  - 2a2a2a2a", "---", "B" ]
              Left _ -> false
          )
    , it "an id YAML could read as something else is written quoted; an origin with no value is refused" do
        expectEq "all digits"
          (lines [ "---", "adw_id: \"12345678\"", "---", "B" ])
          (textOf (stamp "12345678" [] (lines [ "B" ])))
        expectEq "scientific notation"
          (lines [ "---", "adw_id: \"1234e567\"", "related_adws:", "  - 01JZX8DRT2", "---", "B" ])
          (textOf (stamp "1234e567" [ "01JZX8DRT2" ] (lines [ "B" ])))
        -- An id that merely begins with a digit is not a number to YAML: it is written as it is.
        expectEq "an id that begins with a digit"
          (lines [ "---", "adw_id: 1a2b3c4d", "---", "B" ])
          (textOf (stamp "1a2b3c4d" [] (lines [ "B" ])))
        expectTrue "an empty origin" (refused (stamp "2a2a2a2a" [] (lines [ "---", "adw_id:", "title: T", "---", "B" ])))
        expectTrue "an origin of spaces only" (refused (stamp "2a2a2a2a" [] (lines [ "---", "adw_id:   ", "---", "B" ])))
    , it "a key said twice is refused: which one is meant is not for the stamp to choose" do
        expectTrue "the origin twice" (refused (stamp "2a2a2a2a" [] (lines [ "---", "adw_id: 1b1b1b1b", "adw_id: 3c3c3c3c", "---", "B" ])))
        expectTrue "the origin twice, alike" (refused (stamp "2a2a2a2a" [] (lines [ "---", "adw_id: 2a2a2a2a", "adw_id: 2a2a2a2a", "---", "B" ])))
        expectTrue "the related ones twice" (refused (stamp "2a2a2a2a" [ "1b1b1b1b" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [1b1b1b1b]", "related_adws: []", "---", "B" ])))
    , it "a related id that is not the id of a workspace is refused, in either form of the list" do
        expectTrue "on one line" (refused (stamp "2a2a2a2a" [ "1b1b1b1b" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [RFC-056]", "---", "B" ])))
        expectTrue "on one line, with nothing to add" (refused (stamp "2a2a2a2a" [] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [RFC-056]", "---", "B" ])))
        expectTrue "as items" (refused (stamp "2a2a2a2a" [ "1b1b1b1b" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws:", "  - not-an-id", "---", "B" ])))
        expectTrue "asked for" (refused (stamp "2a2a2a2a" [ "nope" ] (lines [ "B" ])))
    , it "the ends of the lines of a document are kept: one with CRLF keeps them" do
        let
          crlf xs = joinWith "\r\n" xs

          once = stamp "0f0e0d0c" [ "1b1b1b1b" ] (crlf [ "---", "number: 56", "---", "# RFC", "Body", "" ])
        expectEq "the text" (crlf [ "---", "adw_id: 0f0e0d0c", "related_adws:", "  - 1b1b1b1b", "number: 56", "---", "# RFC", "Body", "" ]) (textOf once)
        expectEq "and stamped again on its CRLF output: nothing" "unchanged" (changedOf (once >>= \s -> stamp "0f0e0d0c" [ "1b1b1b1b" ] s.text))
        expectEq "no YAML at the head, CRLF" (crlf [ "---", "adw_id: 0f0e0d0c", "---", "# Spec", "" ]) (textOf (stamp "0f0e0d0c" [] (crlf [ "# Spec", "" ])))
    , it "what the stamp writes registers again: a second stamp of its output changes nothing" do
        let
          inputs =
            [ lines [ "# Spec", "" ]
            , lines [ "---", "number: 56", "---", "B" ]
            , lines [ "---", "adw_id: 1b1b1b1b", "title: T", "---", "B" ]
            , lines [ "---", "adw_id: \"0123456789\"", "weight: 07", "---", "B" ]
            , lines [ "---", "adw_id: 2a2a2a2a", "related_adws: []", "---", "B" ]
            , lines [ "---", "adw_id: 2a2a2a2a", "related_adws:", "    - 1b1b1b1b", "---", "B" ]
            , lines [ "---", "adw_id: 2a2a2a2a", "related_adws: ['1b1b1b1b']", "---", "B" ]
            , joinWith "\r\n" [ "---", "title: T", "---", "B" ]
            ]

          again text = case stamp "1234e567" [ "01JZX8DRT2", "1b1b1b1b" ] text of
            Right s -> stamp "1234e567" [ "01JZX8DRT2", "1b1b1b1b" ] s.text
            Left why -> Left why

          allUnchanged = all (\t -> changedOf (again t) == "unchanged") inputs
        expectTrue "every output registers again" allUnchanged
    , it "related_adws in either form it is written: only what is missing is appended" do
        expectEq "a list on one line"
          (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [1b1b1b1b, '3c3c3c3c', 4d4d4d4d]", "---", "B" ])
          (textOf (stamp "2a2a2a2a" [ "4d4d4d4d", "1b1b1b1b" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [1b1b1b1b, '3c3c3c3c']", "---", "B" ])))
        expectEq "an empty list on one line"
          (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [4d4d4d4d]", "---", "B" ])
          (textOf (stamp "2a2a2a2a" [ "4d4d4d4d" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: []", "---", "B" ])))
        expectEq "items under the key, in their indentation"
          (lines [ "---", "adw_id: 2a2a2a2a", "related_adws:", "    - 1b1b1b1b", "    - 4d4d4d4d", "title: T", "---", "B" ])
          (textOf (stamp "2a2a2a2a" [ "4d4d4d4d" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws:", "    - 1b1b1b1b", "title: T", "---", "B" ])))
        expectEq "a key with no items yet"
          (lines [ "---", "adw_id: 2a2a2a2a", "related_adws:", "  - 4d4d4d4d", "title: T", "---", "B" ])
          (textOf (stamp "2a2a2a2a" [ "4d4d4d4d" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws:", "title: T", "---", "B" ])))
        expectEq "nothing wanted: the list is left as it is"
          (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [1b1b1b1b]", "---", "B" ])
          (textOf (stamp "2a2a2a2a" [] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [1b1b1b1b]", "---", "B" ])))
    , it "YAML that cannot be read is refused: nothing is stamped, the text is not touched" do
        expectTrue "opened and never closed" (refused (stamp "2a2a2a2a" [] (lines [ "---", "title: T", "Body" ])))
        expectTrue "a list on one line that is never closed" (refused (stamp "2a2a2a2a" [ "1b1b1b1b" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: [1b1b1b1b", "---" ])))
        expectTrue "not a list" (refused (stamp "2a2a2a2a" [ "1b1b1b1b" ] (lines [ "---", "adw_id: 2a2a2a2a", "related_adws: 1b1b1b1b", "---" ])))
        expectTrue "an origin that is not the id of a workspace" (refused (stamp "2a2a2a2a" [] (lines [ "---", "adw_id: not-an-id", "---" ])))
        expectTrue "a workspace that is not one" (refused (stamp "nope" [] "B"))
    , it "what a job of the workflow made: an RFC, an ADR, a spec, a BUG or a CHORE under docs/, and nothing else" do
        expectEq "kept, sorted, once"
          [ "docs/CHORE-3-x.md", "docs/adrs/ADR-0094-adw.md", "docs/bugs/BUG-20-worktree.md", "docs/rfcs/RFC-056-purescript-adw.md", "docs/specs/SPEC-452-the-chain.md" ]
          (documentsIn
              [ "docs/specs/SPEC-452-the-chain.md", "docs/notes.md", "README.md", "docs/specs/draft.md", "docs/rfcs/RFC-056-purescript-adw.md", "docs/adrs/ADR-0094-adw.md"
              , "docs/bugs/BUG-20-worktree.md", "docs/CHORE-3-x.md", "docs/specs/SPEC-452-the-chain.md", "../docs/specs/SPEC-1-x.md", "docs/specs/spec.json"
              ]
          )
    ]
  where
  refused (Left _) = true
  refused (Right _) = false
