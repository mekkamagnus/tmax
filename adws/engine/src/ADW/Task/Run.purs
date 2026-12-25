-- ADW.Task.Run — the dispatch boundary of a task's investigation (RFC-056 §4.1):
-- the only place a request becomes a child. The order never changes:
--   read the ledger; decide; take the next number of the ledger by an exclusive
--   create (the reservation, on disk BEFORE any launch); launch; read the
--   receipt; settle.
-- When another worker took that number first, the ledger is read again and the
-- request is decided again from what is on disk now: the first reading may be
-- old by then. What the host cannot see (what a worker reads inside its own
-- process) is not here at all: only mediated requests are.
module ADW.Task.Run
  ( Ctx
  , Receipt
  , Result
  , paths
  , ctxOf
  , readLedger
  , readLedgerLines
  , runIsEnded
  , record
  , takeAttempt
  , stamp
  , receiptPath
  , logPath
  , usagePath
  , pidPath
  , readReceipt
  , encodeReceipt
  , childCommand
  , dispatch
  , settleAbandoned
  , refused
  , internal
  ) where

import Prelude

import Data.Array (filter, length, range)
import Data.Bifunctor (lmap)
import Data.Either (Either(..))
import Data.Int (round, toNumber)
import Data.Maybe (Maybe(..), isJust)
import Data.String (drop, length) as Str
import Data.String.Common (joinWith, trim)
import Data.Traversable (sequence, traverse)
import Effect (Effect)
import Effect.Class.Console (error)

import ADW.Gate.Run (pollMs)
import ADW.Task.Live as Live
import ADW.Host (createExclusive, listDir, nowMs, pathExists, pidAlive, readText, sleepMs, spawnDetached, thisCwd, thisExec, thisPid, thisScript)
import ADW.Json (compact, decInt, decNum, decObj, decStr, enc, jInt, jNum, jStr, parse)
import ADW.Task.Decide (Decision(..), Request, decide, normalize, used, warningsAfter)
import ADW.Private (sweep) as Private
import ADW.Task.Ledger (Line, Task, blank, decodeLine, encodeLine, findAttempt, foldFrom, foldLines, unknownCredits, unknownTokens)
import ADW.Workspace (Layout(..), allocateAttempt, attemptDir, checkStage, layoutOf, releaseAttemptIn, resolveRun, runDir, stageDir, stagesDir)

type Ctx =
  { id :: String
  , dir :: String
  , ledgerDir :: String
  , statePath :: String
  , script :: String
  , exec :: String
  , myPid :: Int
  -- Where the task is (RFC-056, checkpoint 4): the workspace and the run, empty in a
  -- task of the old layout (there the workspace is the id and there is no run).
  , agents :: String
  , workspace :: String
  , run :: String
  , stages :: String -- the folder of the stages of the run (empty in the old layout)
  , childCwd :: String -- the folder a controlled command of a request runs in (empty: the folder of this controller)
  }

-- How a dispatch ended.
type Result =
  { code :: Int
  , launches :: Int
  , kind :: String -- settled | denied | held | settled-before | refused | internal | shadow
  , said :: Array String
  }

-- What the child wrote when it ended. Tokens and credits are what the command
-- reported in its usage file, or unknown: nothing is estimated.
type Receipt =
  { pid :: Int
  , exitCode :: Int
  , startedAt :: Number
  , endedAt :: Number
  , tokens :: Int
  , cached :: Int
  , credits :: Number
  , costSource :: String -- who says what the credits are: a receipt, a report, nobody ("")
  , model :: String -- the model the usage names; empty when it names none
  , stopped :: String -- why its usage is a lower bound: "token-limit" (the job was stopped at its limit of tokens in flight); "" when it is a whole one
  }

-- The files of a task of the old layout: at the root of the folder of the workspace.
paths :: String -> String -> { dir :: String, ledgerDir :: String, statePath :: String }
paths agentsDir id =
  { dir: agentsDir <> "/" <> id <> "/p2-task"
  , ledgerDir: agentsDir <> "/" <> id <> "/p2-task/ledger"
  , statePath: agentsDir <> "/" <> id <> "/adw-state.json"
  }

-- The context of a task. A workspace of the old layout (or any name that is not shaped
-- like a workspace of the new layout) keeps its files where they always were. A workspace
-- of the new layout keeps them under a run: the one given, or the latest by its recorded
-- time; a workspace of the new layout with no run to work in is refused.
ctxOf :: String -> String -> Maybe String -> Effect (Either String Ctx)
ctxOf agentsDir id run = do
  lE <- layoutOf agentsDir id
  script <- thisScript
  exec <- thisExec
  myPid <- thisPid
  let
    base =
      { id
      , script
      , exec
      , myPid
      , agents: agentsDir
      , workspace: id
      , run: ""
      , dir: p.dir
      , ledgerDir: p.ledgerDir
      , statePath: p.statePath
      , stages: ""
      , childCwd: ""
      }
      where
      p = paths agentsDir id
  case lE of
    Left why -> pure (Left why)
    Right LegacyLayout -> pure (Right base)
    Right (RunLayout _) -> do
      rE <- resolveRun agentsDir id run
      pure $ case rE of
        Left why -> Left why
        Right r ->
          let
            -- The folder of the task is `p2-task/` under the run, as under a workspace of the
            -- old layout: the ledger and the receipts are in it, together.
            d = runDir agentsDir id r.id
          in
            Right
              base
                { workspace = id
                , run = r.id
                , dir = d <> "/p2-task"
                , ledgerDir = d <> "/p2-task/ledger"
                , statePath = d <> "/adw-state.json"
                , stages = stagesDir agentsDir id r.id
                }

-- -- -- the ledger

-- Eight digits: the files sort as the numbers.
slotName :: Int -> String
slotName n = Str.drop (Str.length text - 8) text
  where
  text = "00000000000" <> show n

-- The records of the ledger on disk, by their numbers: the opening is number 0, then
-- every record. A file that is not a record, or a number whose file is not there,
-- refuses the ledger whole.
readLedgerLines :: Ctx -> Effect (Either String (Array Line))
readLedgerLines ctx = do
  names <- listDir ctx.ledgerDir
  let
    -- `range 1 0` runs downwards in PureScript: an empty ledger is read on its own.
    numbers =
      if length names == 0 then []
      else range 0 (length names - 1)
  if names /= map slotName numbers then
    pure (Left ("the ledger has a file that is not the next number: " <> joinWith ", " names))
  else map sequence (traverse readSlot numbers)
  where
  -- A record that cannot be read is refused with the file it is in.
  readSlot n = do
    text <- readText (ctx.ledgerDir <> "/" <> slotName n)
    pure (lmap (_ <> " (" <> ctx.ledgerDir <> "/" <> slotName n <> ")") (decodeLine n text))

-- The ledger on disk, folded. The journal of a run reads the records themselves.
readLedger :: Ctx -> Effect (Either String Task)
readLedger ctx = map (\rE -> rE >>= foldLines) (readLedgerLines ctx)

-- -- -- writing one record

-- Write one record of the ledger. `build` makes it from the task as it is on
-- disk now. Its number is taken by an exclusive create; when another worker
-- took it first, the ledger is read again and the record is built again.
record :: Ctx -> Int -> (Task -> Effect (Either String Line)) -> Effect (Either String { task :: Task, line :: Line })
record ctx tries build
  | tries <= 0 = pure (Left "the ledger changed under this worker sixteen times; ask once more")
  | otherwise = do
      tE <- readLedger ctx
      case tE of
        Left why -> pure (Left why)
        Right t -> do
          builtE <- build t
          case builtE of
            Left why -> pure (Left why)
            Right raw -> do
              now <- nowMs
              let
                l = raw { seq = t.seqOf + 1, at = now }
              case foldFrom t [ l ] of
                Left why -> do
                  error ("adw-task: a record was not written: " <> why)
                  pure (Left why)
                Right t' -> do
                  made <- createExclusive (ctx.ledgerDir <> "/" <> slotName l.seq) (encodeLine l)
                  if made then pure (Right { task: t', line: l })
                  else record ctx (tries - 1) build

-- -- -- the child and its files

receiptPath :: Ctx -> String -> String
receiptPath ctx request = ctx.dir <> "/receipts/" <> request <> ".json"

logPath :: Ctx -> String -> String
logPath ctx request = ctx.dir <> "/receipts/" <> request <> ".log"

-- Where the command reports the tokens it used, if it reports any.
usagePath :: Ctx -> String -> String
usagePath ctx request = ctx.dir <> "/receipts/" <> request <> ".usage.json"

-- Where the child writes its pid as it starts.
pidPath :: Ctx -> String -> String
pidPath ctx request = ctx.dir <> "/receipts/" <> request <> ".pid"

-- What was not reported is not written: a receipt carries only the counts the
-- command reported (zero or more). So "unknown" is the absence of a field, and
-- a count below zero in a receipt can only be a receipt that is malformed.
encodeReceipt :: Receipt -> String
encodeReceipt r = compact
  ( enc
      ( [ { k: "pid", v: jInt r.pid }
        , { k: "exitCode", v: jInt r.exitCode }
        , { k: "startedAt", v: jNum r.startedAt }
        , { k: "endedAt", v: jNum r.endedAt }
        ]
          <> (if r.tokens >= 0 then [ { k: "tokens", v: jInt r.tokens } ] else [])
          <> (if r.cached >= 0 then [ { k: "cached", v: jInt r.cached } ] else [])
          <> (if r.credits >= 0.0 then [ { k: "credits", v: jNum r.credits } ] else [])
          <> (if r.costSource /= "" then [ { k: "costSource", v: jStr r.costSource } ] else [])
          <> (if r.model /= "" then [ { k: "model", v: jStr r.model } ] else [])
          <> (if r.stopped /= "" then [ { k: "stopped", v: jStr r.stopped } ] else [])
      )
  ) <> "\n"

-- A receipt without usage fields is a receipt of unknown usage.
readReceipt :: String -> Either String Receipt
readReceipt text = do
  o <- parse text >>= decObj "a receipt"
  pid <- decInt "pid" o
  exitCode <- decInt "exitCode" o
  startedAt <- decNum "startedAt" o
  endedAt <- decNum "endedAt" o
  _ <- if pid > 0 then Right unit else Left "field `pid`: not a pid"
  _ <- if endedAt >= startedAt then Right unit else Left "the receipt ends before it starts"
  let
    word key = case decStr key o of
      Right s -> s
      Left _ -> ""
  tokens <- count "tokens" o
  cached <- count "cached" o
  credits <- creditsOf o
  pure { pid, exitCode, startedAt, endedAt, tokens, cached, credits, costSource: word "costSource", model: word "model", stopped: word "stopped" }
  where
  -- A count the receipt does not carry is unknown. A count below zero is a receipt
  -- that cannot be read: it settles nothing, and the reservation stays open.
  count key o = case decInt key o of
    Left _ -> Right unknownTokens
    Right n ->
      if n >= 0 then Right n
      else Left ("field `" <> key <> "`: " <> show n <> " is below zero: the receipt is malformed")

  creditsOf o = case decNum "credits" o of
    Left _ -> Right unknownCredits
    Right n ->
      if n >= 0.0 then Right n
      else Left ("field `credits`: " <> show n <> " is below zero: the receipt is malformed")

-- The pid a child wrote as it started; 0 when the file is not a pid.
readPid :: String -> Int
readPid text = case parse ("{ \"pid\": " <> trim text <> " }") >>= decObj "the pid file" >>= decInt "pid" of
  Right n -> n
  Left _ -> 0

-- The command line of the child wrapper: it runs the command to its end, with
-- ADW_TASK_USAGE naming the file the command may report its tokens in. The wrapper makes a private
-- pair for the command (ADW.Private); a request of kind `delegate` is a JOB OF A MODEL: its CLI keeps
-- the HOME of the account (`--home account`, the key of the model is in the settings file there).
-- Every other request (a check, a build, a proof, a row alone) gets a private home.
childCommand :: Ctx -> Boolean -> String -> Array String -> Array String
childCommand ctx accountHome request command =
  [ ctx.script, "child", "--receipt", receiptPath ctx request, "--log", logPath ctx request, "--usage", usagePath ctx request
  , "--pid", pidPath ctx request, "--home", if accountHome then "account" else "private", "--" ] <> command

-- -- -- a request

-- -- -- the end of a run

-- Whether a record of the ledger says that the run was ended (`ledger end`). A run that
-- ended dispatches nothing more: its record in agents/ledger says it ended, and nothing
-- may happen in it after that.
runIsEnded :: Ctx -> Effect (Either String Boolean)
runIsEnded ctx = do
  recordsE <- readLedgerLines ctx
  pure (map (\records -> length (filter (\l -> l.kind == "run-ended") records) > 0) recordsE)

-- Dispatch a request. In the shadow nothing is written and nothing is started.
-- A run that was ended dispatches nothing: not a launch, not a reservation.
dispatch :: Ctx -> Request -> Boolean -> Array String -> Effect Result
dispatch ctx request shadow command = do
  endedE <- runIsEnded ctx
  case endedE of
    Left why -> pure (refused 2 why)
    Right true ->
      pure
        ( refused 2
            ( "the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " was ended (a record of its ledger says so): nothing is dispatched in it. "
                <> "A new run starts with `run new --id " <> ctx.workspace <> "`."
            )
        )
    Right false -> do
      -- The private pairs that no wrapper released (ADW.Private): one whose wrapper is gone is removed
      -- here, before anything is asked of this dispatch.
      swept <- Private.sweep (ctx.dir <> "/receipts")
      out <- dispatchIn ctx request shadow command
      pure out { said = swept <> out.said }

dispatchIn :: Ctx -> Request -> Boolean -> Array String -> Effect Result
dispatchIn ctx request shadow command = do
  tE <- readLedger ctx
  case tE of
    Left why -> pure (refused 2 why)
    Right t ->
      if shadow then pure (shadowOf t)
      else case findAttempt t request.id of
        Just a | a.state == "settled" -> pure
          { code: if a.exitCode == 0 then 0 else 1
          , launches: 0
          , kind: "settled-before"
          , said: [ "the request `" <> request.id <> "` was settled already (exit code " <> show a.exitCode
              <> "): a retry launches nothing" ]
          }
        Just a | a.state == "open" -> do
          -- Reserved by a worker that died, or still running: the receipt is read, or the child is waited on.
          out <- waitAndSettle ctx request.id
          pure out { said = [ "the request `" <> request.id <> "` was reserved already (" <> show a.timeMs
            <> " ms): nothing is launched again" ] <> out.said }
        _ -> ask ctx request command
  where
  shadowOf t =
    let
      d = decide t request
    in
      { code: 0
      , launches: 0
      , kind: "shadow"
      , said:
          [ "the request `" <> request.id <> "` (" <> request.kind <> ") would be " <> shadowSaid d
          , case findAttempt t request.id of
              Just a -> "the ledger knows this request: " <> a.state
              Nothing -> "the ledger does not know this request"
          , "nothing was written and nothing was started"
          ]
      }

  shadowSaid (Allow _ time tokens warnings) =
    "ALLOWED: it would reserve " <> show time <> " ms" <> tokensSaid tokens
      <> (if length warnings == 0 then "" else "; it would warn: 80 per cent of the " <> joinWith ", " warnings <> " allowance")
  shadowSaid (Deny rule reason) = "DENIED (" <> rule <> "): " <> reason
  shadowSaid (Hold rule reason) = "HELD (" <> rule <> "): " <> reason

  tokensSaid tokens =
    if tokens == unknownTokens then ""
    else " and " <> show tokens <> " tokens"

-- A new request: the reservation, the denial or the hold is a record of the
-- ledger; only a reservation on disk is followed by a launch.
ask :: Ctx -> Request -> Array String -> Effect Result
ask ctx request command = do
  known <- knownRequest ctx request.id
  if length command == 0 && not known then pure (refused 2 "no command after `--`")
  else do
    tE <- readLedger ctx
    case tE of
      -- A held task stays held: said again, with no second hold record and no launch.
      Right t | isJust t.held -> case decide t request of
        Hold rule reason ->
          pure { code: 6, launches: 0, kind: "held"
              , said: [ rule <> ": " <> reason, "the task is held: the hold is a record of the ledger; nothing was launched" ] }
        _ -> reserve ctx request command
      _ -> reserve ctx request command

-- A request the ledger knows otherwise than as refused: it was reserved.
knownRequest :: Ctx -> String -> Effect Boolean
knownRequest ctx rid = do
  tE <- readLedger ctx
  pure
    ( case tE of
        Right t -> case findAttempt t rid of
          Just a -> a.state /= "denied"
          Nothing -> false
        Left _ -> false
    )

reserve :: Ctx -> Request -> Array String -> Effect Result
reserve ctx request command = do
  takenE <- takeAttempt ctx request
  case takenE of
    Left why -> pure (refused 2 why)
    Right { request: request', dir } -> do
      rE <- decideAndRecord ctx 16 request'
      let
        -- An attempt taken and not reserved is given back: it held nothing but its identity.
        notTaken out = do
          _ <- case dir of
            Just d -> releaseAttemptIn ctx.stages request.stage d
            Nothing -> pure false
          pure out
      case rE of
        Left why -> notTaken (refused 2 why)
        Right (Left out) -> notTaken out
        Right (Right { task, line: l }) -> case l.kind of
          "reserved" -> do
            -- The warnings are found from the ledger as it stands with this reservation in it.
            warned <- warnAll ctx (warningsAfter task)
            -- In the folder of this controller, or in the one the caller named (a check of
            -- a flow runs in the worktree of its run).
            cwd <-
              if ctx.childCwd == "" then thisCwd
              else pure ctx.childCwd
            pid <- spawnDetached ctx.exec (childCommand ctx (l.rkind == "delegate") request.id command) cwd
            spawnedAt <- nowMs
            -- A job of a model in a run is reported while its provider runs (ADW.Task.Live):
            -- the controller says each change on its error output and keeps it in the journal
            -- of the run. Nothing else is: a check reports nothing but its receipt.
            let
              live
                | ctx.run /= "" && l.rkind == "delegate" && request'.attempt > 0 =
                    Just
                      { request: request.id
                      , wrapper: pid
                      , report: attemptDir (stageDir ctx.agents ctx.workspace ctx.run request'.stage) request'.attempt <> "/private/report.json"
                      , journal: runDir ctx.agents ctx.workspace ctx.run <> "/live.jsonl"
                      }
                | otherwise = Nothing
            out <- waitWith live pid spawnedAt ctx request.id
            pure out
              { launches = 1
              , said =
                  [ "reserved as record " <> show l.seq <> " (" <> show l.calls <> " call, " <> show l.timeMs <> " ms"
                      <> (if l.tokens == unknownTokens then "" else ", " <> show l.tokens <> " tokens") <> "), then started: the child is pid "
                      <> show pid
                  ] <> warned <> out.said
              }
          "denied" -> notTaken { code: 4, launches: 0, kind: "denied", said: [ l.rule <> ": " <> l.reason, "nothing was launched" ] }
          "held" -> notTaken { code: 6, launches: 0, kind: "held", said: [ l.rule <> ": " <> l.reason, "the hold is a record of the ledger; nothing was launched" ] }
          other -> notTaken (internal ("a record of another kind was written: " <> other))
-- -- -- where an execution belongs

-- Where an execution belongs, on its record: the workspace and the run of the task, and
-- the stage and the number of the attempt of the request.
stamp :: Ctx -> Request -> Line -> Line
stamp ctx request l = l { workspace = ctx.workspace, run = ctx.run, stage = request.stage, attempt = request.attempt }

-- The same for a settlement: the stage and the number are those of its reservation.
stampSettled :: Ctx -> Task -> String -> Line -> Line
stampSettled ctx t request l =
  l
    { workspace = ctx.workspace
    , run = ctx.run
    , stage = case findAttempt t request of
        Just a -> a.stage
        Nothing -> ""
    , attempt = case findAttempt t request of
        Just a -> a.attempt
        Nothing -> 0
    }

-- Takes the attempt of a stage for a request, in a run: the next number of the stage, by
-- making its folder. In a task of the old layout there are no stages and nothing is taken;
-- a request that has its number already (a job, which took it for its private folder)
-- keeps it. Taken BEFORE the reservation, so that the reservation carries it.
takeAttempt :: Ctx -> Request -> Effect (Either String { request :: Request, dir :: Maybe String })
takeAttempt ctx request
  | ctx.run == "" = pure (Right { request, dir: Nothing })
  | request.attempt > 0 = pure (Right { request, dir: Nothing })
  | otherwise = case checkStage request.stage of
      Left why -> pure (Left why)
      Right _ -> do
        aE <- allocateAttempt ctx.stages request.stage request.id
        pure
          ( case aE of
              Left why -> Left why
              Right a ->
                Right
                  { request: request { attempt = a.attempt }
                  , dir: Just a.dir
                  }
          )

-- The record of a decision, built from the task the ledger was at when it was made:
-- the decision of a first reading is never the one that reserves.
built :: Ctx -> Request -> Task -> Decision -> Line
built ctx r t decision = case decision of
  Allow _ time tokens _ ->
    -- A tool keeps its gap where a question goes: an approval is bound to it.
    stamp ctx r
      (blank { seq = t.seqOf + 1, kind = "reserved", request = r.id, rkind = r.kind
        , question = if r.kind == "tool" then r.checked else normalize r.question, role = r.role
        , provider = r.provider, model = r.model, calls = 1, timeMs = time, tokens = tokens
        , note = if r.kind == "tool" && r.newTool then "new-tool" else r.note, why = r.why, deadlineMs = r.deadlineMs })
  Deny rule reason -> blank { seq = t.seqOf + 1, kind = "denied", request = r.id, rkind = r.kind, rule = rule, reason = reason }
  Hold rule reason ->
    blank { seq = t.seqOf + 1, kind = "held", request = r.id, rkind = r.kind, rule = rule, reason = reason
        -- A tool keeps its gap where a question goes: only the approval of that gap ends this hold.
        , question = if r.kind == "tool" then r.checked else normalize r.question
        , note = "findings: " <> said r.findings <> "; remaining question: " <> said r.remaining <> "; proposed extension: " <> said r.proposal }
  where
  said text =
    if text == "" then "(not given)" else text

-- A hold on a task already held: said, and nothing is written.
heldAgain :: String -> String -> Result
heldAgain rule reason =
  { code: 6, launches: 0, kind: "held"
  , said: [ rule <> ": " <> reason, "the task is held: the hold is a record of the ledger; nothing was launched" ] }

-- Decide from the ledger as it is now, and write the record of that decision under
-- the next number. Two workers may read the same ledger and both find room: one
-- takes the number, the other reads again and decides again from what is on disk
-- now. A hold on a task that is held already is said without a second record.
decideAndRecord :: Ctx -> Int -> Request -> Effect (Either String (Either Result { task :: Task, line :: Line }))
decideAndRecord ctx tries request
  | tries <= 0 = pure (Left "the ledger changed under this worker sixteen times; ask once more")
  | otherwise = do
      tE <- readLedger ctx
      case tE of
        Left why -> pure (Left why)
        Right t -> case decide t request of
          Hold rule reason | isJust t.held -> pure (Right (Left (heldAgain rule reason)))
          decision -> do
            now <- nowMs
            let
              l = (built ctx request t decision) { seq = t.seqOf + 1, at = now }
            case foldFrom t [ l ] of
              Left why -> do
                error ("adw-task: a record was not written: " <> why)
                pure (Left why)
              Right t' -> do
                made <- createExclusive (ctx.ledgerDir <> "/" <> slotName l.seq) (encodeLine l)
                if made then pure (Right (Right { task: t', line: l }))
                else decideAndRecord ctx (tries - 1) request

-- Each warning is a record, written once (the ledger refuses a second record).
warnAll :: Ctx -> Array String -> Effect (Array String)
warnAll ctx warnings = traverse warn warnings
  where
  warn resource = do
    rE <- record ctx 16 (\t -> pure (Right (blank { seq = t.seqOf + 1, kind = "warned", resource = resource })))
    pure
      ( case rE of
          Left _ -> ""
          Right _ -> "warned: 80 per cent of the " <> resource <> " allowance is used"
      )

-- -- -- waiting and settling

-- Wait for the receipt of a reserved request and settle from it. A child that
-- is gone and left no receipt holds the task: the reservation stays open.
waitAndSettle :: Ctx -> String -> Effect Result
waitAndSettle ctx request = waitWith Nothing 0 0.0 ctx request

-- The same, looking at the report of a job while its provider runs (ADW.Task.Live): a
-- look at every poll. WRAPPER is the pid of the child wrapper this controller launched (0 when
-- it is not known: a reservation found open by a later controller). SPAWNEDAT is when the child
-- was launched.
waitWith :: Maybe Live.Target -> Int -> Number -> Ctx -> String -> Effect Result
waitWith live wrapper spawnedAt ctx request = loop Live.unseen 0
  where
  loop seen tries = do
    -- The report of the job is looked at first, at every poll, when there is one to look
    -- at (ADW.Task.Live: a small file read, never written here): a job that ended between
    -- two polls is said by its end here, short as it was.
    seen' <- case live of
      Just target -> Live.watch target spawnedAt seen
      Nothing -> pure seen
    -- The child is looked at FIRST, and its receipt after: a child that writes its receipt
    -- and ends between the two looks is read as ended with a receipt, never as gone
    -- without one.
    started <- pathExists (pidPath ctx request)
    pidText <-
      if started then readText (pidPath ctx request)
      else pure ""
    alive <-
      if started then pidAlive (readPid pidText)
      else pure true
    there <- pathExists (receiptPath ctx request)
    if there then settle
    else do
      -- The wrapper is asked about its child only when the child wrote no pid file in the two
      -- seconds: while the wrapper lives, the child is starting, not lost.
      wrapperAlive <-
        if started || tries < 40 || wrapper <= 0 then pure false
        else pidAlive wrapper
      let
        -- A child gone without a receipt (after a moment), or one that never started (two seconds —
        -- unless the wrapper that runs it is still alive: a start that is slow is not a child lost;
        -- thirty seconds then). The two seconds were a latency taken for a fact: a job was held as
        -- `unknown-outcome` seconds after its launch on a machine that carried many sessions
        -- (2026-12-14, once, in a test); the hold says now what was seen, so the next one is read.
        lost = (started && not alive && tries >= 4) || (not started && tries >= 40 && (not wrapperAlive || tries >= 600))
        wrapperSaid =
          if wrapper > 0 then "the wrapper (pid " <> show wrapper <> ")" else "the wrapper (its pid is not known)"

        whatWasSeen =
          if started then "its child (pid " <> show (readPid pidText) <> ") is gone and wrote no receipt"
          else if tries >= 600 then "30 s after its launch " <> wrapperSaid <> " wrote no pid file"
          else wrapperSaid <> " is gone and wrote no pid file"
      if lost then do
        _ <- hold (request <> " is reserved and " <> whatWasSeen <> ": whether it ran is not known")
        pure { code: 6, launches: 0, kind: "held", said: [ "the reservation of " <> request <> " stays open; reconcile it (task reconcile --request " <> request <> ")" ] }
      else do
        sleepMs pollMs
        loop seen' (tries + 1)

  settle = do
    text <- readText (receiptPath ctx request)
    case readReceipt text of
      Left why -> do
        _ <- hold ("the receipt of " <> request <> " cannot be read (" <> why <> ")")
        pure { code: 6, launches: 0, kind: "held", said: [ "the receipt cannot be read: " <> why ] }
      Right receipt -> do
        let
          timeMs = round (receipt.endedAt - receipt.startedAt)
        -- What this settlement is measured against, read before it is written: the reservation
        -- of the attempt, and the allowance of tokens of the task. A job of a model can use
        -- many times what it reserved — the real run ebd9055c/229880c5 reserved 100,000 tokens
        -- for a build that reported 27,588,752 — and the task learns of it here: it is said
        -- as it is settled, not left for a hold on the next request (RFC-056, 2026-12-14).
        beforeE <- readLedger ctx
        let
          reserved = case beforeE of
            Right t | Just a <- findAttempt t request -> a.tokens
            _ -> unknownTokens

          allowance = case beforeE of
            Right t -> t.tokens
            _ -> unknownTokens

          usedBefore = case beforeE of
            Right t -> (used t).tokens
            _ -> 0

          -- reported usage above the reservation; the allowance passed once this usage is charged
          overReservation =
            if receipt.tokens >= 0 && reserved >= 0 && receipt.tokens > reserved then Just (receipt.tokens - reserved)
            else Nothing

          passedAllowance =
            allowance >= 0 && receipt.tokens >= 0 && (usedBefore - (if reserved >= 0 then reserved else 0) + receipt.tokens) > allowance

          overAllowance = usedBefore - (if reserved >= 0 then reserved else 0) + receipt.tokens - allowance

          -- a ratio rounded to one decimal: 650 for 600 is `1.1`, not `1.0`; a whole one has no decimal
          times n d = tenths (round (toNumber n * 10.0 / toNumber d))
        rE <- record ctx 16 (\t -> pure (Right (stampSettled ctx t request (blank { seq = t.seqOf + 1, kind = "settled", request = request, exitCode = receipt.exitCode
          , timeMs = timeMs, tokens = receipt.tokens, cached = receipt.cached, credits = receipt.credits, costSource = receipt.costSource
          , model = receipt.model, how = "receipt" }))))
        case rE of
          -- The ledger refused the settlement (a receipt of another model, a malformed count): the
          -- reservation stays open, and the task is held until it is reconciled.
          Left why -> do
            _ <- hold ("the receipt of " <> request <> " was refused by the ledger (" <> why <> ")")
            pure
              { code: 6, launches: 0, kind: "held"
              , said: [ "the receipt of " <> request <> " cannot be settled: " <> why
                  , "the reservation stays open; reconcile it (task reconcile --request " <> request <> ")" ]
              }
          Right _ -> pure
            { code: if receipt.exitCode == 0 then 0 else 1
            , launches: 0
            , kind: "settled"
            , said:
                [ request <> " ended with exit code " <> show receipt.exitCode <> " after " <> show timeMs <> " ms; "
                    <> (if receipt.tokens == unknownTokens then "its tokens are unknown (it reported none)"
                        else if receipt.stopped == "" then "it reported " <> show receipt.tokens <> " tokens"
                        else
                          -- A usage that is not the whole of what the job used: said so, where the number is read.
                          "it reported at least " <> show receipt.tokens <> " tokens ("
                            <> (if receipt.stopped == "token-limit" then "it was stopped at its limit of tokens in flight: a lower bound" else "stopped: " <> receipt.stopped)
                            <> ")")
                    <> "; "
                    <> (if receipt.credits == unknownCredits then "its cost is unknown (none was supplied)"
                        else "its cost is " <> show receipt.credits <> " USD, by " <> costBy receipt.costSource
                            <> " (the cost of the provider: not a credit of another program)")
                    <> "; settled"
                    <> (case overReservation of
                        Just by -> "; it passed its reservation of " <> show reserved <> " tokens by " <> show by <> " (" <> times receipt.tokens reserved <> " times it)"
                        Nothing -> "")
                    <> ( if passedAllowance then
                          "; the allowance of tokens of the task is passed by " <> show overAllowance
                            <> " (" <> times (allowance + overAllowance) allowance <> " times it): nothing more is launched in it until the allowance is extended (task extend)"
                        else ""
                      )
                    <> (if receipt.exitCode == 0 then "" else "; what the command printed is in " <> logPath ctx request)
                ]
            }

  -- A ratio given in tenths, as it reads: 60 is `6` and 11 is `1.1`.
  tenths t = if mod t 10 == 0 then show (t / 10) else show (t / 10) <> "." <> show (mod t 10)

  hold reason =
    record ctx 16 (\t -> pure (Right (blank { seq = t.seqOf + 1, kind = "held", request = request, rule = "unknown-outcome", reason = reason })))

-- An open reservation whose outcome nobody can know is settled as abandoned:
-- the time it reserved is charged, the tokens stay unknown, and a hold that
-- waited for this reconciliation ends with it (the ledger does that).
settleAbandoned :: Ctx -> String -> Effect Result
settleAbandoned ctx request = do
  tE <- readLedger ctx
  case tE of
    Left why -> pure (refused 2 why)
    Right t -> case findAttempt t request of
      Just a | a.state == "open" -> do
        rE <- record ctx 16 (\t' -> pure (Right (stampSettled ctx t' request (blank { kind = "settled", request = request, exitCode = -1, timeMs = a.timeMs
          , tokens = a.tokens, cached = unknownTokens, credits = unknownCredits, how = "abandoned", by = "reconciled" }))))
        case rE of
          Left why -> pure (refused 2 why)
          Right _ -> pure
            { code: 0, launches: 0, kind: "reconciled"
            , said: [ request <> " is settled as abandoned: the " <> show a.timeMs <> " ms it reserved are charged; nothing was launched" ]
            }
      _ -> pure (refused 2 ("no open reservation of `" <> request <> "` is there to reconcile"))

-- Who says what the cost is.
costBy :: String -> String
costBy source = case source of
  "receipt" -> "its receipt"
  "report" -> "a report given by hand"
  other -> other

refused :: Int -> String -> Result
refused code text = { code, launches: 0, kind: "refused", said: [ text ] }

internal :: String -> Result
internal text = { code: 3, launches: 0, kind: "internal", said: [ "the controller stopped on a state it cannot handle: " <> text ] }
