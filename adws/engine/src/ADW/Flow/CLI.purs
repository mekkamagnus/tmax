-- ADW.Flow.CLI — the `flow` commands of bundle/adw-gate.js (RFC-056, checkpoint 6):
-- workflows composed of typed steps, opt-in.
--
--   flow recipes
--   flow preview [--recipe <name>] [--input <text>] [--spec <path>] [--check-<name> "<command>"]… [--base <rev>] [--repo <folder>]
--   flow preview --id <workspace> [--run <run>] --shadow     what would be decided for each step left; nothing is written or started
--   flow start   the flags of preview, and --route codex-first|glm-auto, --calls <n> --time-ms <n> [--tokens <n>] [--by <who>]
--                [--max-tokens <n> | --no-token-limit] (the limit of tokens in flight of a job of GLM)
--                [--baseline <file>] (the failing tests of origin/main, one name by line: a failed check
--                whose failures are all in it is verified, by name — the user, 2026-12-17)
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

import Data.Array ((!!), concatMap, drop, elem, filter, find, foldl, head, init, last, length, mapMaybe, mapWithIndex, nub, uncons)
import Data.Either (Either(..))
import Data.Int (floor, fromString, round, toNumber)
import Data.Maybe (Maybe(..), fromMaybe, isJust)
import Data.Number (fromString) as Number
import Data.String (length, startsWith, take) as Str
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (sequence, traverse)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Effect.Ref (Ref, new, read, write)
import Effect.Unsafe (unsafePerformEffect)
import Node.Process (setExitCode)

import ADW.Args (Flags, givenOrNothing, on, parse, refuseWith, valueOf, valuesOf)
import ADW.Flow (Flow, Recipe, Step, StepKind(..), StepState, attemptCap, checkNames, decodeFlow, encodeFlow, extraChecks, flowOf, knownChecks, plan, promptText, recipes, recipeOf, scopeOf, withDocs)
import ADW.Flow.Worktree (Worktree, branchName, decodeWorktree, destination, encodeWorktree, make, resolveBase, verify)
import ADW.Flow.Loop (Event, Loop, Phase(..), Verdict, coachFormat, decodeEvent, emptyLoop, encodeEvent, foldEvents, parseCoach, parseVerdict, phaseName, requestId, ruleSaid, step, verdictFormat, withLoop) as L
import ADW.Flow.Loop (blankEvent)
import ADW.Flow.Baseline (failuresOf, fresh, isNoneGiven, namesOf, noneGiven) as B
import ADW.Flow.Docs (Docs, Event, Impact, Phase(..), blankEvent, changesOf, decodeEvent, judge, emptyDocs, encodeEvent, foldEvents, impactFormat, parseImpact, phaseName, ruleSaid, step) as D
import ADW.Host (appendLine, copyFile, getEnv, gitIn, gitWithIndex, makeDirs, nowMs, pathExists, readText, realPath, removeFile, runLogged, writePrivateExclusive)
import ADW.Json (decInt, decObj, decStr, enc, jArr, jBool, jInt, jNull, jNum, jStr, stringify)
import ADW.Json (parse) as Json
import ADW.Ledger (releaseLock, syncRun, takeLock)
import Data.Argonaut.Core (Json)
import ADW.Job.Report as Report
import ADW.Route (Role(..))
import ADW.Task.Live as Live
import ADW.Task.CLI (opened) as Task
import ADW.Task.Decide (Request, used)
import ADW.Task.Job (Args, job, withRoom) as Job
import ADW.Task.Ledger (Attempt, Task, findAttempt, unknownTokens)
import ADW.Task.Run (Ctx, ctxOf, dispatch, readLedger, runIsEnded)
import ADW.Workspace (Workspace, attemptDir, createRun, createWorkspace, isHexOf, readWorkspace, resolveRun, runDir, stageDir)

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
    <> "  --graded             the bounded loop of build, verify, review and correct (RFC-056 §3 and §4): needs\n"
    <> "                       --criterion \"<id>: <the criterion>\" (one or more) and --check-final \"<command>\"\n"
    <> "  --check-build \"<command>\"   (graded, optional) a command of the OPERATOR, run in the worktree after the fix and after\n"
    <> "                       each correction, BEFORE the round pins its candidate: a file that is built and committed is\n"
    <> "                       rebuilt by it (no build of a model has a shell). Its failure goes to the correction, told by\n"
    <> "                       what it printed; twice in a row the loop is BLOCKED (build-failed-twice)\n"
    <> "  --repo <folder>      the source checkout the worktree is made from (default: this folder; it is read, never written)\n"
    <> "  --base <rev>         the commit the worktree starts from (default HEAD): a full id, a short id, a branch\n"
    <> "  --baseline <file>    the failing tests of the baseline of main, one name by line, as the test command names\n"
    <> "                       them: the same check, run once on origin/main. A graded run keeps the file in its record;\n"
    <> "                       a check that failed and whose failures are ALL in it is verified, by name; a failure\n"
    <> "                       that main has not blocks. Without it a failed check fails (2026-12-17)\n"
    <> "  --max-tokens <n>     the limit of tokens in flight of a job of GLM: the CLI is asked for its stream\n"
    <> "                       with the raw events of its API, and the job is told to end when the usage its\n"
    <> "                       calls report reaches n (capped at what remains of the allowance of the task).\n"
    <> "                       The call in flight is not in it: a bound, not a hard cap. Give it again at a resume\n"
    <> "                       Without it (the default) the stream is asked and the job ends at what remains of\n"
    <> "                       the allowance of tokens of the task; a task without one has no limit\n"
    <> "  --no-token-limit     says that no limit is asked and no stream either: the CLI of GLM answers once,\n"
    <> "                       at its end\n"
    <> "  --quota-limit <pct>  before a job of GLM is launched, the window of five hours of the plan is read (docs/glm-usage.md,\n"
    <> "                       section 10.2: one request that calls no model) and said; at this percentage used or more (90 by\n"
    <> "                       default) the launch is HELD (quota-window) until a resume finds room. --quota-url <url> and\n"
    <> "                       --quota-settings <file> say where it is read and where the key of the plan is\n"
    <> "                       (~/.claude/settings.json); --no-quota reads nothing\n"
    <> "  --docs               after the steps, the documentation of what the run changed: an impact is read, the\n"
    <> "                       documentation is written, and only documents may differ from the verified candidate;\n"
    <> "                       needs --check-docs \"<command>\" (its validation, once)\n"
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
  , "--baseline"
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
  , "--max-tokens"
  , "--quota-url"
  , "--quota-settings"
  , "--quota-limit"
  , "--now-ms"
  , "--codex"
  , "--glm"
  , "--criterion"
  , "--final-estimate-ms"
  , "--heavy-lock-dir"
  ]
    <> map (\n -> "--check-" <> n) (nub (concatMap checkNames recipes))
    <> [ "--check-build", "--check-final", "--check-docs" ] -- the build before each round of a graded run; its final checks; the validation of its documentation

-- The flags without a value are taken out here (`--shadow`, `--retry`): the reader of
-- flags knows `--json` only.
type Given =
  { words :: Array String
  , shadow :: Boolean
  , retry :: Boolean
  , graded :: Boolean
  , docs :: Boolean
  , noTokenLimit :: Boolean
  , noQuota :: Boolean
  }

takeFlags :: Array String -> Given
takeFlags = go { words: [], shadow: false, retry: false, graded: false, docs: false, noTokenLimit: false, noQuota: false }
  where
  go g rest = case uncons rest of
    Nothing -> g
    Just { head, tail } -> case uncons tail of
      Just { head: v, tail: more }
        | elem head valueFlags -> go g { words = g.words <> [ head, v ] } more
      _ ->
        if head == "--shadow" then go g { shadow = true } tail
        else if head == "--retry" then go g { retry = true } tail
        else if head == "--graded" then go g { graded = true } tail
        else if head == "--docs" then go g { docs = true } tail
        else if head == "--no-token-limit" then go g { noTokenLimit = true } tail
        else if head == "--no-quota" then go g { noQuota = true } tail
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
  release
  (if code == 2 || code == 3 then error else log) (joinWith "\n" lines)
  setExitCode code

-- The lock of the run that the command holds, if it holds one. Every end of the driver
-- goes through `stop`, which releases it: a command that works in a run does not return
-- when its last job is launched (a job may continue in the answer of a server), so the
-- release cannot hang on the return of the driver. A command that dies leaves the lock,
-- with its pid: the next one takes it over.
held :: Ref (Maybe String)
held = unsafePerformEffect (new Nothing)

release :: Effect Unit
release = do
  pathE <- read held
  case pathE of
    Just path -> do
      releaseLock path
      write Nothing held
    Nothing -> pure unit

runLockOf :: Ctx -> String
runLockOf ctx = ctx.agents <> "/" <> ctx.workspace <> "/flow-" <> ctx.run <> ".lock"

-- One command at a time works in a run: two drivers would write the journal of the loop
-- twice and ask the same requests. The lock of the run is taken before anything of the run
-- is looked at, and released when the command ends. A live holder is waited for (two
-- seconds) and then the command is refused; a holder that died is taken over.
underRunLock :: Ctx -> Effect Unit -> Effect Unit
underRunLock ctx act = do
  taken <- takeLock (runLockOf ctx)
  case taken of
    Left _ ->
      stop 2
        [ "adw-flow: another command is working in this run (it holds " <> runLockOf ctx <> "): nothing was done here."
        , "If no command is, the one that held it died: its lock is taken over by the next command."
        ]
    Right _ -> do
      write (Just (runLockOf ctx)) held
      act

-- Where the lock of the machine is: ONE by machine, taken through scripts/heavy-run.ts,
-- the lock the tabs take (RFC-060, S2; #513). Nothing here means the folder of the home
-- (`~/.heavy-run`), or the folder TMAX_HEAVY_LOCK_DIR names. A run under the test hooks
-- gives a folder of its own with `--heavy-lock-dir <folder>`: a test never takes the lock
-- of the machine.
heavyLockDirOf :: Ctx -> Flags -> String
heavyLockDirOf _ flags = f "heavy-lock-dir" "" flags

-- The folder of the checkout the engine runs from: its bundle is `adws/engine/bundle/<file>` in it.
checkoutOf :: String -> String
checkoutOf script = joinWith "/" (foldl (\parts _ -> fromMaybe [] (init parts)) (split (Pattern "/") script) [ 1, 2, 3, 4 :: Int ])

-- The final checks under the lock of the machine. `heavy-run.ts acquire` holds it for THIS
-- process (it waits its turn in the queue of the machine: who runs is decided by the lock
-- alone), the act runs, and `release` gives the lock back. The holder is known by the pid of
-- the engine and its start time: an engine that dies between the two is a dead holder, and
-- the next run takes the lock over. `Left` when the lock was not taken: nothing of the act ran.
underHeavyLock :: forall a. Ctx -> Flags -> String -> Effect (Either String a) -> Effect (Either String a)
underHeavyLock ctx flags label act = do
  hooks <- getEnv "ADW_TEST_HOOKS"
  lockEnv <- getEnv "TMAX_HEAVY_LOCK_DIR"
  let
    dir = heavyLockDirOf ctx flags
    dirArgs = if dir == "" then [] else [ "--lock-dir", dir ]
    script = checkoutOf ctx.script <> "/scripts/heavy-run.ts"
    logPath = ctx.dir <> "/heavy-lock.log"
  if hooks == Just "1" && dir == "" && (lockEnv == Nothing || lockEnv == Just "") then
    pure (Left "a run under the test hooks gives a folder of its own for the lock: --heavy-lock-dir <folder> (a test never takes the lock of the machine)")
  else do
    code <- runLogged logPath ctx.exec ([ script, "acquire", "--as", show ctx.myPid, "--label", label ] <> dirArgs)
    saidM <- readIfThere logPath
    let said = fromMaybe "" saidM
    log said
    if code /= 0 then
      pure (Left ("scripts/heavy-run.ts acquire exited with " <> show code <> ": " <> said))
      else do
        outE <- act
        _ <- runLogged logPath ctx.exec ([ script, "release", "--as", show ctx.myPid ] <> dirArgs)
        pure outE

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
        -- `--no-token-limit` has no value: it is kept as a flag of its own once the others are read.
        Right parsed ->
          let
          flags =
            (if g.noTokenLimit then parsed <> [ { k: "--no-token-limit", v: "" } ] else parsed)
              <> (if g.noQuota then [ { k: "--no-quota", v: "" } ] else [])
          in
          case head of
          "recipes" -> listRecipes
          "preview" ->
            -- A preview is of one thing: a recipe as it would run (`--recipe`), or the shadow
            -- of a run (`--id`). Both together would show the run and say nothing of the
            -- recipe asked for: refused.
            if isJust (givenOrNothing (f "id" "" flags)) && isJust (givenOrNothing (f "recipe" "" flags)) then
              refuseWith "adw-flow"
                ( "preview takes `--recipe <name>` (a recipe as it would run: nothing is read of a run) or `--id <workspace> [--run <run>]` (the shadow of a run as its record stands), not both. "
                    <> "To preview another recipe for that workspace, leave `--id` out; to run it there, `flow start --id … --recipe …`."
                )
            else if isJust (givenOrNothing (f "id" "" flags)) then withRun flags (shadowRun flags)
            else previewOf flags g.graded g.docs
          "start" -> startOf flags g.shadow g.graded g.docs
          "resume" -> withRun flags (resumeWith flags g.retry)
          "status" -> withRun flags (statusOf flags)
          other -> refuseWith "adw-flow" ("unknown flow command `" <> other <> "`")

-- -- -- the recipe and the flow from the flags

-- The scope of the flags: what a preview checks. No commit is read.
scopeFrom :: String -> Flags -> Boolean -> Boolean -> Either String Flow
scopeFrom base flags graded docs = scopeOf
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
  , graded
  , docs
  , criteria: valuesOf "--criterion" flags
  }

-- The flow a command line describes, checked against a base commit: its scope, and every
-- check of the recipe with its command.
flowFrom :: String -> Flags -> Boolean -> Boolean -> Either String { recipe :: Recipe, flow :: Flow }
flowFrom base flags graded docs = do
  bare <- scopeFrom base flags graded docs
  r <- recipeOf bare.recipe
  -- A graded run has the final checks too, run once on the candidate that was accepted;
  -- a run that documents its change has their validation.
  let
    names = checkNames r <> extraChecks graded docs

  -- A command given for a check this recipe has not is refused, as the preview refuses it (a
  -- build to a recipe without a loop, the validation of a documentation to a run without one):
  -- it is not read, neither kept nor run.
  _ <-
    traverse
      ( \name ->
          if not (elem name names) && length (wordsOf (f ("check-" <> name) "" flags)) > 0 then
            Left ("--check-" <> name <> " was given, and the recipe `" <> r.name <> "` has no such check")
          else
            Right unit
      )
      [ "build", "final", "docs" ]
  checks <- traverse (\name -> Right { name, argv: wordsOf (f ("check-" <> name) "" flags) }) names
  fl <- flowOf
    { recipe: bare.recipe
    , request: bare.request
    , spec: bare.spec
    , issues: bare.issues
    , checks
    , base
    , by: bare.by
    , route: bare.route
    , codex: bare.codex
    , glm: bare.glm
    , graded
    , docs
    , criteria: valuesOf "--criterion" flags
    }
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
kindName (Loop _) = "the bounded loop of build, verify, review and correct (a graded run)"
kindName DocsStep = "the documentation of what the run changed: an impact read, a documentation job, a validation (--docs)"

asksOf :: StepKind -> String
asksOf (Model _ text) = text
asksOf (Check _) = ""
asksOf (Loop _) = ""
asksOf DocsStep = ""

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
previewOf :: Flags -> Boolean -> Boolean -> Effect Unit
previewOf flags graded docs = orStop (previewOfFlags flags graded docs) \{ recipe: r, flow: fl } -> do
  let
    checks = fl.checks

    commandGiven n = fromMaybe [] (map (_.argv) (find (\c -> c.name == n) checks))

    lineOf i s = case s.kind of
      Model _ _ -> show i <> ". " <> s.name <> ": " <> kindName s.kind <> ". " <> asksOf s.kind
      Check n ->
        show i <> ". " <> s.name <> ": " <> kindName s.kind
          <> (case commandGiven n of
              [] -> "  NO COMMAND GIVEN: --check-" <> n <> " \"<command>\""
              argv -> "  `" <> joinWith " " argv <> "`")
      DocsStep ->
        show i <> ". " <> s.name <> ": " <> kindName s.kind
          <> (case commandGiven "docs" of
              [] -> "  NO COMMAND GIVEN: --check-docs \"<command>\""
              argv -> "  validation: `" <> joinWith " " argv <> "`")
      Loop n ->
        show i <> ". " <> s.name <> ": " <> kindName s.kind <> ", on the check `" <> n <> "`"
          <> (case commandGiven n of
              [] -> "  NO COMMAND GIVEN: --check-" <> n <> " \"<command>\""
              argv -> "  `" <> joinWith " " argv <> "`")

    missing =
      filter (\n -> length (commandGiven n) == 0) (checkNames r)
        <> (if graded && length (valuesOf "--criterion" flags) == 0 then [ "--criterion (a graded run is held to at least one: --criterion \"<id>: <the criterion>\")" ] else [])
        <> (if graded && length (commandGiven "final") == 0 then [ "--check-final (the final checks of a graded run: --check-final \"<command>\")" ] else [])
        <> (if docs && length (commandGiven "docs") == 0 then [ "--check-docs (the validation of the documentation: --check-docs \"<command>\")" ] else [])

    lines =
      [ "recipe `" <> r.name <> "`: "
          <> ( if graded then
                "GRADED: each round checks, reviews and corrects the candidate; a verdict at 9 or 10 accepts it, and the final checks run once on what was accepted. Nothing is landed."
              else r.said
            )
      ]
        <> mapWithIndex (\i s -> lineOf (i + 1) s) r.steps
        <> [ show (length r.steps) <> " steps: each try of a step is one call of the task of the run (a step is tried at most "
              <> show attemptCap <> " times in a run)"
           ]
        <> (if length missing == 0 then [] else [ "not given: " <> joinWith ", " (map (\n -> if Str.startsWith (Pattern "--") n then n else "--check-" <> n) missing) ])
        <> ( if graded && length (commandGiven "build") > 0 then
              [ "a build before each round, after the fix and after each correction, before the candidate is pinned: `" <> joinWith " " (commandGiven "build") <> "`" ]
            else []
          )
        <> ( if graded && length (commandGiven "final") > 0 then
              [ "the final checks, once, on the candidate that was accepted: `" <> joinWith " " (commandGiven "final") <> "`" ]
            else []
          )
        <> ( if graded && length (valuesOf "--criterion" flags) > 0 then
              [ "held to: " <> joinWith "; " (valuesOf "--criterion" flags) ]
            else []
          )
  log (joinWith "\n" lines)
  setExitCode (if length missing == 0 then 0 else 1)
  where
  -- No commit is read here: the base is checked when a run starts. A check that has no
  -- command yet is shown, not refused: the preview says what a start would ask for.
  previewOfFlags fs isGraded hasDocs = do
    bare <- scopeFrom "0000000000000000000000000000000000000000" fs isGraded hasDocs
    plain <- recipeOf bare.recipe
    r <- pure (recipeFor isGraded hasDocs plain)
    checks <-
      traverse
        (\name -> Right { name, argv: wordsOf (f ("check-" <> name) "" fs) })
        -- A graded run has the final checks too.
        (checkNames r <> extraChecks isGraded hasDocs)
    -- A command given for a check this recipe has not is refused, as a start refuses it.
    given <-
      traverse
        (\name -> Right { name, argv: wordsOf (f ("check-" <> name) "" fs) })
        (nub (concatMap checkNames recipes) <> [ "final" ])
    _ <- knownChecks (extraChecks bare.graded bare.docs) bare.recipe (filter (\c -> length c.argv > 0) given)
    pure { recipe: r, flow: bare { checks = checks } }

-- -- -- a run and its files

-- The files of a run: the flow it was given, and the worktree it works in. Both are
-- written once, when the run takes its flow.
flowFile :: Ctx -> String
flowFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/flow.json"

worktreeFile :: Ctx -> String
worktreeFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/worktree.json"

-- The baseline of main of a graded run (the user, 2026-12-17: "Allow, by name"): the failing tests of
-- origin/main, one name by line, given by `--baseline <file>` at the start and kept in the record of
-- the run. A check that failed is read by name against it (`judged`).
baselineFile :: Ctx -> String
baselineFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/baseline.txt"

-- The baseline asked for on a command line: Nothing when none is. A file that is not there is
-- refused before anything is made.
baselineGiven :: Flags -> Effect (Either String (Maybe String))
baselineGiven flags = case givenOrNothing (f "baseline" "" flags) of
  Nothing -> pure (Right Nothing)
  Just file -> do
    there <- pathExists file
    if not there then
      pure (Left ("the baseline of main is not there: " <> file))
    else
      map (\text -> Right (Just text)) (readText file)

-- A file read when it is there (a file that cannot be read at all ends the command, as elsewhere);
-- Nothing when it is not.
readIfThere :: String -> Effect (Maybe String)
readIfThere file = do
  there <- pathExists file
  if not there then
    pure Nothing
  else
    map Just (readText file)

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

-- The recipe a run works, from what it was given: a graded run works the loop where its
-- recipe has a check followed by a review; a run that documents its change has that step
-- after all the others.
recipeFor :: Boolean -> Boolean -> Recipe -> Recipe
recipeFor graded docs r0 =
  let
    r1 = if graded then L.withLoop r0 else r0
  in
    if docs then withDocs r1 else r1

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
      given <- recipeOf fl.recipe
      -- A graded run works the loop where its recipe has a check followed by a review.
      r <- pure (recipeFor fl.graded fl.docs given)
      wt <- decodeWorktree wtText
      _ <-
        if wt.base == fl.base then Right unit
        else Left "the worktree of the run starts from another commit than its flow records: the two records disagree"
      _ <-
        if wt.branch == branchName ctx.workspace ctx.run then Right unit
        else Left ("the worktree of the run is recorded on another branch than the run's own (" <> wt.branch <> ")")
      pure { recipe: r, flow: fl, worktree: wt }

-- -- -- start

startOf :: Flags -> Boolean -> Boolean -> Boolean -> Effect Unit
startOf flags shadow graded docs
  | shadow = previewOf flags graded docs
  | otherwise = do
      let
        repoGiven = f "repo" "." flags
      repoThere <- pathExists repoGiven
      if not repoThere then stop 2 [ "adw-flow: --repo: the folder " <> repoGiven <> " is not there" ]
      else do
        source <- realPath repoGiven
        orStopM (resolveBase source (f "base" "HEAD" flags)) \base ->
          orStop (flowFrom base flags graded docs) \{ recipe: given, flow: fl } -> do
            -- The recipe the run is started with is the one every resume reads from its
            -- record: a graded run works the loop.
            let
              recipe = recipeFor graded docs given

            -- A new run is opened here: its allowances are asked for before anything is made.
            orStop (if isJust (givenOrNothing (f "run" "" flags)) then Right unit else needAllowances flags) \_ ->
              -- The baseline of main, when one is given, is read BEFORE anything is made (the workspace
              -- here, the run and the worktree below): a file that is not there refuses the start and
              -- leaves nothing behind.
              orStopM (baselineGiven flags) \_ -> do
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
  -- The baseline, when one is given, is read again before the run is made: a file that disappeared
  -- between the two refuses here, with no run behind.
  baseE <- baselineGiven flags
  runE <- case baseE of
    Left why -> pure (Left why)
    Right _ -> case givenOrNothing (f "run" "" flags) of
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
          -- The baseline read before the run was made is the one the run keeps: read by name at
          -- each check that failed.
          orStopM (pure baseE) \baseline -> orStopM (make fresh) \wt -> do
            wroteWorktree <- writePrivateExclusive (worktreeFile ctx) (encodeWorktree wt)
            wroteFlow <-
              if wroteWorktree then writePrivateExclusive (flowFile ctx) (encodeFlow fl)
              else pure false
            -- The baseline is kept in the record of a GRADED run (its checks are read by name when they
            -- fail). A graded run without one says so there too, so that a record that is gone is told
            -- from none given. A run that is not graded has no such record.
            wroteBaseline <-
              if not (wroteWorktree && wroteFlow) || not fl.graded then pure true
              else writePrivateExclusive (baselineFile ctx) (fromMaybe B.noneGiven baseline)
            if not (wroteWorktree && wroteFlow && wroteBaseline) then
              stop 2
                [ "adw-flow: the flow of the run " <> ctx.run <> " could not be recorded (" <> flowFile ctx <> ", " <> worktreeFile ctx
                    <> ", "
                    <> baselineFile ctx
                    <> "): the worktree "
                    <> wt.path
                    <> " was made; nothing was dispatched"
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
                  case baseline of
                    Just text ->
                      log
                        ( "the baseline of main: " <> show (length (B.namesOf text))
                            <> " failing name(s) are allowed by name (--baseline): a check that failed and whose failures are all in it is verified"
                        )
                    Nothing -> pure unit
                  underRunLock ctx (drive ctx flags r fl wt false)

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
          underRunLock ctx (drive ctx flags kept.recipe kept.flow kept.worktree retry)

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
          -- A hold for the window of the plan is not one that a record of somebody ends: the window
          -- fills again by itself. So it is read again at every pass (one request that calls no model).
          -- With room the hold ends and the pass begins again from what the ledger says; without
          -- room the run stays held, as any other.
          Just h
            | h.rule == "quota-window" ->
                Job.withRoom ctx (argsOf flags fl wt Review "") \said room -> do
                  log (joinWith "\n" said)
                  if room then
                    drive ctx flags r fl wt retry
                  else
                    stop 6
                      [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD (" <> h.rule <> "): "
                          <> fromMaybe h.reason (head said)
                      , "the window of the plan was read again just now, and still has no room. A resume reads it again and goes on from where the run stands when it has room (`flow resume --id "
                          <> ctx.workspace <> " --run " <> ctx.run <> "`); --quota-limit says how much room a launch needs."
                      ]
          Just h ->
            stop 6
              [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD (" <> h.rule <> "): "
                  <> h.reason
              , "the hold is a record of the ledger of the run. `task status --id " <> ctx.workspace <> " --run " <> ctx.run
                  <> "` says what ends it (a recorded extension, an approval, a reconciliation); then `flow resume --id "
                  <> ctx.workspace <> " --run " <> ctx.run <> "`."
              ]
          Nothing -> orStopM (readLoop ctx) \l -> orStopM (readDocs ctx) \d -> case (plan r t { loop: loopStateOf l, docs: docsStateOf d }).current of
            Nothing -> doneOf ctx flags r fl wt
            Just s
              | s.state == "pending" || s.state == "open" -> runStep t s (if s.state == "open" then s.attempts else s.attempts + 1)
              | retry && s.attempts < attemptCap -> runStep t s (s.attempts + 1)
              | otherwise -> blockedOf ctx r s l
  where
  runStep t s n = case find (\x -> x.name == s.name) r.steps of
    Nothing -> stop 3 [ "adw-flow: the step `" <> s.name <> "` is not a step of the recipe `" <> r.name <> "`" ]
    Just step -> case step.kind of
      Model role _ -> do
        log (stepLine r s n <> ": a job of a model, role " <> roleName role)
        before <- beforeOf ctx r t
        let
          prompt =
            promptText { workspace: ctx.workspace, run: ctx.run, worktree: wt.path, branch: wt.branch } fl r step
              ("attempt " <> show n <> " of " <> show attemptCap)
              before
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
      Loop name -> runLoop ctx flags r fl wt name (afterStep step)
      DocsStep -> runDocs ctx flags r fl wt (afterStep step)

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
      Loop _ -> "check"
      DocsStep -> "check"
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
      Loop _ -> 600000
      DocsStep -> 600000
  , estimateTokens: case step.kind of
      Model _ _ -> fi "estimate-tokens" 100000 flags
      Check _ -> 1
      Loop _ -> 1
      DocsStep -> 1
  , role: case step.kind of
      Model role _ -> roleName role
      Check _ -> "check"
      Loop _ -> "check"
      DocsStep -> "check"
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
  , maxTokens: if on "--no-token-limit" flags then -1 else fi "max-tokens" 0 flags
  -- The window of five hours of the plan, read before a job of GLM is launched (docs/glm-usage.md, section 10.2)
  , quotaUrl: f "quota-url" "" flags
  , quotaSettings: f "quota-settings" "" flags
  , quotaLimit: fi "quota-limit" 90 flags
  , noQuota: on "--no-quota" flags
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
  endedWell s = case s.kind, find (\x -> x.name == s.name) (plan r t { loop: "", docs: "" }).steps of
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
  Loop _ -> pure unit
  DocsStep -> pure unit
  Model _ _ -> case latestOf t step.name of
    Just a
      | a.state == "settled" && a.exitCode == 0 -> keepAnswerIn (privateOf ctx step.name a.attempt)
    _ -> pure unit

-- Keeps the answer of a job of GLM in the private folder of its attempt: the last result
-- its CLI printed becomes `answer.md`, once, where a job of Codex puts its own.
keepAnswerIn :: String -> Effect Unit
keepAnswerIn dir = do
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
doneOf :: Ctx -> Flags -> Recipe -> Flow -> Worktree -> Effect Unit
doneOf ctx flags r fl wt = do
  ok <- mirror ctx flags
  stop (if ok then 0 else 2)
    [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is DONE: " <> show (length r.steps)
        <> " of " <> show (length r.steps) <> " steps."
    , -- A graded run ends where its loop ended; an ungraded one where its recipe says.
      "the recipe ends at: "
        <> ( if fl.graded then
              "GRADED: the candidate was accepted by the review and the final checks passed on it. That is the verdict of one review of a model, read strictly: not a landing, and not a judgement of a human."
            else r.said
          )
    , "the worktree: " <> wt.path <> " (branch " <> wt.branch <> "). The flow pushes nothing and lands nothing: those are the operator's decisions."
    , "An exit code of 0 does not say that the result of a job of a model was used: `task outcome --id " <> ctx.workspace <> " --run "
        <> ctx.run <> " --request <request> --used used|unused` records it."
    ]

-- A step did not end well, and nothing more is tried on this command: what happened,
-- where to look, and what can be done.
blockedOf :: Ctx -> Recipe -> StepState -> L.Loop -> Effect Unit
blockedOf ctx r s l = case find (\x -> x.name == s.name) r.steps of
  Nothing -> stop 3 [ "adw-flow: the step `" <> s.name <> "` is not a step of the recipe `" <> r.name <> "`" ]
  Just step -> case step.kind of
    -- The documentation is over: what ended it is on record, and `--retry` does not open it again.
    DocsStep -> orStopM (readDocs ctx) \d -> case d.phase of
      D.Over state rule ->
        stop 1
          [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED at step "
              <> show (positionOf r s.name) <> " of " <> show (length r.steps) <> ": the documentation is over, "
              <> (if state == "failed" then "FAILED" else "BLOCKED")
              <> " ("
              <> rule
              <> "): "
              <> D.ruleSaid rule
          , "The documentation step is not opened again by `--retry`: another try is a new run (`flow start --id " <> ctx.workspace
              <> " …`), and that is a decision. The candidate that was verified is kept as it was."
          ]
      _ -> stop 3 [ "adw-flow: the documentation stands in the middle: `flow resume` goes on from its journal" ]
    -- The loop is over: what ended it is on record, and `--retry` does not open it again.
    Loop _ -> case l.phase of
      L.Over state rule ->
        stop 1
          [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED at step "
              <> show (positionOf r s.name) <> " of " <> show (length r.steps) <> ": the loop is over, "
              <> (if state == "verified" then "VERIFIED" else if state == "failed" then "FAILED" else "BLOCKED")
              <> " ("
              <> rule
              <> "): "
              <> L.ruleSaid rule
          , "rounds: " <> show l.round <> "; scores: " <> scoresText l <> "; the candidate last pinned: " <> Str.take 12 l.candidate
          , "The loop is not opened again by `--retry`: another round is a new run (`flow start --id " <> ctx.workspace
              <> " …`), and that is a decision. What the review and the coach said is kept with the run, under the attempts of `review` and `coach`."
          ]
      _ -> stop 3 [ "adw-flow: the loop stands in the middle of round " <> show l.round <> ": `flow resume` goes on from its journal" ]
    _ -> do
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
            Loop _ -> ""
            DocsStep -> ""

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
    Just { head: step, tail } -> orStopM (readLoop ctx) \l -> orStopM (readDocs ctx) \d -> case find (\x -> x.name == step.name) (plan r t { loop: loopStateOf l, docs: docsStateOf d }).steps of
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
        DocsStep -> do
          log "`docs`: the documentation of the change — the impact is read; the decision only"
          Job.job ctx (loopRequest flags fl "impact" "impact.1" "delegate" "the impact of the change on the documentation" Review)
            (argsOf flags fl wt Review (promptFile ctx "impact" 1 1)) true
            (go r fl wt t tail)
        Loop _ -> do
          log "`loop`: the bounded loop, on the check of its first round — the decision only"
          out <- dispatch (ctx { childCwd = wt.path }) (loopRequest flags fl "verify" "verify.1" "check" "the check of the round" Build) true []
          log (joinWith "\n" out.said)
          go r fl wt t tail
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
statusOf flags ctx =
  orStopM (readFlow ctx) \kept ->
    orStopM (readLedger ctx) \t ->
      orStopM (readLoop ctx) \l ->
        orStopM (readDocs ctx) \dd -> do
        let
          loopState = loopStateOf l

          p = plan kept.recipe t { loop: loopState, docs: docsState }

          docsState = docsStateOf dd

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

          -- A graded run says where its loop stands: the next action, or the rule that ended it.
          loopLines = case kept.flow.graded, loopState of
            false, _ -> []
            _, "" -> [ "the loop: not begun" ]
            _, _ ->
              [ "the loop: " <> loopSaid l ]
                <> [ "rounds reviewed: " <> show (length l.scores) <> "; scores: " <> scoresText l
                      <> "; the candidate last pinned: " <> Str.take 12 l.candidate
                  ]

          -- A run that documents its change says where that stands.
          docsLines = case kept.flow.docs, docsState of
            false, _ -> []
            _, "" -> [ "the documentation: not begun" ]
            _, _ ->
              [ "the documentation: " <> docsSaid dd
              , "documents named: " <> (if length dd.documents == 0 then "none" else joinWith ", " dd.documents)
                  <> "; an ADR " <> (if dd.adr then "proposed" else "not proposed")
              ]
        -- The baseline of main of the run, when it has one (the user, 2026-12-17: "Allow, by name").
        baseM <- readIfThere (baselineFile ctx)
        let
          baselineLines = case baseM of
            Nothing -> []
            Just text
              | B.isNoneGiven text -> []
            Just text ->
              [ "the baseline of main: " <> show (length (B.namesOf text))
                  <> " failing name(s) in `baseline.txt`: a check that failed and whose failures are all in it is verified, by name"
              ]
        live <- liveOf ctx kept.recipe p.current t
        if on "--json" flags then log (jsonOf ctx kept state t p l dd live.json)
          else
            log
              ( joinWith "\n"
                  ( [ "the flow `" <> kept.recipe.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> ": " <> said <> current
                    , "the recipe ends at: "
              <> (if kept.flow.graded then "GRADED (the loop below); not landed" else kept.recipe.said)
                    , "base " <> Str.take 12 kept.flow.base <> "; the worktree " <> kept.worktree.path <> " (branch " <> kept.worktree.branch
                        <> "), as it was recorded: this command does not read it"
                    ]
                      <> mapWithIndex (\i s -> statusLine kept.recipe t (i + 1) s) p.steps
                      <> budgetLines t
                      <> baselineLines
                      <> live.lines
                      <> loopLines
                      <> docsLines
                  )
              )
        setExitCode 0

-- What is known NOW of the open request of the current step, when a stage keeps a report
-- of it (a job of a model: ADW.Job.Report): read, never written. A check has no report:
-- only its receipt will say how it ended. Nothing here says a job progresses: a pid that
-- lives says nothing, a report that stops says that the stage stopped reporting.
liveOf :: Ctx -> Recipe -> Maybe StepState -> Task -> Effect { lines :: Array String, json :: Json }
liveOf ctx recipe current t = case current of
  Just s
    | s.state == "open" || s.state == "pending" ->
        case find (\x -> x.name == s.name) recipe.steps, latestOf t s.name of
          Just step, Just a
            | a.state == "open" && isModel step -> do
                now <- nowMs
                let
                  file = privateOf ctx s.name a.attempt <> "/report.json"

                  head =
                    "now " <> Live.clock now <> ": `" <> a.request <> "` is open"
                      <> " (role " <> a.role <> "; " <> a.provider <> " " <> a.model <> ")"
                there <- pathExists file
                if not there then
                  pure
                    { lines:
                        [ head
                        , "  no report of a stage is there for it yet: only its receipt will say how it ended"
                        ]
                    , json: enc [ { k: "request", v: jStr a.request }, { k: "state", v: jStr "no-report" } ]
                    }
                else do
                  text <- readText file
                  case Report.decodeReport text of
                    Left _ ->
                      pure
                        { lines: [ head, "  the report of the stage cannot be read (" <> file <> ")" ]
                        , json: enc [ { k: "request", v: jStr a.request }, { k: "state", v: jStr "unreadable" } ]
                        }
                    Right r -> pure (liveSaid now head a r file)
          _, _ -> none
  _ -> none
  where
  none = pure { lines: [], json: jNull }

  isModel step = case step.kind of
    Model _ _ -> true
    _ -> false

-- The lines and the JSON of one report as it stands.
liveSaid :: Number -> String -> Attempt -> Report.Report -> String -> { lines :: Array String, json :: Json }
liveSaid now head a r file =
  let
    age = now - r.at

    running = r.provider.state == "running"

    deadline
      | r.deadlineAt < 0.0 = "none"
      | r.deadlineAt >= now = Live.clock r.deadlineAt <> " (in " <> Live.howLong (r.deadlineAt - now) <> ")"
      | otherwise = Live.clock r.deadlineAt <> " (PASSED " <> Live.howLong (now - r.deadlineAt) <> " ago)"

    asked = "  asked: role " <> r.role <> "; " <> r.stage <> " " <> r.model <> "; in the worktree " <> r.worktree <> "; the deadline of the provider is " <> deadline

    providerLine
      | not running && r.provider.state == "never started" =
          "  the provider never started: the stage answers with exit code " <> show r.provider.exitCode <> "; its receipt is not there yet"
      | not running =
          "  the provider ended at " <> Live.clock r.provider.exitedAt <> " with exit code " <> show r.provider.exitCode
            <> (if r.endedByDeadline then " (its deadline ended it)" else "")
            <> (if r.stoppedBy == "token-limit" then " (its limit of tokens ended it)" else "")
            <> (if r.provider.signal == "" then "" else " (" <> r.provider.signal <> ")")
            <> ", " <> Live.howLong (r.provider.exitedAt - r.provider.startedAt) <> " after its start; its receipt is not settled yet"
      | age > 5000.0 =
          "  NO LOOK FOR " <> Live.howLong age <> ": the stage that reports the provider (pid " <> show r.stagePid <> ") wrote nothing since "
            <> Live.clock r.at <> " — the provider (pid " <> show r.provider.pid <> ") may be blocked, or its reporter gone"
      | otherwise =
          "  the provider is pid " <> show r.provider.pid <> ", looked at " <> Live.howLong age <> " ago: alive "
            <> Live.howLong (now - r.provider.startedAt) <> " — a living pid says nothing of its progress"

    outputLine
      | r.output.bytes + r.output.errorBytes == 0 = "  it wrote nothing yet"
      | otherwise =
          "  it wrote " <> show r.output.bytes <> " bytes" <> (if r.output.errorBytes > 0 then " and " <> show r.output.errorBytes <> " to its error output" else "")
            <> ", the first " <> Live.howLong (r.output.firstAt - r.provider.startedAt) <> " after its start"

    eventsLine = case r.events of
      Nothing -> "  the provider reports no events while it runs (one answer at its end)"
      Just e
        | e.count == 0 -> "  no event of the provider yet (it reports events while it runs)" <> rejected e
        | otherwise ->
            "  " <> show e.count <> " events, the last `" <> e.lastKind <> "` " <> Live.howLong (now - e.lastAt) <> " ago: "
              <> joinWith ", " (map (\k -> k.kind <> " " <> show k.n) e.byKind)
              <> rejected e
    rejected e = if e.rejected > 0 then "; " <> show e.rejected <> " line(s) were not an event and were dropped" else ""

    -- What the provider reported of its usage while it runs (RFC-056, the limit of tokens in flight): a lower bound.
    usageLine = case r.usage of
      Nothing -> "  its usage is known at its end only (the provider reports none while it runs)"
      Just u
        | u.tokens <= 0 && Report.endedCalls r.events > 0 ->
            "  the provider reports no usage while a job runs (" <> show (Report.endedCalls r.events) <> " call(s) ended and said none)"
              <> (if u.limit > 0 then ": the limit of " <> show u.limit <> " tokens holds nothing in flight" else "")
              <> " — the job is bounded by its deadline"
        | u.tokens <= 0 -> "  no usage reported yet (it is counted as the provider reports it; " <> limitOf u <> ")"
        | otherwise ->
            "  it reports at least " <> show u.tokens <> " tokens so far"
              <> (if u.limit > 0 then " (" <> show (Live.percentOf u.tokens u.limit) <> " % of its limit of " <> show u.limit <> ")" else "")
              <> (if r.stoppedBy == "token-limit" then " — PASSED ITS LIMIT: the provider was told to end" else "")
              <> (if u.unmetered > 0 then "; " <> show u.unmetered <> " message(s) whose usage could not be read" else "")
              <> " — what came whole is counted; the turn in flight is not"

    limitOf u = if u.limit > 0 then "it ends at " <> show u.limit <> " tokens" else "no limit"

    usageJson = case r.usage of
      Nothing -> jNull
      Just u -> enc [ { k: "tokensSoFar", v: jInt u.tokens }, { k: "messages", v: jInt u.messages }, { k: "unmetered", v: jInt u.unmetered }, { k: "limit", v: jInt u.limit } ]

    lastLine = "  the report holds " <> Live.privacyNote <> ": " <> file <> " (private)"
  in
    { lines: [ head, "  " <> Live.clock r.startedAt <> ": the stage started (pid " <> show r.stagePid <> ")", asked, providerLine, outputLine, eventsLine, usageLine, lastLine ]
    , json: enc
        ( [ { k: "request", v: jStr a.request }
          , { k: "state", v: jStr r.provider.state }
          , { k: "report", v: jStr file }
          , { k: "stageStartedAt", v: jNum r.startedAt }
          , { k: "providerPid", v: jInt r.provider.pid }
          , { k: "providerStartedAt", v: jNum r.provider.startedAt }
          , { k: "lookedAt", v: jNum r.at }
          , { k: "lookAgeMs", v: jNum age }
          , { k: "deadlineAt", v: jNum r.deadlineAt }
          , { k: "exitCode", v: jInt r.provider.exitCode }
          , { k: "endedByDeadline", v: jBool r.endedByDeadline }
          , { k: "outputBytes", v: jInt r.output.bytes }
          , { k: "stoppedBy", v: jStr r.stoppedBy }
          , { k: "usage", v: usageJson }
          ] <> case r.events of
              Nothing -> [ { k: "events", v: jNull } ]
              Just e -> [ { k: "events", v: enc [ { k: "count", v: jInt e.count }, { k: "lastKind", v: jStr e.lastKind }, { k: "lastAt", v: jNum e.lastAt }, { k: "rejected", v: jInt e.rejected } ] } ]
        )
    }

-- One line of a step of the status.
statusLine :: Recipe -> Task -> Int -> StepState -> String
statusLine r t i s = case find (\x -> x.name == s.name) r.steps, latestOf t s.name of
  Just step, Just a ->
    show i <> ". " <> s.name <> "  " <> s.state <> "  " <> s.request <> "  " <> exitOf a <> "  " <> usageOf a
      <> overReservationOf a
      <> (case step.kind of
          Model _ _ -> "  its result: " <> (if a.state /= "settled" then "not yet" else if a.used == "" then "outcome not recorded" else a.used)
          Check _ -> ""
          Loop _ -> ""
          DocsStep -> "")
  _, _ -> show i <> ". " <> s.name <> "  " <> s.state

-- The exit code of an attempt, as far as it is known. Of an attempt that is not settled nothing is
-- known: its job runs, or waits for its turn. It is said so: the line read `exit 0` for a build still
-- running, as if it had ended well (RFC-056, 2026-12-14).
exitOf :: Attempt -> String
exitOf a = if a.state == "settled" then "exit " <> show a.exitCode else "exit pending"

-- A job that used more than it reserved: said with the ratio (the reservation is the estimate the
-- ledger charged; a job of a model can use many times it).
overReservationOf :: Attempt -> String
overReservationOf a
  | a.state == "settled" && a.reported && a.reservedTokens > 0 && a.tokens > a.reservedTokens =
      " (" <> ratio a.tokens a.reservedTokens <> " times its reservation of " <> show a.reservedTokens <> ")"
  | otherwise = ""

-- A ratio as `275.9`, `6.5` or `6`: one decimal at the most, rounded (650 for 600 is `1.1`, not `1.0`).
ratio :: Int -> Int -> String
ratio n d = tenths (round (toNumber n * 10.0 / toNumber d))
  where
  -- a ratio given in tenths, as it reads: 60 is `6` and 11 is `1.1`
  tenths t = if mod t 10 == 0 then show (t / 10) else show (t / 10) <> "." <> show (mod t 10)

-- The budget of the task of the run, as its ledger stands (RFC-056, 2026-12-14): what was
-- allowed, what is used (settled and reserved), and whether an allowance is passed. The
-- real run ebd9055c/229880c5 used 27,588,752 tokens for an allowance of 4,500,000, and its
-- status said nothing of it.
budgetLines :: Task -> Array String
budgetLines t
  | t.seqOf < 0 = []
  | otherwise =
      [ "budget: " <> show t.calls <> " calls, " <> Live.howLong (toNumber t.timeMs) <> " and " <> allowedTokens <> " allowed"
      , "  used (settled and reserved): " <> show u.calls <> " calls, " <> Live.howLong (toNumber u.timeMs) <> ", " <> show u.tokens <> " tokens"
          <> (if t.tokens == unknownTokens then " (the task has no allowance of tokens)" else if u.tokens > t.tokens then overTokens else withinTokens)
          <> (if u.calls > t.calls then "; OVER the allowance of calls by " <> show (u.calls - t.calls) else "")
          <> (if u.timeMs > t.timeMs then "; OVER the allowance of time by " <> Live.howLong (toNumber (u.timeMs - t.timeMs)) else "")
      ]
  where
  u = used t

  allowedTokens = if t.tokens == unknownTokens then "no tokens" else show t.tokens <> " tokens"

  overTokens = "; OVER the token allowance by " <> show (u.tokens - t.tokens) <> " (" <> ratio u.tokens t.tokens <> " times it)"

  withinTokens = "; " <> show (floor (toNumber u.tokens * 100.0 / toNumber t.tokens)) <> " % of the token allowance"

-- The same as JSON.
budgetJson :: Task -> Json
budgetJson t
  | t.seqOf < 0 = jNull
  | otherwise =
      enc
        [ { k: "calls", v: enc [ { k: "allowance", v: jInt t.calls }, { k: "used", v: jInt u.calls } ] }
        , { k: "timeMs", v: enc [ { k: "allowance", v: jInt t.timeMs }, { k: "used", v: jInt u.timeMs } ] }
        , { k: "tokens"
          , v:
              enc
                ( [ { k: "allowance", v: if t.tokens == unknownTokens then jNull else jInt t.tokens }
                  , { k: "used", v: jInt u.tokens }
                  , { k: "reported", v: jInt reported }
                  , { k: "estimated", v: jInt estimated }
                  ]
                    <> (if t.tokens == unknownTokens then [] else [ { k: "overBy", v: jInt (max 0 (u.tokens - t.tokens)) } ])
                )
          }
        ]
  where
  u = used t

  reported = foldl (+) 0 (map (\a -> if a.state == "settled" && a.reported && a.tokens >= 0 then a.tokens else 0) t.attempts)

  estimated = u.tokens - reported

-- What a reservation used, as far as anybody reported it. An attempt that is not settled has a
-- reservation and nothing else: its tokens are the reservation (not a count of what was used, which
-- nobody knows yet), and its cost is pending — never `cost 0.0`, which read as "for nothing".
usageOf :: Attempt -> String
usageOf a =
  (if a.tokens < 0 then "tokens unknown"
    else if a.state /= "settled" then show a.tokens <> " tokens reserved"
    else if not a.reported then show a.tokens <> " tokens (not reported: the estimate is charged)"
    else show a.tokens <> " tokens")
    <> ", "
    <> (if a.state /= "settled" then "cost pending" else if a.credits < 0.0 then "cost unknown" else "cost " <> show a.credits)

-- The status as JSON (version 1).
-- The status as JSON (version 1). `live` is what is known now of the open request of the
-- current step (ADW.Job.Report), or null.
jsonOf :: Ctx -> Kept -> String -> Task -> { steps :: Array StepState, current :: Maybe StepState } -> L.Loop -> D.Docs -> Json -> String
jsonOf ctx kept state t p l dd live = stringify (enc fields)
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
    , { k: "loop", v: loopJson }
    , { k: "docs", v: docsJson }
    , { k: "live", v: live }
    , { k: "budget", v: budgetJson t }
    , { k: "steps", v: jArr (mapWithIndex (\i s -> stepJson i s) p.steps) }
    ]

  -- A graded run: where its loop stands. Not graded: null.
  loopJson =
    if not kept.flow.graded then jNull
    else if l.seqOf < 0 then enc [ { k: "state", v: jStr "not-begun" } ]
    else
      enc
        [ { k: "state", v: jStr (loopStateOf l) }
        , { k: "round", v: jInt l.round }
        , { k: "next", v: jStr (L.phaseName l.phase) }
        , { k: "scores", v: jArr (map jInt l.scores) }
        , { k: "candidate", v: jStr l.candidate }
        , case l.phase of
            L.Over _ rule -> { k: "rule", v: jStr rule }
            _ -> { k: "rule", v: jNull }
        ]

  -- A run that documents its change: where that stands. Not asked for: null.
  docsJson =
    if not kept.flow.docs then jNull
    else if dd.seqOf < 0 then enc [ { k: "state", v: jStr "not-begun" } ]
    else
      enc
        [ { k: "state", v: jStr (docsStateOf dd) }
        , { k: "next", v: jStr (D.phaseName dd.phase) }
        , { k: "documents", v: jArr (map jStr dd.documents) }
        , { k: "adrProposed", v: jBool dd.adr }
        , { k: "candidateBefore", v: jStr dd.before }
        , { k: "candidateWithDocs", v: jStr dd.after }
        , case dd.phase of
            D.Over _ rule -> { k: "rule", v: jStr rule }
            _ -> { k: "rule", v: jNull }
        ]

  stepJson i s = case kept.recipe.steps !! i, latestOf t s.name of
    -- A loop or the documentation has requests of its own: where it stands is under `loop`
    -- or `docs`.
    Just step, _
      | isLoop step.kind || isDocs step.kind ->
          enc
            [ { k: "name", v: jStr s.name }
            , { k: "kind", v: jStr (if isLoop step.kind then "loop" else "docs") }
            , { k: "role", v: jStr "" }
            , { k: "state", v: jStr s.state }
            , { k: "attempts", v: jInt s.attempts }
            , { k: "request", v: jStr "" }
            , { k: "exitCode", v: jNull }
            , { k: "tokens", v: jNull }
            , { k: "credits", v: jNull }
            , { k: "outcome", v: jNull }
            ]
    Just step, Just a ->
      enc
        [ { k: "name", v: jStr s.name }
        , { k: "kind", v: jStr (case step.kind of
            Model _ _ -> "model"
            Check _ -> "check"
            Loop _ -> "loop"
            DocsStep -> "docs") }
        , { k: "role", v: jStr (case step.kind of
            Model role _ -> roleName role
            _ -> "") }
        , { k: "state", v: jStr s.state }
        , { k: "attempts", v: jInt s.attempts }
        , { k: "request", v: jStr s.request }
        -- An attempt that is not settled (open: its job runs or waits) has no exit code and no cost yet:
        -- null, as an unknown count is null in this status, and `open` says why (never 0 and 0.0,
        -- which read as a job that ended well for nothing: RFC-056, 2026-12-14). Its `tokens` is its
        -- reservation, the only number the ledger holds of it.
        , { k: "exitCode", v: if a.state == "settled" then jInt a.exitCode else jNull }
        , { k: "tokens", v: if a.tokens < 0 || (a.state == "settled" && not a.reported) then jNull else jInt a.tokens }
        , { k: "credits", v: if a.state /= "settled" || a.credits < 0.0 then jNull else jNum a.credits }
        , { k: "open", v: jBool (a.state /= "settled") }
        , { k: "reservedTokens", v: if a.reservedTokens == unknownTokens then jNull else jInt a.reservedTokens }
        , { k: "outcome", v: fromMaybe jNull (map jStr (givenOrNothing a.used)) }
        ]
    _, _ ->
      enc
        [ { k: "name", v: jStr s.name }
        , { k: "state", v: jStr s.state }
        ]

  isLoop (Loop _) = true
  isLoop _ = false

  isDocs DocsStep = true
  isDocs _ = false

-- -- -- the documentation of what the run changed, after the others (ADW.Flow.Docs)

docsFile :: Ctx -> String
docsFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/docs.jsonl"

readDocs :: Ctx -> Effect (Either String D.Docs)
readDocs ctx = do
  there <- pathExists (docsFile ctx)
  if not there then pure (Right D.emptyDocs)
  else do
    text <- readText (docsFile ctx)
    pure (traverse D.decodeEvent (filter (\x -> x /= "") (split (Pattern "\n") text)) >>= D.foldEvents)

-- The state of the documentation as its journal ends: "" when there is no journal.
docsStateOf :: D.Docs -> String
docsStateOf d
  | d.seqOf < 0 = ""
  | otherwise = case d.phase of
      D.Over state _ -> state
      _ -> "in-progress"

-- One event more, checked by the fold before anything is written, then appended.
emitDocs :: Ctx -> D.Docs -> (D.Event -> D.Event) -> Effect (Either String D.Docs)
emitDocs ctx d fill = do
  now <- nowMs
  let
    e = (fill D.blankEvent) { seq = d.seqOf + 1, at = now }
  case D.step d e of
    Left why -> pure (Left ("the journal of the documentation cannot take event " <> show e.seq <> ": " <> why))
    Right d' ->
      if d.seqOf < 0 then do
        made <- writePrivateExclusive (docsFile ctx) (D.encodeEvent e)
        pure (if made then Right d' else Left ("the journal of the documentation is there already (" <> docsFile ctx <> ")"))
      else do
        appendLine (docsFile ctx) (D.encodeEvent e)
        pure (Right d')

impactInstruction :: String
impactInstruction = "Say what the change of this run does to the documentation of the repository: which manuals, pages and the indexes that list them it makes wrong or incomplete, and whether it asks for an ADR. Read the change (`git status` and `git diff` from the commit the worktree started at) and the documents it touches. Do not change anything. Name only what you read and found wrong or incomplete: a document you did not read is not named."

writeInstruction :: String
writeInstruction = "Write the documentation the impact names: change the manuals, pages and indexes it names as it says, and write the ADR proposed as a proposal in the form of the ADRs of this repository, under `docs/adrs/`, with the next free number. Change nothing that is not a document: no code, no test, no configuration."

-- The impact as it is given to the job that writes the documentation.
impactText :: D.Impact -> String
impactText im = joinWith "\n"
  ( [ "## The impact of the change on the documentation" ]
      <> map (\x -> "- `" <> x.path <> "`: " <> x.change) im.documents
      <> ( if im.adr.proposed then
            [ "- an ADR is proposed: " <> im.adr.title <> " — because " <> im.adr.because ]
          else [ "- no ADR is proposed" ]
        )
      <> [ "", "Why: " <> im.because ]
  )

-- The prompt of a job of the step: what every step of the flow gets, then what the job asks.
docsPrompt :: Ctx -> Recipe -> Flow -> Worktree -> String -> Role -> String -> String -> Effect (Either String String)
docsPrompt ctx r fl wt stage role instruction more = do
  tE <- readLedger ctx
  case tE of
    Left why -> pure (Left why)
    Right t -> do
      before <- beforeOf ctx r t
      let
        step = { name: stage, title: instruction, kind: Model role instruction }

        framing =
          { workspace: ctx.workspace, run: ctx.run, worktree: wt.path, branch: wt.branch }
      pure (Right (promptText framing fl r step "after the steps of the run" before <> "\n\n" <> more))

-- What the documentation is, for a reader.
docsSaid :: D.Docs -> String
docsSaid d = case d.phase of
  D.Over state rule ->
    (case state of
        "verified" -> "VERIFIED"
        "failed" -> "FAILED"
        "none" -> "NO IMPACT"
        _ -> "BLOCKED")
      <> " (" <> rule <> "): " <> D.ruleSaid rule
  _ -> "IN PROGRESS (next: " <> D.phaseName d.phase <> ")"

-- Runs the documentation step from where its journal stands. Each phase waits for one
-- request: launched when the ledger does not know it, looked up while it is open, read
-- into an event when it settled. The candidate that was verified is kept as it was: the
-- tree is read before and after each job (the reader of the impact is read-only), what
-- the writing job changed is judged against the impact (the documents named, a new ADR
-- when one was proposed, nothing else, and each of them), and the tree is read again
-- after the validation.
runDocs :: Ctx -> Flags -> Recipe -> Flow -> Worktree -> Effect Unit -> Effect Unit
runDocs ctx flags r fl wt go = orStopM (readDocs ctx) \d0 -> do
  log ("the documentation: " <> D.phaseName d0.phase)
  pass d0
  where
  pass d = case d.phase of
    D.Over state rule -> report d state rule Nothing
    _ -> orStopM (readLedger ctx) \t ->
      if isJust t.held then do
        _ <- mirror ctx flags
        stop 6
          [ "the documentation in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD ("
              <> fromMaybe "" (map (_.rule) t.held)
              <> "): "
              <> fromMaybe "" (map (_.reason) t.held)
          , "nothing is launched past a hold; what ends it is on record, then `flow resume` goes on from the journal."
          ]
      else act d t

  emitThen d kind fill next = do
    -- The hook of the tests may stop BEFORE the event is written: its request settled and
    -- the journal does not say so, as after a crash between the two.
    beforeIt <- testStopBefore kind
    if beforeIt then
      stop 0
        [ "STOPPED BY THE TEST HOOK before `" <> kind <> "` (its request settled; its event is not in the journal): `flow resume` goes on from the journal" ]
    else orStopM (emitDocs ctx d fill) \d' -> do
      _ <- mirror ctx flags
      stopIt <- testStop kind
      if stopIt then
        stop 0
          [ "STOPPED BY THE TEST HOOK after `" <> kind <> "` (event " <> show d'.seqOf <> " of the journal of the documentation): `flow resume` goes on from the journal" ]
      else next d'

  -- What the driver found: the end of the step, on record.
  end d rule why = case d.phase of
    D.Over _ _ -> report d "blocked" rule (Just why)
    _ ->
      emitThen d "over"
        (\e -> e { kind = "over", state = "blocked", rule = rule, why = why })
        (\d' -> report d' "blocked" rule (Just why))

  -- The request the phase waits for: launched when the ledger does not know it or it is
  -- open (a job is looked up by its own command, never launched twice), read when it
  -- settled. A request the task controls refused ends the step.
  withReq t d rule request launch settled = case findAttempt t request of
    Just a
      | a.state == "open" -> launch
      | a.state /= "settled" -> end d rule ("the task controls refused the request `" <> request <> "`")
      | otherwise -> settled a
    Nothing -> launch

  -- A job of the step: its prompt is written, then it goes through `task job`.
  launchJob d stage role title promptE = orStopM promptE \prompt -> do
    fileE <- writePrompt ctx stage 1 prompt
    case fileE of
      Nothing -> stop 2 [ "adw-flow: no free name was found for the prompt of the " <> stage <> " of the documentation: nothing was dispatched" ]
      Just file -> do
        log ("the documentation: a job of a model, " <> stage <> ", role " <> roleName role)
        Job.job ctx (loopRequest flags fl stage (stage <> ".1") "delegate" title role) (argsOf flags fl wt role file) false (pass d)

  act d t = case d.phase of
    D.ReadImpact
      | d.before == "" -> begin d
      | otherwise ->
          withReq t d "impact-failed" "impact.1"
            (launchJob d "impact" Review "the impact of the change on the documentation"
              (docsPrompt ctx r fl wt "impact" Review impactInstruction ("\n\n## The shape of your answer\n" <> D.impactFormat)))
            (\a ->
              if a.exitCode /= 0 then end d "impact-failed" ("the job that reads the impact ended with exit code " <> show a.exitCode)
                else do
                  text <- answerAt ctx "impact" a.attempt
                  -- The reader is read-only: the tree is the same after it, or the step is over.
                  same <- unchanged d "while the impact was read"
                  if not same then pure unit
                  else case D.parseImpact text of
                      Left why -> end d "impact-invalid" ("the answer is not an impact that stands: " <> why)
                      Right im ->
                        emitThen d "impact"
                          (\e -> e { kind = "impact", candidate = d.before, documents = map (_.path) im.documents, adr = im.adr.proposed })
                          pass)
    D.Write ->
      withReq t d "docs-failed" "write.1"
        (do
          imE <- impactOf
          case imE of
            Left why -> end d "docs-failed" why
            Right im -> launchJob d "write" Build "the documentation of the change" (docsPrompt ctx r fl wt "write" Build writeInstruction ("\n\n" <> impactText im)))
        (\a ->
          if a.exitCode /= 0 then end d "docs-failed" ("the job that writes the documentation ended with exit code " <> show a.exitCode)
            else do
              -- The tree with its documentation, read again; what differs from the tree the
              -- step began from is judged: only the documents named, and a new ADR when one
              -- was proposed, may differ; each named document must differ.
              treeE <- candidateOf wt.path (loopIndex ctx)
              case treeE of
                Left why -> end d "docs-failed" why
                Right tree
                  | tree == d.before -> end d "docs-missing" ("nothing changed: the documents named did not change (" <> joinWith ", " d.documents <> ")")
                  | otherwise -> do
                      diffE <- gitIn wt.path [ "diff", "--name-status", "--no-renames", d.before, tree ]
                      if diffE.code /= 0 then end d "docs-failed" ("the tree before the documentation and the tree after it cannot be compared (git ended with " <> show diffE.code <> ")")
                        else case D.judge d.documents d.adr (D.changesOf (filter (\x -> x /= "") (split (Pattern "\n") diffE.out))) of
                          v
                            | length v.overreach > 0 ->
                                end d "docs-overreach"
                                  ( "what changed is not only the documents named and a new ADR: " <> joinWith ", " v.overreach
                                      <> ". The verified candidate is kept"
                                  )
                            | length v.missing > 0 ->
                                end d "docs-missing" ("documents the impact named that did not change: " <> joinWith ", " v.missing)
                            | otherwise ->
                                emitThen d "docs"
                                  (\e -> e { kind = "docs", candidate = tree })
                                  pass)
    D.Check ->
      withReq t d "docs-check-failed" "docs.1"
        (do
          ok <- launchCheckDocs
          if ok then pass d else pure unit)
        -- A check is read whatever its exit code is (the fold says verified, or failed),
        -- and the tree is read again first: no stale success, as in the loop.
        (\a -> do
          same <- unchanged d "after the documentation was written"
          if same then emitThen d "checked" (\e -> e { kind = "checked", exitCode = a.exitCode }) pass
            else pure unit)
    D.Over state rule -> report d state rule Nothing

  -- The step begins: the tree as it stands is written once, and it is the tree that was
  -- verified (a graded run) or the tree the run left (no candidate was verified: none is
  -- claimed here either).
  begin d = do
    treeE <- candidateOf wt.path (loopIndex ctx)
    case treeE of
      Left why -> end d "impact-failed" why
      Right tree -> do
        verifiedE <- verifiedOf
        case verifiedE of
          Just verified
            | verified /= tree ->
                end d "candidate-changed"
                  ( "the worktree is not the candidate that was verified (" <> Str.take 12 verified <> "): it is " <> Str.take 12 tree
                      <> ". The documentation is written for what was verified, never for another tree."
                  )
          _ -> emitThen d "begin" (\e -> e { kind = "begin", candidate = tree }) pass

  -- The tree now, read again: whether it is the one the step recorded (`d.after`, or
  -- the one it began from). When it is not, the step is over, blocked, and false is
  -- given back.
  unchanged d when' = do
    treeE <- candidateOf wt.path (loopIndex ctx)
    let
      recorded = if d.after == "" then d.before else d.after
    case treeE of
      Left why -> do
        _ <- pure ("end d \"docs-failed\" why")
        end d "candidate-changed" ("the worktree cannot be read " <> when' <> ": " <> why)
        pure false
      Right tree
        | tree == recorded -> pure true
        | otherwise -> do
            _ <- pure unit
            end d "candidate-changed"
              ( "the worktree changed " <> when' <> " (" <> Str.take 12 recorded <> " recorded, " <> Str.take 12 tree
                  <> " now): what was verified or written is not what is there"
              )
            pure false

  -- The candidate the loop verified, when the run is graded and the loop verified one.
  verifiedOf = do
    lE <- readLoop ctx
    pure
      ( case lE of
          Right l
            | l.seqOf >= 0 && l.phase == L.Over "verified" "verified" -> Just l.candidate
          _ -> Nothing
      )

  -- The validation of the documentation: the operator's command, once, in the worktree.
  -- Only a request that settled goes on; a hold, a denial or a refusal ends the command.
  launchCheckDocs = case commandOf fl "docs" of
    [] -> do
      stop 2 [ "adw-flow: the validation of the documentation has no command in the flow of this run" ]
      pure false
    argv -> do
      log ("the documentation: the check `" <> joinWith " " argv <> "`")
      out <- dispatch (ctx { childCwd = wt.path }) (loopRequest flags fl "docs" "docs.1" "check" "the validation of the documentation" Build) false argv
      log (joinWith "\n" out.said)
      if out.kind == "settled" || out.kind == "settled-before" then pure true
          else do
            _ <- mirror ctx flags
            stop (if out.code == 0 then 3 else out.code)
              [ ( if out.kind == "held" then "the documentation in run " <> ctx.run <> " is HELD: the request `"
                    else "the documentation stops here: the request `"
                )
                  <> "docs.1` was not launched ("
                  <> out.kind
                  <> ")."
              , "what ends it is on record; then `flow resume` goes on from the journal."
              ]
            pure false

  -- The impact of the step, read again from the answer of its job.
  impactOf = do
    tE <- readLedger ctx
    case tE of
      Left why -> pure (Left why)
      Right t -> case findAttempt t "impact.1" of
        Nothing -> pure (Left "no impact of this run is settled")
        Just a -> do
          text <- answerAt ctx "impact" a.attempt
          pure (D.parseImpact text)

  report d _state _rule mwhy = do
    log
      ( "the documentation of the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is " <> docsSaid d
          <> (case mwhy of
              Just why -> " — " <> why
              Nothing -> "")
          <> "\n"
          <> "documents named: "
          <> (if length d.documents == 0 then "none" else joinWith ", " d.documents)
          <> "; an ADR "
          <> (if d.adr then "proposed" else "not proposed")
          <> (if d.before == "" then "" else "; the candidate before the documentation " <> Str.take 12 d.before)
          <> (if d.after == "" then "" else ", with its documentation " <> Str.take 12 d.after)
      )
    go

-- -- -- the loop: build, verify, review and correct, bounded (ADW.Flow.Loop)


loopFile :: Ctx -> String
loopFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/loop.jsonl"

-- A private, temporary index of Git: the candidate of a round is the tree of the worktree
-- as it stands, committed or not, read without touching the index of the worktree.
loopIndex :: Ctx -> String
loopIndex ctx = runDir ctx.agents ctx.workspace ctx.run <> "/loop-index"

-- The state of the loop of the run, as its journal ends: "" when there is no journal.
loopStateOf :: L.Loop -> String
loopStateOf l
  | l.seqOf < 0 = ""
  | otherwise = case l.phase of
      L.Over state _ -> state
      _ -> "in-progress"

readLoop :: Ctx -> Effect (Either String L.Loop)
readLoop ctx = do
  there <- pathExists (loopFile ctx)
  if not there then pure (Right L.emptyLoop)
  else do
    text <- readText (loopFile ctx)
    pure (traverse L.decodeEvent (filter (\x -> x /= "") (split (Pattern "\n") text)) >>= L.foldEvents)

-- One event more: checked by the fold before anything is written, then appended. The
-- journal is never rewritten.
emit :: Ctx -> L.Loop -> (L.Event -> L.Event) -> Effect (Either String L.Loop)
emit ctx l fill = do
  now <- nowMs
  let
    e = (fill blankEvent) { seq = l.seqOf + 1, at = now }
  case L.step l e of
    Left why -> pure (Left ("the journal of the loop cannot take event " <> show e.seq <> ": " <> why))
    Right l' ->
      if l.seqOf < 0 then do
        made <- writePrivateExclusive (loopFile ctx) (L.encodeEvent e)
        pure (if made then Right l' else Left ("the journal of the loop is there already (" <> loopFile ctx <> ")"))
      else do
        appendLine (loopFile ctx) (L.encodeEvent e)
        pure (Right l')

-- The hook of a test: with `ADW_TEST_HOOKS=1`, `ADW_TEST_STOP_AFTER=<kind of event>` ends
-- the command once that event is in the journal, as a crash would. Off unless a test turns
-- it on.
testStop :: String -> Effect Boolean
testStop = testStopIn "ADW_TEST_STOP_AFTER"

-- The same, BEFORE an event is written: its request settled and the journal does not say
-- so yet, as after a crash between the two.
testStopBefore :: String -> Effect Boolean
testStopBefore = testStopIn "ADW_TEST_STOP_BEFORE"

testStopIn :: String -> String -> Effect Boolean
testStopIn name kind = do
  hooks <- getEnv "ADW_TEST_HOOKS"
  after <- getEnv name
  pure (hooks == Just "1" && after == Just kind)

-- The candidate: the tree of the worktree as it stands (what a build left, committed or
-- not), as Git names it. It is what `git add -A` followed by `git write-tree` gives in the
-- worktree, read without touching the index of the worktree: the private index starts as
-- a COPY of that index (what is staged is part of the candidate, an addition that is
-- ignored alike), then everything of the worktree is added to it: the edits, the
-- deletions, the files not ignored. A file that is TRACKED although it is ignored stays
-- in the tree: from an empty index, `git add -A` leaves it out, and the candidate would
-- not be what a commit would hold.
candidateOf :: String -> String -> Effect (Either String String)
candidateOf worktree index = do
  seeded <- seedOf worktree index
  added <- gitWithIndex worktree index [ "add", "-A" ]
  tree <- gitWithIndex worktree index [ "write-tree" ]
  removeFile index
  pure
    ( seeded >>= \_ ->
        if added.code /= 0 || tree.code /= 0 then Left ("the tree of the worktree " <> worktree <> " cannot be read")
        else
          let
            sha = trim tree.out
          in
            if isHexOf 40 sha then Right sha else Left ("the tree of the worktree " <> worktree <> " is not named as a tree")
    )

-- The private index starts as the index of the worktree, copied byte for byte; a
-- checkout that has no index yet starts from the tree of HEAD.
seedOf :: String -> String -> Effect (Either String Unit)
seedOf worktree index = do
  whereE <- gitIn worktree [ "rev-parse", "--git-path", "index" ]
  if whereE.code /= 0 then pure (Left ("the index of the worktree " <> worktree <> " cannot be found"))
  else do
    let
      real = resolve (trim whereE.out)
    there <- pathExists real
    if there then do
      copyFile real index
      pure (Right unit)
    else do
      r <- gitWithIndex worktree index [ "read-tree", "HEAD" ]
      pure (if r.code == 0 then Right unit else Left ("the tree of HEAD cannot be read in the worktree " <> worktree))
  where
  -- Git names the index from the folder it runs in: relative to the worktree, or absolute.
  resolve given = if Str.startsWith (Pattern "/") given then given else worktree <> "/" <> given

-- The last lines of what a check printed: what a correction is given for a failed check.
tailOf :: String -> Effect String
tailOf file = do
  there <- pathExists file
  if not there then pure "(the check left no output)"
  else do
    text <- readText file
    pure (joinWith "\n" (drop (max 0 (length (ls text) - 60)) (ls text)))
  where
  ls text = filter (\x -> x /= "") (split (Pattern "\n") text)

-- The request of a phase of the loop, as the ledger of the run knows it. Its question
-- names the round, so no two rounds ask the same thing.
loopRequest :: Flags -> Flow -> String -> String -> String -> String -> Role -> Request
loopRequest flags fl stage request kind title role =
  { id: request
  , kind
  , question: title <> " (round " <> fromMaybe "" (last (split (Pattern ".") request)) <> ")"
  , target: ""
  , whyBroad: ""
  , after: ""
  , reason: "a request of the loop of the flow `" <> fl.recipe <> "`: the loop assigns it, a worker does not choose it"
  , scope: "the worktree of the run, and nothing outside it"
  , expect: title
  , stop: "when it is done, or at its deadline"
  , checked: ""
  , newTool: false
  , -- The final checks are a heavy run: half an hour by default, and the allowance of
    -- time of the run has to cover it. A check of a round: ten minutes. A task with a
    -- token allowance charges every request its estimate: a check reports none, so it
    -- reserves the least there is.
    estimateMs:
      if kind == "delegate" then fi "estimate-ms" 1200000 flags
      else if stage == "final" then fi "final-estimate-ms" 1800000 flags
      else 600000
  , estimateTokens: if kind == "delegate" then fi "estimate-tokens" 100000 flags else 1
  , role: if kind == "delegate" then roleName role else "check"
  , provider: ""
  , model: ""
  , note: ""
  , stage
  , attempt: 0
  , findings: ""
  , remaining: ""
  , proposal: ""
  }

-- The command the operator gave for a check.
commandOf :: Flow -> String -> Array String
commandOf fl name = fromMaybe [] (map (_.argv) (find (\c -> c.name == name) fl.checks))

reviewInstruction :: String
reviewInstruction = "Review the changes of this run against the criteria this candidate is held to. Read `git status` and `git diff` of the checkout from the commit it started at, and what each changed behaviour depends on. Do not change anything. Report only what you verified: a finding whose evidence does not hold is worse than no finding."

coachInstruction :: String
coachInstruction = "You are the coach of a correction. For every finding of the review, name the defect class, every location of that class in this checkout, and the smallest correction that covers the whole class. Do not change anything."

correctInstruction :: String
correctInstruction = "Correct the checkout as you are told below: the smallest change that covers what the review found, or that makes the check pass. Add or change the tests it needs, and run them if your tools let you."

-- The prompt of a job of the loop: what every step of the flow gets, the round instead of
-- an attempt, and what the phase adds (the criteria, the shape of the answer, the findings).
loopPrompt :: Ctx -> Recipe -> Flow -> Worktree -> L.Loop -> String -> Role -> String -> String -> Effect (Either String String)
loopPrompt ctx r fl wt l stage role instruction more = do
  tE <- readLedger ctx
  case tE of
    Left why -> pure (Left why)
    Right t -> do
      before <- beforeOf ctx r t
      checks <- checksOfRound ctx fl l.round
      let
        step = { name: stage, title: instruction, kind: Model role instruction }

        framing =
          { workspace: ctx.workspace, run: ctx.run, worktree: wt.path, branch: wt.branch }
      pure (Right (promptText framing fl r step ("round " <> show l.round) before <> "\n\n" <> checks <> more))

-- What the checks of a round RAN, told to the review, the coach and the correction (2026-12-18; the question 3
-- of the tab work-adw-056, built on its recommended option). No step of a model has a shell: a review that is
-- not told judges "nothing was run". The review of the second run of #481 scored 5 and marked its three criteria
-- not met, while the check of its round had just run the tests and the typechecks (233 pass, 0 fail; both
-- typechecks exit 0). Each check of the round is given as it ended: its command, its exit code, what the loop
-- made of it (a failure allowed by name says so), and the end of what it printed. Nothing is summed and
-- nothing is judged here: the receipt is given as it is.
checksOfRound :: Ctx -> Flow -> Int -> Effect String
checksOfRound ctx fl round = do
  -- The build of the operator (when one was given) and the check of the round; a check that left no receipt
  -- is not spoken of.
  parts <- mapMaybe identity <$> traverse one [ "build", "verify" ]
  pure
    if length parts == 0 then ""
    else
      joinWith "\n"
        [ "## The checks of this round, as they ended"
        , ""
        , "Commands of the OPERATOR, run in this checkout before you were asked. Their exit code and what they printed are facts of this round: a criterion that asks whether a test or a typecheck passes is read in them. What they did not run is still to be said."
        , ""
        , joinWith "\n\n" parts
        , ""
        ]
  where
  one name = case commandOf fl name of
    [] -> pure Nothing
    argv -> do
      let
        request = name <> "." <> show round

        base = ctx.dir <> "/receipts/" <> request
      codeM <- readIfThere (base <> ".json")
      journalM <- readIfThere (runDir ctx.agents ctx.workspace ctx.run <> "/loop.jsonl")
      printed <- tailOf (base <> ".log")
      let
        code = case codeM of
          Nothing -> "not kept"
          Just text -> case Json.parse text >>= decObj "the receipt" >>= \o -> decInt "exitCode" o of
            Right c -> show c
            Left _ -> "not read"

        -- What the loop made of it (its event of the journal): a failure allowed by name against the baseline
        -- of main says so beside the exit code of the command.
        saidOf = case journalM of
          Nothing -> ""
          Just text ->
            case
              last
                ( mapMaybe
                    (\line -> case L.decodeEvent line of
                      Left _ -> Nothing
                      Right e -> Just e
                    )
                    (filter (\x -> x /= "") (split (Pattern "\n") text))
                ) of
              Just e | e.request == request && e.why /= "" -> " — " <> e.why
              _ -> ""
      pure
        ( Just
            ( "### `" <> request <> "` — `" <> joinWith " " argv <> "` — exit code " <> code <> saidOf
                <> "\n\nThe end of what it printed:\n\n```\n"
                <> printed
                <> "\n```"
            )
        )

-- The answer of a job, by its stage and its attempt ("" when it left none).
answerAt :: Ctx -> String -> Int -> Effect String
answerAt ctx stage attempt = do
  let
    dir = privateOf ctx stage attempt
  keepAnswerIn dir
  let
    file = dir <> "/answer.md"
  there <- pathExists file
  if there then readText file else pure ""

-- Runs the loop of a run from where its journal stands. One phase at a time: the request
-- the phase waits for is launched when the ledger does not know it, looked up (never
-- launched again) while it is open, and read into an event when it settled well. An
-- answer that is not a verdict, a plan that does not cover the findings, a candidate that
-- changed, a request that ended badly: each ends the loop, by its rule, on record.
runLoop :: Ctx -> Flags -> Recipe -> Flow -> Worktree -> String -> Effect Unit -> Effect Unit
runLoop ctx flags r fl wt checkName after = orStopM (readLoop ctx) \l0 -> do
  log ("the loop: round " <> show l0.round <> ", " <> L.phaseName l0.phase)
  pass l0
  where
  pass l = case l.phase of
    L.Over state rule -> report l state rule Nothing
    _ -> orStopM (readLedger ctx) \t ->
      -- A hold of the task controls stops the loop: nothing is launched past it, and
      -- asking again would only find it again.
      if isJust t.held then do
        -- What settled and the hold itself are in the committed ledger before the command
        -- returns: a monitor that reads it sees the run as it stands.
        _ <- mirror ctx flags
        stop 6
          [ "the loop in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD ("
              <> fromMaybe "" (map (_.rule) t.held)
              <> "): "
              <> fromMaybe "" (map (_.reason) t.held)
          , "nothing is launched past a hold. `task status --id " <> ctx.workspace <> " --run " <> ctx.run
              <> "` says what ends it (a recorded extension, an approval, a reconciliation); then `flow resume --id "
              <> ctx.workspace
              <> " --run "
              <> ctx.run
              <> "` goes on from the journal of the loop."
          ]
      else act l t

  emitThen l kind fill next = orStopM (emit ctx l fill) \l' -> do
    -- The committed ledger of agents is written as each transition happens (RFC-056 §5.5:
    -- append new evidence in order), not when the whole loop is over.
    _ <- mirror ctx flags
    stopIt <- testStop kind
    if stopIt then
      stop 0
        [ "STOPPED BY THE TEST HOOK after `" <> kind <> "` (event " <> show l'.seqOf <> " of the journal): `flow resume` goes on from the journal" ]
    else next l'

  -- What the driver found and no other event can say: written as the end of the loop.
  end l state rule why = case l.phase of
    L.Over _ _ -> report l state rule (Just why)
    _ ->
      emitThen l "over"
        (_ { kind = "over", round = l.round, state = state, rule = rule, why = why })
        (\l' -> report l' state rule (Just why))

  -- The request the phase waits for: `launch` when the ledger does not know it, `read`
  -- into an event when it settled well, `onBad` when its answer cannot be read.
  withRequest :: L.Loop -> Task -> String -> Effect Unit -> (Attempt -> Effect (Either String L.Event)) -> (String -> Effect Unit) -> Effect Unit
  withRequest l = withRequestOf (L.requestId l) l

  -- The same, under the id of a request the phase does not wait for by its own name: the
  -- BUILD of a round is asked at the opening, which waits for none.
  withRequestOf :: String -> L.Loop -> Task -> String -> Effect Unit -> (Attempt -> Effect (Either String L.Event)) -> (String -> Effect Unit) -> Effect Unit
  withRequestOf rid l t rule launch read onBad = case findAttempt t rid of
    Just a
      | a.state == "open" -> do
          log ("the request `" <> rid <> "` is reserved and not settled: it is looked up, never launched again")
          launch
      | a.state /= "settled" -> end l "blocked" rule ("the request `" <> rid <> "` was refused by the task controls")
      -- A JOB that ended badly is an end of the loop. A CHECK is read whatever its exit
      -- code is: the code is what the rules of the loop act on (a correction, a second
      -- failure, the final checks that fail).
      | a.exitCode /= 0 && a.rkind /= "check" ->
          end l "blocked" rule ("the request `" <> rid <> "` ended with exit code " <> show a.exitCode)
      | otherwise -> do
          -- Read here by hand, not through `orStopM`: an answer that cannot be read ends
          -- the LOOP, by its rule, and is not a refusal of the command.
          readE <- read a
          case readE of
            Left why -> onBad why
            Right event -> do
              stopIt <- testStopBefore event.kind
              if stopIt then
                stop 0
                  [ "STOPPED BY THE TEST HOOK before `" <> event.kind <> "` (the request `" <> rid
                      <> "` settled; its event is not in the journal): `flow resume` goes on from the journal"
                  ]
              else emitThen l event.kind (\_ -> event) pass
    Nothing -> launch

  -- Whether a command of the operator builds before each round, and whether the round `n` is
  -- to be built: once by round (the user, 2026-12-17: "A build step in the engine").
  buildOf :: Array String
  buildOf = commandOf fl "build"

  toBuild :: L.Loop -> Int -> Boolean
  toBuild l n = length buildOf > 0 && l.built /= n

  -- Nothing is reviewed, and nothing runs finally, on a candidate that changed since the
  -- round pinned it.
  unchanged l next = orStopM (candidateOf wt.path (loopIndex ctx)) \now ->
    if now == l.candidate then next l
    else
      end l "blocked" "candidate-changed"
        ( "the worktree changed since round " <> show l.round <> " pinned " <> Str.take 12 l.candidate <> " (it is " <> Str.take 12 now
            <> "): what was verified is not what is there"
        )

  act l t = case l.phase of
    L.OpenRound n
      | toBuild l n ->
          withRequestOf ("build." <> show n) l t "build-failed"
            (launchBuild l n)
            (\a -> pure (Right (blankEvent { kind = "build", round = n, request = "build." <> show n, exitCode = a.exitCode })))
            (\why -> end l "blocked" "build-failed" why)
      | otherwise ->
          orStopM (candidateOf wt.path (loopIndex ctx)) \cand ->
            emitThen l "round" (_ { kind = "round", round = n, candidate = cand }) pass
    L.VerifyRound ->
      withRequest l t "verify-failed"
        (launchCheck l "verify" (commandOf fl checkName))
        (\a -> judged (blankEvent { kind = "verify", round = l.round, request = L.requestId l, exitCode = a.exitCode }))
        (\why -> end l "blocked" "verify-failed" why)
    L.ReviewRound ->
      unchanged l \l' ->
        withRequest l' t "review-failed" (launchReview l') (readVerdict l') (end l' "blocked" "verdict-invalid")
    L.CoachRound ->
      withRequest l t "coach-failed" (launchCoach l) (readCoach l) (end l "blocked" "coach-invalid")
    L.CorrectRound why ->
      withRequest l t "correct-failed" (launchCorrect l why)
        (\_ -> pure (Right (blankEvent { kind = "corrected", round = l.round, request = L.requestId l })))
        (end l "blocked" "correct-failed")
    L.FinalChecks ->
      unchanged l \l' ->
        withRequest l' t "final-failed" (launchCheck l' "final" (commandOf fl "final"))
          (\a -> judged (blankEvent { kind = "final", round = l'.round, request = L.requestId l', exitCode = a.exitCode, candidate = l'.candidate }))
          (end l' "blocked" "final-failed")
    L.Over state rule -> report l state rule Nothing

  -- A CHECK that failed is judged BY NAME (the user, 2026-12-17: "Allow, by name"). The failures of
  -- what it printed are compared with the baseline of main kept in the run. All in it: the check is
  -- VERIFIED — the code the rules of the loop act on is 0, and the event, a record beside the journal
  -- and the line say what the receipt really said. One that main has not: BLOCKED, and the check fails
  -- as it would have. A run without a baseline: as before. A baseline that cannot be read: said, and
  -- the check fails. A count is never compared: a name is, or nothing is allowed.
  judged ev
    | ev.exitCode == 0 = pure (Right ev)
    | otherwise = do
        baseM <- readIfThere (baselineFile ctx)
        case baseM of
          Nothing -> do
            log ("the baseline of main could not be read (" <> baselineFile ctx <> " is not there): a failure is not allowed by name")
            pure (Right ev)
          Just baseText
            | B.isNoneGiven baseText -> pure (Right ev)
            | otherwise -> do
            printed <- readIfThere (ctx.dir <> "/receipts/" <> ev.request <> ".log")
            let
              failures = B.failuresOf (fromMaybe "" printed)

              new = B.fresh failures (B.namesOf baseText)

              allowed = length new == 0 && length failures > 0

              why
                | allowed = show (length failures) <> " failures, all in the baseline of main: the receipt says exit code " <> show ev.exitCode
                | length failures == 0 = "the check named no failing test (exit code " <> show ev.exitCode <> "): nothing allows it by name"
                | otherwise = "a failure that main has not: " <> joinWith ", " new

              recordFile = runDir ctx.agents ctx.workspace ctx.run <> "/baseline-" <> ev.request <> ".json"
            _ <-
              writePrivateExclusive recordFile
                ( stringify
                    ( enc
                        [ { k: "v", v: jInt 1 }
                        , { k: "request", v: jStr ev.request }
                        , { k: "exitCode", v: jInt ev.exitCode }
                        , { k: "failures", v: jArr (map jStr failures) }
                        , { k: "baseline", v: jInt (length (B.namesOf baseText)) }
                        , { k: "new", v: jArr (map jStr new) }
                        , { k: "allowedByName", v: jBool allowed }
                        ]
                    )
                )
            log
              ( if allowed then
                  "verified: " <> why
                else
                  "BLOCKED: " <> why
              )
            pure (Right (if allowed then ev { exitCode = 0, why = why } else ev))

  launchCheck l stage argv = case argv of
    [] -> stop 2 [ "adw-flow: the check `" <> stage <> "` has no command in the flow of this run" ]
    _ -> do
      log
        ( "round " <> show l.round <> ": the check `" <> stage <> "`, `" <> joinWith " " argv <> "`"
            <> (if stage == "final" then " (once, on the candidate that was accepted)" else "")
        )
      -- The final checks are a heavy run: one at a time on the machine, under ITS lock
      -- (RFC-060, S2). The lock is taken BEFORE the reservation of `final.1` and released
      -- when the check settled: the wait in the queue of the machine is spent here, outside
      -- the time of the request. A run WAITS its turn; it is paused only when the lock could
      -- not be taken at all.
      outE <-
        if stage /= "final" then (dispatchCheck l stage argv) >>= \out -> pure (Right out)
        else
          underHeavyLock ctx flags ("adw: the final checks of run " <> ctx.run <> ", workspace " <> ctx.workspace <> ", " <> wt.path)
            ((dispatchCheck l stage argv) >>= \out -> pure (Right out))
      case outE of
        Left why ->
          stop 3
            [ "the loop in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is PAUSED before its final checks: the lock of the machine was not taken ("
                <> why
                <> "). Nothing was launched."
            , "`flow resume --id " <> ctx.workspace <> " --run " <> ctx.run <> "` takes the lock when it can, and goes on from the journal of the loop."
            ]
        Right out -> do
          log (joinWith "\n" out.said)
          -- Only a request that settled (now, or before) goes on. A hold, a denial or a
          -- refusal ends the command with its code: to ask again would find it again.
          if out.kind == "settled" || out.kind == "settled-before" then pass l
            else do
              _ <- mirror ctx flags
              stop (if out.code == 0 then 3 else out.code)
                [ ( if out.kind == "held" then "the loop in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD: the request `"
                      else "the loop stops here: the request `"
                  )
                    <> L.requestId l
                    <> "` was not launched ("
                    <> out.kind
                    <> ")."
                , "what ends it is on record (an extension, an approval); then `flow resume --id " <> ctx.workspace <> " --run " <> ctx.run
                    <> "` goes on from the journal of the loop."
                ]

  dispatchCheck l stage argv =
    dispatch (ctx { childCwd = wt.path })
      (loopRequest flags fl stage (L.requestId l) "check" (if stage == "final" then "the final checks" else "the check of the round") Build)
      false
      argv

  -- The build of a round: the command of the OPERATOR, in the worktree of the run, before the
  -- candidate is pinned (the user, 2026-12-17: "A build step in the engine"). It is a check of
  -- the task — a receipt, no tokens — and takes no heavy lock: it is what a fix builds (here
  -- `make -C docs/tmax tlisp.info`), not a run of the suite.
  launchBuild l n = case buildOf of
    [] -> pure unit
    argv -> do
      log
        ( "round " <> show n <> ": the build of the round, `" <> joinWith " " argv
            <> "` (a command of the operator, before the candidate is pinned)"
        )
      out <-
        dispatch (ctx { childCwd = wt.path })
          (loopRequest flags fl "build" ("build." <> show n) "check" "the build of the round" Build)
          false
          argv
      log (joinWith "\n" out.said)
      -- Only a request that settled (now, or before) goes on, as for a check. A hold, a denial
      -- or a refusal ends the command with its code: to ask again would find it again.
      if out.kind == "settled" || out.kind == "settled-before" then pass l
      else do
        _ <- mirror ctx flags
        stop (if out.code == 0 then 3 else out.code)
          [ ( if out.kind == "held" then "the loop in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD: the request `"
                else "the loop stops here: the request `"
            )
              <> "build." <> show n <> "` (" <> out.kind <> ")"
          , joinWith "\n" out.said
          ]

  -- A job of the loop: its prompt is written, then it goes through `task job`.
  launchJob l stage role title promptE = orStopM promptE \prompt -> do
    fileE <- writePrompt ctx stage l.round prompt
    case fileE of
      Nothing -> stop 2 [ "adw-flow: no free name was found for the prompt of the " <> stage <> " of round " <> show l.round <> ": nothing was dispatched" ]
      Just file -> do
        log ("round " <> show l.round <> ": a job of a model, " <> stage <> ", role " <> roleName role)
        Job.job ctx (loopRequest flags fl stage (L.requestId l) "delegate" title role) (argsOf flags fl wt role file) false (pass l)

  launchReview l = launchJob l "review" Review "the verdict of the round"
    (loopPrompt ctx r fl wt l "review" Review reviewInstruction (criteriaText fl <> "\n\n## The shape of your answer\n" <> L.verdictFormat fl.criteria))

  launchCoach l = orStopM (verdictOf l) \v ->
    launchJob l "coach" Review "the plan of the coach"
      ( loopPrompt ctx r fl wt l "coach" Review coachInstruction
          ( "## The verdict of the review (round " <> show l.round <> ")\n\n" <> verdictText v <> "\n\n## The shape of your answer\n" <> L.coachFormat v
          )
      )

  -- What a correction is given: the end of what the failed check printed, the end of what a
  -- failed build printed, or the plan of the coach of the round.
  launchCorrect l why = do
    given <-
      if why == "verify-failed" then do
        tailPrinted <- tailOf (ctx.dir <> "/receipts/verify." <> show l.round <> ".log")
        -- A failure that main has not is named to the correction first: the end of what the check
        -- printed may not show which of its failures is the new one.
        baseM <- readIfThere (baselineFile ctx)
        printedM <- readIfThere (ctx.dir <> "/receipts/verify." <> show l.round <> ".log")
        let
          newNames = case baseM, printedM of
            Just baseText, Just printed
              | not (B.isNoneGiven baseText) -> B.fresh (B.failuresOf printed) (B.namesOf baseText)
            _, _ -> []

          named =
            if length newNames == 0 then
              ""
            else
              "## The failures that main has NOT (the others are in its baseline, allowed by name)\n\n"
                <> joinWith "\n"
                  ( map (\name -> "- " <> name) newNames
                  )
                <> "\n\n"
        pure (named <> tailPrinted)
      else if why == "build-failed" then tailOf (ctx.dir <> "/receipts/build." <> show l.round <> ".log") -- what the build printed
      else coachAnswer l
    launchJob l "correct" Build "the correction of the round"
      (loopPrompt ctx r fl wt l "correct" Build correctInstruction ("## What this correction answers\n\n" <> given))

  coachAnswer l = do
    tE <- readLedger ctx
    let
      found = case tE of
        Right t -> findAttempt t ("coach." <> show l.round)
        Left _ -> Nothing
    case found of
      Just a -> answerAt ctx "coach" a.attempt
      Nothing -> pure "(the plan of the coach of the round was not kept)"

  readVerdict l a = do
    text <- answerAt ctx "review" a.attempt
    pure
      ( if text == "" then Left "the review left no answer"
        else case L.parseVerdict fl.criteria text of
          Left why -> Left ("the answer of the review is not a verdict that stands: " <> why)
          Right v ->
            Right
              ( blankEvent
                  { kind = "verdict"
                  , round = l.round
                  , request = L.requestId l
                  , score = v.score
                  , blocking = countOf "blocking" v
                  , major = countOf "major" v
                  , minor = countOf "minor" v
                  , unmet = length (filter (not <<< _.met) v.criteria)
                  , findings = map (_.id) v.findings
                  }
              )
      )

  readCoach l a = do
    planText <- answerAt ctx "coach" a.attempt
    reviewE <- verdictOf l
    pure
      ( if planText == "" then Left "the coach left no answer"
        else case reviewE of
          Left why -> Left why
          Right v -> case L.parseCoach v planText of
            Left why -> Left ("the answer of the coach is not a plan that covers the findings: " <> why)
            Right _ -> Right (blankEvent { kind = "coach", round = l.round, request = L.requestId l })
      )

  -- The verdict of the review of a round, read again from its answer.
  verdictOf l = do
    tE <- readLedger ctx
    case tE of
      Left why -> pure (Left why)
      Right t -> case findAttempt t ("review." <> show l.round) of
        Nothing -> pure (Left ("no review of round " <> show l.round <> " is settled"))
        Just a -> do
          text <- answerAt ctx "review" a.attempt
          pure (L.parseVerdict fl.criteria text)

  countOf severity v = length (filter (\x -> x.severity == severity) v.findings)

  report l state rule mwhy = do
    let
      said = case state of
        "verified" -> "VERIFIED"
        "failed" -> "FAILED"
        _ -> "BLOCKED"
    log
      ( "the loop in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is " <> said <> " (" <> rule <> "): " <> L.ruleSaid rule
          <> (case mwhy of
              Just why -> " — " <> why
              Nothing -> "")
          <> "\n"
          <> "rounds: " <> show l.round <> "; reviewed: " <> show (length l.scores) <> "; scores: " <> scoresText l
          <> "; the candidate last pinned: " <> Str.take 12 l.candidate
      )
    after

-- What the loop says of the loop, for a reader.
loopSaid :: L.Loop -> String
loopSaid l = case l.phase of
  L.Over state rule ->
    (case state of
        "verified" -> "VERIFIED"
        "failed" -> "FAILED"
        _ -> "BLOCKED")
      <> " (" <> rule <> "): " <> L.ruleSaid rule
  _ -> "IN PROGRESS (round " <> show l.round <> ", next: " <> L.phaseName l.phase <> ")"

scoresText :: L.Loop -> String
scoresText l = if length l.scores == 0 then "none yet" else joinWith ", " (map show l.scores)

-- The criteria a candidate is held to, as the prompt lists them.
criteriaText :: Flow -> String
criteriaText fl = "## The criteria this candidate is held to\n" <> joinWith "\n" (map (\c -> "- " <> c.id <> ": " <> c.text) fl.criteria)

-- The verdict of a round as it is shown to the coach.
verdictText :: L.Verdict -> String
verdictText v = joinWith "\n"
  ( [ "score " <> show v.score ]
      <> map (\c -> (if c.met then "MET " else "NOT MET ") <> c.id <> ": " <> c.evidence) v.criteria
      <> map (\x -> "finding " <> x.id <> " (" <> x.severity <> ", " <> x.criterion <> ", " <> x.location <> "): " <> x.what <> " — evidence: " <> x.evidence) v.findings
  )
