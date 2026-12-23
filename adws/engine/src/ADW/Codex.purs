-- ADW.Codex — one bounded job of Codex: the stage a job of the route `codex-first` runs
-- when the plan of Codex has capacity (RFC-056, checkpoint 3b). Like ADW.GLM, it runs as
-- the COMMAND of a request of the task controls; the reservation, the receipt and the
-- settlement are those of the controls.
--
-- What is pinned here, and is not an option:
--   the mode: non-interactive (`exec`), one event a line, no session kept.
--   the configuration of the user is NOT loaded (`--ignore-user-config`): no hook, no
--   tool server, no plugin of it runs in a job. The one thing taken from it is the model,
--   which `task job` read before the reservation and gives here by name: the job runs
--   the model the ledger names, and no other.
--   the sandbox, always on the command line: `read-only` for a review, `workspace-write`
--   for a build, with no network and no writable root besides the folder of the job.
--   No approval is ever asked: what the sandbox refuses is refused.
--   No web search; no app, browser, computer-use, hook or image tool.
-- The events of Codex do not name the model on every version. When they do, a model
-- other than the reserved one is not a success; when they do not, the identity is said
-- to rest on the command line.
-- What stays out of the ledger: the prompt, the answer and the raw output. They go to
-- the folder the caller names, private to its owner; the ledger receives counts.
module ADW.Codex
  ( Job
  , Events
  , Usage
  , Verdict(..)
  , defaults
  , parseJob
  , providerCommand
  , execArgs
  , readEvents
  , judge
  , outcomeOf
  , run
  ) where

import Prelude

import Data.Array (catMaybes, filter, foldl, length, nub, uncons)
import Data.Either (Either(..), either)
import Data.Int (fromString)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (contains, length, toLower) as Str
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))
import Effect (Effect)
import Effect.Class.Console (error)
import Foreign.Object (lookup)
import Node.Process (setExitCode)

import ADW.Host (getEnv, makePrivate, nowMs, pathExists, readText, runObserved, thisCwd, thisPid, writeAtomic)
import ADW.Job.Live as Live
import ADW.Json (compact, decInt, decObj, decStr, enc, jArr, jInt, jNull, jNum, jStr, parse, stringify)
import ADW.Private (workerEnvironment) as Private

-- -- -- the job

type Job =
  { provider :: String -- `codex`, or the path of an executable that stands in for it (the tests)
  , cwd :: Maybe String -- where the job runs; the folder of this process when not given
  , promptFile :: String
  , out :: String -- the folder of the files of the job, private to its owner, not there yet
  , model :: Maybe String -- given by `task job`: the model the ledger names
  , sandbox :: Maybe String -- read-only | workspace-write
  , deadlineMs :: Int -- 0: no deadline
  }

defaults :: Job
defaults =
  { provider: "codex"
  , cwd: Nothing
  , promptFile: ""
  , out: ""
  , model: Nothing
  , sandbox: Nothing
  , deadlineMs: 900000
  }

parseJob :: Array String -> Either String Job
parseJob = go defaults
  where
  go job rest = case uncons rest of
    Nothing -> Right job
    Just { head, tail } -> case uncons tail of
      Nothing -> Left (head <> " needs a value")
      Just { head: v, tail: more } -> case head of
        "--provider" -> go job { provider = v } more
        "--cwd" -> go job { cwd = Just v } more
        "--prompt" -> go job { promptFile = v } more
        "--out" -> go job { out = v } more
        "--model" -> go job { model = Just v } more
        "--sandbox" -> go job { sandbox = Just v } more
        "--deadline-ms" -> go job { deadlineMs = whole v job.deadlineMs } more
        other -> Left ("unknown argument `" <> other <> "`")

  whole text fallback = case fromString text of
    Just n -> n
    Nothing -> fallback

-- The provider's command is the CLI on the path, or one executable file: a path, with no
-- space in it. It is never a command line: nothing given here can add to what the CLI is
-- asked, so nothing can widen the sandbox or change the model.
providerCommand :: Job -> Either String String
providerCommand job
  | job.provider == "codex" = Right "codex"
  | Str.contains (Pattern "/") job.provider && not (Str.contains (Pattern " ") job.provider) = Right job.provider
  | otherwise = Left "--provider is `codex` or the path of one executable file"

-- The command line of the CLI, in full. The prompt is its input.
execArgs :: Job -> Either String (Array String)
execArgs job = do
  sandbox <- case job.sandbox of
    Just s
      | s == "read-only" || s == "workspace-write" -> Right s
    _ -> Left "--sandbox is one of read-only, workspace-write (it is never taken from a configuration)"
  model <- case job.model of
    Just m
      | m /= "" -> Right m
    _ -> Left "no --model: a job of Codex runs the model the ledger names, and no other"
  cwd <- case job.cwd of
    Just c -> Right c
    Nothing -> Left "no --cwd <folder>"
  pure
    ( [ "exec", "--json", "--color", "never", "--ephemeral", "--ignore-user-config"
      , "-s", sandbox, "-C", cwd, "-m", model
      , "-c", "approval_policy=\"never\""
      , "-c", "web_search=\"disabled\""
      , "-c", "sandbox_workspace_write.network_access=false"
      , "-c", "sandbox_workspace_write.writable_roots=[]"
      , "--disable", "apps"
      , "--disable", "browser_use"
      , "--disable", "browser_use_external"
      , "--disable", "computer_use"
      , "--disable", "hooks"
      , "--disable", "image_generation"
      , "-o", job.out <> "/answer.md"
      , "-"
      ]
    )

-- -- -- what the command answered

type Usage =
  { input :: Int -- as Codex counts it: the cached tokens are in it
  , cached :: Int
  , output :: Int
  }

emptyEvents :: Events
emptyEvents = { usage: Nothing, completed: false, failures: [], models: [], items: [] }

type Events =
  { usage :: Maybe Usage -- of the turn that completed
  , completed :: Boolean -- a turn completed
  , failures :: Array String -- what a turn that failed, or an error, said
  , models :: Array String -- the models the events name (many versions name none)
  , items :: Array String -- the type of each item that completed
  }

-- The events of `codex exec --json`: one JSON object a line, each with a `type`. A line
-- that is not an object is not an event.
readEvents :: String -> Events
readEvents text = foldl step emptyEvents (catMaybes (map maybeObject (split (Pattern "\n") text)))
  where
  maybeObject line = eitherToMaybe (parse line >>= decObj "an event")

  inner key o = case lookup key o of
    Just j -> eitherToMaybe (parse (compact j) >>= decObj key)
    Nothing -> Nothing

  step ev o = case decStr "type" o of
    Left _ -> ev
    Right kind -> case kind of
      "turn.completed" -> ev { completed = true, usage = usageOf o }
      "turn.failed" -> ev { failures = ev.failures <> [ saidOf o ] }
      "error" -> ev { failures = ev.failures <> [ saidOf o ] }
      "thread.started" -> ev { models = ev.models <> named o }
      "turn.started" -> ev { models = ev.models <> named o }
      "item.completed" -> ev { items = ev.items <> itemType o }
      "item.done" -> ev { items = ev.items <> itemType o }
      _ -> ev

  usageOf o = case inner "usage" o of
    Nothing -> Nothing
    Just u -> eitherToMaybe do
      input <- decInt "input_tokens" u
      cached <- decInt "cached_input_tokens" u
      output <- decInt "output_tokens" u
      pure { input, cached, output }

  -- What a failure said: `error.message`, or `message`.
  saidOf o = case inner "error" o >>= \e -> eitherToMaybe (decStr "message" e) of
    Just m -> m
    Nothing -> either (const "") identity (decStr "message" o)

  named o = either (const []) (\m -> [ m ]) (decStr "model" o)

  itemType o = case inner "item" o >>= \i -> eitherToMaybe (decStr "type" i) of
    Just t -> [ t ]
    Nothing -> []

data Verdict
  = Success
  -- Codex says the turn failed, ended in an error, or never completed.
  | Failed String
  -- An event names another model than the one reserved: the identity is not confirmed.
  | OtherModel (Array String)

derive instance eqVerdict :: Eq Verdict

instance showVerdict :: Show Verdict where
  show Success = "Success"
  show (Failed why) = "Failed " <> show why
  show (OtherModel others) = "OtherModel " <> show others

-- A failure that names a limit is said as what it is: the job stopped where it was, and
-- nothing retried it.
limitSaid :: String -> String
limitSaid said =
  let
    low = Str.toLower said
  in
    if Str.contains (Pattern "limit") low || Str.contains (Pattern "quota") low then
      "it reached a usage limit: the work it did is left as it is; nothing was retried, and no other provider was started"
    else
      "the turn failed (" <> said <> ")"

judge :: String -> Events -> Verdict
judge model ev
  | length ev.failures > 0 = Failed ("Codex stopped: " <> limitSaid (joinWith "; " ev.failures))
  | not ev.completed = Failed "no turn of Codex completed"
  | length ev.models > 0 && nub ev.models /= [ model ] = OtherModel ev.models
  | otherwise = Success

-- -- -- the outcome

type Outcome =
  { exit :: Int
  , status :: String -- success | failed | other-model | invalid-response | timed-out | not-found | not-started | signalled | crashed
  , why :: String
  , identity :: String
  , usage :: Maybe Usage
  , models :: Array String
  , items :: Array String
  , elapsedMs :: Number
  }

outcomeOf :: String -> Int -> String -> Number -> Outcome
outcomeOf model code text elapsed =
  if code /= 0 && code /= 1 then
    -- The command did not end by itself (a deadline, a signal, a crash of the CLI). What it
    -- left that can be read is still the usage.
    let
      ev = readEvents text
    in
      { exit: code
      , status: processStatus code
      , why: processWhy code
      , identity: "not confirmed: the command did not end well"
      , usage: ev.usage
      , models: []
      , items: []
      , elapsedMs: elapsed
      }
  else
    -- The command ran and ended by itself: exit 0, or exit 1 when its turn failed. What it
    -- says of its turn is read first; an exit code of 1 is never read as a success.
    let
      ev = readEvents text

      base =
        { exit: 0, status: "", why: "", identity: "", usage: ev.usage, models: nub ev.models, items: ev.items, elapsedMs: elapsed }
    in
      case judge model ev of
        Success
          | code == 1 -> base { exit = 1, status = "failed", why = "the command ended with the exit code 1: no success is read into it", identity = "not confirmed" }
        Success ->
          base
            { status = "success"
            , identity = case nub ev.models of
                [ one ] -> "confirmed: the run names the model `" <> one <> "`"
                _ -> "rests on the command line (`-m " <> model <> "`): the run does not say which model answered"
            }
        Failed why -> base { exit = 1, status = "failed", why = why, identity = "not confirmed: the turn did not succeed" }
        OtherModel others ->
          base
            { exit = 3
            , status = "other-model"
            , why = "the run names the model(s) " <> joinWith ", " others <> ", not `" <> model <> "`"
            , identity = "not confirmed"
            }

processStatus :: Int -> String
processStatus code = case code of
  124 -> "timed-out"
  127 -> "not-found"
  126 -> "not-started"
  129 -> "signalled"
  _ -> "crashed"

processWhy :: Int -> String
processWhy code = case code of
  124 -> "the deadline ended the command: the work it did is left as it is"
  127 -> "the command of the provider cannot be found"
  126 -> "the command could not start"
  129 -> "a signal ended the command"
  _ -> "the command ended with the exit code " <> show code <> " before a turn that stands"

-- -- -- running the job

run :: Array String -> Effect Unit
run args = case parseJob args of
  Left why -> refused why
  Right job
    | job.promptFile == "" || job.out == "" -> refused "no --prompt <file> and --out <folder>"
    | otherwise -> launch job \result -> case result of
        Left why -> refused why
        Right code -> setExitCode code
  where
  refused why = do
    error ("adw-codex: " <> why)
    setExitCode 2

-- The provider runs WITHOUT this process waiting on it blocked (ADW.Host.runObserved):
-- at each look while it runs the report of the job is written again (ADW.Job.Live),
-- private to its owner, and the last look says how it ended. `codex exec --json` reports
-- its events one a line while it runs: the KINDS of them are counted in the report, and
-- nothing of their content is read into it. `k` is called once: with why nothing ran, or
-- with the exit code of the CLI.
launch :: Job -> (Either String Int -> Effect Unit) -> Effect Unit
launch job k = case providerCommand job of
  Left why -> k (Left why)
  Right command -> do
    there <- pathExists job.promptFile
    taken <- pathExists job.out
    cwd <- case job.cwd of
      Just c -> pure c
      Nothing -> thisCwd
    if not there then k (Left ("the prompt file is not there: " <> job.promptFile))
    else if taken then
      k (Left ("the folder of the job is there already: " <> job.out <> " (give a folder that is not there yet: nothing of an old job is overwritten)"))
    else case execArgs job { cwd = Just cwd } of
      Left why -> k (Left why)
      Right args -> do
        prompt <- readText job.promptFile
        pid <- thisPid
        started <- nowMs
        eyes <-
          Live.open job.out
            { stage: "codex", role: if job.sandbox == Just "read-only" then "review" else "build", model: fromMaybe "" job.model, worktree: cwd, stagePid: pid, startedAt: started, deadlineMs: job.deadlineMs, events: true, limitTokens: -1 }
        -- The CLI of the model gets the environment of a WORKER and nothing else (RFC-056 §3; ADW.Private), as the
        -- CLI of GLM does: one list for the two providers.
        env <- Private.workerEnvironment
        runObserved (job.out <> "/stdout.jsonl") (job.out <> "/stderr.log") prompt command args cwd env job.deadlineMs true 0 Live.reportEveryMs eyes.look \code -> do
          ended <- eyes.over code
          outText <- readIfExists (job.out <> "/stdout.jsonl")
          answer <- readIfExists (job.out <> "/answer.md")
          let
            model = fromMaybe "" job.model

            outcome = outcomeOf model code (fromMaybe "" outText) (ended - started)
          writeAtomic (job.out <> "/job.json") (jobJson job model prompt answer outcome)
          whenJust outcome.usage \u -> whenJustM (getEnv "ADW_TASK_USAGE") \path -> writeAtomic path (usageJson model outcome.models u)
          makePrivate (job.out <> "/job.json")
          k (Right outcome.exit)

readIfExists :: String -> Effect (Maybe String)
readIfExists path = do
  there <- pathExists path
  if there then map Just (readText path)
  else pure Nothing

-- The summary of the job: counts and verdicts. No prompt, no answer, no raw output.
jobJson :: Job -> String -> String -> Maybe String -> Outcome -> String
jobJson job model prompt answer outcome = stringify (enc
  [ { k: "tool", v: jStr "adw-codex" }
  , { k: "schema", v: jInt 1 }
  , { k: "status", v: jStr outcome.status }
  , { k: "exit", v: jInt outcome.exit }
  , { k: "why", v: jStr outcome.why }
  , { k: "model", v: jStr model }
  , { k: "reportedModels", v: jArr (map jStr outcome.models) }
  , { k: "identity", v: jStr outcome.identity }
  , { k: "sandbox", v: jStr (fromMaybe "" job.sandbox) }
  , { k: "items", v: enc (map (\t -> { k: t, v: jInt (countOf t) }) (nub outcome.items)) }
  , { k: "elapsedMs", v: jNum outcome.elapsedMs }
  , { k: "deadlineMs", v: jInt job.deadlineMs }
  , { k: "promptCharacters", v: jInt (Str.length prompt) }
  , { k: "answerCharacters", v: jInt (Str.length (fromMaybe "" answer)) }
  , { k: "tokens", v: case outcome.usage of
      Nothing -> jNull
      Just u -> enc [ { k: "inputTokens", v: jInt u.input }, { k: "outputTokens", v: jInt u.output }, { k: "cachedTokens", v: jInt u.cached } ]
  }
  ])
  where
  countOf t = length (filter (\x -> x == t) outcome.items)

-- The usage of the request, for the receipt the child wrapper writes: the counts, and the
-- model among them so that the ledger can refuse the usage of a model that was not
-- reserved. It is the model the run named when it named exactly one, and the model that
-- was asked for otherwise. No credits: Codex on a plan reports tokens, not credits.
usageJson :: String -> Array String -> Usage -> String
usageJson asked models u = compact (enc
  ( [ { k: "inputTokens", v: jInt u.input }
    , { k: "outputTokens", v: jInt u.output }
    , { k: "cachedTokens", v: jInt u.cached }
    , { k: "model", v: jStr named }
    ]
  ))
  where
  named = case models of
    [ one ] -> one
    _ -> asked

-- -- -- small helpers

whenJust :: forall a. Maybe a -> (a -> Effect Unit) -> Effect Unit
whenJust (Just a) f = f a
whenJust Nothing _ = pure unit

whenJustM :: forall a. Effect (Maybe a) -> (a -> Effect Unit) -> Effect Unit
whenJustM e f = do
  a <- e
  whenJust a f

eitherToMaybe :: forall a b. Either a b -> Maybe b
eitherToMaybe (Left _) = Nothing
eitherToMaybe (Right b) = Just b
