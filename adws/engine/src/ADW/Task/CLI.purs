-- ADW.Task.CLI — the `task` commands of bundle/adw-gate.js: the controls of
-- exploration and the tracking of usage of one task (RFC-056 §4.1 and §5), opt-in.
--   task open      --id <id> --calls <n> --time-ms <n> [--tokens <n>] [--by <who>]
--   task ask       --id <id> --request <id> --kind <search|read|delegate|tool|check> … -- <command…>
--   task job       --id <id> --request <id> --route <codex-first|glm-auto> --role <build|review> --prompt <file>
--                  --out <new folder> --cwd <folder> (and the five flags of a delegation) [--shadow]
--                  a job of a model: where it goes is decided before its reservation (ADW.Task.Job)
--   task status    --id <id> [--json]
--   task extend    --id <id> --by <who> --calls <n> --time-ms <n> --reason <why>
--   task approve   --id <id> --request <id> --by <who>
--   task outcome   --id <id> --request <id> --used <used|unused|unknown>
--   task report    --id <id> --request <id> --input <n> --output <n> [--credits-milli <n>]
--   task reconcile --id <id> --request <id>
--   task shadow    the flags of `ask`: what would be decided; nothing is written or started
module ADW.Task.CLI (task, usage, opened) where

import Prelude

import Data.Argonaut.Core (Json)
import Data.Array (concatMap, elem, filter, length, nub, reverse, uncons)
import Data.Either (Either(..))
import Data.Int (fromString, toNumber)
import Data.Maybe (Maybe(..), fromMaybe, isJust)
import Data.Number (fromString) as Number
import Data.String (length) as Str
import Data.String.Common (joinWith)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (setExitCode)

import ADW.Json (enc, jArr, jBool, jInt, jNull, jNum, jStr, stringify)
import ADW.Task.Decide (Group, Request, usageOf, used)
import ADW.Task.Ledger (Attempt, Line, Task, blank, requestKinds, unknownCredits, unknownTokens)
import ADW.Task.Run (Ctx, Result, ctxOf, dispatch, readLedger, record, runIsEnded, settleAbandoned, stamp)
import ADW.Ledger (syncRun)
import ADW.Host (exitCodeIs)
import ADW.Args (givenOrNothing)
import ADW.Workspace (checkStage)
import ADW.Task.Job (job) as Job

type Flags = Array { k :: String, v :: String }

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-gate.js task <open|ask|status|extend|approve|outcome|report|reconcile|shadow> --id <id> [options]\n"
    <> "  The controls of exploration of one task (RFC-056 §4.1), opt-in. A request is launched only after\n"
    <> "  its reservation is a record of the ledger of the task (agents/<id>/p2-task/ledger/).\n"
    <> "    open      --calls <n> --time-ms <n> [--tokens <n>] [--by <who>]      the allowances of the task\n"
    <> "    ask       --request <id> --kind <kind> [the fields of the kind] [--estimate-ms <n> --estimate-tokens <n>]\n"
    <> "              [--role <role> --provider <p> --model <m>] -- <command…>\n"
    <> "    status    [--json]\n"
    <> "    extend    --by <who> [--calls <n>] [--time-ms <n>] [--tokens <n>] --reason <why>   at most twice the opening allowance\n"
    <> "    approve   --request <id> --gap <the gap as the request names it> --by <who>   a new tool, before its launch\n"
    <> "    outcome   --request <id> --used <used|unused|unknown>              whether a delegation's result was used\n"
    <> "    report    --request <id> --input <n> --output <n> [--cached <n>] [--credits-milli <n>]   usage the receipt did not\n"
    <> "              carry; counted once. The tokens must be given (an explicit 0 reports zero)\n"
    <> "    reconcile --request <id>                                            an open reservation nobody can settle: charged as abandoned\n"
    <> "    shadow    the flags of `ask`: the decision only; nothing is written or started\n"
    <> "  Kinds of request: search (--question --target); read (besides: --why-broad, and --after <a search of\n"
    <> "  this task that ended>); delegate (besides:\n"
    <> "  --reason --scope --expect --stop); tool (--checked <the existing option tried> [--new-tool]); check.\n"
    <> "  The command may report its tokens: it writes { inputTokens, outputTokens, cachedTokens } to the file\n"
    <> "  named by ADW_TASK_USAGE. Roles: build | explore | monitor | review | correct.\n"
    <> "  --ledger-dir <folder>  where the committed record of the run goes (default <agents-dir>/ledger);\n"
    <> "  --no-ledger            this command writes nothing there (the next one that writes takes every record).\n"
    <> "  Exit: 0 done, 1 the command failed, 2 refused, 3 stopped, 4 denied, 6 held."

task :: Array String -> Effect Unit
task words' = case parse words' of
  Left why -> do
    error ("adw-task: " <> why)
    error usage
    setExitCode 2
  Right p
    | p.sub == "" -> do
        error usage
        setExitCode 2
    | f "id" "" p.flags == "" -> do
        error "adw-task: no --id <workspace id>"
        setExitCode 2
    -- The task is read where its workspace keeps it: at the root of the folder (the old
    -- layout), or under a run of it (the new layout: the run given, or the latest). A
    -- workspace that cannot be read as either is refused.
    | otherwise -> do
        ctxE <- ctxOf (f "agents-dir" "agents" p.flags) (f "id" "" p.flags) (givenOrNothing (f "run" "" p.flags))
        case ctxE of
          Left why -> do
            error ("adw-task: " <> why)
            setExitCode 2
          Right ctx -> do
            -- A run that was ended is over: nothing more is written in its ledger and nothing
            -- is dispatched in it. Only its status is still read.
            endedE <- if ctx.run == "" || p.sub == "status" then pure (Right false) else runIsEnded ctx
            case endedE of
              Left why -> do
                error ("adw-task: " <> why)
                setExitCode 2
              Right true -> do
                error
                  ( "adw-task: the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " was ended (a record of its ledger says so): "
                      <> "nothing is written in it and nothing is dispatched in it. A new run starts with `run new --id " <> ctx.workspace <> "`."
                  )
                setExitCode 2
              Right false -> do
                commandOf ctx p.sub p.flags p.command
                mirrorOf ctx p.sub p.flags
  where
  commandOf ctx sub flags command = case sub of
      "open" -> opened ctx flags
      "job" -> job ctx flags (on "--shadow" flags) (if on "--shadow" flags then pure unit else mirrorOf ctx "job-ended" flags)
      "ask" -> ask ctx flags command false
      "shadow" -> ask ctx flags command true
      "status" -> status ctx flags
      "extend" -> case wholeFlags flags [ "--calls", "--time-ms", "--tokens" ] of
        Left why -> do
          error ("adw-task: " <> why)
          setExitCode 2
        Right _ ->
          plain ctx "extended"
            (\b -> b { by = f "by" "" flags, calls = fi "calls" 0 flags, timeMs = fi "time-ms" 0 flags, tokens = fi "tokens" 0 flags, reason = f "reason" "" flags })
      "approve" -> plain ctx "approved" (\b -> b { request = f "request" "" flags, note = f "gap" "" flags, by = f "by" "" flags })
      "outcome" -> plain ctx "delegation" (\b -> b { request = f "request" "" flags, used = f "used" "" flags, note = f "note" "" flags })
      "report" -> case reportOf flags of
        Left why -> do
          error ("adw-task: " <> why)
          setExitCode 2
        Right fill ->
          if f "request" "" flags == "" then do
            error "adw-task: no --request <id>"
            setExitCode 2
          else plain ctx "reported" fill
      "reconcile" -> do
        r <- settleAbandoned ctx (f "request" "" flags)
        say r
        setExitCode r.code
      other -> do
        error ("adw-task: unknown task command `" <> other <> "`")
        setExitCode 2


-- After a command that changed a run, what changed is written to the ledger of agents
-- (agents/ledger/: RFC-036; ADW.Ledger), only in a run of a workspace of the new layout.
-- Status, shadow and a query never write: there is no transition in them. A file of that
-- ledger that cannot be read is said, and a command that ended well then ends with 2.
mirrorOf :: Ctx -> String -> Flags -> Effect Unit
mirrorOf ctx sub flags
  | ctx.run == "" = pure unit
  -- Status and shadow never write. A job writes its own record when it ends: it may wait
  -- for the quota of Codex, and what follows that wait is its to do.
  | sub == "status" || sub == "shadow" || sub == "job" = pure unit
  | on "--no-ledger" flags = pure unit
  | otherwise = do
      out <- syncRun { ledgerDir: f "ledger-dir" (ctx.agents <> "/ledger") flags, agentsDir: ctx.agents, workspace: ctx.workspace, run: Just ctx.run }
      case out of
        Left why -> do
          code <- exitCodeIs
          error
            ( "adw-ledger: the record of the run in agents/ledger was not written (" <> why <> "): run `ledger sync --id "
                <> ctx.workspace <> " --run " <> ctx.run <> "`"
            )
          if code == 0 then setExitCode 2 else pure unit
        Right { appended }
          | appended > 0 -> error ("adw-ledger: " <> show appended <> " record(s) of this run written to agents/ledger")
          | otherwise -> pure unit

-- -- -- arguments

type Parsed = { sub :: String, flags :: Flags, command :: Array String }

valueFlags :: Array String
valueFlags =
  [ "--id", "--agents-dir", "--request", "--kind", "--question", "--target", "--why-broad", "--reason", "--scope"
  , "--expect", "--stop", "--checked", "--after", "--gap", "--estimate-ms", "--estimate-tokens", "--role", "--provider", "--model"
  , "--findings", "--remaining", "--proposal", "--calls", "--time-ms", "--tokens", "--by", "--used", "--note"
  , "--route", "--prompt", "--out", "--cwd", "--deadline-ms", "--quota-deadline-ms", "--now-ms", "--codex", "--glm", "--max-tokens"
  , "--quota-url", "--quota-settings", "--quota-limit"
  , "--input", "--output", "--cached", "--credits-milli"
  , "--run", "--stage", "--ledger-dir"
  ]

nameFlags :: Array String
nameFlags = [ "--new-tool", "--json", "--shadow", "--no-stamp", "--no-ledger", "--no-token-limit", "--no-quota" ]

parse :: Array String -> Either String Parsed
parse words' = case uncons words' of
  Nothing -> Right { sub: "", flags: [], command: [] }
  Just { head, tail } -> go tail { sub: head, flags: [], command: [] }
  where
  go rest p = case uncons rest of
    Nothing -> Right p
    Just { head, tail } ->
      if head == "--" then Right p { command = tail }
      else if elem head valueFlags then case uncons tail of
        Just { head: v, tail: more } -> go more p { flags = p.flags <> [ { k: head, v } ] }
        Nothing -> Left (head <> " needs a value")
      else if elem head nameFlags then go tail p { flags = p.flags <> [ { k: head, v: "" } ] }
      else Left ("unknown argument `" <> head <> "`")

-- The value a flag was given with, by its name as written (`--calls`); nothing when it was not given.
givenOf :: String -> Flags -> Maybe String
givenOf key flags = map (_.v) (first (\x -> x.k == key) flags)

-- The value of a flag, or its default. A flag given twice keeps its last value.
f :: String -> String -> Flags -> String
f key fallback flags = fromMaybe fallback (map (_.v) (first (\x -> x.k == "--" <> key) (reverse flags)))

-- A whole number, or its default (also when the flag is there and is not one).
fi :: String -> Int -> Flags -> Int
fi key fallback flags = fromMaybe fallback (fromString (f key "" flags))

-- An allowance given on the command line is a whole number of 0 or more, or the command
-- is refused: a number that cannot be read never becomes a silent zero.
wholeFlags :: Flags -> Array String -> Either String Unit
wholeFlags flags keys = go keys
  where
  go rest = case uncons rest of
    Nothing -> Right unit
    Just { head, tail } -> case givenOf head flags of
      Nothing -> go tail
      Just given -> case amountOf given of
        Just _ -> go tail
        Nothing -> Left (head <> " needs a whole number from 0 to " <> show amountLimit <> ", not `" <> given <> "`")

-- The largest amount the commands take: every allowance, estimate and report is
-- at most this, so that twice an allowance (the bound of an extension) is still a
-- whole number: a whole number is 32 bits here, and 2^31 would wrap around.
amountLimit :: Int
amountLimit = 1073741823

amountOf :: String -> Maybe Int
amountOf given = case fromString given of
  Just n | n >= 0 && n <= amountLimit -> Just n
  _ -> Nothing

-- A manual report of usage. Its tokens must be GIVEN (--input and --output): a
-- report without them is refused, and an explicit 0 is a report of zero. The
-- cached tokens and the credits are optional; given, they must be whole.
reportOf :: Flags -> Either String (Line -> Line)
reportOf flags = do
  input <- amount "--input" true flags
  output <- amount "--output" true flags
  cached <- amount "--cached" false flags
  milli <- milliCredits flags
  let
    total = input + output
  Right (\b -> b { request = f "request" "" flags, tokens = total, cached = cached, credits = milli, counted = true
      , how = "reported", by = f "by" "" flags, note = "input " <> show input <> " + output " <> show output })

amount :: String -> Boolean -> Flags -> Either String Int
amount key required flags = case givenOf key flags of
  Nothing ->
    if required then Left (key <> " is missing: a report names its tokens (--input <n> --output <n>); an explicit 0 is a report of zero")
    else Right unknownTokens
  Just given -> case amountOf given of
    Just n -> Right n
    Nothing -> Left (key <> " needs a whole number from 0 to " <> show amountLimit <> ", not `" <> given <> "`")

milliCredits :: Flags -> Either String Number
milliCredits flags = case givenOf "--credits-milli" flags of
  Nothing -> Right unknownCredits
  Just given -> case amountOf given of
    Just m -> Right (toNumber m / 1000.0)
    Nothing -> Left ("--credits-milli needs a whole number from 0 to " <> show amountLimit <> ", not `" <> given <> "`")

on :: String -> Flags -> Boolean
on key flags = f key "" flags /= "" || given
  where
  given = length (filter (\x -> x.k == key) flags) > 0

first :: forall a. (a -> Boolean) -> Array a -> Maybe a
first p xs = case uncons xs of
  Nothing -> Nothing
  Just { head, tail } ->
    if p head then Just head
    else first p tail

-- -- -- opening and the plain records

opened :: Ctx -> Flags -> Effect Unit
opened ctx flags = case wholeFlags flags [ "--calls", "--time-ms", "--tokens" ] of
  Left why -> do
    error ("adw-task: " <> why)
    setExitCode 2
  Right _ -> openedWith ctx flags

openedWith :: Ctx -> Flags -> Effect Unit
openedWith ctx flags = do
  tE <- readLedger ctx
  case tE of
    Right t
      | t.opened && ctx.run /= "" -> resumed t
    _ -> openedNow
  where
  tokens = fi "tokens" unknownTokens flags

  -- The opening of a task and the resume of a run belong to the run, to no stage.
  noStage = (requestOf []) { stage = "", attempt = 0 }

  -- A run worked in again: its ledger, its reservations, its identity and its usage are
  -- kept. A record says that it was resumed; nothing else changes.
  resumed t = do
    endedE <- runIsEnded ctx
    case endedE of
      Left why -> do
        error ("adw-task: " <> why)
        setExitCode 2
      -- A run that was ended is over: it is not resumed, and nothing is dispatched in it.
      Right true -> do
        error
          ( "adw-task: the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " was ended (a record of its ledger says so): "
              <> "it is not resumed and nothing is dispatched in it. A new run starts with `run new --id " <> ctx.workspace <> "`."
          )
        setExitCode 2
      Right false -> do
        _ <- record ctx 16 (\t' -> pure (Right (stamp ctx noStage (blank { seq = t'.seqOf + 1, kind = "resumed", by = f "by" "" flags }))))
        log
          ( "the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is resumed: its ledger is kept ("
              <> show (length t.attempts) <> " request(s), " <> show t.extensions <> " extension(s), "
              <> (if isJust t.held then "HELD" else "not held") <> ")"
          )
        setExitCode 0

  openedNow = do
    rE <- record ctx 1
      (\_ -> pure (Right (stamp ctx noStage (blank { seq = 0, kind = "task-opened", calls = fi "calls" (-1) flags, timeMs = fi "time-ms" (-1) flags, tokens = tokens, by = f "by" "" flags }))))
    case rE of
      Left why -> do
        error ("adw-task: the task was not opened: " <> why)
        setExitCode 2
      Right _ -> do
        log
          ( "the task " <> ctx.id <> (if ctx.run /= "" then " (run " <> ctx.run <> ")" else "") <> " is opened: " <> show (fi "calls" (-1) flags)
              <> " calls, " <> show (fi "time-ms" (-1) flags) <> " ms"
              <> (if tokens == unknownTokens then ", no token allowance (tokens will be unknown unless reported)" else ", " <> show tokens <> " tokens")
          )
        setExitCode 0

-- One record that is not a reservation: an extension, an approval, an outcome, a report.
plain :: Ctx -> String -> (Line -> Line) -> Effect Unit
plain ctx sub fill = do
  rE <- record ctx 16 (\t -> pure (Right (fill (blank { seq = t.seqOf + 1, kind = sub }))))
  case rE of
    Left why -> do
      error ("adw-task: refused: " <> why)
      setExitCode 2
    Right { line } -> do
      log ("record " <> show line.seq <> " (" <> line.kind <> ") is on record; nothing was launched")
      setExitCode 0

status :: Ctx -> Flags -> Effect Unit
status ctx flags = do
  tE <- readLedger ctx
  case tE of
    Left why -> do
      error ("adw-task: the ledger cannot be read: " <> why)
      setExitCode 2
    Right t
      | not t.opened -> do
          error "adw-task: the ledger cannot be read: the task is not opened (task open --calls <n> --time-ms <n>)"
          setExitCode 2
      | otherwise -> do
          if on "--json" flags then log (stringify (jsonOf ctx t))
          else log (joinWith "\n" (linesOfRun ctx t <> linesOf t))
          setExitCode 0

-- -- -- a request

-- A job of a model: where it goes is decided before its reservation (ADW.Task.Job).
job :: Ctx -> Flags -> Boolean -> Effect Unit -> Effect Unit
job ctx flags shadow after = do
  let
    a =
      { route: f "route" "" flags
      , role: f "role" "" flags
      , prompt: f "prompt" "" flags
      , out: f "out" "" flags
      , cwd: f "cwd" "" flags
      , deadlineMs: fi "deadline-ms" 900000 flags
      , quotaDeadlineMs: fi "quota-deadline-ms" 20000 flags
      , nowMs: fromMaybe (-1.0) (Number.fromString (f "now-ms" "" flags))
      , codex: f "codex" "codex" flags
      , glm: f "glm" "claude" flags
      , stamp: not (on "--no-stamp" flags)
      -- --no-token-limit says that no limit of tokens in flight is asked and no stream either; --max-tokens 0, the
      -- default: a job of GLM is asked for its stream, and the job ends at what remains of the allowance of the task
      , maxTokens: if on "--no-token-limit" flags then -1 else fi "max-tokens" 0 flags
      -- The window of five hours of the plan, read before a job of GLM is launched (docs/glm-usage.md, section 10.2)
      , quotaUrl: f "quota-url" "" flags
      , quotaSettings: f "quota-settings" "" flags
      , quotaLimit: fi "quota-limit" 90 flags
      , noQuota: on "--no-quota" flags
      }

    request = (requestOf flags) { kind = "delegate", stage = f "stage" (f "role" "" flags) flags }
  if f "request" "" flags == "" then do
    error "adw-task: no --request <id>"
    setExitCode 2
  else case wholeFlags flags [ "--estimate-ms", "--estimate-tokens", "--deadline-ms", "--quota-deadline-ms", "--max-tokens", "--quota-limit" ] of
    Left why -> do
      error ("adw-task: " <> why)
      setExitCode 2
    Right _ ->
      if f "now-ms" "" flags /= "" && a.nowMs < 0.0 then do
        error ("adw-task: --now-ms needs a number of 0 or more (milliseconds since the epoch), not `" <> f "now-ms" "" flags <> "`")
        setExitCode 2
      else case stageCheck ctx request of
        Left why -> do
          error ("adw-task: " <> why)
          setExitCode 2
        Right _ -> Job.job ctx request a shadow after

ask :: Ctx -> Flags -> Array String -> Boolean -> Effect Unit
ask ctx flags command shadow = do
  let
    asked = requestOf flags

    request = withStage ctx asked asked.kind
  if f "request" "" flags == "" then do
    error "adw-task: no --request <id>"
    setExitCode 2
  else if not (elem request.kind requestKinds) then do
    error ("adw-task: --kind is one of " <> joinWith ", " requestKinds)
    setExitCode 2
  else case wholeFlags flags [ "--estimate-ms", "--estimate-tokens", "--cached" ] of
    Left why -> do
      error ("adw-task: " <> why)
      setExitCode 2
    Right _ -> case stageCheck ctx request of
      Left why -> do
        error ("adw-task: " <> why)
        setExitCode 2
      Right _ -> do
        r <- dispatch ctx request shadow command
        say r
        setExitCode r.code

-- The stage of a request in a run: the one given (`--stage`), or the one it is by what it
-- is. In a task of the old layout there are no stages and none is named.
withStage :: Ctx -> Request -> String -> Request
withStage ctx request byItself
  | ctx.run == "" || request.stage /= "" = request
  | otherwise = request { stage = byItself }

-- A stage named in a run is checked before anything is read or written (a shadow too).
stageCheck :: Ctx -> Request -> Either String Unit
stageCheck ctx request
  | ctx.run == "" = Right unit
  | otherwise = checkStage request.stage

requestOf :: Flags -> Request
requestOf flags =
  { id: f "request" "" flags
  , kind: f "kind" "" flags
  , question: f "question" "" flags
  , target: f "target" "" flags
  , whyBroad: f "why-broad" "" flags
  , after: f "after" "" flags
  , reason: f "reason" "" flags
  , scope: f "scope" "" flags
  , expect: f "expect" "" flags
  , stop: f "stop" "" flags
  , checked: f "checked" "" flags
  , newTool: on "--new-tool" flags
  , estimateMs: fi "estimate-ms" 0 flags
  , estimateTokens: fi "estimate-tokens" unknownTokens flags
  , role: f "role" "explore" flags
  , provider: f "provider" "unknown" flags
  , note: ""
  , why: ""
  , stage: f "stage" "" flags
  , attempt: 0
  , model: f "model" "unknown" flags
  , findings: f "findings" "" flags
  , remaining: f "remaining" "" flags
  , proposal: f "proposal" "" flags
  , deadlineMs: fi "deadline-ms" 0 flags
  }

-- -- -- what is printed

say :: Result -> Effect Unit
say r = do
  -- The report of a dispatch is the output of the command, on standard output.
  log (joinWith "\n" (map (\s -> "- " <> s) r.said))
  log ("exit " <> show r.code <> " (" <> r.kind <> "); launches by this invocation: " <> show r.launches)

-- Who says what the credits of the settled attempts are.
creditSourcesOf :: Task -> Array String
creditSourcesOf t = nub (map (_.costSource) (filter (\a -> a.costSource /= "") t.attempts))

-- Counts by which the status speaks of the task.
type Counts =
  { open :: Array { request :: String, timeMs :: Int }
  , reads :: Int
  , tools :: Int
  , delegations :: { used :: Int, unused :: Int, unknown :: Int, unsaid :: Int }
  }

countsOf :: Task -> Counts
countsOf t =
  { open: map (\a -> { request: a.request, timeMs: a.timeMs }) (filter (\a -> a.state == "open") t.attempts)
  , reads: live "read"
  , tools: live "tool"
  , delegations:
      { used: deleg "used"
      , unused: deleg "unused"
      , unknown: deleg "unknown"
      , unsaid: deleg ""
      }
  }
  where
  live kind = length (filter (\a -> a.rkind == kind && a.state /= "denied") t.attempts)

  deleg value = length (filter (\a -> a.rkind == "delegate" && a.state /= "denied" && a.used == value) t.attempts)

linesOf :: Task -> Array String
linesOf t =
  [ "the task as its ledger stands it: " <> show (length t.attempts) <> " requests, " <> show t.extensions <> " extension(s), "
      <> (if isJust t.held then "HELD" else "not held")
  , "allowance: " <> show t.calls <> " calls, " <> show t.timeMs <> " ms"
      <> (if t.tokens == unknownTokens then ", no token allowance" else ", " <> show t.tokens <> " tokens")
  , "used (settled and reserved): " <> show u.calls <> " calls, " <> show u.timeMs <> " ms"
      <> (if t.tokens == unknownTokens then "" else ", " <> show u.tokens <> " tokens")
  , "open reservations: " <> show (length c.open) <> " (" <> joinWith ", " (map (\a -> a.request <> ": " <> show a.timeMs <> " ms") c.open) <> ")"
  , "warned at 80 per cent: " <> listed t.warned
  , "holds: " <> show t.holds <> "; extensions: " <> show t.extensions <> "; denials: " <> show (length t.denials)
  , "widened searches (read): " <> show c.reads <> "; delegations: used " <> show c.delegations.used <> ", unused "
      <> show c.delegations.unused <> ", unknown " <> show c.delegations.unknown <> ", not said " <> show c.delegations.unsaid
      <> "; tooling exceptions: " <> show c.tools <> ", approved " <> show (length t.approved)
  , "usage by role, provider and model (mediated requests only; each attempt once):"
  ]
    <> concatMap groupLines (usageOf t)
    <> [ "the cost is reported by: " <> listed (creditSourcesOf t)
          <> " (the cost of the provider by that source: not a credit of another program)" ]
    <> [ "not observable here: what a worker reads or searches inside its own process; only mediated requests are counted" ]
  where
  u = used t

  c = countsOf t

  listed xs =
    if length xs == 0 then "none"
    else joinWith ", " xs

groupLines :: Group -> Array String
groupLines g =
  [ "  " <> g.role <> ", " <> g.provider <> ", " <> g.model <> ": " <> show g.attempts <> " attempt(s), " <> show g.timeMs
      <> " ms; tokens charged " <> show g.tokensCharged <> " (reported " <> show g.tokensReported <> "; " <> show g.tokensUnknown
      <> " attempt(s) not reported, their reservation charged); credits "
      <> show g.creditsKnown <> " known, " <> show g.creditsUnknown <> " unknown"
  ]

-- A token count that is unknown is null, never a number.
maybeInt :: Int -> Json
maybeInt n =
  if n == unknownTokens then jNull
  else jInt n

-- Where the task is and what its attempts are: said first, in the status of a run.
linesOfRun :: Ctx -> Task -> Array String
linesOfRun ctx t
  | ctx.run == "" = []
  | otherwise =
      [ "workspace " <> ctx.workspace <> ", run " <> ctx.run
      , "attempts (" <> show (length t.attempts) <> "), each with its stage and its number: "
          <> joinWith ", " (map saidAttempt t.attempts)
      ]
  where
  saidAttempt a =
    a.request <> " [" <> (if a.stage == "" then "no stage" else a.stage <> "/attempt-" <> pad (show a.attempt)) <> "] " <> a.state
      <> (if a.provider /= "" && a.provider /= "unknown" then " " <> a.provider <> "/" <> a.model else "")
      <> (if a.state == "settled" then " (exit " <> show a.exitCode <> ")" else "")

  pad text = if Str.length text >= 3 then text else pad ("0" <> text)

-- One attempt of the task, as the status gives it in JSON.
attemptJson :: Attempt -> Json
attemptJson a = enc
  [ { k: "request", v: jStr a.request }
  , { k: "kind", v: jStr a.rkind }
  , { k: "stage", v: jStr a.stage }
  , { k: "attempt", v: jInt a.attempt }
  , { k: "state", v: jStr a.state }
  , { k: "role", v: jStr a.role }
  , { k: "provider", v: jStr a.provider }
  , { k: "model", v: jStr a.model }
  , { k: "calls", v: jInt a.calls }
  , { k: "timeMs", v: jInt a.timeMs }
  , { k: "tokens", v: if a.tokens == unknownTokens then jNull else jInt a.tokens }
  , { k: "reservedTokens", v: if a.reservedTokens == unknownTokens then jNull else jInt a.reservedTokens }
  , { k: "cached", v: if a.cached == unknownTokens then jNull else jInt a.cached }
  , { k: "credits", v: if a.credits == unknownCredits then jNull else jNum a.credits }
  , { k: "costSource", v: jStr a.costSource }
  , { k: "exitCode", v: jInt a.exitCode }
  , { k: "reported", v: jBool a.reported }
  , { k: "used", v: jStr a.used }
  ]

jsonOf :: Ctx -> Task -> Json
jsonOf ctx t = enc
  [ { k: "tool", v: jStr "adw-task" }
  , { k: "schema", v: jInt 1 }
  , { k: "workspace", v: jStr ctx.workspace }
  , { k: "run", v: jStr ctx.run }
  , { k: "allowance", v: enc
      [ { k: "calls", v: jInt t.calls }, { k: "timeMs", v: jInt t.timeMs }, { k: "tokens", v: maybeInt t.tokens } ] }
  , { k: "used", v: enc
      [ { k: "calls", v: jInt u.calls }, { k: "timeMs", v: jInt u.timeMs }
      , { k: "tokens", v: maybeInt (if t.tokens == unknownTokens then unknownTokens else u.tokens) } ] }
  , { k: "openReservations", v: jArr (map (\a -> enc [ { k: "request", v: jStr a.request }, { k: "timeMs", v: jInt a.timeMs } ]) c.open) }
  , { k: "warned", v: jArr (map jStr t.warned) }
  , { k: "held", v: case t.held of
      Nothing -> jNull
      Just h ->
        enc
          ( [ { k: "request", v: jStr h.request }, { k: "rule", v: jStr h.rule }, { k: "reason", v: jStr h.reason } ]
              <> (if h.gap == "" then [] else [ { k: "gap", v: jStr h.gap } ])
          ) }
  , { k: "holds", v: jInt t.holds }
  , { k: "extensions", v: jInt t.extensions }
  , { k: "denials", v: jArr (map (\d -> enc [ { k: "rule", v: jStr d.rule }, { k: "reason", v: jStr d.reason } ]) t.denials) }
  , { k: "widenedSearches", v: jInt c.reads }
  , { k: "delegations", v: enc
      [ { k: "used", v: jInt c.delegations.used }, { k: "unused", v: jInt c.delegations.unused }
      , { k: "unknown", v: jInt c.delegations.unknown }, { k: "unsaid", v: jInt c.delegations.unsaid } ] }
  , { k: "toolingExceptions", v: jInt c.tools }
  , { k: "approved", v: jArr (map (\x -> enc [ { k: "request", v: jStr x.request }, { k: "gap", v: jStr x.gap } ]) t.approved) }
  , { k: "usage", v: jArr (map groupJson (usageOf t)) }
  , { k: "attempts", v: jArr (map attemptJson t.attempts) }
  , { k: "reportsNotCounted", v: jInt t.reportsNotCounted }
  , { k: "creditSources", v: jArr (map jStr (creditSourcesOf t)) }
  , { k: "creditNote", v: jStr "the cost of the provider as each source reports it: not a credit of another program" }
  , { k: "coverage", v: jStr "mediated requests only: what a worker reads or searches inside its own process is not observable" }
  ]
  where
  u = used t

  c = countsOf t

groupJson :: Group -> Json
groupJson g = enc
  [ { k: "role", v: jStr g.role }, { k: "provider", v: jStr g.provider }, { k: "model", v: jStr g.model }
  , { k: "attempts", v: jInt g.attempts }, { k: "calls", v: jInt g.calls }, { k: "timeMs", v: jInt g.timeMs }
  , { k: "tokensCharged", v: jInt g.tokensCharged }, { k: "tokensReported", v: jInt g.tokensReported }
  , { k: "tokensUnknown", v: jInt g.tokensUnknown }
  -- Credits nobody reported are null, never a zero that reads as free.
  , { k: "creditsKnown", v: if g.attempts > 0 && g.creditsUnknown == g.attempts then jNull else jNum g.creditsKnown }
  , { k: "creditsUnknown", v: jInt g.creditsUnknown }
  ]
