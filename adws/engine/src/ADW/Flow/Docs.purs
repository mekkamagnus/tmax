-- ADW.Flow.Docs — the documentation of what a run changed, after its acceptance
-- (RFC-056 §3: evidence and disposition; checkpoint 8). Pure.
--
-- One step after the others of a recipe (after the loop of a graded run):
--   1. an IMPACT is read: a job of a model that reads only says which documents the
--      change touches and whether it asks for an ADR. It is typed and read strictly.
--      Nothing touched and no ADR: the step is over, and says so (no impact).
--   2. a job of a model writes the documentation (the manuals, their indexes, the ADR
--      proposed). A job that writes stamps the documents it makes with the workspace.
--   3. the candidate that was VERIFIED is preserved: the tree is read again after the
--      documentation, and every path that differs from the verified tree must be a
--      document. One path of code: the step is blocked, and the verified tree is what
--      it was.
--   4. a check of the operator validates the documentation, with its own receipt.
--
-- What is stored, and what is computed:
--   agents/<workspace>/runs/<run>/docs.jsonl   append-only: one event a line, in order
--   the ledger of the run                        every reservation and settlement
--   where the step stands (the phase) is COMPUTED by folding the journal
module ADW.Flow.Docs
  ( Doc
  , Adr
  , Impact
  , Phase(..)
  , Event
  , Docs
  , blankEvent
  , emptyDocs
  , parseImpact
  , isDocPath
  , isAdrPath
  , isImpact
  , impactFormat
  , changedOffend
  , Change
  , changesOf
  , judge
  , phaseName
  , ruleSaid
  , encodeEvent
  , decodeEvent
  , step
  , foldEvents
  ) where

import Prelude

import Data.Argonaut.Core (Json, toArray)
import Data.Array (all, drop, elem, filter, foldl, length, mapMaybe, nub, uncons)
import Data.Either (Either(..), note)
import Data.Maybe (Maybe(..))
import Data.String (contains, drop, endsWith, indexOf, length, startsWith, take) as Str
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Foreign.Object (Object, lookup)

import ADW.Json (compact, decArrStr, decBool, decInt, decNum, decObj, decStr, enc, jArr, jBool, jInt, jNum, jStr, parse)

-- -- -- what the impact says

type Doc =
  { path :: String -- where the document is, in the repository
  , change :: String -- what has to change there
  }

type Adr =
  { proposed :: Boolean
  , title :: String
  , because :: String
  }

type Impact =
  { documents :: Array Doc
  , adr :: Adr
  , because :: String -- why: what of the change a reader meets, or why nothing is touched
  }

-- A path a documentation step may touch: in the repository, and of a type this runner
-- knows to be a document — Markdown, Texinfo, or a compiled manual — by its end.
-- `docs/Makefile` is not a document, whatever folder it is in.
isDocPath :: String -> Boolean
isDocPath path =
  path
    /= ""
    && not (Str.startsWith (Pattern "/") path)
    && not (Str.contains (Pattern "..") path)
    && not (Str.contains (Pattern "\\") path)
    && not (Str.contains (Pattern "\x0000") path)
    && ( Str.endsWith (Pattern ".md") path
          || Str.endsWith (Pattern ".texi") path
          || Str.endsWith (Pattern ".info") path
      )

-- An ADR of this repository, by its name: `docs/adrs/ADR-<number>-<name>.md`.
isAdrPath :: String -> Boolean
isAdrPath path =
  let
    rest = Str.drop (Str.length "docs/adrs/ADR-") path

    digits = leadingDigits rest
  in
    Str.startsWith (Pattern "docs/adrs/ADR-") path
      && Str.endsWith (Pattern ".md") path
      && Str.length digits > 0
      && Str.take 1 (Str.drop (Str.length digits) rest) == "-"

-- The digits a text begins with.
leadingDigits :: String -> String
leadingDigits = go <<< split (Pattern "")
  where
  go chars = case uncons chars of
    Just { head: c, tail: more }
      | elem c [ "0", "1", "2", "3", "4", "5", "6", "7", "8", "9" ] -> c <> go more
    _ -> ""

-- An impact that touches nothing and asks for no ADR.
isImpact :: Impact -> Boolean
isImpact im = length im.documents > 0 || im.adr.proposed

-- The first JSON object of a text (an answer may surround it with prose or a fence).
objectIn :: String -> Either String (Object Json)
objectIn text = case Str.indexOf (Pattern "{") text, lastBrace text of
  Just from, Just upto
    | upto > from -> parse (Str.take (upto - from + 1) (Str.drop from text)) >>= decObj "not a JSON object"
  _, _ -> Left "no JSON object in the answer"
  where
  -- The place of the last closing brace: each search goes on after the one before.
  lastBrace t = go Nothing 0 t
    where
    go found offset rest = case Str.indexOf (Pattern "}") rest of
      Nothing -> found
      Just at -> go (Just (offset + at)) (offset + at + 1) (Str.drop (at + 1) rest)

-- The impact read from the answer of a review, strictly. Each document is a path of a
-- document in the repository, named once, with what changes in it. An ADR is proposed
-- with a title and why, or not at all. The impact says why.
parseImpact :: String -> Either String Impact
parseImpact text = do
  o <- objectIn text
  im <-
    note "no `impact` in the answer" (lookup "impact" o)
      >>= \j -> parse (compact j) >>= decObj "`impact` is not an object"
  ds <- note "field `documents`: missing, or not an array" (lookup "documents" im >>= toArray) >>= traverse oneDoc
  a <-
    note "field `adr`: missing, or not an object" (lookup "adr" im)
      >>= \j -> parse (compact j) >>= decObj "`adr` is not an object"
  proposed <- decBool "proposed" a
  title <- decStr "title" a
  becauseAdr <- decStr "because" a
  because <- decStr "because" im
  _ <-
    if all (\d -> isDocPath d.path) ds then Right unit
    else Left ("a document is not a path of documentation in the repository: " <> joinWith ", " (map (_.path) (filter (\d -> not (isDocPath d.path)) ds)))
  _ <- if length (map (_.path) ds) == length (nub (map (_.path) ds)) then Right unit else Left "a document is named twice"
  _ <- if all (\d -> trim d.change /= "") ds then Right unit else Left "a document is named without what changes in it"
  _ <- if proposed && (trim title == "" || trim becauseAdr == "") then Left "an ADR is proposed without a title, or without why" else Right unit
  _ <-
    if trim because /= "" then Right unit
    else Left "the impact says nothing of why: what of the change a reader meets, or why nothing is touched"
  pure { documents: ds, adr: { proposed, title: trim title, because: trim becauseAdr }, because: trim because }
  where
  oneDoc j = do
    d <- parse (compact j) >>= decObj "a document"
    path <- decStr "path" d
    change <- decStr "change" d
    pure { path, change }

-- What a review is asked to give: the shape, so that nothing is guessed.
impactFormat :: String
impactFormat = joinWith "\n"
  [ "Your final answer is ONE JSON object, and nothing else:"
  , "{\"impact\":{\"documents\":[{\"path\":\"docs/<a document of this repository>\",\"change\":\"<what has to change there>\"}],"
      <> "\"adr\":{\"proposed\":<true or false>,\"title\":\"<the title of the ADR>\",\"because\":\"<why an ADR is asked>\"},\"because\":\"<what of the change a reader meets; or why nothing is touched>\"}}"
  , "`documents` names the manuals, their pages and the indexes that list them which this change makes wrong or incomplete, each once, by its path in the repository: say what has to change there."
  , "An ADR is proposed only for a decision of architecture the change makes that a later reader has to know: a title, and why."
  , "When nothing a user or a maintainer reads is touched, `documents` is empty, no ADR is proposed, and `because` says why."
  ]

-- The paths that changed and are not documents: one of them is enough to block.
changedOffend :: Array String -> Array String
changedOffend = filter (not <<< isDocPath)

-- One line of `git diff --name-status --no-renames`: a letter (`A` added, `M` modified,
-- `D` deleted) and the path. Without renames, a file moved from the code into `docs/` is
-- a deletion and an addition, never one change of a document.
type Change =
  { status :: String
  , path :: String
  }

changesOf :: Array String -> Array Change
changesOf = mapMaybe one
  where
  one line = case Str.indexOf (Pattern "\t") line of
    Just at
      | at > 0 -> Just { status: Str.take at line, path: Str.drop (at + 1) line }
    _ -> Nothing

-- What the documentation job was allowed to change, against what it did. A named
-- document may be added or modified. When an ADR was proposed, there has to be exactly
-- ONE new ADR, `docs/adrs/ADR-<number>-<name>.md`: none is missing, and a second one, or
-- any other file added under `docs/adrs/`, is overreach. Anything else is overreach too: a
-- path not named, a document deleted, code, a test, a configuration. A named document that
-- did not change is missing.
judge :: Array String -> Boolean -> Array Change -> { missing :: Array String, overreach :: Array String }
judge named adr changes =
  let
    added = filter (\c -> c.status == "A") changes

    newAdrs = filter (\c -> isAdrPath c.path) added

    allowed c = (elem c.path named && c.status /= "D") || (adr && c.status == "A" && isAdrPath c.path)

    changed = map (_.path) changes
  in
    { missing:
        filter (\x -> not (elem x changed)) named
          <> (if adr && length newAdrs == 0 then [ "a new ADR under docs/adrs/ (ADR-<number>-<name>.md)" ] else [])
    , overreach:
        map (_.path) (drop 1 newAdrs) -- a second new ADR
          <> map (_.path) (filter (\c -> not (allowed c)) changes)
    }

-- -- -- the journal

data Phase
  = ReadImpact -- the impact is read
  | Write -- the documentation is written
  | Check -- it is validated
  | Over String String -- none | verified | failed | blocked, and by which rule

derive instance eqPhase :: Eq Phase

phaseName :: Phase -> String
phaseName ReadImpact = "the impact of the change on the documentation"
phaseName Write = "the writing of the documentation"
phaseName Check = "the validation of the documentation"
phaseName (Over _ _) = "nothing: the documentation is over"

instance showPhase :: Show Phase where
  show ReadImpact = "ReadImpact"
  show Write = "Write"
  show Check = "Check"
  show (Over state rule) = "(Over " <> show state <> " " <> show rule <> ")"

type Event =
  { seq :: Int
  , at :: Number
  , kind :: String -- begin | impact | docs | checked | over
  , candidate :: String -- the tree before the documentation (impact), then the tree with it (docs)
  , documents :: Array String
  , adr :: Boolean
  , exitCode :: Int
  , state :: String
  , rule :: String
  , why :: String
  }

type Docs =
  { phase :: Phase
  , before :: String -- the verified candidate, as the tree was when the documentation began
  , after :: String -- the tree with its documentation
  , documents :: Array String
  , adr :: Boolean
  , seqOf :: Int
  }

emptyDocs :: Docs
emptyDocs = { phase: ReadImpact, before: "", after: "", documents: [], adr: false, seqOf: -1 }

blankEvent :: Event
blankEvent =
  { seq: 0
  , at: 0.0
  , kind: ""
  , candidate: ""
  , documents: []
  , adr: false
  , exitCode: 0
  , state: ""
  , rule: ""
  , why: ""
  }

ruleSaid :: String -> String
ruleSaid rule = case rule of
  "no-impact" -> "nothing a user or a maintainer reads is touched by the change"
  "candidate-changed" -> "the worktree changed under the documentation step: what was verified is not what is there"
  "docs-missing" -> "documents the impact named did not change"
  "verified" -> "the documentation was written, changed no code, and passed its validation"
  "impact-invalid" -> "the answer of the impact is not an impact that stands"
  "impact-failed" -> "the job that reads the impact did not end well"
  "docs-failed" -> "the job that writes the documentation did not end well"
  "docs-overreach" -> "the documentation job changed something that is not a document: the verified candidate is kept, and the step is blocked"
  "docs-check-failed" -> "the validation of the documentation failed"
  _ -> "a request of the documentation did not end well"

encodeEvent :: Event -> String
encodeEvent e = compact
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "seq", v: jInt e.seq }
      , { k: "at", v: jNum e.at }
      , { k: "kind", v: jStr e.kind }
      , { k: "candidate", v: jStr e.candidate }
      , { k: "documents", v: jArr (map jStr e.documents) }
      , { k: "adr", v: jBool e.adr }
      , { k: "exitCode", v: jInt e.exitCode }
      , { k: "state", v: jStr e.state }
      , { k: "rule", v: jStr e.rule }
      , { k: "why", v: jStr e.why }
      ]
  ) <> "\n"

decodeEvent :: String -> Either String Event
decodeEvent text = do
  o <- parse text >>= decObj "not an event of the documentation"
  v <- decInt "v" o
  _ <- if v == 1 then Right unit else Left ("an event of the documentation of version " <> show v <> ": this runner reads version 1")
  seq <- decInt "seq" o
  at <- decNum "at" o
  kind <- decStr "kind" o
  _ <-
    if elem kind [ "begin", "impact", "docs", "checked", "over" ] then Right unit
    else Left ("unknown kind `" <> kind <> "`")
  candidate <- decStr "candidate" o
  documents <- decArrStr "documents" o
  adr <- decBool "adr" o
  exitCode <- decInt "exitCode" o
  state <- decStr "state" o
  rule <- decStr "rule" o
  why <- decStr "why" o
  pure { seq, at, kind, candidate, documents, adr, exitCode, state, rule, why }

-- One event more. An event that the phase does not wait for refuses the journal.
step :: Docs -> Event -> Either String Docs
step d e = do
  _ <- if e.seq == d.seqOf + 1 then Right unit else Left ("event " <> show e.seq <> " does not follow " <> show d.seqOf)
  next (d { seqOf = e.seq })
  where
  unexpected got = Left ("event " <> show e.seq <> " (" <> e.kind <> ") where the step waited for " <> phaseName d.phase <> " (got " <> got <> ")")

  next d' = case d'.phase, e.kind of
    -- The tree as it stands when the step begins: written once, before anything is asked.
    ReadImpact, "begin" ->
      if d'.before /= "" then Left ("event " <> show e.seq <> ": the documentation began already")
      else if e.candidate == "" then Left ("event " <> show e.seq <> ": the beginning pins the tree")
      else Right d' { before = e.candidate }
    -- The impact is read from the tree the step began from, and the tree is the same
    -- after it: the reader changes nothing.
    ReadImpact, "impact" ->
      if d'.before == "" then Left ("event " <> show e.seq <> ": the impact came before the beginning: the tree was not written first")
      else if e.candidate == "" then Left ("event " <> show e.seq <> ": the impact pins the tree the documentation begins from")
      else if e.candidate /= d'.before then Left ("event " <> show e.seq <> ": the tree changed while the impact was read")
      else if length e.documents == 0 && not e.adr then Right d' { documents = e.documents, adr = e.adr, phase = Over "none" "no-impact" }
      else Right d' { documents = e.documents, adr = e.adr, phase = Write }
    Write, "docs" ->
      if e.candidate == "" then Left ("event " <> show e.seq <> ": the documentation pins the tree it wrote")
      else if e.candidate == d'.before then Right d' { after = e.candidate, phase = Over "blocked" "docs-missing" }
      else Right d' { after = e.candidate, phase = Check }
    Check, "checked" ->
      if e.exitCode == 0 then Right d' { phase = Over "verified" "verified" }
      else Right d' { phase = Over "failed" "docs-check-failed" }
    _, "over" ->
      if isOver d'.phase then Left ("event " <> show e.seq <> ": the documentation is over already")
      else if elem e.state [ "none", "verified", "failed", "blocked" ] && e.rule /= "" then Right d' { phase = Over e.state e.rule }
      else Left ("event " <> show e.seq <> ": an end names its state and its rule")
    _, k -> unexpected k

  isOver (Over _ _) = true
  isOver _ = false

foldEvents :: Array Event -> Either String Docs
foldEvents events = foldl (\acc x -> acc >>= \d -> step d x) (Right emptyDocs) events
