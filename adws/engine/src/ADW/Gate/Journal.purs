-- ADW.Gate.Journal — the versioned, append-only journal of the gate stage
-- (RFC-056 §5). One event a line. `readJournal` folds the lines into the
-- position of the stage and refuses a journal that cannot stand: a seq that
-- skips, an event out of order, an event of another run. Pure.
--
-- The order of a life:
--   journal-opened, lease-taken,
--   command-reserved (the intent, BEFORE any spawn), child-attached, child-ended,
--   stage-finished, lease-released.
-- A crash leaves the journal between two of these; ADW.Gate.Plan says what the
-- next owner does from there.
module ADW.Gate.Journal
  ( Event
  , Pending
  , Position
  , Receipt
  , blank
  , emptyPosition
  , knownKinds
  , knownVerdicts
  , knownOutcomes
  , encodeEvent
  , decodeLine
  , readJournal
  , decodeReceipt
  , encodeReceipt
  , alterPending
  , step
  , nextCommand
  , journalLines
  , secondsOf
  ) where

import Prelude

import Data.Array (elem, filter, length, mapWithIndex, uncons)
import Data.Either (Either(..))
import Data.Int (round, toNumber)
import Data.Maybe (Maybe(..), isJust, isNothing)
import Data.String.Common (split, trim)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)

import ADW.Json (compact, decArrStr, decInt, decNum, decObj, decStr, enc, jArr, jInt, jNum, jStr, parse)

-- One event. A field holds what its kind needs and zero otherwise.
type Event =
  { seq :: Int
  , at :: Number -- milliseconds of the clock of the machine
  , kind :: String
  , gen :: Int -- the generation of the owner lease
  , pid :: Int -- the owner (lease-taken) or the child (child-attached)
  , previousGen :: Int
  , command :: String
  , attempt :: Int
  , cmd :: Array String
  , exitCode :: Int
  , outcome :: String
  , reason :: String
  , verdict :: String
  , run :: String
  , stage :: String
  , policy :: String
  }

blank :: Event
blank =
  { seq: 0
  , at: 0.0
  , kind: ""
  , gen: 0
  , pid: 0
  , previousGen: 0
  , command: ""
  , attempt: 0
  , cmd: []
  , exitCode: 0
  , outcome: ""
  , reason: ""
  , verdict: ""
  , run: ""
  , stage: ""
  , policy: ""
  }

knownKinds :: Array String
knownKinds =
  [ "journal-opened"
  , "lease-taken"
  , "command-reserved"
  , "child-attached"
  , "child-ended"
  , "stage-finished"
  , "held"
  , "reconciled"
  , "lease-released"
  ]

knownOutcomes :: Array String
knownOutcomes = [ "passed", "failed" ]

knownVerdicts :: Array String
knownVerdicts = [ "abandoned" ]

-- The result of a child, written by the child itself (ADW.Gate.Child) when it ends.
type Receipt = { pid :: Int, exitCode :: Int, startedAt :: Number, endedAt :: Number }

-- The command that is open: reserved and not yet finished.
type Pending =
  { command :: String
  , attempt :: Int
  , cmd :: Array String
  , attached :: Maybe { pid :: Int, at :: Number }
  , ended :: Maybe { exitCode :: Int, at :: Number }
  }

type Position =
  { run :: String
  , stage :: String
  , policy :: String
  , gen :: Int
  , released :: Boolean
  , seq :: Int -- the seq of the last event: -1 when the journal is not opened
  , lastAt :: Number
  , commands :: Array String
  , attempts :: Int
  , cmd :: Array String -- the command line of the last reservation
  , pending :: Maybe Pending
  , lastOutcome :: Maybe { command :: String, outcome :: String, exitCode :: Int }
  , held :: Maybe { command :: String, reason :: String }
  , reconciled :: Array String
  }

emptyPosition :: Position
emptyPosition =
  { run: ""
  , stage: ""
  , policy: ""
  , gen: 0
  , released: false
  , seq: -1
  , lastAt: 0.0
  , commands: []
  , attempts: 0
  , cmd: []
  , pending: Nothing
  , lastOutcome: Nothing
  , held: Nothing
  , reconciled: []
  }

-- -- -- one event, to and from a line

encodeEvent :: Event -> String
encodeEvent e = compact
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "seq", v: jInt e.seq }
      , { k: "at", v: jNum e.at }
      , { k: "kind", v: jStr e.kind }
      , { k: "gen", v: jInt e.gen }
      , { k: "pid", v: jInt e.pid }
      , { k: "previousGen", v: jInt e.previousGen }
      , { k: "command", v: jStr e.command }
      , { k: "attempt", v: jInt e.attempt }
      , { k: "cmd", v: jArr (map jStr e.cmd) }
      , { k: "exitCode", v: jInt e.exitCode }
      , { k: "outcome", v: jStr e.outcome }
      , { k: "reason", v: jStr e.reason }
      , { k: "verdict", v: jStr e.verdict }
      , { k: "run", v: jStr e.run }
      , { k: "stage", v: jStr e.stage }
      , { k: "policy", v: jStr e.policy }
      ]
  ) <> "\n"

-- A line that is not one event on one line is refused: the journal is read line by line.
journalLines :: String -> Array String
journalLines text = filter (\l -> l /= "") (map trim (split (Pattern "\n") text))

decodeLine :: Int -> String -> Either String Event
decodeLine number text = ctx ("line " <> show number <> ": ") do
  o <- parse text >>= decObj "not an object"
  v <- decInt "v" o
  _ <- if v == 1 then Right unit else Left ("version " <> show v <> " is not 1")
  seq <- decInt "seq" o
  at <- decNum "at" o
  kind <- decStr "kind" o
  _ <- if elem kind knownKinds then Right unit else Left ("unknown kind `" <> kind <> "`")
  gen <- decInt "gen" o
  pid <- decInt "pid" o
  previousGen <- decInt "previousGen" o
  command <- decStr "command" o
  attempt <- decInt "attempt" o
  cmd <- decArrStr "cmd" o
  exitCode <- decInt "exitCode" o
  outcome <- decStr "outcome" o
  reason <- decStr "reason" o
  verdict <- decStr "verdict" o
  run <- decStr "run" o
  stage <- decStr "stage" o
  policy <- decStr "policy" o
  pure
    { seq, at, kind, gen, pid, previousGen, command, attempt, cmd, exitCode, outcome, reason, verdict, run, stage, policy }
  where
  ctx prefix (Left e) = Left (prefix <> e)
  ctx _ (Right a) = Right a

encodeReceipt :: Receipt -> String
encodeReceipt r = compact
  ( enc
      [ { k: "pid", v: jInt r.pid }
      , { k: "exitCode", v: jInt r.exitCode }
      , { k: "startedAt", v: jNum r.startedAt }
      , { k: "endedAt", v: jNum r.endedAt }
      ]
  ) <> "\n"

decodeReceipt :: String -> Either String Receipt
decodeReceipt text = do
  o <- parse text >>= decObj "a receipt"
  pid <- decInt "pid" o
  exitCode <- decInt "exitCode" o
  startedAt <- decNum "startedAt" o
  endedAt <- decNum "endedAt" o
  _ <- if pid > 0 then Right unit else Left "field `pid`: not a pid"
  pure { pid, exitCode, startedAt, endedAt }

-- -- -- the fold

readJournal :: String -> Either String Position
readJournal text = do
  events <- traverse (\p -> decodeLine (p.i + 1) p.x) (mapWithIndex (\i x -> { i, x }) (journalLines text))
  fold step emptyPosition events
  where
  fold _ p [] = Right p
  fold f p events = case uncons events of
    Nothing -> Right p
    Just { head: e, tail: rest } -> do
      p' <- f p e
      fold f p' rest

-- One event on the position. Everything that cannot stand is refused, so that
-- a journal is either folded whole or not at all.
step :: Position -> Event -> Either String Position
step p e =
  let
    bad x text = Left ("entry " <> show x.seq <> " (" <> x.kind <> "): " <> text)

    pending q = p { seq = e.seq, lastAt = e.at, pending = Just q }
  in
    if e.kind == "journal-opened" then
      if e.seq /= 0 then bad e "the journal is opened at a seq other than 0"
      else if p.run /= "" then bad e "the journal is opened twice"
      else if e.run == "" then bad e "no run is named"
      else if e.gen /= 0 || e.at < 0.0 then bad e "a field does not stand"
      else Right p { run = e.run, stage = e.stage, policy = e.policy, seq = 0, lastAt = e.at }
    else if p.run == "" then bad e "the journal is not opened"
    else if e.seq /= p.seq + 1 then bad e ("its seq is not " <> show (p.seq + 1))
    else if e.at < p.lastAt then bad e "its time is before the time of the event before it"
    else if e.kind == "lease-taken" then
      if e.gen /= p.gen + 1 || e.previousGen /= p.gen then
        bad e ("a lease of generation " <> show e.gen <> " after generation " <> show p.gen)
      else if e.pid <= 0 then bad e "no owner is named"
      else Right p { gen = e.gen, released = false, seq = e.seq, lastAt = e.at }
    else if e.gen /= p.gen then bad e ("it names generation " <> show e.gen <> "; the owner is generation " <> show p.gen)
    else if p.released && e.kind /= "lease-released" then bad e "the lease of the owner was released"
    else case e.kind of
      "lease-released" ->
        if p.released then bad e "the lease of the owner was released already"
        else Right p { released = true, seq = e.seq, lastAt = e.at }
      "command-reserved" -> reserve p e
      "child-attached" -> case p.pending of
        Just q | q.command == e.command && isNothing q.attached && isNothing q.ended && e.pid > 0 ->
          Right (pending q { attached = Just { pid: e.pid, at: e.at } })
        _ -> bad e "no command is open for a child to attach to, or one is attached already"
      "child-ended" -> case p.pending of
        Just q | q.command == e.command && isJust q.attached && isNothing q.ended ->
          Right (pending q { ended = Just { exitCode: e.exitCode, at: e.at } })
        _ -> bad e "no attached command is open to end, or it is ended already"
      "stage-finished" -> case p.pending of
        Just q | q.command == e.command && isJust q.ended ->
          if not (elem e.outcome knownOutcomes) then bad e ("unknown outcome `" <> e.outcome <> "`")
          else if (e.outcome == "passed") /= (e.exitCode == 0) then bad e "the outcome and the exit code disagree"
          else Right p
            { seq = e.seq
            , lastAt = e.at
            , pending = Nothing
            , lastOutcome = Just { command: e.command, outcome: e.outcome, exitCode: e.exitCode }
            }
        _ -> bad e "no ended command is open to finish"
      "held" -> case p.pending of
        Just q | q.command == e.command && isNothing q.ended && isNothing p.held ->
          if e.reason == "" then bad e "no reason is given"
          else Right p { seq = e.seq, lastAt = e.at, held = Just { command: e.command, reason: e.reason } }
        _ -> bad e "no open command is there to hold, or it is held already"
      "reconciled" -> case p.held of
        Just h | h.command == e.command && not (elem e.command p.reconciled) ->
          if not (elem e.verdict knownVerdicts) then bad e ("unknown verdict `" <> e.verdict <> "`")
          -- The reconciliation closes the command that was held: the next attempt is a new command.
          else Right p { seq = e.seq, lastAt = e.at, reconciled = p.reconciled <> [ e.command ], pending = Nothing }
        _ -> bad e "no hold of that command is there to reconcile, or it is reconciled already"
      other -> bad e ("unknown kind `" <> other <> "`")

-- A reservation: the intent, written before any spawn. It names the next
-- command, the next attempt, and the exact command line.
reserve :: Position -> Event -> Either String Position
reserve p e =
  let
    bad text = Left ("entry " <> show e.seq <> " (" <> e.kind <> "): " <> text)
  in
    if e.command == "" || length e.cmd == 0 then bad "no command line is given"
    else if elem e.command p.commands then bad ("the command `" <> e.command <> "` is reserved twice")
    else if isJust p.pending then bad "a command is open already"
    else if e.attempt /= p.attempts + 1 then bad ("it is attempt " <> show e.attempt <> "; the journal knows " <> show p.attempts)
    else case p.held of
      Just h | not (elem h.command p.reconciled) -> bad "the stage is held, and the hold is not reconciled"
      _ -> Right p
        { seq = e.seq
        , lastAt = e.at
        , commands = p.commands <> [ e.command ]
        , attempts = e.attempt
        , cmd = e.cmd
        , pending = Just
            { command: e.command
            , attempt: e.attempt
            , cmd: e.cmd
            , attached: Nothing
            , ended: Nothing
            }
        , lastOutcome = Nothing
        }

alterPending :: (Pending -> Pending) -> Position -> Position
alterPending f p = case p.pending of
  Just q -> p { pending = Just (f q) }
  Nothing -> p

-- The id of the command of the next attempt: c1, c2, ...
nextCommand :: Position -> String
nextCommand p = "c" <> show (p.attempts + 1)

-- Milliseconds as seconds with two decimals.
secondsOf :: Number -> String
secondsOf ms = show (toNumber (round (ms / 10.0)) / 100.0)
