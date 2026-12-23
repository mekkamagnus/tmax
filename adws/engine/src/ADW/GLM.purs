-- ADW.GLM — one bounded job of a model: the builder stage (RFC-056 phase 2,
-- checkpoint 3). It runs as the COMMAND of a request of the task controls:
--
--   bun adws/engine/bundle/adw-gate.js task ask … -- \
--     bun adws/engine/bundle/adw-gate.js glm --prompt <file> --out <folder>
--
-- The host does four things here (ADW/Host.js): read one variable of the
-- environment, read a file, run one command to its end under a deadline with its
-- output private from its creation, make a file private to its owner. All that
-- decides is in this module.
--
-- What is pinned here, and is not an option:
--   the tools: Read, Grep, Glob, Edit. No shell, no file made, no task or agent
--   tool, no skill, no server of tools. A job reads and edits; it does not run,
--   and it cannot start another model.
--   the mode: print mode, one JSON object as the answer, no session kept.
-- What stays out of the ledger: the prompt, the answer and the raw output of the
-- provider. They go to the folder the caller names, private to its owner; the
-- ledger receives counts.
module ADW.GLM
  ( Job
  , Report
  , ModelUse
  , Usage
  , Verdict(..)
  , Outcome
  , UsageFile
  , defaults
  , parseJob
  , providerCommand
  , cliArgs
  , cliArgsFor
  , cliArgsStream
  , toolsOf
  , modelOf
  , readReport
  , judge
  , outcomeOf
  , run
  ) where

import Prelude

import Data.Argonaut.Core (Json)
import Data.Array (filter, foldl, last, length, uncons)
import Data.Either (Either(..))
import Data.Int (fromString, round, toNumber)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (contains, length, take) as Str
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (sequence)
import Effect (Effect)
import Effect.Class.Console (error)
import Effect.Ref (new, read, write)
import Foreign.Object (Object, keys, lookup)
import Node.Process (setExitCode)

import ADW.Host (Observation, getEnv, makePrivate, nowMs, pathExists, readText, runObserved, thisCwd, thisPid, writeAtomic)
import ADW.Job.Live as Live
import ADW.Json (compact, decBool, decInt, decNum, decObj, decStr, enc, jArr, jBool, jInt, jNull, jNum, jStr, parse, stringify)
import ADW.Private (workerEnvironment) as Private

-- -- -- the job

type Job =
  { settings :: String -- the settings of the Claude CLI: where its model is configured
  , provider :: String -- `claude`, or the path of an executable that stands in for it (the tests)
  , cwd :: Maybe String -- where the command runs; the folder of this process when not given
  , promptFile :: String
  , out :: String -- the folder of the files of the job, private to its owner
  , model :: Maybe String -- given, or read from the settings
  , deadlineMs :: Int -- 0: no deadline
  , budget :: Maybe Int -- the most to spend, in thousandths of a dollar
  , review :: Boolean -- the role `review`: read only, no Edit
  , maxTokens :: Int -- the limit of tokens in flight (0: none): the usage the CLI reports as it goes is counted, and the job is ended at the limit
  , streamUsage :: Boolean -- ask the CLI for its stream of events, and say its usage as it goes, without a limit
  }

defaults :: Job
defaults =
  { settings: ""
  , provider: "claude"
  , cwd: Nothing
  , promptFile: ""
  , out: ""
  , model: Nothing
  , deadlineMs: 900000
  , budget: Nothing
  , review: false
  , maxTokens: 0
  , streamUsage: false
  }

parseJob :: Array String -> Either String Job
parseJob = go defaults
  where
  go job rest = case uncons rest of
    Nothing -> Right job
    Just { head, tail } -> case head of
      "--review" -> go job { review = true } tail
      -- A flag of its own, with no value. It stood among those that take one, so the stage
      -- refused it (`--stream-usage needs a value`): nothing started a job with it before the
      -- limit of tokens in flight became the default (2026-12-17).
      "--stream-usage" -> go job { streamUsage = true } tail
      _ -> case uncons tail of
        Nothing -> Left (head <> " needs a value")
        Just { head: v, tail: more } -> case head of
          "--settings" -> go job { settings = v } more
          "--provider" -> go job { provider = v } more
          "--cwd" -> go job { cwd = Just v } more
          "--prompt" -> go job { promptFile = v } more
          "--out" -> go job { out = v } more
          "--model" -> go job { model = Just v } more
          "--deadline-ms" -> go job { deadlineMs = whole v job.deadlineMs } more
          "--max-budget-milli-usd" -> go job { budget = Just (whole v 0) } more
          "--max-tokens" -> go job { maxTokens = whole v 0 } more
          other -> Left ("unknown argument `" <> other <> "`")

  whole text fallback = case fromString text of
    Just n -> n
    Nothing -> fallback

-- The provider's command is the CLI on the path, or one executable file: a path,
-- with no space in it. It is never a command line: nothing given here can add to
-- what the CLI is asked, so nothing can widen the tools or change the model.
providerCommand :: Job -> Either String String
providerCommand job
  | job.provider == "claude" = Right "claude"
  | Str.contains (Pattern "/") job.provider && not (Str.contains (Pattern " ") job.provider) = Right job.provider
  | otherwise = Left "--provider is `claude` or the path of one executable file"

-- The model of the job: the one given, or the one the settings of the CLI name.
modelOf :: Job -> Effect (Either String String)
modelOf job = case job.model of
  Just m -> pure (Right m)
  Nothing -> do
    home <- getEnv "HOME"
    let
      file =
        if job.settings /= "" then job.settings
        else fromMaybe "" home <> "/.claude/settings.json"
    there <- pathExists file
    if not there then
      pure (Left ("no model: give --model, or name a settings file that has one (" <> file <> " is not there)"))
    else do
      text <- readText file
      pure
        ( case parse text >>= decObj "the settings file" >>= decStr "model" of
            Left _ -> Left ("no model: " <> file <> " names none (give --model)")
            Right m -> Right m
        )

-- The tools of a job. A build reads and edits; a review reads only (the role `review` of
-- `task job`: no shell and no edit, as a review in the read-only sandbox of Codex edits
-- nothing). No shell, no file made, no task or agent tool: never.
toolsOf :: Boolean -> { all :: String, allowed :: Array String }
toolsOf review =
  if review then { all: "Read,Grep,Glob", allowed: [ "Read", "Grep", "Glob" ] }
  else { all: "Read,Edit,Grep,Glob", allowed: [ "Read", "Grep", "Glob", "Edit" ] }

-- The command line of the CLI: in print mode, one JSON object as its answer; the
-- model named; no session kept; no skill; no server of tools; and the four tools.
cliArgs :: String -> Maybe Int -> Array String
cliArgs = cliArgsFor false

-- The same in the format `stream-json` (RFC-056, the limit of tokens in flight): one JSON
-- object a line, the answer (`result`) the last; the format asks for `--verbose`.
cliArgsStream :: Boolean -> String -> Maybe Int -> Array String
cliArgsStream review model budget = argsWith true review model budget

cliArgsFor :: Boolean -> String -> Maybe Int -> Array String
cliArgsFor review model budget = argsWith false review model budget

argsWith :: Boolean -> Boolean -> String -> Maybe Int -> Array String
argsWith stream review model budget =
  [ "-p" ]
    -- In the stream, the partial messages are asked for too (the raw events of the API): the usage of a call may be in them.
    <> (if stream then [ "--output-format", "stream-json", "--verbose", "--include-partial-messages" ] else [ "--output-format", "json" ])
    <> [ "--model", model
  , "--no-session-persistence", "--disable-slash-commands", "--strict-mcp-config"
  , "--tools", t.all
  , "--allowedTools"
  ]
    <> t.allowed
    <> [ "--disallowedTools", "Write", "Bash", "Task", "Agent", "Skill", "WebFetch", "WebSearch" ]
    <> (if review then [ "Edit" ] else []) -- a review edits nothing: refused by name, as it is left out
    <> (case budget of
        Just milli -> [ "--max-budget-usd", show (toNumber milli / 1000.0) ]
        Nothing -> [])
  where
  t = toolsOf review

-- -- -- what the command answered

type ModelUse =
  { model :: String
  , inputTokens :: Int
  , outputTokens :: Int
  , cacheRead :: Int
  , cacheCreation :: Int
  , costUsd :: Maybe Number
  }

type Usage =
  { input :: Int
  , output :: Int
  , cacheRead :: Int
  , cacheCreation :: Int
  }

type Report =
  { subtype :: String
  , isError :: Boolean
  , result :: String
  , durationMs :: Maybe Number
  , numTurns :: Maybe Int
  , usage :: Maybe Usage
  , models :: Array ModelUse -- one entry by the model the CLI says answered
  , costUsd :: Maybe Number -- what the CLI says the job cost, in dollars
  }

-- The answer of the CLI in print mode: one JSON object of type `result`. Anything
-- else is an answer that cannot stand.
readReport :: String -> Either String Report
readReport text = do
  o <- parse text >>= decObj "the answer of the CLI"
  kind <- decStr "type" o
  _ <- if kind == "result" then Right unit else Left ("the answer is of type `" <> kind <> "`, not `result`")
  subtype <- decStr "subtype" o
  isError <- decBool "is_error" o
  result <- decStr "result" o
  models <- case lookup "modelUsage" o of
    Just j -> do
      m <- parse (compact j) >>= decObj "modelUsage"
      sequence (map (readModelUse m) (keys m))
    Nothing -> Right []
  topUsage <- case lookup "usage" o of
    Just j -> do
      u <- parse (compact j) >>= decObj "usage"
      input <- decInt "input_tokens" u
      output <- decInt "output_tokens" u
      cacheCreation <- decInt "cache_creation_input_tokens" u
      cacheRead <- decInt "cache_read_input_tokens" u
      pure (Just { input, output, cacheRead, cacheCreation })
    Nothing -> Right Nothing
  topCost <- case lookup "total_cost_usd" o of
    Just _ -> Right (eitherToMaybe (decNum "total_cost_usd" o))
    Nothing -> Right Nothing
  pure
    { subtype, isError, result
    , durationMs: eitherToMaybe (decNum "duration_ms" o)
    , numTurns: eitherToMaybe (decInt "num_turns" o)
    , usage:
        if length models > 0 then
          Just
            { input: sumOf (map (\m -> m.inputTokens + m.cacheCreation + m.cacheRead) models)
            , output: sumOf (map (_.outputTokens) models)
            , cacheRead: sumOf (map (_.cacheRead) models)
            , cacheCreation: sumOf (map (_.cacheCreation) models)
            }
        else topUsage
    , models
    , costUsd:
        if length models > 0 then map sumNum (sequence (map (_.costUsd) models))
        else topCost
    }

readModelUse :: Object Json -> String -> Either String ModelUse
readModelUse m model = case lookup model m of
  Just j -> do
    o <- parse (compact j) >>= decObj ("modelUsage." <> model)
    inputTokens <- decInt "inputTokens" o
    outputTokens <- decInt "outputTokens" o
    cacheRead <- decInt "cacheReadInputTokens" o
    cacheCreation <- decInt "cacheCreationInputTokens" o
    pure { model, inputTokens, outputTokens, cacheRead, cacheCreation, costUsd: eitherToMaybe (decNum "costUSD" o) }
  Nothing -> Left ("modelUsage." <> model <> " is not an object")

data Verdict
  = Success
  -- The CLI says the job failed, or ended for another reason than success.
  | Failed String
  -- The CLI names another model than the one asked for: the identity is not confirmed.
  | OtherModel (Array String)

derive instance eqVerdict :: Eq Verdict

instance showVerdict :: Show Verdict where
  show Success = "Success"
  show (Failed why) = "Failed " <> show why
  show (OtherModel others) = "OtherModel " <> show others

judge :: String -> Report -> Verdict
judge model report =
  if report.isError then Failed ("the CLI reports an error (subtype `" <> report.subtype <> "`)")
  else if report.subtype /= "success" then Failed ("the job ended as `" <> report.subtype <> "`, not `success`")
  else if map (_.model) report.models /= [ model ] then OtherModel (map (_.model) report.models)
  else Success

-- What the CLI said about the usage of the job, from the same answer that decided
-- the verdict: the counts go to the receipt of the request. The dollars the CLI
-- reports are NOT credits: they are what the price table of the CLI estimates, for
-- a model a gateway may serve at another price. They are kept apart, in job.json
-- (`estimatedMilliUsd`), and are never summed into the credits of the task: the
-- provider reported no credits here, so they stay unknown in the ledger. A cost of
-- 0 for tokens used is no price, not a free job: the estimate is unknown.
type UsageFile =
  { inputTokens :: Int
  , outputTokens :: Int
  , cachedTokens :: Int
  , estimateMilli :: Maybe Int -- the estimate of the CLI, in thousandths of a dollar
  , note :: String
  }

usageFileOf :: Report -> Maybe UsageFile
usageFileOf report = case report.usage of
  Nothing -> Nothing
  Just u ->
    let
      tokens = u.input + u.output

      cost = report.costUsd
    in
      Just
        { inputTokens: u.input
        , outputTokens: u.output
        , cachedTokens: u.cacheRead
        , estimateMilli: case cost of
            Just c | c > 0.0 -> Just (round (c * 1000.0))
            _ -> Nothing
        , note: case cost of
            Nothing -> "the CLI reported no dollars"
            Just 0.0 -> "the CLI estimated 0 USD for " <> show tokens <> " tokens: no price for this model in its table"
            Just c -> "the CLI estimates " <> show c <> " USD by its price table"
        }

type Outcome =
  { exit :: Int
  , status :: String -- success | failed | other-model | invalid-response | timed-out | limit-tokens | not-found | not-started | signalled | crashed
  , why :: String
  , identity :: String
  , result :: String
  , usage :: Maybe UsageFile
  , subtype :: String
  , models :: Array String
  , turns :: Maybe Int
  , providerMs :: Maybe Number
  , elapsedMs :: Number
  }

outcomeOf :: String -> Int -> String -> Number -> Outcome
outcomeOf model code text elapsed =
  if code /= 0 then processOutcome
  else responseOutcome
  where
  -- The command did not end well. Its answer, if it left one that can be read, is still the usage.
  processOutcome =
    let
      report = eitherToMaybe (readReport text)
    in
      { exit: code
      , status: processStatus code
      , why: processWhy code
      , identity: "not confirmed: the command did not end well"
      , result: ""
      , usage: case report of
          Just r -> usageFileOf r
          Nothing -> Nothing
      , subtype: ""
      , models: []
      , turns: Nothing
      , providerMs: Nothing
      , elapsedMs: elapsed
      }

  responseOutcome = case readReport text of
    Left why ->
      { exit: 2, status: "invalid-response", why, identity: "not confirmed: the answer cannot be read", result: "", usage: Nothing
      , subtype: "", models: [], turns: Nothing, providerMs: Nothing, elapsedMs: elapsed }
    Right report ->
      let
        base =
          { exit: 0, status: "", why: "", identity: "", result: report.result, usage: usageFileOf report
          , subtype: report.subtype, models: map (_.model) report.models, turns: report.numTurns
          , providerMs: report.durationMs, elapsedMs: elapsed }
      in
        case judge model report of
          Success -> base { status = "success", identity = "confirmed: the CLI names the model `" <> model <> "` and no other" }
          Failed why -> base { exit = 1, status = "failed", why = why, identity = "not confirmed: the job did not succeed", result = "" }
          OtherModel others ->
            base
              { exit = 3, status = "other-model"
              , why = "the CLI names the model(s) " <> joinWith ", " others <> ", not `" <> model <> "`"
              , identity = "not confirmed", result = ""
              }

-- The outcome of a job as it ended: the one of its answer; in the format `stream-json` the
-- answer is the last line of the output, the object of type `result`.
outcomeWith :: Boolean -> String -> Int -> String -> Number -> Observation -> Outcome
outcomeWith stream model code text elapsed seen
  | code == 125 = limitOutcome model code elapsed seen
  | otherwise = outcomeOf model code (if stream then lastAnswer text else text) elapsed

-- The object `result` of a stream: the last line that carries its type; the whole text when no
-- line is one. The type is looked for ANYWHERE in the line: in the stream of the CLI 2.1.329
-- (measured 2026-12-15, `stream-recorded-2026-12-15.jsonl`) the object begins with its
-- `duration_api_ms`, and `"type":"result"` comes 3322 characters in. Looked for at the head of
-- the line only, the answer of every real streamed job was missed: exit 2, its usage unknown.
lastAnswer :: String -> String
lastAnswer text = case filter isResult (split (Pattern "\n") text) of
  [] -> text
  ls -> fromMaybe text (last ls)
  where
  isResult line = Str.contains (Pattern "\"type\":\"result\"") line

-- A job the host ended because the usage the CLI reported while it ran reached the limit
-- of tokens in flight (exit code 125): what it used is what was reported up to then — a
-- LOWER BOUND: the turn in flight, and a message whose usage could not be read, are not
-- in it — and it has no answer. The split of the tokens (input, output, cached) is the
-- split of the messages counted.
limitOutcome :: String -> Int -> Number -> Observation -> Outcome
limitOutcome _model code elapsed seen =
  let
    tokens = seen.tokens
  in
    { exit: code
    , status: "limit-tokens"
    , why: "the job passed its limit of tokens in flight: it was told to end"
    , identity: "not confirmed: the job was stopped before its answer"
    , result: ""
    , usage:
        Just
          { inputTokens: max 0 (tokens - seen.outputTokens)
          , outputTokens: seen.outputTokens
          , cachedTokens: seen.cacheRead
          , estimateMilli: Nothing
          , note:
              "AT LEAST " <> show tokens <> " tokens (" <> show seen.messages <> " message(s) the CLI reported"
                <> (if seen.unmetered > 0 then "; " <> show seen.unmetered <> " whose usage could not be read" else "")
                <> "): the job was stopped at its limit, and the turn in flight is not counted"
          }
    , subtype: ""
    , models: []
    , turns: Just seen.messages
    , providerMs: Nothing
    , elapsedMs: elapsed
    }

processStatus :: Int -> String
processStatus code = case code of
  124 -> "timed-out"
  125 -> "limit-tokens"
  127 -> "not-found"
  126 -> "not-started"
  129 -> "signalled"
  _ -> "crashed"

processWhy :: Int -> String
processWhy code = case code of
  124 -> "the deadline ended the command"
  125 -> "the limit of tokens in flight ended the command"
  127 -> "the command of the provider cannot be found"
  126 -> "the command could not start"
  129 -> "a signal ended the command"
  _ -> "the command ended with the exit code " <> show code <> " before an answer that stands"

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
    error ("adw-glm: " <> why)
    setExitCode 2

-- The provider runs WITHOUT this process waiting on it blocked (ADW.Host.runObserved): at
-- each look while it runs the report of the job is written again (ADW.Job.Report), private
-- to its owner; the last look says how it ended. The CLI answers with ONE object at its
-- end (print mode): it reports no event while it runs, and the report says so by holding
-- none. `k` is called once: with why nothing ran, or with the exit code of the CLI.
launch :: Job -> (Either String Int -> Effect Unit) -> Effect Unit
launch job k = case providerCommand job of
  Left why -> k (Left why)
  Right command -> do
    modelE <- modelOf job
    case modelE of
      Left why -> k (Left why)
      Right model -> do
        there <- pathExists job.promptFile
        taken <- pathExists job.out
        if not there then k (Left ("the prompt file is not there: " <> job.promptFile))
        else if taken then
          k
            ( Left
                ( "the folder of the job is there already: " <> job.out
                    <> " (give a folder that is not there yet: it is made for the owner alone, nothing of an old job is overwritten, and no permission of a folder is changed)"
                )
            )
        else do
          prompt <- readText job.promptFile
          cwd <- case job.cwd of
            Just c -> pure c
            Nothing -> thisCwd
          pid <- thisPid
          started <- nowMs
          -- What is seen of the provider while it runs is kept by ADW.Job.Live. The CLI is
          -- asked for its stream of events when its usage is counted towards a limit
          -- (--max-tokens: the job is ended at it) or said as it goes (--stream-usage):
          -- then its lines are events, its answer is the last line, and of each message
          -- of the assistant the counts of its usage are kept (RFC-056, the limit of
          -- tokens in flight). Without them the CLI answers with ONE object at its end:
          -- its usage is known then, and never before.
          let
            stream = job.streamUsage || job.maxTokens > 0

            args = (if stream then cliArgsStream else cliArgsFor) job.review model job.budget

            seenNothing =
              { at: started, pid: 0, running: false, exitCode: -1, signal: "", byDeadline: false, outBytes: 0, errBytes: 0, lines: []
              , tokens: 0, outputTokens: 0, cacheRead: 0, messages: 0, unmetered: 0, stoppedBy: ""
              }
          lastLook <- new seenNothing
          eyes <-
            Live.open job.out
              { stage: "glm", role: if job.review then "review" else "build", model, worktree: cwd, stagePid: pid, startedAt: started, deadlineMs: job.deadlineMs, events: stream, limitTokens: if stream then job.maxTokens else -1 }
          let
            look o = do
              write o lastLook
              eyes.look o
          -- The CLI of the model gets the environment of a WORKER and nothing else (RFC-056 §3; ADW.Private):
          -- the HOME of the account, what a CLI needs to run, and the private temp folder and socket of
          -- its request. Nothing of the environment of whoever started the engine.
          env <- Private.workerEnvironment
          runObserved (job.out <> "/stdout.json") (job.out <> "/stderr.log") prompt command args cwd env job.deadlineMs stream job.maxTokens Live.reportEveryMs look \code -> do
            ended <- eyes.over code
            outText <- readIfExists (job.out <> "/stdout.json")
            seen <- read lastLook
            let
              outcome = outcomeWith stream model code (fromMaybe "" outText) (ended - started) seen
            writeAtomic (job.out <> "/job.json") (jobJson job model prompt outcome)
            whenJust outcome.usage \u -> whenJustM (getEnv "ADW_TASK_USAGE") \path -> writeAtomic path (usageJson model outcome u)
            -- The folder was made for the owner alone and the two files of the command
            -- were opened so, fresh, before it started (Host.runObserved). The summary
            -- is made so now.
            makePrivate (job.out <> "/job.json")
            k (Right outcome.exit)

readIfExists :: String -> Effect (Maybe String)
readIfExists path = do
  there <- pathExists path
  if there then map Just (readText path)
  else pure Nothing

-- The summary of the job: counts and verdicts. No prompt, no answer, no raw output.
jobJson :: Job -> String -> String -> Outcome -> String
jobJson job model prompt outcome = stringify (enc
  [ { k: "tool", v: jStr "adw-glm" }
  , { k: "schema", v: jInt 2 }
  , { k: "status", v: jStr outcome.status }
  , { k: "exit", v: jInt outcome.exit }
  , { k: "why", v: jStr outcome.why }
  , { k: "model", v: jStr model }
  , { k: "reportedModels", v: jArr (map jStr outcome.models) }
  , { k: "identity", v: jStr outcome.identity }
  , { k: "subtype", v: jStr outcome.subtype }
  , { k: "tools", v: jStr (toolsOf job.review).all }
  , { k: "turns", v: maybeJson jInt outcome.turns }
  , { k: "providerDurationMs", v: maybeJson jNum outcome.providerMs }
  , { k: "elapsedMs", v: jNum outcome.elapsedMs }
  , { k: "deadlineMs", v: jInt job.deadlineMs }
  , { k: "maxTokens", v: jInt job.maxTokens }
  , { k: "stream", v: jBool (job.streamUsage || job.maxTokens > 0) }
  , { k: "promptCharacters", v: jInt (Str.length prompt) }
  , { k: "answerCharacters", v: jInt (Str.length outcome.result) }
  , { k: "tokens", v: case outcome.usage of
      Nothing -> jNull
      Just u -> enc
        [ { k: "inputTokens", v: jInt u.inputTokens }
        , { k: "outputTokens", v: jInt u.outputTokens }
        , { k: "cachedTokens", v: jInt u.cachedTokens }
        ]
  }
  -- What the CLI estimates the job cost, by its price table: apart from the credits
  -- of the task, which the provider did not report (they stay unknown in the ledger).
  , { k: "estimatedMilliUsd", v: maybeJson jInt (case outcome.usage of
      Just u -> u.estimateMilli
      Nothing -> Nothing) }
  , { k: "estimateNote", v: jStr (case outcome.usage of
      Just u -> u.note
      Nothing -> "the CLI reported no usage") }
  ])

-- The usage of the request, for the receipt the child wrapper writes: the counts
-- and the model among them, so that the ledger can refuse a receipt of a model
-- that was not reserved. It is the model the CLI reported when it named exactly
-- one (the tokens were that model's), and the model that was asked for otherwise.
-- No credits: the provider reported none. The estimate of the CLI is in job.json.
usageJson :: String -> Outcome -> UsageFile -> String
usageJson asked outcome u = compact (enc
  ( [ { k: "inputTokens", v: jInt u.inputTokens }
    , { k: "outputTokens", v: jInt u.outputTokens }
    , { k: "cachedTokens", v: jInt u.cachedTokens }
    , { k: "model", v: jStr named }
    ]
      <> (case outcome.turns of
          Just n -> [ { k: "turns", v: jInt n } ]
          Nothing -> [])
      -- A usage that is a lower bound, not the usage of a whole job: the receipt says so
      <> (if outcome.status == "limit-tokens" then [ { k: "partial", v: jBool true }, { k: "stopped", v: jStr "token-limit" } ] else [])
  ))

  where
  named = case outcome.models of
    [ one ] -> one
    _ -> asked

-- -- -- small helpers

whenJust :: forall a. Maybe a -> (a -> Effect Unit) -> Effect Unit
whenJust (Just a) f = f a
whenJust Nothing _ = pure unit

-- An effect that answers maybe, then what to do with its answer.
whenJustM :: forall a. Effect (Maybe a) -> (a -> Effect Unit) -> Effect Unit
whenJustM e f = do
  a <- e
  whenJust a f

sumOf :: Array Int -> Int
sumOf = foldl (+) 0

sumNum :: Array Number -> Number
sumNum = foldl (+) 0.0

eitherToMaybe :: forall a b. Either a b -> Maybe b
eitherToMaybe (Left _) = Nothing
eitherToMaybe (Right b) = Just b

maybeJson :: forall a. (a -> Json) -> Maybe a -> Json
maybeJson _ Nothing = jNull
maybeJson f (Just a) = f a
