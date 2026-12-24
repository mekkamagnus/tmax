-- ADW.Gate.CLI — the entry point of the gate stage (RFC-056 phase 2), opt-in:
--   bun adws/engine/bundle/adw-gate.js start   --id <workspace id> [--agents-dir <dir>] -- <command…>
--   bun adws/engine/bundle/adw-gate.js resume  --id <workspace id> [--reconcile]
--   bun adws/engine/bundle/adw-gate.js status  --id <workspace id>
--   bun adws/engine/bundle/adw-gate.js shadow  --id <workspace id> [--reconcile] [--json]
-- The phase-one replay (bundle/adw-replay.js) is not touched by this.
--
-- Exit codes: 0 the stage passed (or the look ended); 1 the stage failed;
-- 2 refused (the usage, or a workspace that cannot stand); 3 the controller
-- stopped on a state it cannot handle; 4 `start` on a stage that was started
-- already; 5 another owner holds the lease; 6 held for a reconciliation.
module ADW.Gate.CLI (main, usage) where

import Prelude

import Data.Array (drop, elem, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), fromMaybe)
import Data.Int (fromString)
import Data.String.Common (joinWith)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (argv, setExitCode)
import ADW.Host (appendLine, getEnv, nowMs, pathExists, putEnv, readText, runLogged, sleepMs, thisPid, writeAtomic)
import ADW.Json (decInt, decNum, decObj, decStr, enc, jArr, jInt, jNull, jNum, jStr, parse, stringify)
import ADW.Task.Ledger (unknownCredits, unknownTokens)
import ADW.Task.Run (encodeReceipt) as TaskReceipt
import ADW.Task.CLI (task) as Task
import ADW.GLM (run) as Glm
import ADW.Codex (run) as Codex
import ADW.Ledger.CLI (ledger)
import ADW.Private (record, release, make, handTo, recordPath) as Private
import ADW.Flow.CLI (flow)
import ADW.Launch (launch)
import ADW.Trigger.CLI (trigger)
import ADW.Workspace (safeName)
import ADW.Workspace.CLI (runCommand, ws)

import ADW.Gate.Check (Checked, projection)
import ADW.Gate.Journal (Position)
import ADW.Gate.Plan (Plan(..), plan, sayPlan)
import ADW.Gate.Run (Args, Ctx, Mode(..), Outcome, Seen, acquire, emit, held, checkFiles, ctxOf, drive, factsOf, observe, openJournal, over, paths, refused, internal)
import Data.Argonaut.Core (Json)
import ADW.Policy (policy)

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-gate.js <start|resume|status|shadow> --id <workspace id> [options]\n"
    <> "  The gate stage (RFC-056 phase 2), opt-in: one local command, run as a supervised child of the\n"
    <> "  workspace agents/<id>/ (adw-state.json of the TypeScript runner). Decisions are in PureScript.\n"
    <> "    start   --id <id> [--agents-dir <dir>] -- <command…>   reserve, start, wait, record the outcome\n"
    <> "    resume  --id <id> [--agents-dir <dir>] [--reconcile] [--wait <ms>]   take over after an interruption\n"
    <> "    status  --id <id> [--agents-dir <dir>]                read only: the stage as it stands\n"
    <> "    shadow  --id <id> [--agents-dir <dir>] [--reconcile]  read only: what would run; nothing runs\n"
    <> "  --reconcile   records `abandoned` for the command that is held, and opens the next attempt\n"
    <> "  --wait <ms>    while another owner is alive, wait that long for the lease before refusing\n"
    <> "  --json        print the report as JSON (schema 1)\n"
    <> "  exit: 0 passed, 1 failed, 2 refused, 3 stopped, 4 started already, 5 owned by another, 6 held"

data Command
  = Run Args
  | TaskOf (Array String)
  | Glm (Array String) -- the builder stage: one bounded job of a model (ADW.GLM)
  | Codex (Array String) -- the stage of a job of Codex (ADW.Codex)
  | Ws (Array String) -- the `ws` commands: workspaces (ADW.Workspace.CLI)
  | RunOf (Array String) -- the `run` commands: runs (ADW.Workspace.CLI, ADW.Run)
  | LedgerOf (Array String) -- the `ledger` commands: the committed record of runs (ADW.Ledger.CLI)
  | FlowOf (Array String) -- the `flow` commands: workflows of typed steps in a run (ADW.Flow.CLI)
  | TriggerOf (Array String) -- the `trigger` commands: local triggers of workflows, opt-in (ADW.Trigger.CLI)
  | LaunchOf (Array String) -- `launch`: the door of a caller, the default since SPEC-885 (ADW.Launch)
  | Child
      { receipt :: String
      , logFile :: String
      , usageFile :: Maybe String -- where the command reports its tokens (a task request)
      , pidFile :: Maybe String -- where the child writes its pid as it starts
      , accountHome :: Boolean -- `--home account`: a job of a model keeps the HOME of the account (its key is there); any other command gets a private home
      , command :: Array String
      }

main :: Effect Unit
main = do
  started <- nowMs
  words' <- drop 2 <$> argv
  case parseCommand words' of
    Left why -> do
      error ("adw-gate: " <> why)
      error usage
      setExitCode 2
    Right (TaskOf words'') -> Task.task words''
    Right (Glm words'') -> Glm.run words''
    Right (Codex words'') -> Codex.run words''
    Right (Ws words'') -> ws words''
    Right (RunOf words'') -> runCommand words''
    Right (LedgerOf words'') -> ledger words''
    Right (FlowOf words'') -> flow words''
    Right (TriggerOf words'') -> trigger words''
    Right (LaunchOf words'') -> launch words''
    Right (Child { receipt, logFile, usageFile, pidFile, accountHome, command }) -> child { receipt, logFile, usageFile, pidFile, accountHome, command }
    Right (Run args)
      -- An id a path is made of is a name a workspace can have: no slash, no `..`.
      | not (safeName args.id) -> do
          error ("adw-gate: `" <> args.id <> "` is not a name a workspace can have: no slash, no `..`, never empty")
          setExitCode 2
    Right (Run args) -> do
      r <- run args
      tell args started r.out r.position
      setExitCode r.out.code

-- -- -- arguments

flags :: Array String
flags = [ "--id", "--agents-dir", "--reconcile", "--wait", "--json", "--" ]

parseCommand :: Array String -> Either String Command
parseCommand words' = case uncons words' of
  Nothing -> Left "no command"
  Just { head, tail } -> case head of
    "child" -> parseChild tail Nothing Nothing Nothing Nothing false []
    "task" -> Right (TaskOf tail)
    "glm" -> Right (Glm tail)
    "codex" -> Right (Codex tail)
    "ws" -> Right (Ws tail)
    "run" -> Right (RunOf tail)
    "ledger" -> Right (LedgerOf tail)
    "flow" -> Right (FlowOf tail)
    "trigger" -> Right (TriggerOf tail)
    "launch" -> Right (LaunchOf tail)
    "start" -> parseRun Start tail defaults
    "resume" -> parseRun Resume tail defaults
    "status" -> parseRun Status tail defaults
    "shadow" -> parseRun Shadow tail defaults
    other -> Left ("unknown command `" <> other <> "`")
  where
  defaults =
    { agentsDir: "agents", id: "", reconcile: false, asJson: false, waitMs: 0, command: [] :: Array String }

parseRun :: Mode -> Array String -> { agentsDir :: String, id :: String, reconcile :: Boolean, asJson :: Boolean, waitMs :: Int, command :: Array String } -> Either String Command
parseRun mode words' a = case uncons words' of
  Nothing ->
    if a.id == "" then Left "no --id <workspace id>"
    else Right (Run { mode, id: a.id, agentsDir: a.agentsDir, reconcile: a.reconcile, asJson: a.asJson, waitMs: a.waitMs, command: a.command })
  Just { head, tail } -> case head of
    "--" -> parseRun mode [] a { command = tail }
    "--reconcile" -> parseRun mode tail a { reconcile = true }
    "--wait" -> withValue head tail \v more -> parseRun mode more a { waitMs = fromMaybe 0 (fromString v) }
    "--json" -> parseRun mode tail a { asJson = true }
    "--id" -> withValue head tail \v more -> parseRun mode more a { id = v }
    "--agents-dir" -> withValue head tail \v more -> parseRun mode more a { agentsDir = v }
    other -> Left ("unknown argument `" <> other <> "`")
  where
  withValue flag xs k = case uncons xs of
    Just { head: v, tail: more } | not (elem v flags) -> k v more
    _ -> Left (flag <> " needs a value")

parseChild :: Array String -> Maybe String -> Maybe String -> Maybe String -> Maybe String -> Boolean -> Array String -> Either String Command
parseChild words' receipt logFile usageFile pidFile accountHome command = case uncons words' of
  Nothing -> case receipt, logFile of
    Just r, Just l -> Right (Child { receipt: r, logFile: l, usageFile, pidFile, accountHome, command })
    Nothing, _ -> Left "child: no --receipt <file>"
    _, Nothing -> Left "child: no --log <file>"
  Just { head, tail } -> case head of
    "--receipt" -> withValue head tail \v more -> parseChild more (Just v) logFile usageFile pidFile accountHome command
    "--log" -> withValue head tail \v more -> parseChild more receipt (Just v) usageFile pidFile accountHome command
    "--usage" -> withValue head tail \v more -> parseChild more receipt logFile (Just v) pidFile accountHome command
    "--pid" -> withValue head tail \v more -> parseChild more receipt logFile usageFile (Just v) accountHome command
    "--home" -> withValue head tail \v more ->
      if v == "account" then parseChild more receipt logFile usageFile pidFile true command
      else if v == "private" then parseChild more receipt logFile usageFile pidFile false command
      else Left ("child: --home takes `account` (a job of a model: the HOME of the account) or `private` (any other command), not `" <> v <> "`")
    "--" -> parseChild [] receipt logFile usageFile pidFile accountHome tail
    other -> Left ("child: unknown argument `" <> other <> "`")
  where
  withValue flag xs k = case uncons xs of
    Just { head: v, tail: more } -> k v more
    Nothing -> Left ("child: " <> flag <> " needs a value")

-- -- -- the child wrapper: runs the command to its end and writes the receipt
--
-- The command never sees the home, the temp folder or the socket of whoever started the engine
-- (RFC-056 §3; ADW.Private): the wrapper makes a private pair for it, hands it to it through the
-- environment, and removes it when the command has ended and left nothing in it. The receipt is
-- written LAST: who reads it knows that the pair was released.

child ::
  { receipt :: String, logFile :: String, usageFile :: Maybe String, pidFile :: Maybe String, accountHome :: Boolean, command :: Array String } ->
  Effect Unit
child c = case uncons c.command of
  Nothing -> do
    error "adw-gate child: no command after `--`"
    setExitCode 2
  Just { head: cmd, tail: args } -> do
    -- The hook of a test: the wrapper waits before it writes its pid, as a start that is slow does
    -- (ADW_TEST_HOOKS=1 and ADW_TEST_CHILD_DELAY_MS).
    hooked <- getEnv "ADW_TEST_HOOKS"
    delay <- getEnv "ADW_TEST_CHILD_DELAY_MS"
    case hooked, fromString (fromMaybe "" delay) of
      Just "1", Just ms | ms > 0 -> void (sleepMs ms)
      _, _ -> pure unit
    pid <- thisPid
    -- The private pair of this request, and its record beside the receipt: made before anything runs.
    pairE <- Private.make
    recordedE <- case pairE of
      Left why -> pure (Left why)
      Right pair -> Private.record c.receipt pair pid
    case pairE, recordedE of
      Right pair, Right _ -> withPair cmd args pair pid
      Left why, _ -> refusedPair why
      _, Left why -> refusedPair why
  where
  -- Nothing runs without its private pair: the wrapper ends with 2 and writes no receipt (the
  -- controller holds the request, as for a wrapper that is gone).
  refusedPair why = do
    error ("adw-gate child: " <> why)
    setExitCode 2

  withPair cmd args pair pid = do
    Private.handTo c.accountHome pair
    startedAt <- nowMs
    -- The pid is on disk before the command runs: the controller knows whom it waits for.
    case c.pidFile of
      Just p -> writeAtomic p (show pid)
      Nothing -> pure unit
    case c.usageFile of
      Just u -> putEnv "ADW_TASK_USAGE" u
      Nothing -> pure unit
    code <- runLogged c.logFile cmd args
    endedAt <- nowMs
    -- The receipt is the result, whoever reads it: an owner or the next one.
    receiptText <- case c.usageFile of
      Nothing -> pure (TaskReceipt.encodeReceipt { pid, exitCode: code, startedAt, endedAt, tokens: unknownTokens, cached: unknownTokens, credits: unknownCredits, costSource: "", model: "", stopped: "" })
      Just u -> do
        there <- pathExists u
        text <-
          if there then readText u
          else pure ""
        pure
          ( TaskReceipt.encodeReceipt
              { pid, exitCode: code, startedAt, endedAt
              , tokens: usageField false text, cached: usageField true text
              , credits: usageCredits text, costSource: usageText "costSource" text, model: usageText "model" text
              -- why the usage is a lower bound, when the command says so (a job stopped at its limit of tokens in flight)
              , stopped: usageText "stopped" text
              }
          )
    -- The pair is released before the receipt is written. A half that holds something stays (something
    -- may live under it): it is said in the log of the request, with its record, and the next request of
    -- the task removes it when it is empty and its wrapper is gone.
    released <- Private.release (Private.recordPath c.receipt)
    case released.said of
      [] -> pure unit
      said -> appendLine c.logFile (joinWith "\n" said <> "\n")
    writeAtomic c.receipt receiptText
    setExitCode (if code < 0 then 1 else code)

-- The credits the command reported in its usage file, in dollars: unknown (-1)
-- when it reported none that can be read.
usageCredits :: String -> Number
usageCredits text = case parse text >>= decObj "the usage file" >>= decNum "credits" of
  Right n | n >= 0.0 -> n
  _ -> unknownCredits

-- A word the command reported in its usage file (the source of its credits, the
-- model it names): empty when it reported none.
usageText :: String -> String -> String
usageText key text = case parse text >>= decObj "the usage file" >>= decStr key of
  Right s -> s
  Left _ -> ""

-- What the command reported in its usage file: the tokens (input and output) or
-- the cached tokens. Unknown (-1) when it reported nothing that can be read.
usageField :: Boolean -> String -> Int
usageField cached text = case parse text >>= decObj "the usage file" of
  Left _ -> unknownTokens
  Right o ->
    let
      input = orZero (decInt "inputTokens" o)

      output = orZero (decInt "outputTokens" o)

      cachedTokens = orZero (decInt "cachedTokens" o)
    in
      if cached then cachedTokens
      else input + output
  where
  orZero result = case result of
    Left _ -> 0
    Right a -> a

-- -- -- the four modes

type Report = { out :: Outcome, position :: Maybe Position }

run :: Args -> Effect Report
run args = do
  ctx <- ctxOf args
  checkedE <- checkFiles ctx
  case checkedE of
    Left why -> pure { out: refused 2 why, position: Nothing }
    Right checked -> case args.mode of
      Shadow -> look ctx args.reconcile "shadow" checked
      Status -> look ctx false "status" checked
      _ -> own ctx args.mode args.reconcile checked

-- A read-only look: nothing is written, nothing is started, no lease is taken.
look :: Ctx -> Boolean -> String -> Checked -> Effect Report
look ctx reconcile kind checked = do
  seenE <- observe ctx reconcile checked
  case seenE of
    Left why -> pure { out: refused 2 why, position: Just checked.position }
    Right seen -> pure
      { out:
          { code: 0
          , launches: 0
          , kind
          , said:
              [ leaseLine seen ] <> map (\s -> "next: " <> s) (sayPlan checked.position seen.plan)
          }
      , position: Just checked.position
      }

leaseLine :: Seen -> String
leaseLine seen = "the lease: " <> case seen.checked.lease of
  Nothing -> "no owner ever took it"
  Just l -> "pid " <> show l.owner <> ", generation " <> show l.gen <> " (" <> (if seen.leaseOwnerAlive then "alive" else "dead") <> ")"

-- start and resume: take the lease, record it, and do what the plan says.
own :: Ctx -> Mode -> Boolean -> Checked -> Effect Report
own ctx mode reconcile checked = do
  if mode == Start && checked.position.run /= "" then
    pure { out: refused 4 "this stage was started already: resume it", position: Just checked.position }
  else ownStage ctx mode reconcile checked

ownStage :: Ctx -> Mode -> Boolean -> Checked -> Effect Report
ownStage ctx mode reconcile checked = do
  facts <- factsOf ctx checked.position
  case plan { reconcile } checked.position facts of
    Finished outcome -> pure { out: over outcome 0 [], position: Just checked.position }
    -- A hold on record that is not reconciled is said and nothing is taken:
    -- no lease, no launch, no line in the journal.
    Hold reason | not reconcile && isJustHeld checked.position ->
      pure { out: held reason 0 [], position: Just checked.position }
    _ -> do
      takenE <- acquire ctx mode checked.position
      case takenE of
        Left out -> pure { out, position: Just checked.position }
        Right taken -> do
          -- The journal is read AGAIN, under the lease. The position read before
          -- the lease may be old: another owner may have finished the stage while
          -- this contender waited for the lease. Nothing is appended from the old one.
          freshE <- checkFiles ctx
          case freshE of
            Left why -> pure { out: refused 2 why, position: Just checked.position }
            Right fresh -> do
              openedE <- openJournal ctx fresh.position taken.mine
              case openedE of
                Left why -> pure { out: internal why, position: Just fresh.position }
                Right p -> do
                  now <- factsOf ctx p
                  case plan { reconcile } p now of
                    -- Another owner finished it: this owner releases the lease and launches nothing.
                    Finished outcome -> do
                      released <- emit ctx p "lease-released" identity
                      case released of
                        Left why -> pure { out: internal why, position: Just p }
                        Right _ ->
                          pure
                            { out: over outcome 0 [ "the stage was finished by another owner while this one waited" ]
                            , position: Just p
                            }
                    _ -> do
                      out <- drive ctx p
                      finalE <- checkFiles ctx
                      pure
                        { out
                        , position: case finalE of
                            Right final -> Just final.position
                            Left _ -> Just p
                        }

isJustHeld :: Position -> Boolean
isJustHeld p = case p.held of
  Just _ -> true
  Nothing -> false

-- -- -- the report

tell :: Args -> Number -> Outcome -> Maybe Position -> Effect Unit
tell args started out position = do
  now <- nowMs
  let
    elapsed = now - started

    p = paths args.agentsDir args.id
  if args.asJson then log (stringify (jsonOf args elapsed out position))
    else
      log
        ( joinLines
            ( [ "adw-gate (RFC-056 phase 2, policy " <> policy.version <> ") — the stage \"gate\" of run " <> args.id
                  <> ", workspace " <> p.dir
              , "mode: " <> modeName args.mode <> "; owner of this invocation: the process that wrote the journal"
              ]
                <> map (\s -> "- " <> s) out.said
                <> positionLines position
                <> [ "exit " <> show out.code <> " (" <> out.kind <> "); launches by this invocation: " <> show out.launches
                      <> "; this invocation took " <> show elapsed <> " ms"
                  ]
            )
        )

joinLines :: Array String -> String
joinLines = joinWith "\n"

modeName :: Mode -> String
modeName Start = "start"
modeName Resume = "resume"
modeName Status = "status"
modeName Shadow = "shadow"

positionLines :: Maybe Position -> Array String
positionLines Nothing = []
positionLines (Just p) =
  [ "the stage as the journal stands it: generation " <> show p.gen <> ", journal seq " <> show p.seq <> ", "
      <> show p.attempts <> " attempt(s): " <> commands
  ]
  where
  commands = case p.pending of
    Nothing -> case p.lastOutcome of
      Just { command, outcome } -> command <> " " <> outcome
      Nothing -> "no command"
    Just pend -> case pend.ended of
      Just { exitCode } -> pend.command <> " ended with exit code " <> show exitCode
      Nothing -> pend.command <> " open (" <> attemptLine pend.attempt <> ")"

attemptLine :: Int -> String
attemptLine n = "attempt " <> show n

jsonOf :: Args -> Number -> Outcome -> Maybe Position -> Json
jsonOf args elapsed out position = enc
  [ { k: "tool", v: jStr "adw-gate" }
  , { k: "schema", v: jInt 1 }
  , { k: "mode", v: jStr (modeName args.mode) }
  , { k: "run", v: jStr args.id }
  , { k: "stage", v: jStr "gate" }
  , { k: "policy", v: jStr policy.version }
  , { k: "exit", v: jInt out.code }
  , { k: "kind", v: jStr out.kind }
  , { k: "launches", v: jInt out.launches }
  , { k: "said", v: jArr (map jStr out.said) }
  , { k: "elapsedMs", v: jNum elapsed }
  , { k: "position", v: case position of
      Nothing -> jNull
      Just p -> enc (projection p) }
  ]
