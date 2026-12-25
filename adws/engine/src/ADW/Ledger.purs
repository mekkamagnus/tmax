-- ADW.Ledger — the durable, committed record of the opt-in PureScript ADW runs, in the
-- convention of agents/ledger/ (RFC-036; RFC-056, checkpoint 5).
--
-- Append-only JSONL, one event a line, in the kinds of the convention, with what an ADW
-- run knows added under `adw`:
--   agents/ledger/adw-<workspace>-<run>.jsonl   one file by RUN: what happened in it
--   agents/ledger/adw-<workspace>.jsonl         what is the workspace's own: its links
-- One file by run, because a reader of the convention takes the first `run-start` and
-- the first `run-end` of a file as the run it reports.
--
--   task-opened  -> run-start        the run, by its ids
--   reserved     -> unit-start       the stage and the attempt, who was asked, and by which route
--   settled      -> telemetry        what was used, as it was reported; what nobody reported is null
--   reported     -> telemetry        a usage given by hand
--   held, denied -> escalation       the task controls stopped something, and by which rule
--   run-ended    -> run-end          the totals of the run, as its own ledger holds them
--   (by hand)    -> commit-link      a commit of the repository, checked to be there
--   (by hand)    -> workspace-links  the links of the workspace, when they change
--
-- A record is written when its transition happens (by the task commands, in a run), and
-- `ledger sync` writes what a missed transition left out. A record of a run is keyed by
-- the number of the record of the run's own ledger it mirrors; to write it again is to
-- find it there, so a repeated sync, or a resume, duplicates nothing.
--
-- Nothing here is estimated and nothing is invented. A number nobody reported is null.
-- No landing is written (a landing carries pasted test output, which this runner does
-- not have). A run is accepted only by an outcome recorded as used, never by an exit
-- code. No free text is copied: not a description, not the sentence of a route, not the
-- reason of a hold, not the subject of a commit. What is written is ids, counts, names
-- from allow-lists, issue numbers and repository-relative paths of documents: no prompt,
-- no answer, no command output, no path of a machine, no credential. Past lines are never
-- changed, and one writer at a time holds the lock of a workspace's ledgers.
module ADW.Ledger
  ( Entry
  , LedgerRecord
  , Links
  , appendIn
  , endedRecord
  , eventsFor
  , isLedgerFile
  , linkEntry
  , linksEntry
  , linksKey
  , linksOf
  , readRecords
  , recordsOf
  , runFileOf
  , syncRun
  , withLock
  , takeLock
  , releaseLock
  , workspaceFileOf
  ) where

import Prelude

import Data.Argonaut.Core (Json, toArray)
import Data.Array (all, catMaybes, concat, elem, filter, foldl, length, notElem, reverse, uncons)
import Data.Bifunctor (lmap)
import Data.Char (toCharCode)
import Data.Either (Either(..), either, note)
import Data.Foldable (sum)
import Data.Int (fromString, toNumber)
import Data.Maybe (Maybe(..))
import Data.String (drop, length, singleton, take, takeWhile) as Str
import Data.String.CodeUnits (toCharArray)
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (sequence, traverse)
import Effect (Effect)
import Foreign.Object (lookup)

import ADW.Host (appendLine, createExclusive, listDir, nowMs, pathExists, pidAlive, readText, removeFile, sleepMs, thisPid)
import ADW.Json (compact, decArrStr, decInt, decNum, decObj, decStr, enc, jArr, jBool, jInt, jNull, jNum, jStr, parse)
import ADW.Route (utcStamp)
import ADW.Task.Ledger (Line, blank, unknownCredits, unknownTokens)
import ADW.Task.Run (ctxOf, readLedgerLines)
import ADW.Workspace (Relationships, Run, Workspace, attemptName, isHexOf, isLegacyId, newIdLength, readRelationships, readWorkspace, resolveRun, runsOf)

-- -- -- what a record is

-- One line of a file: its key (what makes writing it again a no-op) and the line itself.
type Entry =
  { key :: String
  , line :: String
  }

-- A record read back, with what a search looks at.
type LedgerRecord =
  { key :: String
  , event :: String
  , workspace :: String
  , run :: String
  , result :: String
  , issues :: Array String
  , documents :: Array String
  , sha :: String
  , line :: String
  }

-- The links of a workspace, as the records take them: ids that are ids (its parents,
-- its children, the workspaces related to it), issue numbers that are numbers, and the
-- paths of its documents in the repository. A parent finds the workspaces it drives here
-- after their own folders are gone.
type Links =
  { parents :: Array String
  , children :: Array String
  , related :: Array String
  , issues :: Array String
  , documents :: Array { path :: String, origin :: Boolean }
  }

linksOf :: Workspace -> Relationships -> Links
linksOf w r =
  { parents: filter isWorkspaceId r.parents
  , children: filter isWorkspaceId r.children
  , related: filter isWorkspaceId r.related
  , issues: filter isIssueNumber w.issues
  , documents: map (\a -> { path: a.path, origin: a.origin }) r.artifacts
  }

-- -- -- allow-lists: what is copied into a record, and what is not

isWorkspaceId :: String -> Boolean
isWorkspaceId id = isHexOf newIdLength id || isLegacyId id

digits :: Array String
digits = [ "0", "1", "2", "3", "4", "5", "6", "7", "8", "9" ]

-- An issue number: digits, with or without a leading `#`. Anything else is not copied.
isIssueNumber :: String -> Boolean
isIssueNumber text =
  let
    body = if Str.take 1 text == "#" then Str.drop 1 text else text
  in
    Str.length body > 0 && all (\c -> elem c digits) (split (Pattern "") body)

-- A name as the records take it (a stage, a rule, a role): lowercase letters, digits and
-- dashes, one to forty-eight of them. Anything else is `unclassified`.
ruleName :: String -> String
ruleName text =
  if Str.length text >= 1 && Str.length text <= 48 && all (\c -> elem c allowed) (split (Pattern "") text) then text
  else if text == "" then ""
  else "unclassified"
  where
  allowed = split (Pattern "") "abcdefghijklmnopqrstuvwxyz0123456789-"

-- Why a job went where it went, as the records take it: the route and its outcome by
-- name. The sentence the route gave (with a model, percentages and moments) is not copied.
routeOf :: Line -> Array { k :: String, v :: Json }
routeOf l
  | Str.take 18 l.note == "route codex-first:" =
      [ { k: "route", v: jStr "codex-first" }
      , { k: "route-outcome", v: jStr (if Str.take 34 l.note == "route codex-first: Codex is passed" then "glm" else "codex") }
      ]
  | Str.take 14 l.note == "route glm-auto" =
      [ { k: "route", v: jStr "glm-auto" }, { k: "route-outcome", v: jStr "glm" } ]
  | otherwise = []

-- The fingerprint of a text: a number that changes with any change of the text.
fingerprint :: String -> String
fingerprint text = show (foldl step 5381 (map toCharCode (toCharArray text)))
  where
  step h c = h * 131 + c

-- -- -- the records of a run, from its ledger

-- What every record carries: its key, where it belongs, and the links of its workspace.
adwOf :: String -> String -> String -> Links -> Array { k :: String, v :: Json } -> Json
adwOf key workspace run links more = enc
  ( [ { k: "key", v: jStr key }, { k: "workspace", v: jStr workspace }, { k: "run", v: jStr run } ]
      <> more
      <> linksFields links
  )

linksFields :: Links -> Array { k :: String, v :: Json }
linksFields links =
  [ { k: "parents", v: jArr (map jStr links.parents) }
  , { k: "children", v: jArr (map jStr links.children) }
  , { k: "related", v: jArr (map jStr links.related) }
  , { k: "issues", v: jArr (map jStr links.issues) }
  , { k: "documents", v: jArr (map (\d -> enc [ { k: "path", v: jStr d.path }, { k: "origin", v: jBool d.origin } ]) links.documents) }
  ]

-- Every record of the run's ledger that has an event in the convention, in their order.
-- A record whose content cannot be read refuses the whole: a record is not guessed.
eventsFor :: Workspace -> Run -> Links -> Array Line -> Either String (Array Entry)
eventsFor w run links records = do
  found <- traverse (entryFor w run links openedAt records) records
  pure (catMaybes found)
  where
  openedAt = case uncons records of
    Just { head } -> head.at
    Nothing -> 0.0

-- The reservation of the request a record speaks of; the record itself when there is none
-- (a denial writes no reservation: what it says of its request is all there is).
reservedOf :: Array Line -> Line -> Line
reservedOf records l = case uncons (filter (\r -> r.kind == "reserved" && r.request == l.request && r.request /= "") records) of
  Just { head } -> head
  Nothing -> l

entryFor :: Workspace -> Run -> Links -> Number -> Array Line -> Line -> Either String (Maybe Entry)
entryFor w run links openedAt records l = case l.kind of
  "task-opened" ->
    pure
      ( Just
          { key: "record-" <> show l.seq
          , line: compact (enc
              [ { k: "event", v: jStr "run-start" }
              , { k: "ts", v: jStr (utcStamp l.at) }
              , { k: "label", v: jStr ("adw-" <> w.id <> "-" <> run.id) }
              , -- The goal is said by the ids of the run: no description is copied.
                { k: "goal", v: jStr ("workspace " <> w.id <> ", run " <> run.id <> " (number " <> show run.sequence <> "), of the PureScript ADW") }
              , -- No job of a model has answered yet: the model is not known, and it is not guessed.
                { k: "model", v: jStr "not known yet: no job of a model has answered in this run" }
              , { k: "order-file-ref", v: jStr ("ADW-ID: " <> w.id) }
              , { k: "adw", v: adwOf ("record-" <> show l.seq) w.id run.id links [ { k: "result", v: jStr "opened" } ] }
              ])
          }
      )
  "reserved" ->
    pure
      ( Just
          { key: "record-" <> show l.seq
          , line: compact (enc
              [ { k: "event", v: jStr "unit-start" }
              , { k: "ts", v: jStr (utcStamp l.at) }
              , { k: "unit", v: jStr (unitOf w run l) }
              , { k: "adw", v: adwOf ("record-" <> show l.seq) w.id run.id links (requestOf l <> [ { k: "result", v: jStr "reserved" } ]) }
              ])
          }
      )
  -- A settlement, a report, a hold or a denial says of its request what the reservation
  -- of that request said (the stage, who was asked, by which route).
  "settled" -> pure (Just (telemetryOf w run links openedAt (reservedOf records l) l "adw-receipt"))
  "reported" -> pure (Just (telemetryOf w run links openedAt (reservedOf records l) l "adw-report"))
  "held" -> pure (Just (escalationOf w run links (reservedOf records l) l "held"))
  "denied" -> pure (Just (escalationOf w run links (reservedOf records l) l "denied"))
  "run-ended" -> endedOf w run links l
  -- A resume, a warning, an extension, an approval and the outcome of a delegation change
  -- no usage and launch nothing: they are in the ledger of the run, not in this record.
  _ -> pure Nothing

-- The unit of a record: the run by its ids, and the stage and the attempt. No request
-- name is copied (a name is text somebody chose).
unitOf :: Workspace -> Run -> Line -> String
unitOf w run l =
  "adw-" <> w.id <> "-" <> run.id <> "/"
    <> (if l.stage == "" then "record-" <> show l.seq else ruleName l.stage <> "/" <> attemptName l.attempt)

-- What a record says of its request: who was asked, and by which route.
requestOf :: Line -> Array { k :: String, v :: Json }
requestOf l =
  [ { k: "request", v: jStr ("record-" <> show l.seq) }
  , { k: "kind", v: jStr (ruleName l.rkind) }
  , -- Why a coach was asked (#738): a name of the engine, or "" for any other request and for a record written before.
    { k: "why", v: jStr (ruleName l.why) }
  , { k: "stage", v: jStr (ruleName l.stage) }
  , { k: "attempt", v: jInt l.attempt }
  , { k: "role", v: jStr (ruleName l.role) }
  , { k: "provider", v: jStr (ruleName l.provider) }
  , { k: "model", v: jStr l.model }
  , { k: "calls", v: jInt l.calls }
  , { k: "time-reserved-ms", v: jInt l.timeMs }
  , { k: "tokens-reserved", v: if l.tokens == unknownTokens then jNull else jInt l.tokens }
  ]
    <> routeOf l
    -- The deadline its job had (SPEC-886): said where there is one; nothing for a check and for a record written before.
    <> (if l.deadlineMs > 0 then [ { k: "deadline-ms", v: jInt l.deadlineMs } ] else [])

-- A settlement, or a usage given by hand: what was reported, and null for what was not.
-- `reserved` is the reservation of the request (for all it says of the request); `l` is
-- the record of the usage itself, and gives the record its key.
telemetryOf :: Workspace -> Run -> Links -> Number -> Line -> Line -> String -> Entry
telemetryOf w run links openedAt reserved l source =
  { key: "record-" <> show l.seq
  , line: compact (enc
      [ { k: "event", v: jStr "telemetry" }
      , { k: "ts", v: jStr (utcStamp l.at) }
      , { k: "wall-minutes", v: jNum ((l.at - openedAt) / 60000.0) } -- since the run opened
      , { k: "active-minutes", v: jNull } -- not measured by this runner
      , { k: "in-tokens", v: jNull } -- the receipt has the tokens together, not apart
      , { k: "out-tokens", v: jNull }
      , { k: "ctx-remaining-pct", v: jNull } -- the context of no model is read here
      , { k: "source", v: jStr source }
      , { k: "adw", v: adwOf ("record-" <> show l.seq) w.id run.id links (requestOf reserved <> usageOf l <> [ { k: "result", v: jStr (resultOf l) } ]) }
      ])
  }
  where
  -- How a command ended, said as what it is: an exit code is not an acceptance.
  resultOf line =
    if line.kind == "reported" then "reported"
    else if line.exitCode == 0 then "exit-0"
    else "failed"

usageOf :: Line -> Array { k :: String, v :: Json }
usageOf l =
  [ { k: "tokens", v: if l.tokens == unknownTokens then jNull else jInt l.tokens }
  , { k: "tokens-reported", v: jBool (l.tokens /= unknownTokens) }
  , { k: "cached-tokens", v: if l.cached == unknownTokens then jNull else jInt l.cached }
  , { k: "credits", v: if l.credits == unknownCredits then jNull else jNum l.credits }
  , { k: "cost-source", v: jStr (ruleName l.costSource) }
  , { k: "exit-code", v: jInt l.exitCode }
  , { k: "how", v: jStr (ruleName l.how) }
  ]

-- The task controls stopped something. The rule is named; the reason it gave is not
-- copied (it is a sentence, and it can hold a path of a machine): it stays in the ledger
-- of the run.
escalationOf :: Workspace -> Run -> Links -> Line -> Line -> String -> Entry
escalationOf w run links reserved l result =
  { key: "record-" <> show l.seq
  , line: compact (enc
      [ { k: "event", v: jStr "escalation" }
      , { k: "ts", v: jStr (utcStamp l.at) }
      , { k: "reason", v: jStr "blocked" }
      , { k: "action", v: jStr ((if result == "held" then "held by the task controls: " else "denied by the task controls: ") <> ruleName l.rule) }
      , { k: "adw", v: adwOf ("record-" <> show l.seq) w.id run.id links (requestOf reserved <> [ { k: "rule", v: jStr (ruleName l.rule) }, { k: "result", v: jStr result } ]) }
      ])
  }

-- The end of the run, as its own ledger holds it: the record `run-ended`, written by
-- `ledger end` with the totals of that moment.
endedOf :: Workspace -> Run -> Links -> Line -> Either String (Maybe Entry)
endedOf w run links l = case parse l.note >>= decObj "the summary of the end" of
  Left _ ->
    Left
      ( "record " <> show l.seq <> " of the run " <> run.id <> " (run-ended): its summary cannot be read: "
          <> "nothing was written to the ledger of agents"
      )
  Right o -> do
    accepted <- decInt "accepted" o
    blocked <- decInt "blocked" o
    -- Only a record written since 2026-12-13 says how many reservations are unclassified.
    -- One written before is written to the ledger of agents as it stands.
    unclassified <- case lookup "unclassified" o of
      Nothing -> Right Nothing
      Just _ -> Just <$> decInt "unclassified" o
    calls <- decInt "calls" o
    wall <- decNum "wallMinutes" o
    tokens <- decNum "tokens" o
    credits <- decNum "credits" o
    let
      orNull n = if n < 0.0 then jNull else jNum n

      unclassifiedField = case unclassified of
        Just n -> [ { k: "units-unclassified", v: jInt n } ]
        Nothing -> []

      fields =
        [ { k: "event", v: jStr "run-end" }
        , { k: "ts", v: jStr (utcStamp l.at) }
        , { k: "units-accepted", v: jInt accepted }
        , { k: "units-blocked", v: jInt blocked }
        ]
          <> unclassifiedField
          <>
            [ { k: "totals", v: enc
                  [ { k: "calls", v: jInt calls }
                  , { k: "wall-minutes", v: jNum wall }
                  , { k: "tokens", v: orNull tokens }
                  , { k: "in-tokens", v: jNull }
                  , { k: "out-tokens", v: jNull }
                  , { k: "credits", v: orNull credits }
                  ]
              }
            , { k: "adw", v: adwOf ("record-" <> show l.seq) w.id run.id links [ { k: "result", v: jStr "ended" }, { k: "ended-by", v: jStr (ruleName l.by) } ] }
            ]
    pure (Just { key: "record-" <> show l.seq, line: compact (enc fields) })

-- -- -- what is written by hand

-- The record that ends a run, for the ledger of the run itself. A reservation is
-- accepted only by an outcome recorded as used (`task outcome --used used`): an exit
-- code of 0 claims nothing. A reservation is BLOCKED when the task controls held or
-- denied it (a record `held` or `denied` of its own): a check that ended well, and a job
-- whose outcome nobody recorded, are not blocked — they are UNCLASSIFIED, and are
-- counted as such (`unclassified`, since 2026-12-13: before, every reservation without an
-- outcome recorded as used was counted as blocked, successful checks included; the
-- records that stand are not rewritten). A run with a reservation still open does not
-- end: the outcome of that reservation is not known. A run that was ended is not ended
-- again.
-- Once the record is in the ledger of a run, the task controls dispatch nothing more
-- in it (ADW.Task.Run).
endedRecord :: Run -> Number -> String -> Array Line -> Either String Line
endedRecord run now by records = do
  _ <-
    if length (filter (\l -> l.kind == "run-ended") records) == 0 then Right unit
    else
      Left
        ( "the run " <> run.id <> " was ended already: its record of the end stands, and nothing was written"
        )
  _ <-
    if length open == 0 then Right unit
    else
      Left
        ( "the run " <> run.id <> " does not end: " <> show (length open) <> " reservation(s) of it are still open (records "
            <> joinWith ", " (map (\l -> show l.seq) open)
            <> "). Their outcome is not known: reconcile them first (`task reconcile`)."
        )
  let
    -- The totals are what the run used: every reservation's last record of usage. A run
    -- where nobody reported is not a run that used nothing: that total is unknown (-1).
    tokensKnown = length reserved > 0 && all (\l -> l.tokens /= unknownTokens) allUsages

    creditsKnown = length reserved > 0 && all (\l -> l.credits /= unknownCredits) allUsages
  pure
    ( blank
        { kind = "run-ended"
        , by = by
        , note = compact (enc
            [ { k: "accepted", v: jInt (length accepted) }
            , { k: "blocked", v: jInt (length held) }
            , { k: "unclassified", v: jInt (length reserved - length accepted - length held) }
            , { k: "calls", v: jInt (length reserved) }
            , { k: "wallMinutes", v: jNum ((now - openedAt) / 60000.0) }
            , { k: "tokens", v: if tokensKnown then jNum (sum (map (\l -> toNumber l.tokens) allUsages)) else jNum (-1.0) }
            , { k: "credits", v: if creditsKnown then jNum (sum (map (_.credits) allUsages)) else jNum (-1.0) }
            ]
        )
        }
    )
  where
  reserved = filter (\l -> l.kind == "reserved") records

  -- A reservation is accepted when the outcome of its delegation was recorded as used.
  usedOf request = length (filter (\l -> l.kind == "delegation" && l.request == request && l.used == "used") records) > 0

  accepted = filter (\l -> usedOf l.request) reserved

  -- A reservation is blocked when the task controls held or denied it: by a record of its own.
  held = filter (\l -> length (filter (\h -> (h.kind == "held" || h.kind == "denied") && h.request == l.request) records) > 0) reserved

  -- The usage of a reservation is what its LAST record of usage says (a report can replace a settlement's).
  usageRecordsOf request = filter (\l -> l.request == request && (l.kind == "settled" || l.kind == "reported")) records

  open = filter (\l -> length (usageRecordsOf l.request) == 0) reserved

  lastOf request = case uncons (reverse (usageRecordsOf request)) of
    Just { head } -> head
    Nothing -> blank { tokens = unknownTokens, credits = unknownCredits }

  allUsages = map (\l -> lastOf l.request) reserved

  openedAt = case uncons records of
    Just { head } -> head.at
    Nothing -> now

-- A commit of the repository, linked to a run by hand: its name, and nothing of its
-- message. The commit was checked to be in the repository before this is called.
linkEntry :: Run -> Links -> Number -> String -> Entry
linkEntry run links now sha =
  { key: "link-" <> sha
  , line: compact (enc
      [ { k: "event", v: jStr "commit-link" }
      , { k: "ts", v: jStr (utcStamp now) }
      , { k: "sha", v: jStr sha }
      , { k: "adw", v: adwOf ("link-" <> sha) run.workspace run.id links [ { k: "result", v: jStr "linked" } ] }
      ])
  }

-- The links of a workspace as they stand. The key is the fingerprint of the links: a
-- record is written when the links are not those of a record already there, so a sync
-- that finds a link changed, and no new record of a run, still records it.
linksKey :: Links -> String
linksKey links = "links-" <> fingerprint (compact (enc (linksFields links)))

linksEntry :: String -> Links -> Number -> Entry
linksEntry workspace links now =
  { key: linksKey links
  , line: compact (enc
      [ { k: "event", v: jStr "workspace-links" }
      , { k: "ts", v: jStr (utcStamp now) }
      , { k: "adw", v: adwOf (linksKey links) workspace "" links [ { k: "result", v: jStr "links" } ] }
      ])
  }

-- -- -- the files

-- The file of a run, and the file of a workspace: the stem is the id of the ledger.
runFileOf :: String -> String -> String -> String
runFileOf ledgerDir workspace run = ledgerDir <> "/adw-" <> workspace <> "-" <> run <> ".jsonl"

workspaceFileOf :: String -> String -> String
workspaceFileOf ledgerDir workspace = ledgerDir <> "/adw-" <> workspace <> ".jsonl"

-- Whether a file in the folder is one of these ledgers: `adw-<workspace>.jsonl` or
-- `adw-<workspace>-<run>.jsonl`, with ids of the new layout.
isLedgerFile :: String -> Boolean
isLedgerFile name
  | Str.take 4 name /= "adw-" = false
  | Str.length name < 15 = false
  | Str.take 6 (Str.drop (Str.length name - 6) name) /= ".jsonl" = false
  | otherwise = case split (Pattern "-") (Str.take (Str.length name - 10) (Str.drop 4 name)) of
      [ workspace ] -> isHexOf newIdLength workspace
      [ workspace, run ] -> isHexOf newIdLength workspace && isHexOf newIdLength run
      _ -> false

-- The records of one file, in their order. A line that cannot be read as a record of an
-- ADW ledger refuses the file whole: a file with a line nobody can read is not a record
-- to trust, and nothing more is written into it.
readRecords :: String -> Effect (Either String (Array LedgerRecord))
readRecords file = do
  there <- pathExists file
  if not there then pure (Right [])
  else do
    text <- readText file
    pure (traverse (\at -> lmap (\why -> file <> ":" <> show at.n <> ": " <> why) (recordOf at.text)) (numbered (linesOf text)))
  where
  linesOf text = filter (\l -> l /= "") (split (Pattern "\n") text)

  numbered = go 1
    where
    go n rest = case uncons rest of
      Nothing -> []
      Just { head, tail } -> [ { n, text: head } ] <> go (n + 1) tail

recordOf :: String -> Either String LedgerRecord
recordOf text = do
  o <- parse text >>= decObj "not a JSON object"
  event <- decStr "event" o
  _ <- decStr "ts" o
  a <- note "no `adw` object: not a record of an ADW ledger" (lookup "adw" o) >>= \j -> parse (compact j) >>= decObj "adw"
  key <- decStr "key" a
  workspace <- decStr "workspace" a
  run <- decStr "run" a
  documents <- note "`documents` is not an array" (lookup "documents" a >>= toArray)
  paths <- traverse (\j -> parse (compact j) >>= decObj "a document" >>= decStr "path") documents
  pure
    { key
    , event
    , workspace
    , run
    , result: either (const "") identity (decStr "result" a)
    , issues: either (const []) identity (decArrStr "issues" a)
    , documents: paths
    , sha: either (const "") identity (decStr "sha" o)
    , line: text
    }

-- Every record of the ledgers of a folder, by file. Only the files of these ledgers are
-- read: the other ledgers of the folder are not touched.
recordsOf :: String -> Effect (Either String (Array { file :: String, records :: Array LedgerRecord }))
recordsOf ledgerDir = do
  there <- pathExists ledgerDir
  if not there then pure (Right [])
  else do
    names <- listDir ledgerDir
    map sequence (traverse ofFile (filter isLedgerFile names))
  where
  -- A file that cannot be read refuses the list.
  ofFile :: String -> Effect (Either String { file :: String, records :: Array LedgerRecord })
  ofFile name = map (map (\records -> { file: ledgerDir <> "/" <> name, records })) (readRecords (ledgerDir <> "/" <> name))

-- Writes one record, once, into one file: when its key is in the file already, nothing
-- is written. A file that cannot be read is refused, and nothing is written into it.
-- The caller holds the lock of the workspace (withLock): alone, this is not a guard.
appendIn :: String -> Entry -> Effect (Either String Boolean)
appendIn file entry = do
  read <- readRecords file
  case read of
    Left why -> pure (Left why)
    Right records ->
      if elem entry.key (map (_.key) records) then pure (Right false)
      else do
        appendLine file (entry.line <> "\n")
        pure (Right true)

-- Holds the lock of the ledgers of a workspace while the effect runs: one writer at a
-- time, so two syncs cannot both find a record missing and both write it. The lock holds
-- the pid of its writer: while that writer lives, the next one waits (a bounded time),
-- and refuses when it is still held: nothing is written. A writer that died holding it
-- left its pid, and that lock is taken over: nothing has to be removed by hand.
withLock :: forall a. String -> Effect (Either String a) -> Effect (Either String a)
withLock lockPath act = do
  taken <- takeLock lockPath
  case taken of
    Left _ ->
      pure
        ( Left
            ( "another writer holds the lock of these ledgers (" <> lockPath <> "): nothing was written. "
                <> "If no sync is running, a writer died holding it: remove that one file by its exact name."
            )
        )
    Right _ -> do
      out <- act
      releaseLock lockPath
      pure out

-- Takes a lock for a caller that releases it itself (a command that works in a run
-- releases it when the command ends). A live holder is waited for (a bounded time) and
-- then refused; a holder that died is taken over.
takeLock :: String -> Effect (Either String Unit)
takeLock lockPath = do
  taken <- take 40
  pure (if taken then Right unit else Left ("another writer holds the lock (" <> lockPath <> ")"))
  where
  take tries
    | tries <= 0 = pure false
    | otherwise = do
        pid <- thisPid
        made <- createExclusive lockPath (show pid)
        if made then pure true
        else do
          holderE <- readTheLock lockPath
          dead <- case holderE of
            Right [ holder ] -> not <$> pidAlive (readPidOf holder)
            _ -> pure false
          if dead then do
            takeover
            take (tries - 1)
          else do
            sleepMs 50
            take (tries - 1)

  -- The lock of a dead writer is removed under a guard, and only when it reads dead
  -- again under it. Two writers can both read one lock dead; without the guard the one
  -- that comes second would remove the lock the first one just took, and both would
  -- write. A writer that does not get the guard removes nothing: its holder does.
  takeover = do
    pid <- thisPid
    let
      guardPath = lockPath <> ".takeover"

    made <- createExclusive guardPath (show pid)
    if not made then do
      -- A guard is a moment's work; one that stays belongs to a writer that died with
      -- it. That one is removed, and the next try takes the guard.
      holderE <- readTheLock guardPath
      case holderE of
        Right [ holder ] -> do
          alive <- pidAlive (readPidOf holder)
          if alive then pure unit else removeFile guardPath
        _ -> pure unit
    else do
      underGuard lockPath
      removeFile guardPath

  underGuard path = do
    holderE <- readTheLock path
    case holderE of
      Right [ holder ] -> do
        alive <- pidAlive (readPidOf holder)
        if alive then pure unit else removeFile path
      _ -> pure unit

-- Releases a lock (whatever holds it is removed: only the holder calls this).
releaseLock :: String -> Effect Unit
releaseLock = removeFile

-- The text of a lock that is there (the pid of its writer).
readTheLock :: String -> Effect (Either String (Array String))
readTheLock lockPath = do
  there <- pathExists lockPath
  if not there then pure (Right [])
  else do
    text <- readText lockPath
    pure (Right (filter (\l -> l /= "") (split (Pattern "\n") text)))

-- The pid a lock holds, as a number (0 when it holds none).
readPidOf :: String -> Int
readPidOf holder = case fromString (Str.takeWhile (\c -> elem (Str.singleton c) digits) holder) of
    Just n -> n
    Nothing -> 0

-- -- -- the sync

-- Writes what the ledgers of the runs of a workspace hold and the record of the workspace
-- does not: every record of every run (or of the one given) whose key is not in its file,
-- and the links of the workspace when no record of them is there. A second sync appends
-- nothing. A workspace that is not there any more is refused: its record in the ledger
-- is what remains, and it is read, never rewritten.
syncRun :: { ledgerDir :: String, agentsDir :: String, workspace :: String, run :: Maybe String } -> Effect (Either String { appended :: Int, said :: Array String })
syncRun ask = do
  wE <- readWorkspace ask.agentsDir ask.workspace
  case wE of
    Left why -> pure (Left why)
    Right w -> do
      rE <- readRelationships ask.agentsDir w.id
      runsE <- case ask.run of
        Just run -> map (map (\x -> [ x ])) (resolveRun ask.agentsDir w.id (Just run))
        Nothing -> runsOf ask.agentsDir w.id
      case rE, runsE of
        Right r, Right runs -> withLock (ask.agentsDir <> "/" <> w.id <> "/ledger.lock") (syncAll w (linksOf w r) runs)
        Left why, _ -> pure (Left why)
        _, Left why -> pure (Left why)
  where
  syncAll ws lk runs = do
    outs <- traverse (syncOne ws lk) runs
    case sequence outs of
      Left why -> pure (Left why)
      Right parts -> do
        now <- nowMs
        appended <- appendIn (workspaceFileOf ask.ledgerDir ws.id) (linksEntry ws.id lk now)
        case appended of
          Left why -> pure (Left why)
          Right true -> pure (Right { appended: sum (map (_.appended) parts) + 1, said: concat (map (_.said) parts) <> [ "appended workspace-links to adw-" <> ws.id <> ".jsonl" ] })
          Right false -> pure (Right { appended: sum (map (_.appended) parts), said: concat (map (_.said) parts) })
    where
    syncOne w links run = do
      ctxE <- ctxOf ask.agentsDir w.id (Just run.id)
      case ctxE of
        Left why -> pure (Left why)
        Right ctx -> do
          recordsE <- readLedgerLines ctx
          case recordsE of
            Left why -> pure (Left why)
            Right records -> case eventsFor w run links records of
              Left why -> pure (Left why)
              Right wanted -> do
                let
                  file = runFileOf ask.ledgerDir w.id run.id
                read <- readRecords file
                case read of
                  Left why -> pure (Left why)
                  Right recorded -> do
                    let
                      missing = filter (\e -> notElem e.key (map (_.key) recorded)) wanted
                    writtenE <- traverse (appendIn file) missing
                    case sequence writtenE of
                      Left why -> pure (Left why)
                      Right _ ->
                        pure
                          ( Right
                              { appended: length missing
                              , said: map (\e -> "appended " <> kindInLine e.line <> " (" <> e.key <> ") to adw-" <> w.id <> "-" <> run.id <> ".jsonl") missing
                              }
                          )

  -- The kind of event a line holds: what follows `"event":"` up to its closing quote.
  kindInLine line = Str.takeWhile (\c -> Str.singleton c /= "\"") (Str.drop 10 line)
