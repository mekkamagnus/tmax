-- ADW.Flow.CLI — the `flow` commands of bundle/adw-gate.js (RFC-056, checkpoint 6):
-- workflows composed of typed steps, opt-in.
--
--   flow recipes
--   flow preview [--recipe <name>] [--input <text>] [--spec <path>] [--check-<name> "<command>"]… [--base <rev>] [--repo <folder>]
--   flow preview --id <workspace> [--run <run>] --shadow     what would be decided for each step left; nothing is written or started
--   flow start   the flags of preview, and --route codex-first|glm-auto, --calls <n> --time-ms <n> [--tokens <n>] [--by <who>]
--                [--issue <n>]… [--id <workspace>] [--run <run>] [--codex <exe>] [--glm <exe>]
--   flow resume  --id <workspace> [--run <run>] [--retry]
--   flow status  --id <workspace> [--run <run>] [--json]
--
-- A run works in a worktree of its own (ADW.Flow.Worktree), made from a commit of the
-- source checkout and never in the folder of whoever started it. Every step is a request
-- of the ledger of the run (ADW.Task.Run): a job of a model goes through `task job`
-- (ADW.Task.Job: the route is decided before the reservation, a build stamps the documents
-- it makes), and a check is a controlled command with a real receipt. The allowances, the
-- holds and the committed ledger of agents are those of the task controls. What came
-- before a step is passed to it: the answer of each step of a model that ended well.
module ADW.Flow.CLI
  ( flow
  , usage
  ) where

import Prelude

import Data.Array ((!!), concatMap, elem, filter, find, last, length, mapMaybe, mapWithIndex, nub, uncons)
import Data.Either (Either(..))
import Data.Int (fromString)
import Data.Maybe (Maybe(..), fromMaybe, isJust)
import Data.Number (fromString) as Number
import Data.String (length, take) as Str
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (sequence, traverse)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (setExitCode)

import ADW.Args (Flags, givenOrNothing, on, parse, refuseWith, valueOf, valuesOf)
import ADW.Flow (Flow, Recipe, Step, StepKind(..), StepState, attemptCap, checkNames, decodeFlow, encodeFlow, flowOf, knownChecks, plan, promptText, recipes, recipeOf, scopeOf)
import ADW.Flow.Worktree (Worktree, branchName, decodeWorktree, destination, encodeWorktree, make, resolveBase, verify)
import ADW.Host (makeDirs, pathExists, readText, realPath, writePrivateExclusive)
import ADW.Json (decObj, decStr, enc, jArr, jInt, jNull, jNum, jStr, stringify)
import ADW.Json (parse) as Json
import ADW.Ledger (syncRun)
import ADW.Route (Role(..))
import ADW.Task.CLI (opened) as Task
import ADW.Task.Decide (Request)
import ADW.Task.Job (Args, job) as Job
import ADW.Task.Ledger (Attempt, Task)
import ADW.Task.Run (Ctx, ctxOf, dispatch, readLedger, runIsEnded)
import ADW.Workspace (Workspace, attemptDir, createRun, createWorkspace, readWorkspace, resolveRun, runDir, stageDir)

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-gate.js flow <recipes|preview|start|resume|status> [options]\n"
    <> "  Workflows of typed steps, opt-in (RFC-056, checkpoint 6). A run works in a worktree of its own.\n"
    <> "    recipes                               the recipes, and their steps\n"
    <> "    preview   [--recipe <name>] [the scope: --input --spec --issue --check-<name> \"<command>\" --base --repo]\n"
    <> "    preview   --id <workspace> [--run <run>] --shadow    what would be decided for each step left; nothing runs\n"
    <> "    start     the scope, --route codex-first|glm-auto, and for a new run --calls <n> --time-ms <n> [--tokens <n>]\n"
    <> "              [--id <workspace>] (a new one when not given) [--run <run>] [--by <who>]\n"
    <> "    resume    --id <workspace> [--run <run>] [--retry]   go on where the run stands; --retry tries a failed step once more\n"
    <> "    status    [--id <workspace>] [--run <run>] [--json]   read only\n"
    <> "  --repo <folder>      the source checkout the worktree is made from (default: this folder; it is read, never written)\n"
    <> "  --base <rev>         the commit the worktree starts from (default HEAD): a full id, a short id, a branch\n"
    <> "  Exit: 0 done, 1 a step failed, 2 refused, 3 stopped, 4 denied by the task controls, 6 held."

-- -- -- arguments

-- The flags that take a value. A check is given by the name it has in its recipe
-- (`--check-verify "<command>"`).
valueFlags :: Array String
valueFlags =
  [ "--agents-dir"
  , "--ledger-dir"
  , "--id"
  , "--run"
  , "--recipe"
  , "--input"
  , "--spec"
  , "--base"
  , "--repo"
  , "--route"
  , "--issue"
  , "--by"
  , "--calls"
  , "--time-ms"
  , "--tokens"
  , "--estimate-ms"
  , "--estimate-tokens"
  , "--deadline-ms"
  , "--quota-deadline-ms"
  , "--now-ms"
  , "--codex"
  , "--glm"
  ]
    <> map (\n -> "--check-" <> n) (nub (concatMap checkNames recipes))

-- The flags without a value are taken out here (`--shadow`, `--retry`): the reader of
-- flags knows `--json` only.
type Given =
  { words :: Array String
  , shadow :: Boolean
  , retry :: Boolean
  }

takeFlags :: Array String -> Given
takeFlags = go { words: [], shadow: false, retry: false }
  where
  go g rest = case uncons rest of
    Nothing -> g
    Just { head, tail } -> case uncons tail of
      Just { head: v, tail: more }
        | elem head valueFlags -> go g { words = g.words <> [ head, v ] } more
      _ ->
        if head == "--shadow" then go g { shadow = true } tail
        else if head == "--retry" then go g { retry = true } tail
        else go g { words = g.words <> [ head ] } tail

-- The value of a flag, or its default.
f :: String -> String -> Flags -> String
f key fallback flags = valueOf ("--" <> key) fallback flags

-- The value of a flag as a whole number, or its default (also when it is not one).
fi :: String -> Int -> Flags -> Int
fi key fallback flags = fromMaybe fallback (fromString (f key "" flags))

-- The words of a command given on the command line: one space between them. There is no
-- shell and no quoting: the words are the command.
wordsOf :: String -> Array String
wordsOf text = filter (\w -> w /= "") (split (Pattern " ") text)

-- Ends the command: a report (0 done, 1 failed, 4 denied, 6 held) on the output, a
-- refusal (2) or a stop (3) on the error output.
stop :: Int -> Array String -> Effect Unit
stop code lines = do
  (if code == 2 || code == 3 then error else log) (joinWith "\n" lines)
  setExitCode code

-- What may be refused, and what runs when it is not.
orStop :: forall a. Either String a -> (a -> Effect Unit) -> Effect Unit
orStop (Left why) _ = stop 2 [ "adw-flow: " <> why ]
orStop (Right a) next = next a

orStopM :: forall a. Effect (Either String a) -> (a -> Effect Unit) -> Effect Unit
orStopM act next = do
  r <- act
  orStop r next

flow :: Array String -> Effect Unit
flow words' = case uncons words' of
  Nothing -> refuseWith "adw-flow" "no flow command"
  Just { head, tail } ->
    let
      g = takeFlags tail
    in
      case parse valueFlags g.words of
        Left why -> do
          error ("adw-flow: " <> why)
          error usage
          setExitCode 2
        Right flags -> case head of
          "recipes" -> listRecipes
          "preview" -> if isJust (givenOrNothing (f "id" "" flags)) then withRun flags (shadowRun flags) else previewOf flags
          "start" -> startOf flags g.shadow
          "resume" -> withRun flags (resumeWith flags g.retry)
          "status" -> withRun flags (statusOf flags)
          other -> refuseWith "adw-flow" ("unknown flow command `" <> other <> "`")

-- -- -- the recipe and the flow from the flags

-- The scope of the flags: what a preview checks. No commit is read.
scopeFrom :: String -> Flags -> Either String Flow
scopeFrom base flags = scopeOf
  { recipe: f "recipe" "" flags
  , request: f "input" "" flags
  , spec: f "spec" "" flags
  , issues: valuesOf "--issue" flags
  , checks: []
  , base
  , by: f "by" "" flags
  , route: f "route" "" flags
  , codex: f "codex" "codex" flags
  , glm: f "glm" "claude" flags
  }

-- The flow a command line describes, checked against a base commit: its scope, and every
-- check of the recipe with its command.
flowFrom :: String -> Flags -> Either String { recipe :: Recipe, flow :: Flow }
flowFrom base flags = do
  bare <- scopeFrom base flags
  r <- recipeOf bare.recipe
  checks <- traverse (\name -> Right { name, argv: wordsOf (f ("check-" <> name) "" flags) }) (checkNames r)
  fl <- flowOf bare { checks = checks }
  pure { recipe: r, flow: fl }

-- The folder of the agents, as an absolute path (made when it is not there).
agentsDir :: String -> Effect String
agentsDir given = do
  there <- pathExists given
  if there then realPath given
  else do
    _ <- makeDirs given
    realPath given

-- The name of the last folder of a path.
basename :: String -> String
basename path = fromMaybe path (last (split (Pattern "/") path))

kindName :: StepKind -> String
kindName (Model Build _) = "a job of a model, role build (it writes)"
kindName (Model Review _) = "a job of a model, role review (it reads only)"
kindName (Check _) = "a check: a command of the operator, with a receipt"

asksOf :: StepKind -> String
asksOf (Model _ text) = text
asksOf (Check _) = ""

roleName :: Role -> String
roleName Build = "build"
roleName Review = "review"

-- -- -- recipes, and the preview of one

listRecipes :: Effect Unit
listRecipes = do
  log (joinWith "\n" (concatMap one recipes))
  setExitCode 0
  where
  one r =
    [ "`" <> r.name <> "` (" <> show (length r.steps) <> " steps): " <> r.said ]
      <> map (\s -> "    " <> s.name <> "  " <> kindName s.kind) r.steps
      <> [ "" ]

-- The recipe as it would run: its steps, and the command of each check or that it lacks
-- one. Nothing is read of a repository and nothing is written: a preview makes no run.
previewOf :: Flags -> Effect Unit
previewOf flags = orStop (previewOfFlags flags) \{ recipe: r, flow: fl } -> do
  let
    checks = fl.checks

    commandOf n = fromMaybe [] (map (_.argv) (find (\c -> c.name == n) checks))

    lineOf i s = case s.kind of
      Model _ _ -> show i <> ". " <> s.name <> ": " <> kindName s.kind <> ". " <> asksOf s.kind
      Check n ->
        show i <> ". " <> s.name <> ": " <> kindName s.kind
          <> (case commandOf n of
              [] -> "  NO COMMAND GIVEN: --check-" <> n <> " \"<command>\""
              argv -> "  `" <> joinWith " " argv <> "`")

    missing = filter (\n -> length (commandOf n) == 0) (checkNames r)

    lines =
      [ "recipe `" <> r.name <> "`: " <> r.said ]
        <> mapWithIndex (\i s -> lineOf (i + 1) s) r.steps
        <> [ show (length r.steps) <> " steps: each try of a step is one call of the task of the run (a step is tried at most "
              <> show attemptCap <> " times in a run)"
           ]
        <> (if length missing == 0 then [] else [ "not given: " <> joinWith ", " (map (\n -> "--check-" <> n) missing) ])
  log (joinWith "\n" lines)
  setExitCode (if length missing == 0 then 0 else 1)
  where
  -- No commit is read here: the base is checked when a run starts. A check that has no
  -- command yet is shown, not refused: the preview says what a start would ask for.
  previewOfFlags fs = do
    bare <- scopeFrom "0000000000000000000000000000000000000000" fs
    r <- recipeOf bare.recipe
    checks <-
      traverse
        (\name -> Right { name, argv: wordsOf (f ("check-" <> name) "" fs) })
        (checkNames r)
    -- A command given for a check this recipe has not is refused, as a start refuses it.
    given <-
      traverse
        (\name -> Right { name, argv: wordsOf (f ("check-" <> name) "" fs) })
        (nub (concatMap checkNames recipes))
    _ <- knownChecks bare.recipe (filter (\c -> length c.argv > 0) given)
    pure { recipe: r, flow: bare { checks = checks } }

-- -- -- a run and its files

-- The files of a run: the flow it was given, and the worktree it works in. Both are
-- written once, when the run takes its flow.
flowFile :: Ctx -> String
flowFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/flow.json"

worktreeFile :: Ctx -> String
worktreeFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/worktree.json"

-- The prompt of one attempt of one step: private, under the folder of the flow.
promptFile :: Ctx -> String -> Int -> Int -> String
promptFile ctx step n try = runDir ctx.agents ctx.workspace ctx.run <> "/flow/" <> step <> "." <> show n <> promptSuffix try <> ".prompt.md"

-- The part of the name that tells one prompt of an attempt from another: nothing for the
-- first, then `-2`, `-3`… A try that was held before it reserved anything leaves its prompt
-- behind; the next try of the same attempt takes the next free name.
promptSuffix :: Int -> String
promptSuffix try = if try <= 1 then "" else "-" <> show try

-- Writes the prompt of a try where no prompt is yet: the first free name of the attempt.
-- Nothing: every name is taken (fifty tries), and nothing is dispatched.
writePrompt :: Ctx -> String -> Int -> String -> Effect (Maybe String)
writePrompt ctx step n text = go 1
  where
  go try
    | try > 50 = pure Nothing
    | otherwise = do
        let
          file = promptFile ctx step n try
        made <- writePrivateExclusive file text
        if made then pure (Just file) else go (try + 1)

-- The private folder of the job of one attempt of a step.
privateOf :: Ctx -> String -> Int -> String
privateOf ctx step n = attemptDir (stageDir ctx.agents ctx.workspace ctx.run step) n <> "/private"

-- The context of the run of a workspace: the run given, or the latest. A workspace of the
-- old layout has no runs a flow works in.
withRun :: Flags -> (Ctx -> Effect Unit) -> Effect Unit
withRun flags command = case givenOrNothing (f "id" "" flags) of
  Nothing -> refuseWith "adw-flow" "no --id <workspace>"
  Just id -> do
    agents <- agentsDir (f "agents-dir" "agents" flags)
    orStopM (ctxOf agents id (givenOrNothing (f "run" "" flags))) \ctx ->
      if ctx.run == "" then
        stop 2 [ "adw-flow: `" <> id <> "` is a workspace of the old layout: a flow works in a run of a workspace of the new layout" ]
      else command ctx

type Kept =
  { recipe :: Recipe
  , flow :: Flow
  , worktree :: Worktree
  }

-- What the run was given, read from its files and checked against each other.
readFlow :: Ctx -> Effect (Either String Kept)
readFlow ctx = do
  hasFlow <- pathExists (flowFile ctx)
  hasWorktree <- pathExists (worktreeFile ctx)
  if not hasFlow then
    pure
      ( Left
          ( "the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " was given no flow (" <> flowFile ctx
              <> " is not there): start one with `flow start`"
          )
      )
  else if not hasWorktree then pure (Left ("the record of the worktree of the run is not there (" <> worktreeFile ctx <> ")"))
  else do
    flText <- readText (flowFile ctx)
    wtText <- readText (worktreeFile ctx)
    pure do
      fl <- decodeFlow flText
      r <- recipeOf fl.recipe
      wt <- decodeWorktree wtText
      _ <-
        if wt.base == fl.base then Right unit
        else Left "the worktree of the run starts from another commit than its flow records: the two records disagree"
      _ <-
        if wt.branch == branchName ctx.workspace ctx.run then Right unit
        else Left ("the worktree of the run is recorded on another branch than the run's own (" <> wt.branch <> ")")
      pure { recipe: r, flow: fl, worktree: wt }

-- -- -- start

startOf :: Flags -> Boolean -> Effect Unit
startOf flags shadow
  | shadow = previewOf flags
  | otherwise = do
      let
        repoGiven = f "repo" "." flags
      repoThere <- pathExists repoGiven
      if not repoThere then stop 2 [ "adw-flow: --repo: the folder " <> repoGiven <> " is not there" ]
      else do
        source <- realPath repoGiven
        orStopM (resolveBase source (f "base" "HEAD" flags)) \base ->
          orStop (flowFrom base flags) \{ recipe, flow: fl } -> do
            -- A new run is opened here: its allowances are asked for before anything is made.
            orStop (if isJust (givenOrNothing (f "run" "" flags)) then Right unit else needAllowances flags) \_ -> do
              agents <- agentsDir (f "agents-dir" "agents" flags)
              wE <- case givenOrNothing (f "id" "" flags) of
                Just id -> readWorkspace agents id
                Nothing ->
                  createWorkspace agents
                    { description: "flow " <> recipe.name <> ": " <> Str.take 120 fl.request
                    , repository: basename source
                    , issues: fl.issues
                    , parent: Nothing
                    }
              orStopM (pure wE) \w -> startRun flags agents source recipe fl w

-- Gives a run its flow: a new run of the workspace, or the one named (which must have
-- none). Everything is checked before anything is made: the allowances a new run needs
-- are asked for before the workspace is made, so a refused start leaves nothing behind.
-- Then the worktree, the two records and the opening of the task, in that order.
startRun :: Flags -> String -> String -> Recipe -> Flow -> Workspace -> Effect Unit
startRun flags agents source r fl w = do
  runE <- case givenOrNothing (f "run" "" flags) of
    Just run -> resolveRun agents w.id (Just run)
    Nothing -> createRun agents w.id ("flow " <> r.name)
  orStopM (pure runE) \run -> orStopM (ctxOf agents w.id (Just run.id)) \ctx -> do
    hasFlow <- pathExists (flowFile ctx)
    hasWorktree <- pathExists (worktreeFile ctx)
    orStopM (runIsEnded ctx) \ended -> do
      let
        endedSaid =
          [ "adw-flow: the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " was ended (a record of its ledger says so): nothing is dispatched in it. A new run starts with `flow start --id "
              <> ctx.workspace <> " …`"
          ]
      if hasFlow || hasWorktree then
        stop 2
          [ "adw-flow: the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " was given a flow already: go on with `flow resume --id "
              <> ctx.workspace <> " --run " <> ctx.run <> "`, or start a new run"
          ]
      else if ended then stop 2 endedSaid
      else orStopM (readLedger ctx) \t ->
        orStop (if t.opened then Right unit else needAllowances flags) \_ -> do
          let
            fresh =
              { source
              , base: fl.base
              , path: destination source run.id
              , branch: branchName w.id run.id
              }
          orStopM (make fresh) \wt -> do
            wroteWorktree <- writePrivateExclusive (worktreeFile ctx) (encodeWorktree wt)
            wroteFlow <-
              if wroteWorktree then writePrivateExclusive (flowFile ctx) (encodeFlow fl)
              else pure false
            if not (wroteWorktree && wroteFlow) then
              stop 2
                [ "adw-flow: the flow of the run " <> ctx.run <> " could not be recorded (" <> flowFile ctx <> ", " <> worktreeFile ctx
                    <> "): the worktree " <> wt.path <> " was made; nothing was dispatched"
                ]
            else do
              _ <- if t.opened then pure unit else Task.opened ctx flags
              orStopM (readLedger ctx) \t2 ->
                if not t2.opened then
                  stop 2
                    [ "adw-flow: the task of the run was not opened: nothing was dispatched. Give its allowances (--calls <n> --time-ms <n> [--tokens <n>])" ]
                else do
                  log
                    ( "the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " takes the flow `" <> r.name <> "`: "
                        <> show (length r.steps) <> " steps"
                    )
                  log ("its worktree: " <> wt.path <> " (branch " <> wt.branch <> ", from the commit " <> Str.take 12 wt.base <> ")")
                  drive ctx flags r fl wt false

-- A run that is not opened yet needs its allowances on this command line.
needAllowances :: Flags -> Either String Unit
needAllowances flags = case fromString (f "calls" "" flags), fromString (f "time-ms" "" flags) of
  Just calls, Just time
    | calls > 0 && time > 0 -> Right unit
  _, _ ->
    Left
      ( "the task of the run is not opened: a new run needs its allowances (--calls <n> --time-ms <n> [--tokens <n>]); "
          <> "a run that has them keeps them"
      )

-- -- -- resume

-- Goes on where the run stands. The worktree is read again and checked against what was
-- recorded: a run never continues in a folder that is not the one it was given.
resumeWith :: Flags -> Boolean -> Ctx -> Effect Unit
resumeWith flags retry ctx = do
  endedE <- runIsEnded ctx
  keptE <- readFlow ctx
  case endedE, keptE of
    Left why, _ -> stop 2 [ "adw-flow: " <> why ]
    _, Left why -> stop 2 [ "adw-flow: " <> why ]
    Right true, _ ->
      stop 2
        [ "adw-flow: the run " <> ctx.run <> " was ended (a record of its ledger says so): nothing is dispatched in it. A new run starts with `flow start --id "
            <> ctx.workspace <> " …`"
        ]
    Right false, Right kept -> do
      standingE <- verify ctx.run kept.worktree
      case standingE of
        Left why ->
          stop 2 [ "adw-flow: the worktree of the run does not stand as it was recorded: " <> why, "nothing was dispatched" ]
        Right _ -> do
          if retry then log "--retry: a step that failed is tried once more (when it has tries left)" else pure unit
          drive ctx flags kept.recipe kept.flow kept.worktree retry

-- -- -- the run of the steps

-- One pass: where the run stands in its recipe, and what is done about it. When a step
-- was run, the ledger is read again and the next pass begins from what it says.
drive :: Ctx -> Flags -> Recipe -> Flow -> Worktree -> Boolean -> Effect Unit
drive ctx flags r fl wt retry = do
  tE <- readLedger ctx
  case tE of
    Left why -> stop 2 [ "adw-flow: the ledger of the run cannot be read: " <> why ]
    Right t
      | not t.opened -> stop 2 [ "adw-flow: the task of the run is not opened" ]
      | otherwise -> case t.held of
          Just h ->
            stop 6
              [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD (" <> h.rule <> "): "
                  <> h.reason
              , "the hold is a record of the ledger of the run. `task status --id " <> ctx.workspace <> " --run " <> ctx.run
                  <> "` says what ends it (a recorded extension, an approval, a reconciliation); then `flow resume --id "
                  <> ctx.workspace <> " --run " <> ctx.run <> "`."
              ]
          Nothing -> case (plan r t).current of
            Nothing -> doneOf ctx flags r wt
            Just s
              | s.state == "pending" || s.state == "open" -> runStep t s (if s.state == "open" then s.attempts else s.attempts + 1)
              | retry && s.attempts < attemptCap -> runStep t s (s.attempts + 1)
              | otherwise -> blockedOf ctx r s
  where
  runStep t s n = case find (\x -> x.name == s.name) r.steps of
    Nothing -> stop 3 [ "adw-flow: the step `" <> s.name <> "` is not a step of the recipe `" <> r.name <> "`" ]
    Just step -> case step.kind of
      Model role _ -> do
        log (stepLine r s n <> ": a job of a model, role " <> roleName role)
        before <- beforeOf ctx r t
        let
          prompt =
            promptText { workspace: ctx.workspace, run: ctx.run, worktree: wt.path, branch: wt.branch } fl r step n before
        fileE <- writePrompt ctx s.name n prompt
        case fileE of
          Nothing -> stop 2 [ "adw-flow: no free name was found for the prompt of " <> s.name <> "." <> show n <> ": nothing was dispatched" ]
          Just file -> Job.job ctx (requestOf flags r step n) (argsOf flags fl wt role file) false (afterStep step)
      Check name -> case find (\c -> c.name == name && length c.argv > 0) fl.checks of
        Nothing -> stop 2 [ "adw-flow: the check `" <> name <> "` has no command in the flow of this run" ]
        Just c -> do
          log (stepLine r s n <> ": a check, `" <> joinWith " " c.argv <> "`, in " <> wt.path)
          out <- dispatch (ctx { childCwd = wt.path }) (requestOf flags r step n) false c.argv
          log (joinWith "\n" out.said)
          afterStep step

  afterStep step = orStopM (readLedger ctx) \t2 -> do
    keepAnswer ctx step t2
    _ <- mirror ctx flags
    drive ctx flags r fl wt false

stepLine :: Recipe -> StepState -> Int -> String
stepLine r s n =
  "step " <> show (positionOf r s.name) <> " of " <> show (length r.steps) <> ": `" <> s.name <> "`, attempt "
    <> show n <> " of " <> show attemptCap

-- The place of a step in its recipe, from 1.
positionOf :: Recipe -> String -> Int
positionOf r name = go 1 r.steps
  where
  go i rest = case uncons rest of
    Nothing -> 0
    Just { head, tail } ->
      if head.name == name then i
      else go (i + 1) tail

-- The request of one attempt of one step, as the ledger of the run knows it.
requestOf :: Flags -> Recipe -> Step -> Int -> Request
requestOf flags r step n =
  { id: step.name <> "." <> show n
  , kind: case step.kind of
      Model _ _ -> "delegate"
      Check _ -> "check"
  , -- Distinct by its attempt: the ledger refuses an assignment given before.
    question: step.title <> " (attempt " <> show n <> ")"
  , target: ""
  , whyBroad: ""
  , after: ""
  , reason: "a step of the flow `" <> r.name <> "`: the recipe assigns the step, a worker does not choose it"
  , scope: "the worktree of the run, and nothing outside it"
  , expect: step.title
  , stop: "when the step is done, or at its deadline"
  , checked: ""
  , newTool: false
  , -- A check is given ten minutes. A task with a token allowance charges every request its
    -- estimate: a check reports no tokens, so it reserves the least there is, one token.
    estimateMs: case step.kind of
      Model _ _ -> fi "estimate-ms" 1200000 flags
      Check _ -> 600000
  , estimateTokens: case step.kind of
      Model _ _ -> fi "estimate-tokens" 100000 flags
      Check _ -> 1
  , role: case step.kind of
      Model role _ -> roleName role
      Check _ -> "check"
  , provider: ""
  , model: ""
  , note: ""
  , stage: step.name
  , attempt: 0
  , findings: ""
  , remaining: ""
  , proposal: ""
  }

-- The job of a model as `task job` takes it: in the worktree of the run, its private
-- files under the attempt of the step, its documents stamped.
argsOf :: Flags -> Flow -> Worktree -> Role -> String -> Job.Args
argsOf flags fl wt role prompt =
  { route: fl.route
  , role: roleName role
  , prompt
  , out: ""
  , cwd: wt.path
  , deadlineMs: fi "deadline-ms" 1200000 flags
  , quotaDeadlineMs: fi "quota-deadline-ms" 20000 flags
  , nowMs: fromMaybe (-1.0) (Number.fromString (f "now-ms" "" flags))
  -- The executables the run was started with. One named on this command line replaces
  -- its own, on purpose: a resume never swaps them for others by forgetting them.
  , codex: if f "codex" "" flags == "" then fl.codex else f "codex" "" flags
  , glm: if f "glm" "" flags == "" then fl.glm else f "glm" "" flags
  , stamp: true
  }

-- The last attempt of a step: the one whose id is `<step>.<n>`, with the greatest n.
latestOf :: Task -> String -> Maybe Attempt
latestOf t name = last (filter (\a -> Str.take (Str.length name + 1) a.request == name <> ".") t.attempts)

-- What came before: the answers of the steps of a model that ended well. The TEXT of each
-- answer is read here and put into the prompt: a job reads its prompt where it may not
-- read the folder of the run (a job of GLM reads inside its worktree).
beforeOf :: Ctx -> Recipe -> Task -> Effect (Array { step :: String, attempt :: Int, answer :: String })
beforeOf ctx r t = sequence (map one (filter endedWell r.steps))
  where
  endedWell s = case s.kind, find (\x -> x.name == s.name) (plan r t).steps of
    Model _ _, Just st -> st.state == "ok"
    _, _ -> false

  one s = case latestOf t s.name of
    Nothing -> pure { step: s.name, attempt: 0, answer: "(no attempt of this step is recorded)" }
    Just a -> do
      let
        file = privateOf ctx s.name a.attempt <> "/answer.md"
      there <- pathExists file
      text <- if there then readText file else pure ""
      pure
        { step: s.name
        , attempt: a.attempt
        , answer: if there then text else "(the answer of this step was not kept: nothing of it is passed on)"
        }

-- The answer of a job of GLM is the last result its CLI printed (it writes no file of its
-- own): it is kept where a job of Codex keeps its answer, for the steps that come after.
keepAnswer :: Ctx -> Step -> Task -> Effect Unit
keepAnswer ctx step t = case step.kind of
  Check _ -> pure unit
  Model _ _ -> case latestOf t step.name of
    Just a
      | a.state == "settled" && a.exitCode == 0 -> do
          let
            dir = privateOf ctx step.name a.attempt
          hasAnswer <- pathExists (dir <> "/answer.md")
          hasOut <- pathExists (dir <> "/stdout.json")
          if hasAnswer || not hasOut then pure unit
            else do
              text <- readText (dir <> "/stdout.json")
              case resultIn text of
                Nothing -> pure unit
                Just result -> do
                  _ <- writePrivateExclusive (dir <> "/answer.md") (result <> "\n")
                  pure unit
    _ -> pure unit

-- The text of the last `result` the CLI of GLM printed, when there is one.
resultIn :: String -> Maybe String
resultIn text = last (mapMaybe one (filter (\l -> l /= "") (split (Pattern "\n") text)))
  where
  one l = case Json.parse l >>= decObj "an answer" of
    Left _ -> Nothing
    Right o -> case decStr "type" o, decStr "result" o of
      Right "result", Right result -> Just result
      _, _ -> Nothing

-- Writes what changed in the run to the committed ledger of agents (agents/ledger/).
-- Whether it was written.
mirror :: Ctx -> Flags -> Effect Boolean
mirror ctx flags = do
  out <- syncRun { ledgerDir: f "ledger-dir" (ctx.agents <> "/ledger") flags, agentsDir: ctx.agents, workspace: ctx.workspace, run: Just ctx.run }
  case out of
    Left why -> do
      error
        ( "adw-ledger: the record of the run in agents/ledger was not written (" <> why <> "): run `ledger sync --id "
            <> ctx.workspace <> " --run " <> ctx.run <> "`"
        )
      pure false
    Right { appended }
      | appended > 0 -> do
          error ("adw-ledger: " <> show appended <> " record(s) of this run written to agents/ledger")
          pure true
      | otherwise -> pure true

-- Every step ended well. What that means, and what it does not.
doneOf :: Ctx -> Flags -> Recipe -> Worktree -> Effect Unit
doneOf ctx flags r wt = do
  ok <- mirror ctx flags
  stop (if ok then 0 else 2)
    [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is DONE: " <> show (length r.steps)
        <> " of " <> show (length r.steps) <> " steps."
    , "the recipe ends at: " <> r.said
    , "the worktree: " <> wt.path <> " (branch " <> wt.branch <> "). The flow pushes nothing and lands nothing: those are the operator's decisions."
    , "An exit code of 0 does not say that the result of a job of a model was used: `task outcome --id " <> ctx.workspace <> " --run "
        <> ctx.run <> " --request <request> --used used|unused` records it."
    ]

-- A step did not end well, and nothing more is tried on this command: what happened,
-- where to look, and what can be done.
blockedOf :: Ctx -> Recipe -> StepState -> Effect Unit
blockedOf ctx r s = case find (\x -> x.name == s.name) r.steps of
  Nothing -> stop 3 [ "adw-flow: the step `" <> s.name <> "` is not a step of the recipe `" <> r.name <> "`" ]
  Just step -> do
    let
      refused = s.state == "denied"

      what =
        if refused then "was DENIED by the task controls"
        else "failed (exit code " <> show s.exitCode <> ")"

      -- A check prints what it printed in its log; a job keeps its own files, private.
      whereToLook =
        case step.kind of
          Check _ -> "what the check printed is in " <> ctx.dir <> "/receipts/" <> s.request <> ".log"
          Model _ _ -> "the private files of the job are under " <> attemptDir (stageDir ctx.agents ctx.workspace ctx.run s.name) 1

      canRetry = not refused && s.attempts < attemptCap

      advice =
        if canRetry then
          "fix the cause, then `flow resume --id " <> ctx.workspace <> " --run " <> ctx.run <> " --retry` tries the step once more (attempt "
            <> show (s.attempts + 1)
            <> " of "
            <> show attemptCap
            <> ")"
        else if refused then
          "`task status --id " <> ctx.workspace <> " --run " <> ctx.run <> "` says by which rule; what ends it is on record (an extension, an approval)"
        else
          "it was tried " <> show s.attempts <> " times in this run: another try is a new run (`flow start --id " <> ctx.workspace
            <> " …`), and that is a decision"
    stop (if refused then 4 else 1)
      [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED at step "
          <> show (positionOf r s.name) <> " of " <> show (length r.steps) <> ": `" <> s.name <> "` " <> what <> " ("
          <> s.request
          <> ", attempt "
          <> show s.attempts
          <> " of "
          <> show attemptCap
          <> ")"
      , whereToLook
      , advice
      ]

-- -- -- the shadow on a run

-- What would be decided for each step that did not end well: the decision only, through
-- the shadow paths of the task controls. Nothing is written and nothing is started.
shadowRun :: Flags -> Ctx -> Effect Unit
shadowRun flags ctx = orStopM (readFlow ctx) \kept -> orStopM (readLedger ctx) \t -> do
  log "the shadow of the run: what would be decided for each step that did not end well. Nothing is written and nothing is started."
  go kept.recipe kept.flow kept.worktree t kept.recipe.steps
  setExitCode 0
  where
  go r fl wt t steps = case uncons steps of
    Nothing -> pure unit
    Just { head: step, tail } -> case find (\x -> x.name == step.name) (plan r t).steps of
      Just st
        | st.state == "ok" -> do
            log ("`" <> step.name <> "`: ended well already (" <> st.request <> ")")
            go r fl wt t tail
      st -> case step.kind of
        Model role _ -> do
          let
            n = (if fromMaybe 0 (map (_.attempts) st) > 0 && fromMaybe "" (map (_.state) st) == "open" then 0 else 1)
              + fromMaybe 0 (map (_.attempts) st)
          log (stepLine r (fromMaybe blankState st) n <> ": a job of a model, role " <> roleName role <> " — the decision only")
          Job.job ctx (requestOf flags r step n) (argsOf flags fl wt role (promptFile ctx step.name n 1)) true
            (go r fl wt t tail)
        Check _ -> do
          let
            n = fromMaybe 0 (map (_.attempts) st) + 1
          out <- dispatch (ctx { childCwd = wt.path }) (requestOf flags r step n) true []
          log (joinWith "\n" out.said)
          go r fl wt t tail

  blankState :: StepState
  blankState = { name: "", state: "pending", attempts: 0, exitCode: 0, request: "" }

-- -- -- status, read only

-- Of the run, as its files and its ledger stand. The worktree is named as it was
-- recorded; this command does not read it.
statusOf :: Flags -> Ctx -> Effect Unit
statusOf flags ctx = orStopM (readFlow ctx) \kept -> orStopM (readLedger ctx) \t -> do
  let
    p = plan kept.recipe t

    state
      | isJust t.held = "held"
      | otherwise = case p.current of
          Nothing -> "done"
          Just s
            | s.state == "pending" || s.state == "open" -> "in-progress"
            | otherwise -> "blocked"

    current = case p.current of
      Nothing -> ""
      Just s -> " (at step " <> show (positionOf kept.recipe s.name) <> " of " <> show (length kept.recipe.steps) <> ": `" <> s.name <> "` " <> s.state <> ")"

    said = case state of
      "done" -> "DONE"
      "blocked" -> "BLOCKED"
      "held" -> "HELD"
      _ -> "IN PROGRESS"
  if on "--json" flags then log (jsonOf ctx kept state t p)
    else
      log
        ( joinWith "\n"
            ( [ "the flow `" <> kept.recipe.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> ": " <> said <> current
              , "the recipe ends at: " <> kept.recipe.said
              , "base " <> Str.take 12 kept.flow.base <> "; the worktree " <> kept.worktree.path <> " (branch " <> kept.worktree.branch
                  <> "), as it was recorded: this command does not read it"
              ]
                <> mapWithIndex (\i s -> statusLine kept.recipe t (i + 1) s) p.steps
            )
        )
  setExitCode 0

-- One line of a step of the status.
statusLine :: Recipe -> Task -> Int -> StepState -> String
statusLine r t i s = case find (\x -> x.name == s.name) r.steps, latestOf t s.name of
  Just step, Just a ->
    show i <> ". " <> s.name <> "  " <> s.state <> "  " <> s.request <> "  exit " <> show a.exitCode <> "  " <> usageOf a
      <> (case step.kind of
          Model _ _ -> "  its result: " <> (if a.used == "" then "outcome not recorded" else a.used)
          Check _ -> "")
  _, _ -> show i <> ". " <> s.name <> "  " <> s.state

-- What a reservation used, as far as anybody reported it.
usageOf :: Attempt -> String
usageOf a =
  (if a.tokens < 0 then "tokens unknown"
    else if a.state == "settled" && not a.reported then show a.tokens <> " tokens (not reported: the estimate is charged)"
    else show a.tokens <> " tokens")
    <> ", "
    <> (if a.credits < 0.0 then "cost unknown" else "cost " <> show a.credits)

-- The status as JSON (version 1).
jsonOf :: Ctx -> Kept -> String -> Task -> { steps :: Array StepState, current :: Maybe StepState } -> String
jsonOf ctx kept state t p = stringify (enc fields)
  where
  fields =
    [ { k: "v", v: jInt 1 }
    , { k: "workspace", v: jStr ctx.workspace }
    , { k: "run", v: jStr ctx.run }
    , { k: "recipe", v: jStr kept.recipe.name }
    , { k: "state", v: jStr state }
    , { k: "current", v: fromMaybe jNull (map (\s -> jStr s.name) p.current) }
    , { k: "base", v: jStr kept.flow.base }
    , { k: "worktree", v: enc [ { k: "path", v: jStr kept.worktree.path }, { k: "branch", v: jStr kept.worktree.branch }, { k: "source", v: jStr kept.worktree.source } ] }
    , { k: "steps", v: jArr (mapWithIndex (\i s -> stepJson i s) p.steps) }
    ]

  stepJson i s = case kept.recipe.steps !! i, latestOf t s.name of
    Just step, Just a ->
      enc
        [ { k: "name", v: jStr s.name }
        , { k: "kind", v: jStr (case step.kind of
            Model _ _ -> "model"
            Check _ -> "check") }
        , { k: "role", v: jStr (case step.kind of
            Model role _ -> roleName role
            Check _ -> "") }
        , { k: "state", v: jStr s.state }
        , { k: "attempts", v: jInt s.attempts }
        , { k: "request", v: jStr s.request }
        , { k: "exitCode", v: jInt a.exitCode }
        , { k: "tokens", v: if a.tokens < 0 || (a.state == "settled" && not a.reported) then jNull else jInt a.tokens }
        , { k: "credits", v: if a.credits < 0.0 then jNull else jNum a.credits }
        , { k: "outcome", v: fromMaybe jNull (map jStr (givenOrNothing a.used)) }
        ]
    _, _ -> enc [ { k: "name", v: jStr s.name }, { k: "state", v: jStr s.state } ]
