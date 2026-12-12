-- ADW.Gate.Run — the controller of the gate stage: the effect interpreter of
-- ADW.Gate.Plan. It is the only place that writes the journal, takes a lease
-- and starts a child. Every decision is ADW.Gate.Plan's; every check of the
-- workspace is ADW.Gate.Check's.
--
-- The owner lease (RFC-056 §5): a lease is a file named by its generation,
-- made by one exclusive create. Two owners cannot make the same file, so two
-- `resume` cannot both launch. A lease is never renamed or removed: an owner
-- that died leaves its file, and the next owner makes the next generation.
module ADW.Gate.Run
  ( Mode(..)
  , Args
  , Ctx
  , Outcome
  , Seen
  , paths
  , ctxOf
  , checkFiles
  , acquire
  , observe
  , openJournal
  , emit
  , drive
  , factsOf
  , receiptPath
  , logPath
  , leasePath
  , pollMs
  , openCommand
  , over
  , held
  , refused
  , internal
  ) where

import Prelude

import Data.Array (elem, filter, length, sortBy, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.String (drop, length) as Str
import Data.Traversable (sequence, traverse)
import Effect (Effect)
import Effect.Class.Console (error)

import ADW.Gate.Check (Checked, Lease, check, codeOf, decodeLease, encodeLease, outcomeOf, projectState)
import ADW.Gate.Journal (Event, Position, blank, decodeReceipt, encodeEvent, nextCommand, step)
import ADW.Gate.Plan (Facts, Plan(..), deadlineMs, plan)
import ADW.Host (appendLine, createExclusive, listDir, nowMs, pathExists, pidAlive, readText, sleepMs, spawnDetached, thisCwd, thisExec, thisPid, thisScript, writeAtomic)
import ADW.Policy (policy)

data Mode = Start | Resume | Status | Shadow

derive instance eqMode :: Eq Mode

type Args =
  { mode :: Mode
  , id :: String
  , agentsDir :: String
  , reconcile :: Boolean
  , asJson :: Boolean
  , waitMs :: Int -- how long `resume` waits for a live owner to let the lease go
  , command :: Array String
  }

type Ctx =
  { args :: Args
  , dir :: String
  , journalPath :: String
  , leasesDir :: String
  , statePath :: String
  , script :: String
  , exec :: String
  , myPid :: Int
  }

-- How the controller ended.
type Outcome =
  { code :: Int -- 0 passed, 1 failed, 2 refused, 3 internal, 4 started already, 5 owned, 6 held
  , launches :: Int -- the children it started
  , kind :: String
  , said :: Array String
  }

-- What a read-only look sees.
type Seen =
  { checked :: Checked
  , leaseOwnerAlive :: Boolean
  , facts :: Facts
  , plan :: Plan
  }

pollMs :: Int
pollMs = 50

paths :: String -> String -> { dir :: String, journalPath :: String, leasesDir :: String, statePath :: String }
paths agentsDir id =
  { dir: agentsDir <> "/" <> id <> "/p2-gate"
  , journalPath: agentsDir <> "/" <> id <> "/p2-gate/journal.jsonl"
  , leasesDir: agentsDir <> "/" <> id <> "/p2-gate/leases"
  , statePath: agentsDir <> "/" <> id <> "/adw-state.json"
  }

ctxOf :: Args -> Effect Ctx
ctxOf args = do
  script <- thisScript
  exec <- thisExec
  myPid <- thisPid
  let
    p = paths args.agentsDir args.id
  pure
    { args
    , dir: p.dir
    , journalPath: p.journalPath
    , leasesDir: p.leasesDir
    , statePath: p.statePath
    , script
    , exec
    , myPid
    }

receiptPath :: Ctx -> String -> String
receiptPath ctx command = ctx.dir <> "/receipts/" <> command <> ".json"

logPath :: Ctx -> String -> String
logPath ctx command = ctx.dir <> "/receipts/" <> command <> ".log"

leasePath :: Ctx -> Int -> String
leasePath ctx gen = ctx.leasesDir <> "/" <> padded gen <> ".lock"

-- Ten digits: the names sort as the generations.
padded :: Int -> String
padded gen = Str.drop (Str.length text - 10) text
  where
  text = "00000000000000" <> show gen

-- -- -- reading the workspace

readIfExists :: String -> Effect (Maybe String)
readIfExists path = do
  there <- pathExists path
  if there then map Just (readText path)
  else pure Nothing

-- The leases on disk, by generation. A file that is not a lease refuses the run.
readLeases :: Ctx -> Effect (Either String (Array Lease))
readLeases ctx = do
  names <- listDir ctx.leasesDir
  decoded <- traverse
    ( \name -> do
        text <- readText (ctx.leasesDir <> "/" <> name)
        pure (decodeLease text)
    )
    names
  pure (map (sortBy (\a b -> compare a.gen b.gen)) (sequence decoded))

topLease :: Array Lease -> Maybe Lease
topLease leases = case leases of
  [] -> Nothing
  xs -> Just (lastOf xs)
  where
  lastOf xs = case uncons xs of
    Just { head: x, tail: [] } -> x
    Just { tail: rest } -> lastOf rest
    Nothing -> { gen: 0, owner: 0, at: 0.0 }

checkFiles :: Ctx -> Effect (Either String Checked)
checkFiles ctx = do
  state <- readIfExists ctx.statePath
  journal <- readIfExists ctx.journalPath
  leasesE <- readLeases ctx
  pure do
    leases <- leasesE
    check { id: ctx.args.id, state, journal, lease: topLease leases }

type LeaseState = { lease :: Maybe Lease, alive :: Boolean, dead :: Array Lease }

-- The leases beyond the journal's generation are owners that died before they
-- wrote their lease-taken: the next owner records them, each by its own file.
leaseState :: Ctx -> Position -> Effect (Either String LeaseState)
leaseState ctx p = do
  e <- readLeases ctx
  case e of
    Left why -> pure (Left why)
    Right leases -> case topLease leases of
      Nothing -> pure (Right { lease: Nothing, alive: false, dead: [] })
      Just l -> do
        alive <- pidAlive l.owner
        pure (Right { lease: Just l, alive, dead: filter (\x -> x.gen > p.gen) leases })

-- -- -- the lease

-- Take the lease: make the file of the generation after the newest. An owner
-- that is alive refuses; one that is dead is left behind.
-- `--wait <ms>`: while the owner is alive the caller waits, and asks again.
acquire :: Ctx -> Mode -> Position -> Effect (Either Outcome { mine :: Lease })
acquire ctx mode p
  | mode == Start && p.run /= "" = pure (Left (refused 4 "this stage was started already: resume it"))
  | otherwise = go (8 + max 0 (ctx.args.waitMs `div` pollMs))
  where
  go 0 = pure (Left (refused 5 "the lease changed hands while it was asked for; try once more"))
  go n = do
    st <- leaseState ctx p
    case st of
      Left why -> pure (Left (refused 2 why))
      Right s
        | s.alive ->
            if n > 8 then do
              sleepMs pollMs
              go (n - 1)
            else pure (Left (refused 5 (ownerLine s.lease)))
        | otherwise -> do
            now <- nowMs
            let
              gen = case s.lease of
                Just l -> l.gen + 1
                Nothing -> p.gen + 1

              mine = { gen, owner: ctx.myPid, at: now }
            made <- createExclusive (leasePath ctx gen) (encodeLease mine)
            if made then pure (Right { mine })
            else go (n - 1)

ownerLine :: Maybe Lease -> String
ownerLine lease = "another owner holds the lease of this stage: " <> case lease of
  Just l -> "pid " <> show l.owner <> ", generation " <> show l.gen
  Nothing -> "a lease of an unknown generation"

-- -- -- the journal

-- The event `fill` describes, checked against the journal before it is written:
-- an event the fold refuses is never written.
emit :: Ctx -> Position -> String -> (Event -> Event) -> Effect (Either String Position)
emit ctx p kind fill = do
  now <- nowMs
  let
    e = fill (blank { seq = p.seq + 1, at = now, kind = kind, gen = p.gen })
  case step p e of
    Left why -> do
      error ("adw-gate: an event was not written: " <> why)
      pure (Left why)
    Right p' -> do
      appendLine ctx.journalPath (encodeEvent e)
      pure (Right p')

chain :: Array (Position -> Effect (Either String Position)) -> Either String Position -> Effect (Either String Position)
chain _ (Left why) = pure (Left why)
chain [] (Right p) = pure (Right p)
chain steps (Right p) = case uncons steps of
  Nothing -> pure (Right p)
  Just { head: step, tail: rest } -> do
    r <- step p
    chain rest r

taken :: Ctx -> Lease -> Position -> Effect (Either String Position)
taken ctx l q = emit ctx q "lease-taken" (_ { gen = l.gen, pid = l.owner, previousGen = l.gen - 1 })

-- The journal is opened when it is not, and every owner from the journal's
-- generation to this one is recorded: the dead ones by their files, then this one.
-- `p` is the position as it is on disk NOW, read under the lease: what was read
-- before the lease was taken may be old by then.
openJournal :: Ctx -> Position -> Lease -> Effect (Either String Position)
openJournal ctx p mine = do
  st <- leaseState ctx p
  let
    -- The owners between the journal's generation and this one, this one left out:
    -- its file is on disk already.
    dead = case st of
      Right s -> filter (\x -> x.gen > p.gen && x.gen < mine.gen) s.dead
      Left _ -> []
  opened <- if p.run == "" then emit ctx p "journal-opened" (_ { run = ctx.args.id, stage = "gate", policy = policy.version })
    else pure (Right p)
  r1 <- chain (map (\l -> taken ctx l) dead) opened
  chain [ taken ctx mine ] r1

openCommand :: Position -> String
openCommand p = case p.pending of
  Just pend -> pend.command
  Nothing -> ""

-- -- -- facts, and what a look sees

factsOf :: Ctx -> Position -> Effect Facts
factsOf ctx p = do
  now <- nowMs
  case p.pending of
    Nothing -> pure { receipt: false, childAlive: false, overDeadline: false, now }
    Just pend -> do
      -- The child is looked at FIRST, and its receipt after: a child that writes its
      -- receipt and ends between the two looks is read as ended with a receipt, never as
      -- gone without one.
      childAlive <- case pend.attached of
        Just { pid } -> pidAlive pid
        Nothing -> pure false
      receipt <- pathExists (receiptPath ctx pend.command)
      let
        since = case pend.attached of
          Just { at } -> at
          Nothing -> now
      pure { receipt, childAlive, overDeadline: since < now - deadlineMs, now }

observe :: Ctx -> Boolean -> Checked -> Effect (Either String Seen)
observe ctx reconcile checked = do
  st <- leaseState ctx checked.position
  case st of
    Left why -> pure (Left why)
    Right s -> do
      facts <- factsOf ctx checked.position
      pure
        ( Right
            { checked: checked { lease = s.lease }
            , leaseOwnerAlive: s.alive
            , facts
            , plan: plan { reconcile } checked.position facts
            }
        )

-- -- -- the state file and the launch

-- adw-state.json is a projection of the journal: rewritten whole after a step.
-- A projection that cannot be written does not undo the step: it is said.
project :: Ctx -> Position -> Effect Unit
project ctx p = do
  old <- readText ctx.statePath
  case projectState old p of
    Left why -> error ("adw-gate: adw-state.json was not rewritten: " <> why)
    Right text -> writeAtomic ctx.statePath text

-- Reserve the next command, then start it. The reservation is on disk before
-- anything starts (RFC-056 §5: "Persist a command reservation before spawn").
-- The command line of a launch: the one given after `--`, or the one reserved
-- before (a new attempt runs the command of the stage). A command given on a
-- resume that differs from the one on record is a conflict.
commandOf :: Ctx -> Position -> Either String (Array String)
commandOf ctx p =
  let
    lastOf xs = case uncons xs of
      Just { head, tail: [] } -> head
      Just { tail: rest } -> lastOf rest
      Nothing -> "the stage"
  in
    if length ctx.args.command > 0 && length p.cmd > 0 && ctx.args.command /= p.cmd then
      Left ("the command line given differs from the one reserved for " <> lastOf p.commands
        <> ": a resume runs the command on record, or none")
    else if length ctx.args.command > 0 then Right ctx.args.command
    else if length p.cmd > 0 then Right p.cmd
    else Left "no command line: none is on record, and none is given after `--`"

launch :: Ctx -> Position -> Int -> Array String -> Effect Outcome
launch ctx p launches said = case commandOf ctx p of
  Left why -> pure { code: 2, launches, kind: "refused", said: [ why ] <> said }
  Right cmd -> case p.held of
    Just h | not (elem h.command p.reconciled) -> pure (internal "a launch is planned while the hold is not reconciled")
    _ -> do
      let
        command = nextCommand p
      reserved <- emit ctx p "command-reserved" (_ { command = command, attempt = p.attempts + 1, cmd = cmd })
      case reserved of
        Left why -> pure (internal why)
        Right p1 -> do
          cwd <- thisCwd
          pid <- spawnDetached ctx.exec
            ( [ ctx.script, "child", "--receipt", receiptPath ctx command, "--log", logPath ctx command, "--" ] <> cmd )
            cwd
          attached <- emit ctx p1 "child-attached" (_ { command = command, pid = pid })
          case attached of
            Left why -> pure (internal why)
            Right p2 -> driveFrom ctx p2 (launches + 1) said

-- -- -- the loop

drive :: Ctx -> Position -> Effect Outcome
drive ctx p = driveFrom ctx p 0 []

driveFrom :: Ctx -> Position -> Int -> Array String -> Effect Outcome
driveFrom ctx p launches said = do
  facts <- factsOf ctx p
  case plan { reconcile: ctx.args.reconcile } p facts of
    Finished outcome -> pure (over outcome launches said)
    Conclude -> case p.pending >>= _.ended of
      Just { exitCode } -> conclude ctx p launches said exitCode
      Nothing -> pure (internal "a command is to conclude and has no end")
    RecoverReceipt -> recover ctx p launches said
    Reattach -> do
      sleepMs pollMs
      driveFrom ctx p launches said
    Hold reason -> case p.held of
      Just _ -> do
        released <- emit ctx p "lease-released" identity
        case released of
          Left why -> pure (internal why)
          Right _ -> pure (held reason launches said)
      Nothing -> holdWith ctx p launches said reason
    ReconcileAndLaunch command -> do
      r <- emit ctx p "reconciled" (_ { command = command, verdict = "abandoned", pid = ctx.myPid })
      case r of
        Left why -> pure (internal why)
        Right p1 -> launch ctx p1 launches ([ command <> " is reconciled as abandoned by --reconcile" ] <> said)
    Launch -> launch ctx p launches said

conclude :: Ctx -> Position -> Int -> Array String -> Int -> Effect Outcome
conclude ctx p launches said exitCode = do
  let
    outcome = outcomeOf exitCode

    command = openCommand p
  finished <- emit ctx p "stage-finished" (_ { command = command, outcome = outcome, exitCode = exitCode })
  case finished of
    Left why -> pure (internal why)
    Right p1 -> do
      project ctx p1
      released <- emit ctx p1 "lease-released" identity
      case released of
        Left why -> pure (internal why)
        Right _ -> pure
          { code: codeOf outcome
          , launches
          , kind: outcome
          , said: [ command <> " ended with exit code " <> show exitCode <> ": the stage " <> outcome ] <> said
          }

-- The child ended while no owner watched: its receipt, written by the child
-- itself, is the durable result. A receipt that cannot be read is a hold.
recover :: Ctx -> Position -> Int -> Array String -> Effect Outcome
recover ctx p launches said = do
  let
    command = openCommand p
  text <- readText (receiptPath ctx command)
  case decodeReceipt text of
    Left why -> holdWith ctx p launches said
      ("the receipt of " <> command <> " is there and cannot be read (" <> why <> ")")
    Right receipt -> do
      ended <- emit ctx p "child-ended" (_ { command = command, pid = receipt.pid, exitCode = receipt.exitCode })
      case ended of
        Left why -> pure (internal why)
        Right p1 -> driveFrom ctx p1 launches
          ( [ "the result of " <> command <> " was read from the receipt its child wrote: exit code " <> show receipt.exitCode <> ", no new launch" ] <> said )

-- The hold is written once; the lease is released; nothing is launched.
holdWith :: Ctx -> Position -> Int -> Array String -> String -> Effect Outcome
holdWith ctx p launches said reason = do
  h <- emit ctx p "held" (_ { command = openCommand p, reason = reason })
  case h of
    Left why -> pure (internal why)
    Right p1 -> do
      project ctx p1
      released <- emit ctx p1 "lease-released" identity
      case released of
        Left why -> pure (internal why)
        Right _ -> pure (held reason launches said)

-- -- -- how a run ends

over :: String -> Int -> Array String -> Outcome
over outcome launches said = { code: codeOf outcome, launches, kind: outcome, said: [ "the stage is over: " <> outcome ] <> said }

held :: String -> Int -> Array String -> Outcome
held reason launches said = { code: 6, launches, kind: "held", said: [ "held for a reconciliation: " <> reason ] <> said }

refused :: Int -> String -> Outcome
refused code text = { code, launches: 0, kind: "refused", said: [ text ] }

internal :: String -> Outcome
internal text = { code: 3, launches: 0, kind: "internal", said: [ "the controller stopped on a state it cannot handle: " <> text ] }
