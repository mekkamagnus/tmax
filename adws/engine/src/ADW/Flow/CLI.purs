-- ADW.Flow.CLI — the `flow` commands of bundle/adw-gate.js (RFC-056, checkpoint 6):
-- workflows composed of typed steps, opt-in.
--
--   flow recipes
--   flow preview [--recipe <name>] [--input <text>] [--spec <path>] [--check-<name> "<command>"]… [--base <rev>] [--repo <folder>]
--   flow preview --id <workspace> [--run <run>] --shadow     what would be decided for each step left; nothing is written or started
--   flow start   the flags of preview, and --route codex-first|glm-auto, --calls <n> --time-ms <n> [--tokens <n>] [--by <who>]
--                [--max-tokens <n> | --no-token-limit] (the limit of tokens in flight of a job of GLM)
--                [--baseline <file>] (the failing tests of origin/main, one name by line: a failed check
--                whose failures are all in it is verified, by name — the user, 2026-12-17; a failure it has
--                not is run ALONE first by --check-alone "<command>" — the user, 2026-12-22)
--                [--issue <n>]… [--id <workspace>] [--run <run>] [--codex <exe>] [--glm <exe>]
--   flow resume  --id <workspace> [--run <run>] [--retry] [--check-alone "<command>"] (a run started without one: kept with the run)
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
  , valueFlags
  ) where

import Prelude

import Data.Array ((!!), any, concatMap, drop, elem, filter, find, foldl, head, init, last, length, mapMaybe, mapWithIndex, nub, sort, take, takeWhile, uncons)
import Data.Either (Either(..), either)
import Data.Int (floor, fromString, round, toNumber)
import Data.Maybe (Maybe(..), fromMaybe, isJust, maybe)
import Data.Number (fromString) as Number
import Data.String (contains, drop, endsWith, indexOf, length, startsWith, take, toLower) as Str
import Data.String (replaceAll) as StrR
import Data.String.Common (joinWith, split, toUpper, trim)
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.Traversable (sequence, traverse)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Effect.Ref (Ref, new, read, write)
import Effect.Unsafe (unsafePerformEffect)
import Foreign.Object (insert, lookup)
import Node.Process (setExitCode)

import ADW.Args (Flags, givenOrNothing, on, parse, refuseWith, valueOf, valuesOf)
import ADW.Flow (Flow, Recipe, Step, StepKind(..), StepState, attemptCap, checkNames, decodeFlow, encodeFlow, extraChecks, flowOf, givenCheckNames, hasLoop, knownChecks, plan, promptText, recipes, recipeOf, scopeOf, withDocs, Plan, withKeptJob, keptJobOf, hasCheck, againWhy, againSaid, againMark, researchAgain, killedAgain, checkAgain, verifiedAgain, killed, TryEnd(..), tryEndOf, endSaid)
import ADW.Flow.Worktree (Worktree, branchName, decodeWorktree, destination, encodeWorktree, make, resolveBase, verify)
import ADW.Flow.Loop (Event, Loop, Phase(..), Verdict, againLimit, afterFinalChecks, askId, baseId, coachFormat, decodeEvent, emptyLoop, encodeEvent, foldEvents, parseCoach, parseVerdict, phaseName, reopenCap, requestId, ruleSaid, step, verdictFormat, withLoop) as L
import ADW.Flow.Loop (blankEvent)
import ADW.Flow.Baseline (aloneIdOf, aloneText, failuresOf, fileOf, fresh, isNoneGiven, namesOf, noneGiven, patternsFor, ranOf) as B
import ADW.Flow.Frozen (make, release, sweep) as Frozen
import ADW.Flow.Printed (apartOf, headerOf, windowOf) as P
import ADW.Flow.Research (Research, parseResearch, readResearch, researchText, toMeasure) as R
import ADW.Flow.Limits (limitOf, limits, minutesText, mostOf, needsOf, recipesIn, stagesOf, usesOf, whyOf) as Lm
import ADW.Flow.Docs (Docs, Event, Impact, Phase(..), blankEvent, changesOf, decodeEvent, judge, emptyDocs, encodeEvent, foldEvents, impactFormat, parseImpact, phaseName, ruleSaid, step) as D
import ADW.Host (appendLine, copyFile, getEnv, gitIn, hashText, listDir, gitWithIndex, makeDirs, nowMs, pathExists, readText, realPath, removeFile, runLogged, writePrivateExclusive)
import ADW.Json (decArrStr, decInt, decObj, decStr, enc, jArr, jBool, jInt, jNull, jNum, jStr, stringify)
import ADW.Json (parse) as Json
import ADW.Ledger (releaseLock, syncRun, takeLock)
import Data.Argonaut.Core (Json, fromObject, toObject)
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
  "usage: bun adws/engine/bundle/adw-gate.js flow <recipes|preview|start|resume|status|limits> [options]\n"
    <> "  Workflows of typed steps, opt-in (RFC-056, checkpoint 6). A run works in a worktree of its own.\n"
    <> "    recipes                               the recipes, and their steps\n"
    <> "    preview   [--recipe <name>] [the scope: --input --spec --issue --check-<name> \"<command>\" --base --repo]\n"
    <> "    preview   --id <workspace> [--run <run>] --shadow    what would be decided for each step left; nothing runs\n"
    <> "    start     the scope, --route codex-first|glm-auto, and for a new run --calls <n> --time-ms <n> [--tokens <n>]\n"
    <> "              [--id <workspace>] (a new one when not given) [--run <run>] [--by <who>]\n"
    <> "              --fresh   a NEW run in a workspace whose latest run is blocked (without it that start is refused:\n"
    <> "                        go on in that run with `flow resume ... --retry`, which keeps its research and its fix)\n"
    <> "    resume    --id <workspace> [--run <run>] [--retry]   go on where the run stands; --retry tries a failed step once\n"
    <> "                       more, and opens a BLOCKED loop again IN PLACE: one round more on the candidate that is in the\n"
    <> "                       worktree (at most three times in a run). On a loop that FAILED its final checks, --retry\n"
    <> "                       RE-JUDGES FIRST: each failure that main has not is run alone (--check-alone); every one\n"
    <> "                       green makes the loop VERIFIED, with no correction and no reopening spent. A resume keeps the\n"
    <> "                       flags of a job the run was started with (its deadline, its limits) where its own command line gives none\n"
    <> "    status    [--id <workspace>] [--run <run>] [--json]   read only: where the run stands, the deadline of its jobs,\n"
    <> "                       every try the engine asked again by itself (SPEC-886)\n"
    <> "  A step that did not end well is ASKED AGAIN BY THE ENGINE while a try of its three remains (SPEC-886): a job of a\n"
    <> "                       model whose deadline ended it, that failed, whose answer could not be read, that crashed; a research\n"
    <> "                       whose structured end does not stand; a check that was killed, or that failed where no baseline of main\n"
    <> "                       tells a row of load from a row of logic. The next try is told what was wrong. What the engine does\n"
    <> "                       not ask again stops the run, and the first line of the block says why and the way: a denial, a hold,\n"
    <> "                       the limit of tokens in flight, another model, a check whose failure main has not, and every third try.\n"

    <> "    limits    [--agents-dir <folder> | --ledger-dir <folder>] [--json]   read only: what the jobs of a model used,\n"
    <> "                       by stage, in the committed ledgers, and the limit that comes from it (#555, #559)\n"
    <> "  --graded             the bounded loop of build, verify, review and correct (RFC-056 §3 and §4): needs\n"
    <> "                       --criterion \"<id>: <the criterion>\" (one or more) and --check-final \"<command>\"\n"
    <> "  --check-build \"<command>\"   (graded, optional) a command of the OPERATOR, run in the worktree after the fix and after\n"
    <> "                       each correction, BEFORE the round pins its candidate: a file that is built and committed is\n"
    <> "                       rebuilt by it (no build of a model has a shell). Its failure goes to the correction, told by\n"
    <> "                       what it printed; the second time in a row the COACH reads what it printed, and the third\n"
    <> "                       blocks the loop (build-failed-thrice)\n"
    <> "  --check-prove \"<command>\"   (graded, optional) a command of the OPERATOR that proves what the step that writes\n"
    <> "                       produced, right after it ended well and BEFORE the first round. It fails: that step is tried\n"
    <> "                       again, told what the proof printed; it failed at every try and the run is BLOCKED (fix-unproven)\n"
    <> "  --check-alone \"<command>\"   (optional; every recipe that HAS a check, graded or not) the command of the OPERATOR that runs ONE row of a test alone,\n"
    <> "                       in the worktree of the run: `{file}`, `{name}` and `{pattern}` in it are replaced by the\n"
    <> "                       file of the row, its name, and the pattern that names it for the runner. A failure that\n"
    <> "                       the baseline of main has not is run alone before its check is judged (the rule of\n"
    <> "                       scripts/main-baseline.ts alone): green alone is a row of chance, allowed and named apart;\n"
    <> "                       red alone is a failure that main has not. A resume may give it for a run started\n"
    <> "                       without one: it is kept with the run (#829, 2026-12-22)\n"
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
    <> "                       Without it (the default) a job of a flow takes the limit of its stage, measured from\n"
    <> "                       the committed ledgers of the run (`flow limits`); where none is measured, the stream is\n"
    <> "                       asked and the job ends at what remains of the allowance of the task; a task without\n"
    <> "                       one has no limit\n"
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
    <> [ "--check-build", "--check-final", "--check-docs", "--check-prove", "--check-alone" ] -- the build before each round of a graded run; its final checks; the validation of its documentation; the proof of what its step that writes produced (#562); the command of a row alone (#829, 2026-12-22)

-- The flags without a value are taken out here (`--shadow`, `--retry`, `--fresh`): the reader of
-- flags knows `--json` only.
type Given =
  { words :: Array String
  , shadow :: Boolean
  , retry :: Boolean
  , graded :: Boolean
  , docs :: Boolean
  , noTokenLimit :: Boolean
  , noQuota :: Boolean
  , fresh :: Boolean
  }
takeFlags :: Array String -> Given
takeFlags = go { words: [], shadow: false, retry: false, graded: false, docs: false, noTokenLimit: false, noQuota: false, fresh: false }
  where
  go g rest = case uncons rest of
    Nothing -> g
    Just { head, tail } -> case uncons tail of
      Just { head: v, tail: more }
        | elem head valueFlags -> go g { words = g.words <> [ head, v ] } more
      _ ->
        if head == "--shadow" then go g { shadow = true } tail
        else if head == "--fresh" then go g { fresh = true } tail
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
  -- The report of a command that worked in a run ends with ONE line: every retry the engine made by itself
  -- (SPEC-886). A refusal (exit 2) prints its words alone.
  again <- if code == 2 then pure [] else againLine
  (if code == 2 || code == 3 then error else log) (joinWith "\n" (lines <> again))
  setExitCode code

-- The lock of the run that the command holds, if it holds one. Every end of the driver
-- goes through `stop`, which releases it: a command that works in a run does not return
-- when its last job is launched (a job may continue in the answer of a server), so the
-- release cannot hang on the return of the driver. A command that dies leaves the lock,
-- with its pid: the next one takes it over.
held :: Ref (Maybe String)
held = unsafePerformEffect (new Nothing)

-- The run a command works in while it holds the lock of the run: `stop` reads the askings again of its
-- ledger and of the journal of its loop, from the run and not from what this process remembers.
inRun :: Ref (Maybe Ctx)
inRun = unsafePerformEffect (new Nothing)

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
      write (Just ctx) inRun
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
              <> (if g.fresh then [ { k: "--fresh", v: "" } ] else [])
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
          "limits" -> Lm.limits flags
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
    names = checkNames r <> extraChecks r.name graded docs

  -- A command given for a check this recipe has not is refused, as the preview refuses it (a
  -- build to a recipe without a loop, the validation of a documentation to a run without one):
  -- it is not read, neither kept nor run. One door for a start and for the preview (`checkFlagsOf`).
  _ <- checkFlagsOf r.name flags graded docs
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
  -- The flags of a job the start was GIVEN are kept with the run (SPEC-886, #910): a resume reads them again.
  pure { recipe: r, flow: fl { job = keptJobOf flags } }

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

-- Whether a step is the loop of a graded recipe.
isLoopStep :: StepKind -> Boolean
isLoopStep (Loop _) = true
isLoopStep _ = false

-- The step of a recipe whose change the proof proves (#562): the last one BEFORE the loop, when it
-- is a step of a model that writes. The steps that follow the loop (`document`, under `--docs`)
-- are never it: the proof runs before the first round (SPEC-560, round 1).
isWriterStep :: StepKind -> Boolean
isWriterStep (Model Build _) = true
isWriterStep _ = false

writerOf :: Recipe -> Maybe Step
writerOf r = case last (takeWhile (\x -> not (isLoopStep x.kind)) r.steps) of
  Just step
    | isWriterStep step.kind -> Just step
  _ -> Nothing

-- Where the proof of the step that writes stands in a run (#562): Nothing when no command was
-- given, when the loop began (the proof is before the first round alone), or when the proof ended
-- well or is still to run. `atCap`: the proof failed at every try, the step has no try left, so
-- the run is blocked (`fix-unproven`). `denied`: the task controls refused the proof, so no round
-- opens until it is asked again (SPEC-560, round 1). One reading for the three places that say it:
-- the driver, the status and the refusal of a new run.
proofStateOf :: Recipe -> Flow -> Task -> L.Loop -> Maybe { step :: String, request :: String, exitCode :: Maybe Int, denied :: Boolean, atCap :: Boolean }
proofStateOf r fl t l
  | not fl.graded || l.seqOf >= 0 || length (commandOf fl "prove") == 0 = Nothing
  | otherwise = case writerOf r of
      Nothing -> Nothing
      Just step -> case latestOf t step.name, find (\x -> x.name == step.name) (plan r t { loop: "", docs: "" }).steps of
        Just a, Just st -> case findAttempt t ("prove." <> show a.attempt) of
          Just p
            | p.state == "settled" && p.exitCode /= 0 ->
                Just { step: step.name, request: "prove." <> show a.attempt, exitCode: Just p.exitCode, denied: false, atCap: st.attempts >= attemptCap }
            | p.state == "denied" ->
                Just { step: step.name, request: "prove." <> show a.attempt, exitCode: Nothing, denied: true, atCap: false }
          _ -> Nothing
        _, _ -> Nothing

-- What a step of a model tried again is told of the proof of the try before (#562): what the
-- operator's proof printed, whole or in a window. Nothing for a first try, or when the proof of the
-- try before ended well.
proofToldOf :: Ctx -> Flow -> String -> Int -> Task -> Effect String
proofToldOf ctx fl name n t
  | n <= 1 = pure ""
  | otherwise = case latestOf t name of
      Just a
        | a.attempt == n - 1 -> case findAttempt t ("prove." <> show (n - 1)) of
            Just p
              | p.state == "settled" && p.exitCode /= 0 -> do
                  printed <- printedOf (ctx.dir <> "/receipts/prove." <> show (n - 1) <> ".log")
                  pure
                    ( joinWith "\n"
                        ( [ ""
                          , "## The proof of what you wrote"
                          , ""
                          , "After your last try (`" <> a.request <> "`) the operator's proof ran in this checkout: `"
                              <> joinWith " " (commandOf fl "prove")
                              <> "`, and it FAILED with exit code "
                              <> show p.exitCode
                              <> ". It proves what a change has to hold here (its typechecks, its tests, the test that is red without it): make what it asks true."
                          , ""
                          , printed
                          ]
                        )
                    )
            _ -> pure ""
      _ -> pure ""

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
  -- What the runs of this recipe needed in the committed ledgers (#555): said, never estimated.
  needs <- needsIn (f "ledger-dir" (f "agents-dir" "agents" flags <> "/ledger") flags) r.name (f "agents-dir" "agents" flags)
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
        <> (if graded && hasLoop r && length (commandGiven "final") == 0 then [ "--check-final (the final checks of a graded run: --check-final \"<command>\")" ] else [])
        <> (if docs && length (commandGiven "docs") == 0 then [ "--check-docs (the validation of the documentation: --check-docs \"<command>\")" ] else [])

    lines =
      [ "recipe `" <> r.name <> "`: "
          <> ( if graded && hasLoop r then
                "GRADED: each round checks, reviews and corrects the candidate; a verdict at 9 or 10 accepts it, and the final checks run once on what was accepted. Nothing is landed."
              else r.said
            )
      ]
        <> mapWithIndex (\i s -> lineOf (i + 1) s) r.steps
        <> [ show (length r.steps) <> " steps: each try of a step is one call of the task of the run (a step is tried at most "
              <> show attemptCap <> " times in a run)"
           ]
        <> (if length missing == 0 then [] else [ "not given: " <> joinWith ", " (map (\n -> if Str.startsWith (Pattern "--") n then n else "--check-" <> n) missing) ])
        <> ( if graded && hasLoop r && length (commandGiven "build") > 0 then
              [ "a build before each round, after the fix and after each correction, before the candidate is pinned: `" <> joinWith " " (commandGiven "build") <> "`" ]
            else []
          )
        <> ( if graded && hasLoop r && length (commandGiven "final") > 0 then
              [ "the final checks, once, on the candidate that was accepted: `" <> joinWith " " (commandGiven "final") <> "`" ]
            else []
          )
        <> ( if graded && hasLoop r && length (commandGiven "prove") > 0 then
              [ "the proof of what the step that writes produced, before the first round: `" <> joinWith " " (commandGiven "prove") <> "`" ]
            else []
          )
        <> ( if graded && hasLoop r && length (commandGiven "alone") > 0 then
              [ "each failure that main has not is run alone by: `" <> joinWith " " (commandGiven "alone") <> "`" ]
            else []
          )
        <> ( case needs of
              Just n ->
                [ "in the ledgers under " <> f "ledger-dir" (f "agents-dir" "agents" flags <> "/ledger") flags <> ": " <> show n.runs <> " run(s) of `" <> r.name
                    <> "`; the run that used the most took " <> show n.tokens <> " token(s) "
                    <> ( case n.minutes of
                          Just m -> "in " <> Lm.minutesText m <> " minute(s)"
                          Nothing -> "in a time that is not known (no record of that run carries the clock of it)"
                      )
                ]
              Nothing ->
                [ "no run of `" <> r.name <> "` is in the ledgers under " <> f "ledger-dir" (f "agents-dir" "agents" flags <> "/ledger") flags <> ": nothing is estimated" ]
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
        (checkNames r <> extraChecks bare.recipe isGraded hasDocs)
    -- A command given for a check this recipe has not is refused, as a start refuses it: one door.
    _ <- checkFlagsOf bare.recipe fs isGraded hasDocs
    pure { recipe: r, flow: bare { checks = checks } }

-- The door of the `--check-<name>` flags, ONE for a start and for the preview: every name a flag can
-- carry (`givenCheckNames`) is read, and a command given for a check the recipe chosen has not is
-- refused by its cause (`knownChecks`). Until SPEC-560 (round 4) the start read four names and the
-- preview the checks of every recipe: a build alone was let through by the preview, and a command
-- for a check of ANOTHER recipe by a start.
checkFlagsOf :: String -> Flags -> Boolean -> Boolean -> Either String Unit
checkFlagsOf recipe flags graded docs =
  knownChecks (extraChecks recipe graded docs) recipe
    (filter (\c -> length c.argv > 0) (map (\name -> { name, argv: wordsOf (f ("check-" <> name) "" flags) }) givenCheckNames))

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

-- Starts a run in a workspace. A NEW run beside a BLOCKED one is refused unless --fresh is given
-- (#519, #559): the research, the candidate and what passed are kept in that run, and `flow resume
-- … --retry` goes on in it. Read before the run is made: a refused start leaves nothing behind. A
-- run named with --run is started as before.
startRun :: Flags -> String -> String -> Recipe -> Flow -> Workspace -> Effect Unit
startRun flags agents source r fl w = do
  mayStart <-
    if isJust (givenOrNothing (f "run" "" flags)) || on "--fresh" flags then pure (Right unit) else stoppedOf agents w.id
  orStopM (pure mayStart) \_ -> startRunIn flags agents source r fl w

-- Whether a new run in the workspace stands beside a run that is blocked: the latest one, as its
-- journal and its ledger stand. Nothing blocks (Right unit) when the workspace has no run, when
-- its run was given no flow, or when that run is not blocked.
stoppedOf :: String -> String -> Effect (Either String Unit)
stoppedOf agents wsid = do
  runE <- resolveRun agents wsid Nothing
  case runE of
    Left _ -> pure (Right unit)
    Right run -> do
      ctxE <- ctxOf agents wsid (Just run.id)
      case ctxE of
        Left _ -> pure (Right unit)
        Right ctx -> do
          keptE <- readFlow ctx
          case keptE of
            Left _ -> pure (Right unit)
            Right kept -> do
              tE <- readLedger ctx
              lE <- readLoop ctx
              dE <- readDocs ctx
              -- The research is read in the Effect monad, where the task is bound.
              case tE of
                Left why -> pure (Left why)
                Right t -> do
                  rE <- researchOf ctx kept.recipe t
                  pure (lE >>= \l -> dE >>= \d -> stoppedIn ctx kept t l d rE)

-- The first letter of a text in capitals: the advice of a step stands in a sentence of the refusal.
capitalize :: String -> String
capitalize text = toUpper (Str.take 1 text) <> Str.drop 1 text

-- The ways of a BLOCKED loop: ONE reading for the three places that say them, the report of the
-- block (`blockedOf`), the refusal of `--retry` at the cap (`reopenLoop`) and the refusal of a
-- new run beside the run (`stoppedIn`), which wrote them apart (SPEC-560, rounds 1 to 3). A
-- `--retry` that opens a round more always comes with the words that a candidate which did not
-- change since the round before is not entered, and that the worktree is changed first by hand.
-- A loop that FAILED its final checks has its own way (#797): one correction more in place — since
-- 2026-12-22 (the word of the user on question 11) after a RE-JUDGEMENT: `--retry` runs each failure that main
-- has not ALONE in the worktree of the run first, and every one green alone makes the loop VERIFIED.
loopWays :: Ctx -> L.Loop -> { retry :: String, afterFinal :: String, rejudge :: String, capped :: String }
loopWays ctx l =
  { retry:
      "`flow resume --id " <> ctx.workspace <> " --run " <> ctx.run
        <> " --retry` opens one round more on the candidate that is in the worktree (reopened "
        <> show l.reopened
        <> " of "
        <> show L.reopenCap
        <> " so far; a candidate that did not change is not entered: the reopening is refused and none of the three is spent. Change the worktree first, by hand)"
  , rejudge: aloneSaid
  , afterFinal:
      "`flow resume --id " <> ctx.workspace <> " --run " <> ctx.run
        <> " --retry` opens ONE correction more in place, told the failures that main has not; then the build, the check, the review and the final checks of the next round (reopened "
        <> show l.reopened
        <> " of "
        <> show L.reopenCap
        <> " so far). "
        <> aloneSaid
  , capped: "The loop was opened again three times in this run: it is not opened again"
  }
  where
  aloneSaid =
    "Each failure that main has not is first run ALONE in this worktree (`--check-alone`: a resume may give it to a run started without one), and every one green alone makes the loop VERIFIED, with no correction and no reopening spent"

-- The block of a RESEARCH that does not stand (SPEC-560, round 3): one reading of its rule, its
-- place and its ways for the reports of the driver (`guardResearch`), the status and the refusal
-- of a new run (`stoppedIn`). `--retry` asks the research again while a try remains. (A blocker
-- outside the issue blocks nothing: the run goes on, by the decision of the user of 2026-12-20
-- on Q-2, "Report only".)
researchBlockOf :: Ctx -> Recipe -> Task -> Either String (Maybe (Either String R.Research)) -> Maybe { rule :: String, place :: String, way :: String }
researchBlockOf ctx r t found = case found of
  Right (Just (Left why)) ->
    let
      tries = fromMaybe 0 (map (_.attempts) (find (\x -> x.name == "research") (plan r t { loop: "", docs: "" }).steps))
    in
      Just
        { rule: "research-invalid"
        , place: "after its research: the answer of the research has no structured part that stands (research-invalid): " <> why
        , way:
            if tries < attemptCap then
              "`flow resume --id " <> ctx.workspace <> " --run " <> ctx.run <> " --retry` asks the research again (attempt " <> show (tries + 1)
                <> " of "
                <> show attemptCap
                <> "), told why. "
                <> fresh
            else
              "The research was tried " <> show tries <> " times in this run: no try of the research remains. " <> fresh
        }
  _ -> Nothing
  where
  fresh = "To begin from nothing, give --fresh: a new run beside a blocked one is refused without it."

-- The ways of a proof that blocks a run before its loop (#562; SPEC-560, round 5): ONE reading for
-- the four that say them — the report of the proof (`blockedUnproven`, `proofDenied`), the refusal of
-- a new run beside the run, the text of the status and its JSON. A proof DENIED by the task controls
-- is asked again by `--retry` (a request the ledger merely denied is launched); one that failed at
-- every try leaves the step no try: another try is a new run. `--fresh` always.
proofWays :: Ctx -> { step :: String, denied :: Boolean } -> String
proofWays ctx p =
  let
    fresh = "To begin from nothing, give --fresh: a new run beside a blocked one is refused without it."
  in
    if p.denied then
      "`flow resume --id " <> ctx.workspace <> " --run " <> ctx.run <> " --retry` asks the proof again now. " <> fresh
    else
      "The step has no try left: another try is a new run. " <> fresh

-- The BLOCKS of a run: ONE reading of what blocks it — its kind, its rule, its place and its way —
-- for the four that say them (SPEC-560, round 5): the refusal of a new run beside the run (the FIRST
-- of them, as it always did), the text of `flow status` (the way under the line of each block), its
-- JSON (`rule`, `way`) and the report of a block. Each block reads its way where its report does:
-- `proofWays`, `loopWays`, `researchBlockOf`, `stepWays`. Until round 5 the status named a way for a
-- research alone, and the ways of a proof were written apart in three places.
type Block =
  { block :: String -- proof | loop | research | step
  , rule :: String
  , place :: String
  , way :: String
  }

blocksOf :: Ctx -> Kept -> Task -> L.Loop -> D.Docs -> Either String (Maybe (Either String R.Research)) -> Array Block
blocksOf ctx kept t l d found = proof <> loop <> research <> step
  where
  proof = case proofStateOf kept.recipe kept.flow t l of
    Just p
      | p.atCap || p.denied ->
          [ { block: "proof"
            , rule: if p.denied then "proof-denied" else "fix-unproven"
            , place:
                "before its loop: the proof of what `" <> p.step <> "` wrote "
                  <> ( if p.atCap then "failed at each of its tries (fix-unproven)"
                        else "was denied by the task controls (" <> p.request <> ")"
                    )
            , way: proofWays ctx { step: p.step, denied: p.denied }
            } ]
    _ -> []

  loop = case kept.flow.graded, l.phase of
    true, L.Over "blocked" r ->
      [ { block: "loop"
        , rule: r
        , place: "(" <> r <> ")"
        , way: (if l.reopened < L.reopenCap then (loopWays ctx l).retry else (loopWays ctx l).capped) <> ". " <> fresh
        } ]
    -- A loop that FAILED its final checks (#797): the run is not over while a reopening is left —
    -- `--retry` opens one correction more in place; a new run beside it is refused without `--fresh`.
    true, L.Over "failed" r
      | r == L.afterFinalChecks ->
          [ { block: "loop"
            , rule: r
            , place: "(" <> r <> ")"
            -- At the cap a loop that FAILED its final checks is still re-judged: that spends no reopening.
        , way: (if l.reopened < L.reopenCap then (loopWays ctx l).afterFinal else (loopWays ctx l).capped <> ". " <> (loopWays ctx l).rejudge) <> ". " <> fresh
            } ]
    _, _ -> []

  research = case researchBlockOf ctx kept.recipe t found of
    Just b -> [ { block: "research", rule: b.rule, place: b.place, way: b.way } ]
    Nothing -> []

  -- A step of the recipe that failed or was denied before the loop (a documentation that is over is
  -- that step, under `--docs`). The step that IS the loop is said by the loop, never by `stepWays`.
  step = case (plan kept.recipe t { loop: loopStateOf l, docs: docsStateOf d }).current of
    Just s -> case map (_.kind) (find (\x -> x.name == s.name) kept.recipe.steps) of
      kind
        | not ((s.state == "failed" || s.state == "denied") && not (isLoop kind)) -> []
        | otherwise ->
            [ { block: "step"
              , rule:
                  if s.state == "denied" then
                    "denied"
                  else
                    case kind, d.phase of
                      Just DocsStep, D.Over _ docRule -> docRule
                      _, _ -> "failed"
              , place:
                  "at its step `" <> s.name <> "` "
                    <> ( case kind, d.phase of
                          -- A documentation that is over is said as its report says it: over, and by which rule.
                          Just DocsStep, D.Over state docRule ->
                            ": the documentation is over, " <> (if state == "failed" then "FAILED" else "BLOCKED") <> " (" <> docRule <> ")"
                          _, _ ->
                            if s.state == "denied" then "was denied by the task controls" else "(failed with exit code " <> show s.exitCode <> ")"
                      )
              , way: stepWays ctx (find (\x -> x.name == s.name) kept.recipe.steps) s
              } ]
    Nothing -> []
    where
    isLoop (Just (Loop _)) = true
    isLoop _ = false

  fresh = "To begin from nothing, give --fresh: a new run beside a blocked one is refused without it."

-- Whether the latest run of the workspace blocks a new one beside it: the proof of its step that
-- writes failed at every try or was denied (#562), its loop is over, a step of it failed or was
-- denied, its documentation is over, or its research does not stand (SPEC-560, round 3). The
-- refusal names the FIRST of its blocks (`blocksOf`), its place and the ways that REMAIN in that
-- run (round 1): `--retry` while a try or a reopening is left in it, never where it would try
-- nothing; `--fresh` always. Nothing blocks (Right unit) otherwise.
stoppedIn :: Ctx -> Kept -> Task -> L.Loop -> D.Docs -> Either String (Maybe (Either String R.Research)) -> Either String Unit
stoppedIn ctx kept t l d found = case uncons (blocksOf ctx kept t l d found) of
  Just { head: b } ->
    Left
      ( "the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED " <> b.place
          <> ": its research, its candidate and what passed are kept there. "
          <> capitalize b.way
      )
  Nothing -> Right unit

-- Gives a run its flow: a new run of the workspace, or the one named (which must have
-- none). Everything is checked before anything is made: the allowances a new run needs
-- are asked for before the workspace is made, so a refused start leaves nothing behind.
-- Then the worktree, the two records and the opening of the task, in that order.
startRunIn :: Flags -> String -> String -> Recipe -> Flow -> Workspace -> Effect Unit
startRunIn flags agents source r fl w = do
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
              <> ctx.workspace <> " --fresh …`"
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
              -- A run that reads its failures by name keeps it: a graded run, and any run of a recipe with a check (SPEC-886).
              if not (wroteWorktree && wroteFlow) || not (fl.graded || hasCheck r) then pure true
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
                  -- The command of a row alone (the word of the user of 2026-12-22 on question 11, #829): said at the start.
                  case find (\c -> c.name == "alone" && length c.argv > 0) fl.checks of
                    Just c -> log ("a row alone is run by: `" <> joinWith " " c.argv <> "`")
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
-- The flags a resume works with: those of its command line, and the flags of a job the run kept at its start
-- where the command line gives none (SPEC-886, #910). Read once here, where the flow of the run is read:
-- every job of the resume has the deadline the run was started with.
resumeWith :: Flags -> Boolean -> Ctx -> Effect Unit
resumeWith given retry ctx = do
  endedE <- runIsEnded ctx
  keptE <- readFlow ctx
  case endedE, keptE of
    Left why, _ -> stop 2 [ "adw-flow: " <> why ]
    _, Left why -> stop 2 [ "adw-flow: " <> why ]
    Right true, _ ->
      stop 2
        [ "adw-flow: the run " <> ctx.run <> " was ended (a record of its ledger says so): nothing is dispatched in it. A new run starts with `flow start --id "
            <> ctx.workspace <> " --fresh …`"
        ]
    Right false, Right kept -> do
      standingE <- verify ctx.run kept.worktree
      case standingE of
        Left why ->
          stop 2 [ "adw-flow: the worktree of the run does not stand as it was recorded: " <> why, "nothing was dispatched" ]
        Right _ -> do
          let
            flags = withKeptJob kept.flow given

          underRunLock ctx do
            -- The frozen checkouts that no controller released (ADW.Flow.Frozen): removed here,
            -- before anything of the resume runs — on a run that goes on, and on one that is over.
            swept <- Frozen.sweep kept.worktree (runDir ctx.agents ctx.workspace ctx.run)
            case swept of
              [] -> pure unit
              lines -> log (joinWith "\n" lines)
            if retry then do
              log "--retry: a step that failed is tried once more (when it has tries left)"
              orStopM (reopenLoop ctx flags kept) \goOn -> if goOn then drive ctx flags kept.recipe kept.flow kept.worktree retry else pure unit
            else drive ctx flags kept.recipe kept.flow kept.worktree retry

-- -- -- the run of the steps

-- A BLOCKED loop is opened again, IN PLACE (#519, #559): `--retry` writes `reopened` in the journal
-- of the loop, and the next pass opens ONE round more on the candidate that is in the worktree. The
-- research, the step that wrote and every request that settled stay: nothing is made again. At most
-- `reopenCap` times in a run; a loop that is not blocked and did not fail its final checks (not
-- begun, in progress, verified) is left as it stands, and so is a run that is not graded.
-- A loop that FAILED its final checks is opened again at ONE CORRECTION (#797): the same event, and
-- the next pass asks the correction of the round after the one that failed, told the failures that
-- main has not; the round opens from it (ADW.Flow.Loop). The candidate in the worktree is NOT
-- compared here, as it is for a blocked loop (Q-6): the correction is what changes it. One that
-- changes nothing enters no round (`candidate-unchanged`), and the reopening is spent.
-- Since 2026-12-22 (the word of the user on question 11) a loop that FAILED its final checks is RE-JUDGED FIRST
-- (`rejudgeOf`): every one green alone makes the loop VERIFIED, and nothing is opened. What this answers says whether
-- the driver goes on (`true`): a command that was stopped — a request of a run alone that did not settle — ends there.
reopenLoop :: Ctx -> Flags -> Kept -> Effect (Either String Boolean)
reopenLoop ctx flags kept
  | not kept.flow.graded || not (any (isLoopStep <<< _.kind) kept.recipe.steps) = pure (Right true)
  | otherwise = do
      lE <- readLoop ctx
      case lE of
        Left why -> pure (Left why)
        Right l -> case l.phase of
          L.Over "failed" rule
            | rule == L.afterFinalChecks -> do
                againE <- rejudgeOf ctx flags kept l
                case againE of
                  Left why -> pure (Left why)
                  Right "verified" -> pure (Right true)
                  Right "stopped" -> pure (Right false)
                  -- Not verified by the re-judgement (none was made, or a name stayed red): the way of #797, on the
                  -- journal as the re-judgement left it (its event is one more).
                  Right _ -> do
                    again <- readLoop ctx
                    case again of
                      Left why -> pure (Left why)
                      Right l'
                        | l'.reopened >= L.reopenCap -> pure (Left (cappedSaid l'))
                        | otherwise -> do
                            r <- emit ctx l' (_ { kind = "reopened", round = l'.round })
                            case r of
                              Left why -> pure (Left why)
                              Right _ -> do
                                _ <- mirror ctx flags
                                log
                                  ( "--retry: the loop is opened again in place (reopened " <> show (l'.reopened + 1) <> " of " <> show L.reopenCap
                                      <> "): one correction more, told the failures that main has not; round "
                                      <> show (l'.round + 1)
                                      <> " opens from it"
                                  )
                                pure (Right true)
          L.Over "blocked" _
            | l.reopened >= L.reopenCap -> pure (Left (cappedSaid l))
            | otherwise -> do
                -- The candidate in the worktree is read BEFORE `reopened` is written (SPEC-560, Q-6: the
                -- recommended option, taken by the lead on 2026-12-20 under the window of the user): one
                -- that did not change since the round before would enter no round (`candidate-unchanged`)
                -- and spend one of the three reopenings for nothing. It is refused here, and none is spent.
                nowE <- candidateOf kept.worktree.path (loopIndex ctx)
                case nowE of
                  Left why -> pure (Left ("adw-flow: the candidate of the worktree cannot be read: " <> why))
                  Right now
                    -- The tree is compared with the candidate the round pinned, or where none was pinned
                    -- (a loop blocked at the BUILD of its first round), with the tree the last build left.
                    | now == l.candidate || now == l.builtOn ->
                        pure
                          ( Left
                              ( "the loop of the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is NOT opened: the candidate in the worktree is "
                                  <> (if l.candidate /= "" then "the candidate of round " <> show l.round else "the tree the build of round " <> show l.round <> " left")
                                  <> ", and nothing changed since the round before. Change the worktree first, by hand; then `flow resume --id "
                                  <> ctx.workspace
                                  <> " --run "
                                  <> ctx.run
                                  <> " --retry` opens one round more (reopened "
                                  <> show l.reopened
                                  <> " of "
                                  <> show L.reopenCap
                                  <> " so far). To begin from nothing, give --fresh: a new run beside a blocked one is refused without it (`flow start --id "
                                  <> ctx.workspace
                                  <> " --fresh …`)."
                              )
                          )
                    | otherwise -> do
                        r <- emit ctx l (_ { kind = "reopened", round = l.round })
                        case r of
                          Left why -> pure (Left why)
                          Right _ -> do
                            _ <- mirror ctx flags
                            log
                              ( "--retry: the loop is opened again in place (reopened " <> show (l.reopened + 1) <> " of " <> show L.reopenCap
                                  <> "): one round more on the candidate that is in the worktree"
                              )
                            pure (Right true)
          _ -> pure (Right true)
  where
  -- The same words as the report of the block and as the refusal of a new run (SPEC-560, round 3).
  cappedSaid l =
    "the loop of the run " <> ctx.run <> " of the workspace " <> ctx.workspace <> ": " <> (loopWays ctx l).capped
      <> ". To begin from nothing, give --fresh: a new run beside a blocked one is refused without it (`flow start --id "
      <> ctx.workspace
      <> " --fresh …`)."

-- The RE-JUDGEMENT of a loop that FAILED its final checks, before `--retry` opens a correction (the word of the user
-- of 2026-12-22 on question 11, "Fix the engine first"). Two final checks of one run on 2026-12-21 each ended on
-- rows that fail only in a whole run under load, and a correction was asked for rows of chance. Under the rule of
-- scripts/main-baseline.ts alone: every failure the baseline of main has not (the record of that check, `new`) is run
-- ALONE in the worktree of the run, on the candidate the round pinned — when the run has a command for a row alone
-- (`--check-alone`: the one of its flow, or the one this resume gives, kept with the run). The event `rejudged` is the
-- record (ADW.Flow.Loop): none stayed red, the loop is VERIFIED (`"verified"`), no correction is asked and no
-- reopening is spent; one did, the loop stays FAILED (`"correction"`, the way of #797). Nothing is re-judged —
-- `"correction"`, without an event — where the check was judged under this rule already (the record of its runs
-- alone is there), where no comparison was kept, or where the worktree changed since the round pinned the candidate:
-- a row alone on another tree says nothing of the candidate that was accepted. A request that did not settle stops
-- the command (`"stopped"`).
rejudgeOf :: Ctx -> Flags -> Kept -> L.Loop -> Effect (Either String String)
rejudgeOf ctx flags kept l = do
  let
    request = "final." <> show l.round

    recordFile = runDir ctx.agents ctx.workspace ctx.run <> "/baseline-" <> request <> ".json"
  recordM <- readIfThere recordFile
  doneM <- readIfThere (aloneRecordFile ctx request)
  let
    keptNew = recordM >>= \text -> either (const Nothing) Just (Json.parse text >>= decObj "the comparison of a check with the baseline" >>= decArrStr "new")
  case keptNew, doneM of
    -- No comparison was kept (the run has no baseline, or none could be): nothing is re-judged by name.
    Nothing, _ -> pure (Right "correction")
    -- Judged under this rule already: the record of its runs alone is there.
    Just _, Just _ -> pure (Right "correction")
    Just [], _ -> pure (Right "correction")
    Just names, Nothing -> do
      commandE <- aloneCommandOf ctx flags kept.flow
      case commandE of
        Left why -> pure (Left why)
        Right [] -> do
          log
            ( "--retry: the failures that main has not are NOT re-judged: the run has no command for a row alone (`--check-alone`; a resume may give it to a run started without one). One correction more, as before"
            )
          pure (Right "correction")
        Right command -> do
          nowE <- candidateOf kept.worktree.path (loopIndex ctx)
          case nowE of
            Left why -> pure (Left ("adw-flow: the candidate of the worktree cannot be read: " <> why))
            Right now
              | now /= l.candidate -> do
                  log
                    ( "--retry: the failures that main has not are NOT re-judged: the worktree changed since round " <> show l.round <> " pinned "
                        <> Str.take 12 l.candidate
                        <> " (it is "
                        <> Str.take 12 now
                        <> "): a row run alone on another tree says nothing of the candidate that was accepted"
                    )
                  pure (Right "correction")
              | otherwise -> do
                  printedM <- readIfThere (ctx.dir <> "/receipts/" <> request <> ".log")
                  rE <- aloneAll ctx flags kept.flow kept.worktree request l.candidate (targetsOf (fromMaybe "" printedM) names) command
                  case rE of
                    Left _ -> pure (Right "stopped")
                    Right runs -> do
                      let
                        answered = answersOf runs

                        byOutcome o = filter (\a -> a.outcome == o) answered

                        green = length (byOutcome "green")

                        red = length (byOutcome "red")

                        notMade = length (byOutcome "not-made")

                        -- What is not green stays what the correction is told: red alone, or not made.
                        stays = sort (map (_.name) (byOutcome "red" <> byOutcome "not-made"))

                        verified = length stays == 0

                        why =
                          show (length answered) <> " name(s) run alone in the worktree of the run: " <> show green <> " green (rows of chance), " <> show red
                            <> " red, "
                            <> show notMade
                            <> " not made"

                        said =
                          "--retry: the failures that main has not are re-judged first: " <> show (length answered) <> " name(s) run alone in the worktree of the run, "
                            <> show green
                            <> " green (rows of chance), "
                            <> show red
                            <> " red"
                            <> (if notMade > 0 then ", " <> show notMade <> " not made" else "")
                            <> ( if verified then
                                  ": the loop is VERIFIED; no correction is asked and no reopening is spent"
                                else
                                  ": the loop stays FAILED; one correction more, told those that stayed"
                              )
                      r <- emit ctx l (_ { kind = "rejudged", round = l.round, request = request, exitCode = (if verified then 0 else 1), candidate = l.candidate, findings = stays, why = why })
                      case r of
                        Left why' -> pure (Left why')
                        Right _ -> do
                          _ <- mirror ctx flags
                          log said
                          -- The report of the loop, as its driver gives it when the loop ends.
                          if verified then
                            log
                              ( "the loop in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is VERIFIED (rejudged): " <> L.ruleSaid "rejudged"
                                  <> " — "
                                  <> why
                                  <> "\nrounds: "
                                  <> show l.round
                                  <> "; reviewed: "
                                  <> show (length l.scores)
                                  <> "; scores: "
                                  <> scoresText l
                                  <> "; the candidate last pinned: "
                                  <> Str.take 12 l.candidate
                              )
                          else pure unit
                          pure (Right (if verified then "verified" else "correction"))

-- -- -- the asking again by the engine (SPEC-886)

-- Whether an attempt of the ledger is a try the ENGINE asked again: its reservation keeps a name that
-- begins with the mark. A try asked by a hand (`--retry`) keeps none, and neither does any record written
-- before (a coach keeps the reason it was asked for: never the mark).
isAgain :: Attempt -> Boolean
isAgain a = Str.take (Str.length againMark) a.why == againMark

-- The report the stage of an attempt kept while its job ran (private): how long the job had, and when its
-- provider ended. Nothing when it has none (never launched, a check, or a report that cannot be read).
reportOf :: Ctx -> Attempt -> Effect (Maybe Report.Report)
reportOf ctx a = do
  textM <- readIfThere (attemptDir (stageDir ctx.agents ctx.workspace ctx.run a.stage) a.attempt <> "/private/report.json")
  pure (textM >>= (either (const Nothing) Just <<< Report.decodeReport))

-- How long the job of an attempt had, as its reservation in the ledger says ("; its job had a deadline of 1 h");
-- "" without one (a check; a record written before SPEC-886).
deadlineSaid :: Attempt -> String
deadlineSaid a
  | a.deadlineMs > 0 = "; its job had a deadline of " <> Live.howLong (toNumber a.deadlineMs)
  | otherwise = ""

-- The text between two marks of a text ("" when a mark is not there).
within :: String -> String -> String -> String
within open close text = case Str.indexOf (Pattern open) text of
  Nothing -> ""
  Just at ->
    let
      rest = Str.drop (at + Str.length open) text
    in
      case Str.indexOf (Pattern close) rest of
        Nothing -> ""
        Just end -> Str.take end rest

-- The askings again of the run that its LEDGER holds, in words, in the order of the ledger.
againOfLedger :: Task -> Array String
againOfLedger t = map one (filter isAgain t.attempts)
  where
  one a = "`" <> a.request <> "` (" <> againSaid a.why <> deadlineSaid a <> ")"

-- The askings again of the LOOP: the events `extended` whose rule is a name of the engine's asking again.
-- The one for the limit of tokens in flight (#739) is not among them: it has its rule of its own.
loopAgainOf :: Ctx -> Effect (Array { id :: String, said :: String })
loopAgainOf ctx = do
  textM <- readIfThere (loopFile ctx)
  pure
    ( case textM of
        Nothing -> []
        Just text -> mapMaybe one (filter (\l -> l /= "") (split (Pattern "\n") text))
    )
  where
  one l = case L.decodeEvent l of
    Left _ -> Nothing
    Right e
      | e.kind /= "extended" || Str.take (Str.length againMark) e.rule /= againMark -> Nothing
      | otherwise -> Just { id: within "as `" "`" e.why, said: againSaid e.rule }

-- The same, in words, with the deadline of each job from the ledger.
loopAskingsSaid :: Ctx -> Task -> Effect (Array String)
loopAskingsSaid ctx t = do
  loop <- loopAgainOf ctx
  pure
    ( map
        ( \a ->
            "`" <> a.id <> "` (" <> a.said
              <> (case findAttempt t a.id of
                  Just asked -> deadlineSaid asked
                  Nothing -> "; its job is not in the ledger")
              <> ")"
        )
        loop
    )

-- How the report of a run speaks of its askings again (SPEC-886): one line, the same in the report of a
-- command and in `flow status`.
againHeadSaid :: Array String -> String
againHeadSaid all =
  "asked again by the engine in this run: "
    <> ( case all of
          [] -> "none"
          _ -> show (length all) <> ": " <> joinWith "; " all
      )

-- The line of the report of a run: every retry the engine made by itself, in the order of the ledger.
-- Read from the ledger and from the journal of the loop, never from what this process remembers: a command
-- that goes on in a run finds the askings again of the commands before it.
againLine :: Effect (Array String)
againLine = do
  runM <- read inRun
  case runM of
    Nothing -> pure []
    Just ctx -> do
      tE <- readLedger ctx
      case tE of
        Left why -> pure [ "asked again by the engine in this run: NOT READ (the ledger of the run cannot be read: " <> why <> ")" ]
        Right t -> do
          ofLoop <- loopAskingsSaid ctx t
          pure [ againHeadSaid (againOfLedger t <> ofLoop) ]

-- The deadline of the jobs of a run as a resume gives it, in words: the flag of this command line, else the
-- one the run kept at its start, else the default of the engine.
jobDeadlineSaid :: Flow -> Flags -> String
jobDeadlineSaid fl flags = case f "deadline-ms" "" merged of
  "" -> Live.howLong (toNumber defaultDeadline) <> " (the default of the engine: the run kept none, and none is given)"
  v -> Live.howLong (toNumber (fromMaybe defaultDeadline (fromString v)))
      <> ( if f "deadline-ms" "" flags /= "" then " (given on this command line)"
           else " (kept at the start of the run)"
         )
  where
  merged = withKeptJob fl flags

defaultDeadline :: Int
defaultDeadline = 1200000

-- What the engine does with a step that did not end well (SPEC-886): `Just why` when it asks the step again
-- BY ITSELF (the reservation of the next try keeps `why`); Nothing when the run stops there (a hand may
-- still ask again under --retry while a try remains).
stepVerdictOf :: Ctx -> Flags -> Recipe -> Flow -> Worktree -> Task -> StepState -> Effect (Either String (Maybe String))
stepVerdictOf ctx flags r fl wt t s = case map (_.kind) (find (\x -> x.name == s.name) r.steps) of
  Just (Check _) -> checkAgainOf ctx flags r fl wt t s true
  _ -> pure (Right (stepAgain r s))

-- What a CHECK that failed is to the run (SPEC-886, #911): judged by name against the baseline of main as a
-- graded run judges it — each failure main has not is run ALONE first, when the run has both — and then:
--   `Just "verified-by-name"`: every failure is in the baseline of main or green alone: the check stands;
--   `Just "asked-again-killed"`: a signal or its deadline ended the check before it said anything: asked again;
--   `Just "asked-again-check"`: the run has no baseline of main: nothing tells a row of load from a row of
--     logic (a row past thirty seconds on a loaded machine): asked again, while a try remains;
--   `Nothing`: a failure that main has not, red alone or not one row: the run stops there;
--   `Left why`: a command of the operator could not be given.
-- The first real run through the door (2026-12-25) blocked on such a row with nothing to tell it by.
-- `launch` false: a row alone is not run (the status is read only); the judgement is read from the records there.
checkAgainOf :: Ctx -> Flags -> Recipe -> Flow -> Worktree -> Task -> StepState -> Boolean -> Effect (Either String (Maybe String))
checkAgainOf ctx flags _r fl wt _t s launch
  | s.state /= "failed" = pure (Right Nothing)
  | killed s.exitCode = pure (Right (Just killedAgain))
  | otherwise = do
      commandE <- aloneCommandOf ctx flags fl
      case commandE of
        Left why -> pure (Left why)
        Right [] -> judged
        Right command -> do
          doneM <- readIfThere (aloneRecordFile ctx s.request)
          case doneM of
            Just _ -> judged
            Nothing -> do
              fresh <- freshOf ctx s.request
              if not fresh.withBaseline || length fresh.new == 0 || not launch then judged
                else do
                  -- Each failure that main has not is run alone, once, on the tree of the worktree as it stands.
                  candidateE <- candidateOf wt.path (loopIndex ctx)
                  case candidateE of
                    Left _ -> judged
                    Right candidate -> do
                      printedM <- readIfThere (ctx.dir <> "/receipts/" <> s.request <> ".log")
                      _ <- aloneAll ctx flags fl wt s.request candidate (targetsOf (fromMaybe "" printedM) fresh.new) command
                      judged
  where
  judged = do
    fresh <- freshOf ctx s.request
    pure
      ( Right
          ( if not fresh.withBaseline then Just checkAgain
            else if length fresh.new == 0 && length fresh.named > 0 then Just verifiedAgain
            else Nothing
          )
      )

-- Where the run stands, its CHECKS judged as a graded run judges them (SPEC-886): a check that failed and
-- whose failures are all in the baseline of main, or green alone, stands as one that ended well. With
-- `launch` false no row alone is run (the status is read only): the judgement is read from the records that
-- are there.
standingOf :: Ctx -> Flags -> Recipe -> Flow -> Worktree -> Task -> L.Loop -> D.Docs -> Boolean -> Effect (Either String Plan)
standingOf ctx flags r fl wt t l d launch = do
  let
    bare = plan r t { loop: loopStateOf l, docs: docsStateOf d }
  marked <- traverse (one t) bare.steps
  pure
    ( case collect marked of
        Left why -> Left why
        Right steps -> Right (bare { steps = steps, current = find (\s -> s.state /= "ok") steps })
    )
  where
  -- The marks of the steps, in order; the first refusal refuses them all.
  collect :: Array (Either String StepState) -> Either String (Array StepState)
  collect = foldl step (Right [])
    where
    step acc x = acc >>= \xs -> x >>= \v -> Right (xs <> [ v ])

  one task s
    | s.state /= "failed" = pure (Right s)
    | otherwise = case map (_.kind) (find (\x -> x.name == s.name) r.steps) of
        Just (Check _) -> do
          vE <- checkAgainOf ctx flags r fl wt task s launch
          case vE of
            Right (Just why)
              | why == verifiedAgain -> do
                  -- Said as the check of a loop is: what the receipt said, and what the names made of it. Not in
                  -- the status, which prints its JSON and nothing else.
                  if launch then do
                    failures <- failuresSaid ctx s.request
                    log
                      ( "the check `" <> s.request <> "` failed (exit code " <> show s.exitCode <> "): " <> failures
                          <> ": it stands as one that ended well, judged by name"
                      )
                  else pure unit
                  pure (Right (s { state = "ok" }))
            _ -> pure (case vE of
                Left why' -> Left why'
                _ -> Right s)
        _ -> pure (Right s)

-- How many failures the check named, and which main has not ("" when the run has no baseline of main).
failuresSaid :: Ctx -> String -> Effect String
failuresSaid ctx request = do
  fresh <- freshOf ctx request
  pure
    ( if not fresh.withBaseline then ""
      else
        show (length fresh.named)
          <> " failing name(s), "
          <> show (length fresh.new)
          <> " that main has not"
          <> (if length fresh.new == 0 then "" else ": " <> joinWith ", " (map (\n -> Str.take 100 n) fresh.new))
          <> (if length fresh.chance == 0 then "" else "; " <> show (length fresh.chance) <> " green alone (rows of chance)")
    )

-- Why a step blocks the run, and the way out (SPEC-886): `detail` says in a sentence what ended it (how
-- the try before ended; for a check, which failures main has not), `way` is the first thing a person can
-- do. Both are printed in the FIRST line of the block.
blockCauseOf :: Ctx -> Recipe -> Worktree -> Task -> StepState -> Effect { detail :: String, way :: String }
blockCauseOf ctx r wt t s = do
  freshSaid <- case kind of
    Just (Check _) -> failuresSaid ctx s.request
    _ -> pure ""
  let
    lastA = last (triesOf t s.name)

    fresh = "flow start --id " <> ctx.workspace <> " --fresh"

    resume = "flow resume --id " <> ctx.workspace <> " --run " <> ctx.run <> " --retry"

    deadline = case lastA of
      Just a -> deadlineSaid a
      Nothing -> ""

    noBaseline = "The run has no baseline of main: nothing tells a row of load from a row of logic."

    spent = "Its " <> show s.attempts <> " tries are spent: another try is a new run (`" <> fresh <> " …`). What each try left is in " <> wt.path

    onceMore n = "asks it again (attempt " <> show n <> " of " <> show attemptCap <> ")"

    -- A class that STAYS at its first try, at its third: no try is left, and the way names no `--retry` (a way is
    -- named only where it leads somewhere). Found by a row of #519 on 2026-12-26: "--retry asks it again (attempt 4 of 3)".
    atCap = s.attempts >= attemptCap
  pure $ case kind, s.state of
    _, "denied" ->
      { detail: "The task controls refused it: `task status --id " <> ctx.workspace <> " --run " <> ctx.run <> "` says by which rule."
      , way:
          if atCap then spent
          else "What ends it is on record (an extension, an approval, a reconciliation); then `" <> resume <> "` " <> onceMore (s.attempts + 1) <> ". To begin from nothing: `" <> fresh <> " …`"
      }
    Just (Model _ _), _
      | s.exitCode == 124 && s.attempts >= attemptCap ->
          { detail: "Its deadline ended it" <> deadline <> ", at each of its tries."
          , way: "A job that needs more than that begins a new run with another deadline (`" <> fresh <> " … --deadline-ms <ms>`), or the work is finished by hand in " <> wt.path
          }
      | s.exitCode == 124 ->
          { detail: "Its deadline ended it" <> deadline <> "."
          , way: "The engine asks it again while a try remains; another deadline is given by `flow resume --id " <> ctx.workspace <> " --run " <> ctx.run <> " --deadline-ms <ms>`"
          }
      | s.exitCode == 125 ->
          { detail: "The limit of tokens in flight ended it."
          , way: "Another limit is the operator's: `flow resume --id " <> ctx.workspace <> " --run " <> ctx.run <> " --max-tokens <n>` (or `--no-token-limit` for none), then `" <> resume <> "` while a try remains; at the cap a new run (`" <> fresh <> " …`) begins with it"
          }
      | elem s.exitCode [ 3, 126, 127 ] ->
          { detail: capitalize (endSaid s.exitCode) <> "."
          , way:
              if atCap then spent
              else "The provider is not as the run expects it (its executable, its configuration, its model): see that first; then `" <> resume <> "` " <> onceMore (s.attempts + 1) <> ". To begin from nothing: `" <> fresh <> " …`"
          }
      | s.attempts >= attemptCap ->
          { detail: "It did not end well at each of its tries; the last: " <> endSaid s.exitCode <> "."
          , way: spent
          }
      | otherwise ->
          { detail: capitalize (endSaid s.exitCode) <> "."
          , way:
          if atCap then spent
          else "Fix the cause, then `" <> resume <> "` " <> onceMore (s.attempts + 1) <> ". To begin from nothing: `" <> fresh <> " …`"
          }
    Just (Check _), _
      | s.attempts >= attemptCap ->
          { detail: "It failed at each of its tries. " <> (if freshSaid == "" then noBaseline else "The last: " <> freshSaid <> ".")
          , way: "The recipe `" <> r.name <> "` has no step that corrects: the change is in " <> wt.path <> " for a hand to finish; another try of the recipe is a new run (`" <> fresh <> " …`)"
          }
      | killed s.exitCode ->
          { detail: "It was killed before it ended (a signal: what sent it is not said by the check)."
          , way: "The engine runs it again while a try remains; `" <> resume <> "` runs it once more by hand"
          }
      | otherwise ->
          { detail: if freshSaid == "" then noBaseline else "The check named " <> freshSaid <> "."
          , way: "The recipe `" <> r.name <> "` has no step that corrects: change " <> wt.path <> " by hand, then `" <> resume <> "` runs the check once more (attempt " <> show (s.attempts + 1) <> " of " <> show attemptCap <> "). To begin from nothing: `" <> fresh <> " …`"
          }
    _, _ ->
      { detail: capitalize (endSaid s.exitCode) <> "."
      , way:
          if atCap then spent
          else "Fix the cause, then `" <> resume <> "` " <> onceMore (s.attempts + 1) <> ". To begin from nothing: `" <> fresh <> " …`"
      }
  where
  kind = map (_.kind) (find (\x -> x.name == s.name) r.steps)

  triesOf task name = filter (\a -> Str.take (Str.length name + 1) a.request == name <> ".") task.attempts

-- Why a step of a MODEL is asked again BY THE ENGINE, as the reservation of its next try keeps it: Nothing
-- when the step is not one the engine asks again (a check, the documentation, a step the task controls
-- denied, a job that a bound or a configuration ended). The try before did not stand in a way nobody bounds.
stepAgain :: Recipe -> StepState -> Maybe String
stepAgain r s = case map (_.kind) (find (\x -> x.name == s.name) r.steps) of
  Just (Model _ _) | s.state == "failed" && againWhy s.exitCode /= "" -> Just (againWhy s.exitCode)
  _ -> Nothing

-- What every job of a model is told of its deadline (SPEC-886): the bound the operator gave, so that a
-- model paces itself and answers before it. Nothing where there is none.
timeTold :: Int -> String
timeTold deadlineMs
  | deadlineMs <= 0 = ""
  | otherwise =
      joinWith
        "\n"
        [ ""
        , "## How long this try is"
        , ""
        , "This try ends at its deadline, " <> Live.howLong (toNumber deadlineMs)
            <> " after it began: what is not done by then is left unfinished, and the try counts as one that did not stand. Finish the step and give your final answer before it."
        ]

-- What the provider said of a try that did not stand (the summary of its job, private): "" when it said nothing.
jobWhyOf :: Ctx -> String -> Int -> Effect String
jobWhyOf ctx step n = do
  textM <- readIfThere (privateOf ctx step n <> "/job.json")
  pure
    ( case textM of
        Nothing -> ""
        Just text -> either (const "") (\o -> either (const "") identity (decStr "why" o)) (Json.parse text >>= decObj "the summary of the job")
    )

-- What a try the ENGINE asked again is told FIRST (SPEC-886): why it is asked again — how the try before
-- ended and what the provider said of it — and that the work goes on from what the try before left. The
-- try before is `<step>.<n - 1>`; its answer's refusal is told apart (a research), under its own heading.
againLeadOf :: Ctx -> String -> Int -> String -> Task -> Effect String
againLeadOf ctx step n again t
  | again == "" || n <= 1 = pure ""
  | again == researchAgain =
      pure
        ( joinWith
            "\n"
            [ "## Why you are asked again"
            , ""
            , "Your answer before (`" <> step <> "." <> show (n - 1) <> "`) was refused: the reason is under \"Why the answer before was refused\", below. Give the whole answer again, and end it with the ONE JSON object as asked: `facts`, `size` and `blockers`, each inside `research` or beside it."
            , ""
            ]
        )
  | otherwise = case findAttempt t (step <> "." <> show (n - 1)) of
      Nothing -> pure ""
      Just before -> do
        reportM <- reportOf ctx before
        let
          ran = case reportM of
            Just r -> ", " <> Live.howLong (r.provider.exitedAt - r.startedAt) <> " after it began"
            Nothing -> ""

          ended = case tryEndOf before.exitCode of
            ByDeadline -> "its deadline ended it" <> ran
            _ -> endSaid before.exitCode
        why <- jobWhyOf ctx step (n - 1)
        pure
          ( joinWith
              "\n"
              ( [ "## Why you are asked again"
                , ""
                , "Your try before, `" <> before.request <> "`, did not finish the step: " <> ended <> "."
                ]
                  <> (if why == "" then [] else [ "What the provider said of it: " <> why <> "." ])
                  <> [ "What it left in this checkout is under \"The try before\", at the end of this prompt: read it first and GO ON from what is there. Do not begin again, and do not redo what is done."
                     , ""
                     ]
              )
          )

-- What the answer of the research held BESIDE `research` (SPEC-886, #906), said once to the record of the
-- run (a file beside the prompts of the flow, written once) and on the output: the parts were there, one
-- level up from where the prompt prints them.
noteResearchShape :: Ctx -> Task -> Effect Unit
noteResearchShape ctx t = case latestOf t "research" of
  Nothing -> pure unit
  Just a -> do
    text <- answerAt ctx "research" a.attempt
    case R.readResearch text of
      Right read
        | length read.beside > 0 -> do
            let
              file = runDir ctx.agents ctx.workspace ctx.run <> "/flow/research." <> show a.attempt <> ".beside.txt"
            there <- pathExists file
            if there then pure unit
            else do
              _ <- writePrivateExclusive file (joinWith "\n" read.beside <> "\n")
              log
                ( "the answer of the research (attempt " <> show a.attempt <> ") holds " <> joinWith " and " (map (\x -> "`" <> x <> "`") read.beside)
                    <> " beside `research`, not inside it: read there (the three parts are looked for inside `research`, then beside it). Said in "
                    <> file
                )
      _ -> pure unit

-- The file where the shape of the answer of a research was said ("" when none was).

-- The file where the shape of the answer of a research was said.
researchBesideFile :: Ctx -> Int -> String
researchBesideFile ctx attempt = runDir ctx.agents ctx.workspace ctx.run <> "/flow/research." <> show attempt <> ".beside.txt"

-- What the answer of the latest research of the run held beside `research`, as its record says (nothing when
-- every part was inside it).
researchBesideOf :: Ctx -> Task -> Effect (Maybe (Array String))
researchBesideOf ctx t = case latestOf t "research" of
  Nothing -> pure Nothing
  Just a -> do
    textM <- readIfThere (researchBesideFile ctx a.attempt)
    pure (map (filter (\l -> l /= "") <<< split (Pattern "\n")) textM)

-- The JSON of the status with what SPEC-886 adds: `again`, every asking again of the engine, and
-- `jobDeadline`, the deadline of the jobs of the run as this command reads it.
jsonWithAgain :: String -> Array String -> String -> String
jsonWithAgain text again deadline = case Json.parse text of
  Right j
    | Just o <- toObject j ->
        stringify (fromObject (insert "again" (jArr (map jStr again)) (insert "jobDeadline" (jStr deadline) o)))
  _ -> text

-- One pass: where the run stands in its recipe, and what is done about it. When a step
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
          Nothing -> orStopM (readLoop ctx) \l -> orStopM (readDocs ctx) \d -> orStopM (standingOf ctx flags r fl wt t l d true) \p -> case p.current of
            Nothing -> doneOf ctx flags r fl wt
            Just s
              | s.state == "pending" || s.state == "open" ->
                  -- What the research holds for what comes after it comes first (#561, #563); then, at the
                  -- loop and only there, the proof of what the step that writes produced (#562).
                  guardResearch t \_ ->
                    if isTheLoop s then
                      beforeTheLoop t l \_ -> runStep t s (if s.state == "open" then s.attempts else s.attempts + 1)
                    else
                      runStep t s (if s.state == "open" then s.attempts else s.attempts + 1)
              -- A step that did not end well is asked again BY THE ENGINE while a try of its three remains
              -- (SPEC-886): a job of a model whose deadline ended it, that failed, whose answer could not be
              -- read, that crashed; a research whose structured end does not stand; a check that was killed, or
              -- that failed where nothing tells a row of load from a row of logic. The next try is told what
              -- was wrong. What the engine does not ask again stops the run, and its first line says why.
              | otherwise -> orStopM (stepVerdictOf ctx flags r fl wt t s) \again -> case again of
                  Just why | why /= verifiedAgain, s.attempts < attemptCap -> runStepAgain t s why
                  -- Any failed step is tried once more under --retry (a hand), as before this piece.
                  _ | retry && s.attempts < attemptCap -> runStep t s (s.attempts + 1)
                    | otherwise -> blockedOf ctx r wt s l
  where
  -- The PROOF of what the step that writes produced (#562): a command of the OPERATOR
  -- (`--check-prove`), run in the worktree right after that step ended well and BEFORE the loop
  -- opens its first round. No step of a model has a shell: in the pilot a fix wrote three type
  -- errors into its own test file and went to its review, and a round was spent on it. The proof
  -- fails and tries remain: the step is tried again, its prompt told what the proof printed. It
  -- failed at every try: the run is BLOCKED (`fix-unproven`) and no round opens. Its request is
  -- `prove.<attempt of that step>`, a check of the ledger with a receipt; the journal of the loop
  -- holds no event of a proof.
  -- What the research of the run holds for the step after it (#561, #563). Its structured part is read
  -- strictly: one that does not stand blocks the run (`research-invalid`) and, with `--retry`, the
  -- research is asked again, told why. A blocker OUTSIDE the issue does not stop the run (the user,
  -- 2026-12-20: "Report only"): it is named in the report, and filing it is by hand.

  -- The report of a research that does not stand: its place and its ways as the refusal of a new run and the
  -- status read them (SPEC-560, round 3).
  researchStops t found = case researchBlockOf ctx r t (Right (Just found)) of
    Just b ->
      stop 1
        [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED " <> b.place <> "."
        , "Nothing was written by a step of the run after the research. The answer is kept, under the attempt of `research`."
        , b.way
        ]
    Nothing -> stop 3 [ "adw-flow: the research of the run stands nowhere in the ledger of the run" ]

  guardResearch t next = do
    foundE <- researchOf ctx r t
    case foundE of
      Left why -> stop 2 [ "adw-flow: " <> why ]
      Right Nothing -> next unit
      Right (Just found) -> case found of
        Left why -> case researchState t of
          Just st
            -- Asked again BY THE ENGINE while a try remains (SPEC-886): before, under `--retry` alone.
            | st.attempts < attemptCap -> do
                log
                  ( "the research of the run does not stand: " <> why <> ". It is asked again BY THE ENGINE (attempt "
                      <> show (st.attempts + 1)
                      <> " of "
                      <> show attemptCap
                      <> "), told why: a try remains, nobody types --retry"
                  )
                runStepWith researchAgain t st (st.attempts + 1)
            -- Tries left or not, the place and the ways of the block are read in one place (`researchBlockOf`),
            -- as the refusal of a new run and the status read them (SPEC-560, round 3).
            | otherwise -> researchStops t (Left why)
          _ -> stop 3 [ "adw-flow: the research of the run stands nowhere in the ledger of the run" ]
        Right research -> do
          -- What the answer held beside `research` is said once to the record of the run (SPEC-886, #906).
          noteResearchShape ctx t
          reportBlockers research
          next unit

  -- The state of the research of the recipe in the plan of the run.
  researchState t = find (\x -> x.name == "research") (plan r t { loop: "", docs: "" }).steps

  -- A blocker OUTSIDE the issue does not stop the run (the decision of the user of 2026-12-20 on Q-2, "Report
  -- only"): it is named in the report of the command, here, and by `flow status`; filing it is by hand.
  reportBlockers research = case uncons research.blockers of
    Nothing -> pure unit
    Just _ ->
      log
        ( joinWith "\n"
            ( [ "The research names " <> show (length research.blockers) <> " blocker(s) OUTSIDE the issue. The run goes on: filing them is by hand." ]
                <> mapWithIndex (\k x -> show (k + 1) <> ". " <> x.what <> " (" <> x.at <> ")") research.blockers
            )
        )

  -- Whether the step the run stands at is the loop of the recipe.
  isTheLoop s = fromMaybe false (map (isLoopStep <<< _.kind) (find (\x -> x.name == s.name) r.steps))

  proveOf :: Array String
  proveOf = commandOf fl "prove"

  beforeTheLoop t l next
    | l.seqOf >= 0 || length proveOf == 0 = next unit
    | otherwise = case writerOf r of
        Nothing ->
          stop 2
            [ "adw-flow: --check-prove was given, and the recipe `" <> r.name <> "` has no step of a model that writes before its loop: nothing is proven and no round opens."
            , "A proof proves what a fix, a patch or a build produced."
            ]
        Just step -> case latestOf t step.name, find (\x -> x.name == step.name) (plan r t { loop: "", docs: "" }).steps of
          Just a, Just st -> case findAttempt t ("prove." <> show a.attempt) of
            -- Not run yet, or open (a job is looked up, never launched twice): it runs.
            Nothing -> launchProof step a.attempt
            Just p
              | p.state == "open" -> launchProof step a.attempt
              -- Refused by the task controls: said as it is, never as a proof that failed at every
              -- try. `--retry` asks the proof again (a request the ledger merely denied is launched).
              | p.state == "denied" && retry -> launchProof step a.attempt
              | p.state == "denied" -> proofDenied step a.attempt
              | p.exitCode == 0 -> next unit
              -- It failed, and the step that wrote has a try left: it is tried again, told what the proof printed.
              | st.attempts < attemptCap -> do
                  log
                    ( "the proof of what `" <> step.name <> "` wrote FAILED (prove." <> show a.attempt <> ": exit code " <> show p.exitCode
                        <> "): `" <> step.name <> "` is tried again (attempt "
                        <> show (st.attempts + 1)
                        <> " of "
                        <> show attemptCap
                        <> "), told what the proof printed"
                    )
                  runStep t st (st.attempts + 1)
              | otherwise -> blockedUnproven step a.attempt ""
          _, _ ->
            stop 3
              [ "adw-flow: the step `" <> step.name <> "` has no attempt in the ledger of the run, and the loop asks for its proof: nothing was dispatched"
              ]

  launchProof step attempt = case proveOf of
    [] -> pure unit
    argv -> do
      log
        ( "the proof of what `" <> step.name <> "` wrote, `" <> joinWith " " argv <> "`, before the first round (prove." <> show attempt
            <> ")"
        )
      out <- dispatch (ctx { childCwd = wt.path }) (proofRequest step attempt) false argv
      log (joinWith "\n" out.said)
      -- Only a request that settled (now, or before) goes on: the next pass reads the ledger. A hold,
      -- a denial or a refusal ends the command with its code.
      if out.kind == "settled" || out.kind == "settled-before" then drive ctx flags r fl wt false
        else do
          _ <- mirror ctx flags
          stop (if out.code == 0 then 3 else out.code)
            [ (if out.kind == "held" then "the flow `" <> r.name <> "` in run " <> ctx.run <> " is HELD: the request `prove." else "the flow stops here: the request `prove.")
                <> show attempt
                <> "` was not launched ("
                <> out.kind
                <> ")."
            , "what ends it is on record (an extension, an approval); then `flow resume --id " <> ctx.workspace <> " --run " <> ctx.run
                <> "` takes the proof when it can."
            ]

  blockedUnproven step attempt why = do
    _ <- mirror ctx flags
    stop 1
      [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED before its loop: the proof of what `"
          <> step.name
          <> "` wrote FAILED at each of its "
          <> show attemptCap
          <> " tries (fix-unproven). No round was opened."
          <> (if why == "" then "" else " " <> why)
      , "what the proof printed is in " <> ctx.dir <> "/receipts/prove." <> show attempt <> ".log; what the step wrote is in the worktree " <> wt.path
      , proofWays ctx { step: step.name, denied: false }
      ]

  -- A proof the task controls DENIED (SPEC-560, round 1): said as it is. Nothing failed: the
  -- proof never ran, and no round opens. `--retry` asks it again.
  proofDenied step attempt = do
    _ <- mirror ctx flags
    stop 4
      [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED before its loop: the proof of what `"
          <> step.name
          <> "` wrote was DENIED by the task controls (prove."
          <> show attempt
          <> "). No round was opened."
      , "what the step wrote is in the worktree " <> wt.path <> "; `task status --id " <> ctx.workspace <> " --run " <> ctx.run
          <> "` says by which rule the proof was refused"
      , proofWays ctx { step: step.name, denied: true }
      ]
  proofRequest _step attempt =
    (requestOf flags r { name: "prove", title: "the proof of what the step that writes produced", kind: Check "prove" } attempt)
      { question = "the proof of what the step that writes produced (attempt " <> show attempt <> ")" }

  runStep t s n = runStepWith "" t s n

  -- A step the ENGINE asked again (`again`: the name its reservation keeps; "" for any other try): the try is
  -- told FIRST why it is asked again, and its reservation says who asked it (SPEC-886).
  runStepAgain t s again = do
    log
      ( "the step `" <> s.name <> "` is asked again BY THE ENGINE (attempt " <> show (s.attempts + 1) <> " of " <> show attemptCap
          <> "): `"
          <> s.request
          <> "` "
          <> againSaid again
          <> ". While a try remains, nobody types --retry"
      )
    runStepWith again t s (s.attempts + 1)

  runStepWith again t s n = case find (\x -> x.name == s.name) r.steps of
    Nothing -> stop 3 [ "adw-flow: the step `" <> s.name <> "` is not a step of the recipe `" <> r.name <> "`" ]
    Just step -> case step.kind of
      Model role _ -> do
        log (stepLine r s n <> ": a job of a model, role " <> roleName role)
        before <- beforeOf ctx r t
        -- A try that is not the first is told the try before (#519), and what the proof of that try printed (#562).
        tried <- triedBeforeOf wt s.name n t
        proof <- proofToldOf ctx fl s.name n t
        -- What the research before this step holds for it (#561, #563), and why the answer before was refused.
        told <- researchToldOf ctx r t step
        whyBefore <- researchRefusedOf ctx r step n t
        args <- jobArgs ctx s.name "" flags fl wt role ""
        -- Why the engine asks this try again (SPEC-886), and how long the try is.
        lead <- againLeadOf ctx s.name n again t
        let
          base =
            promptText { workspace: ctx.workspace, run: ctx.run, worktree: wt.path, branch: wt.branch } fl r step
              ("attempt " <> show n <> " of " <> show attemptCap)
              before
              <> told
              <> whyBefore

          prompt = lead <> base <> tried <> proof <> timeTold args.deadlineMs
        fileE <- writePrompt ctx s.name n prompt
        case fileE of
          Nothing -> stop 2 [ "adw-flow: no free name was found for the prompt of " <> s.name <> "." <> show n <> ": nothing was dispatched" ]
          Just file -> Job.job ctx ((requestOf flags r step n) { why = again }) args { prompt = file } false (afterStep step)
      Check name -> case find (\c -> c.name == name && length c.argv > 0) fl.checks of
        Nothing -> stop 2 [ "adw-flow: the check `" <> name <> "` has no command in the flow of this run" ]
        Just c -> do
          log (stepLine r s n <> ": a check, `" <> joinWith " " c.argv <> "`, in " <> wt.path)
          out <- dispatch (ctx { childCwd = wt.path }) ((requestOf flags r step n) { why = again }) false c.argv
          log (joinWith "\n" out.said)
          afterStep step
      Loop name -> runLoop ctx flags r fl wt name (afterStep step)
      DocsStep -> runDocs ctx flags r fl wt (afterStep step)

  afterStep step = orStopM (readLedger ctx) \t2 -> do
    keepAnswer ctx step t2
    _ <- mirror ctx flags
    drive ctx flags r fl wt false

-- What a step of a model tried again is told of the tries before (#519): how each ended, and what
-- they left in the worktree. Nothing for a first try. A try the task controls denied is said as
-- denied, and one that never settled as that: never as an exit code (SPEC-560, round 4).
triedBeforeOf :: Worktree -> String -> Int -> Task -> Effect String
triedBeforeOf wt name n t = case triesBefore name n t of
  [] -> pure ""
  tries -> do
      statusR <- gitIn wt.path [ "status", "--short" ]
      statR <- gitIn wt.path [ "diff", "--stat" ]
      let
        linesOf r =
          if r.code /= 0 then [ "(git ended with " <> show r.code <> ")" ]
          else filter (\x -> x /= "") (split (Pattern "\n") r.out)

        said a
          | a.state == "denied" = "`" <> a.request <> "` was DENIED by the task controls before this one: it never ran."
          -- How a try that did not end well ended is said by its class (SPEC-886): "exit code 124" alone told the next try nothing.
          | a.state == "settled" && a.exitCode /= 0 =
              "`" <> a.request <> "` was tried before this one and did not end well: " <> endSaid a.exitCode <> "."
          | a.state == "settled" = "`" <> a.request <> "` was tried before this one and ended with exit code " <> show a.exitCode <> "."
          | otherwise = "`" <> a.request <> "` was asked before this one and never settled."

        -- One try before: how it ended and what it left on one line. Several: one line by try,
        -- then what they left together.
        told = case uncons tries of
          Just { head: a, tail: [] } -> [ said a <> " What it left in this checkout (`git status --short`, then `git diff --stat`):" ]
          _ -> map said tries <> [ "What they left in this checkout (`git status --short`, then `git diff --stat`):" ]
      pure
        ( joinWith "\n"
            ( [ ""
              , ""
              , "## The try before"
              , ""
              ]
                <> told
                <> [ ""
                  , "```"
                  ]
                <> linesOf statusR
                <> linesOf statR
                <> [ "```" ]
            )
        )

-- The tries of a step before the one asked (n), in their order.
triesBefore :: String -> Int -> Task -> Array Attempt
triesBefore name n t = filter (\a -> Str.take (Str.length name + 1) a.request == name <> "." && a.attempt < n) t.attempts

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
      Model _ _ -> fi "estimate-ms" (fi "deadline-ms" 1200000 flags) flags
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
  , why: ""
    -- The deadline of its job is what it may run, and what it reserves where no estimate is given (SPEC-886):
    -- until 2026-12-25 a job given an hour reserved twenty minutes, and the record of the run read as if it had them.
    -- A check has no deadline: it says none.
  , deadlineMs: case step.kind of
      Model _ _ -> fi "deadline-ms" 1200000 flags
      _ -> 0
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

-- The arguments of a job of the model, with the limit of its tokens in flight (#555, #559): given with
-- --max-tokens, it is kept; else it is the limit of the STAGE of the job, measured from the committed
-- ledgers of the run (`flow limits`); else the job ends at what remains of the allowance of tokens of the
-- task, as before. The line of the launch says which of the three it is.
-- A COACH is measured by the reason it was asked (#738, 2026-12-21): `why` is `below-the-bar`,
-- `verify-failed` or `build-failed`; a coach that reads failed checks is not bounded by what the coaches
-- of a review below the bar used.
jobArgs :: Ctx -> String -> String -> Flags -> Flow -> Worktree -> Role -> String -> Effect Job.Args
jobArgs ctx stage why flags fl wt role prompt = do
  let
    ledgerDir = f "ledger-dir" (ctx.agents <> "/ledger") flags

    args = argsOf flags fl wt role prompt

    -- The job as a line names it: its stage, and for a coach the reason it was asked.
    job = stage <> (if why == "" then "" else " asked for " <> why)

    saidOf s =
      "the limit of tokens in flight of this job: " <> show (Lm.limitOf s.most) <> " (from the ledgers: " <> show s.jobs <> " job(s) of " <> job
        <> (if s.stopped > 0 then ", " <> show s.stopped <> " of them stopped at its limit (each counts for twice what it reported)" else "")
        <> ", the most "
        <> show s.most
        <> ")"
  if args.maxTokens < 0 then do
    log "this job is asked for no limit of tokens in flight and for no stream (--no-token-limit)"
    pure args
    else if f "max-tokens" "" flags /= "" then do
      log ("the limit of tokens in flight of this job: " <> show args.maxTokens <> " (--max-tokens, given)")
      pure args
      else do
        usesE <- Lm.usesOf ledgerDir
        case usesE of
          Left why' -> do
            log
              ( "the committed ledgers under " <> ledgerDir <> " cannot be read (" <> why' <> "): no limit of tokens in flight is measured for a job of `"
                  <> stage
                  <> "`"
                  <> (if why == "" then "" else " asked for " <> why)
                  <> "; it ends at what remains of the allowance of tokens of the task"
              )
            pure args
          Right { uses } -> case uncons (filter (\s -> s.stage == stage && s.why == Lm.whyOf stage why) (Lm.stagesOf uses)) of
            Nothing -> do
              log
                ( "no limit of tokens in flight is given or measured for a job of `" <> stage <> "`" <> (if why == "" then "" else " asked for " <> why)
                    <> ": it ends at what remains of the allowance of tokens of the task"
                )
              pure args
            Just { head: s } -> do
              log (saidOf s)
              pure (args { maxTokens = Lm.limitOf s.most })

-- What the runs of a recipe needed in the committed ledgers (#555): how many, and the one that used the most.
needsIn :: String -> String -> String -> Effect (Maybe { runs :: Int, tokens :: Int, minutes :: Maybe Number })
needsIn ledgerDir recipe agents = do
  usesE <- Lm.usesOf ledgerDir
  case usesE of
    Left _ -> pure Nothing
    Right { uses } -> do
      recipes <- Lm.recipesIn agents
      pure
        ( map
            (\m -> { runs: m.runs, tokens: m.need.tokens, minutes: m.need.minutes })
            (Lm.mostOf recipe (Lm.needsOf recipes uses))
        )

-- The step of a recipe that researches, when steps follow it: what it holds is for them (#561, #563).
researchStepOf :: Recipe -> Maybe Step
researchStepOf r = case uncons (filter (\x -> x.name == "research") r.steps) of
  Just { head: step }
    | positionOf r step.name < length r.steps -> Just step
  _ -> Nothing

-- The steps of a recipe between two of its steps.
stepsBetween :: Recipe -> Step -> Step -> Array Step
stepsBetween r first lastStep = drop (positionOf r first.name + 1) (take (positionOf r lastStep.name) r.steps)

-- Whether the research of an attempt was asked for its structured part: its prompt says so. A run
-- started before 2026-12-20 asked for none, and its answer is read as it was.
researchAskedAt :: Ctx -> Int -> Effect Boolean
researchAskedAt ctx attempt = do
  let
    dir = runDir ctx.agents ctx.workspace ctx.run <> "/flow"
  there <- pathExists dir
  if not there then pure false
    else do
      names <- listDir dir
      case uncons (filter (\n -> Str.startsWith (Pattern ("research." <> show attempt)) n && Str.endsWith (Pattern ".prompt.md") n) names) of
        Nothing -> pure false
        Just { head: name } -> do
          text <- readText (dir <> "/" <> name)
          pure (Str.contains (Pattern "End your final answer with ONE JSON object") text)

-- What the research of the run holds for the step after it (#561, #563): `Left` when its answer cannot be
-- read; `Nothing` when there is none to read (no research that steps follow, none that ended well, or
-- one that was not asked for the part and gave none); `Just (Left why)` when the part does not stand;
-- `Just (Right research)` when it does.
researchOf :: Ctx -> Recipe -> Task -> Effect (Either String (Maybe (Either String R.Research)))
researchOf ctx r t = case researchStepOf r of
  Nothing -> pure (Right Nothing)
  Just _ -> case latestOf t "research" of
    Nothing -> pure (Right Nothing)
    Just a
      | a.state /= "settled" || a.exitCode /= 0 -> pure (Right Nothing)
      | otherwise -> do
          asked <- researchAskedAt ctx a.attempt
          text <- answerAt ctx "research" a.attempt
          pure
            ( if text == "" then
                if asked then Right (Just (Left "the research left no answer")) else Right Nothing
              else if asked then Right (Just (either Left Right (R.parseResearch text)))
              else Right (either (const Nothing) (Just <<< Right) (R.parseResearch text))
            )

-- The structured part of the research of the run when it stands, for a reader (the status).
researchIn :: Ctx -> Recipe -> Task -> Effect (Maybe R.Research)
researchIn ctx r t = do
  foundE <- researchOf ctx r t
  pure
    ( case foundE of
        Right (Just (Right research)) -> Just research
        _ -> Nothing
    )

-- What the step that writes is told of the research before it (#561, #563), when it is the first that
-- writes after it: the facts to measure and the size of the piece. Nothing otherwise.
researchToldOf :: Ctx -> Recipe -> Task -> Step -> Effect String
researchToldOf ctx r t step = case researchStepOf r of
  Nothing -> pure ""
  Just research ->
    if not (isWriterStep step.kind) || any (\x -> isWriterStep x.kind) (stepsBetween r research step) then pure ""
    else do
      found <- researchIn ctx r t
      pure (fromMaybe "" (map R.researchText found))

-- What a research asked again is told of the try before (#561): why its answer was refused.
researchRefusedOf :: Ctx -> Recipe -> Step -> Int -> Task -> Effect String
researchRefusedOf ctx r step n _t = case researchStepOf r of
  Nothing -> pure ""
  Just research ->
    if research.name /= step.name || n <= 1 then pure ""
    else do
      asked <- researchAskedAt ctx (n - 1)
      if not asked then pure ""
        else do
          text <- answerAt ctx "research" (n - 1)
          pure
            ( case R.parseResearch text of
                Left why -> "\n## Why the answer before was refused\n\n" <> why <> "\n"
                Right _ -> ""
            )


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
-- The ways out of a BLOCKED STEP: ONE reading for the places that say them: the report of the block
-- (`blockedOf`), the refusal of a new run beside it and the status (`blocksOf`, both), which wrote
-- them apart and named different ways (SPEC-560, rounds 1, 2 and 5). `--retry` while a try is left: it
-- tries a failed step once more, or asks again a step the task controls denied (a request the ledger
-- merely denied is launched). `--fresh` always; a run out of tries names it itself. A documentation
-- that is over is not opened again by `--retry`: `--fresh` alone, and the reason.
stepWays :: Ctx -> Maybe Step -> StepState -> String
stepWays ctx step s =
  let
    ws = ctx.workspace

    run = ctx.run

    isDocs = case map (_.kind) step of
      Just DocsStep -> true
      _ -> false

    fresh = " To begin from nothing all the same, give --fresh: a new run beside a blocked one is refused without it."
  in
    case unit of
      _
        | isDocs ->
            "the documentation step is not opened again by `--retry`: another try is a new run (`flow start --id " <> ws <> " --fresh …`), and that is a decision"
        | s.state == "denied" && s.attempts < attemptCap ->
            "`task status --id " <> ws <> " --run " <> run <> "` says by which rule; what ends it is on record (an extension, an approval), then `flow resume --id " <> ws
              <> " --run "
              <> run
              <> " --retry` asks that step again (attempt "
              <> show (s.attempts + 1)
              <> " of "
              <> show attemptCap
              <> ")."
              <> fresh
        | s.state == "denied" ->
            "`task status --id " <> ws <> " --run " <> run <> "` says by which rule; what ends it is on record (an extension, an approval)." <> fresh
        | s.attempts < attemptCap ->
            "fix the cause, then `flow resume --id " <> ws <> " --run " <> run <> " --retry` tries the step once more (attempt "
              <> show (s.attempts + 1)
              <> " of "
              <> show attemptCap
              <> ")."
              <> fresh
        | otherwise ->
            "it was tried " <> show s.attempts <> " times in this run: another try is a new run (`flow start --id " <> ws <> " --fresh …`), and that is a decision"

blockedOf :: Ctx -> Recipe -> Worktree -> StepState -> L.Loop -> Effect Unit
blockedOf ctx r wt s l = case find (\x -> x.name == s.name) r.steps of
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
            -- One reading of the ways of a blocked step: the report of a documentation, the report
            -- of any other step and the refusal of a new run beside it (SPEC-560, round 4).
          , "The candidate that was verified is kept as it was. " <> capitalize (stepWays ctx (Just step) s)
          ]
      _ -> stop 3 [ "adw-flow: the documentation stands in the middle: `flow resume` goes on from its journal" ]
    -- The loop is over: what ended it is on record. A BLOCKED loop is opened again by `--retry`
    -- (under its cap), one round more; a loop that FAILED its final checks too, at one correction
    -- (#797); a VERIFIED one is over.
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
          , -- A BLOCKED loop is opened again IN PLACE (#519, #559); a FAILED one is not: the final
            -- checks do not run twice in one run.
            -- One reading of the ways of a blocked loop (SPEC-560, rounds 1 to 3): at its cap it is not opened again.
            if state /= "verified" && l.reopened >= L.reopenCap then
              (loopWays ctx l).capped
                <> (if state == "failed" then ". " <> (loopWays ctx l).rejudge else "")
                <> ". To begin from nothing: `flow start --id "
                <> ctx.workspace
                <> " --fresh …` (the research and the fix are made again). What the review and the coach said is kept with the run, under the attempts of `review` and `coach`."
            else if state == "blocked" then
              "To go on IN THIS RUN: " <> (loopWays ctx l).retry <> ". To begin from nothing: `flow start --id "
                <> ctx.workspace
                <> " --fresh …` (the research and the fix are made again). What the review and the coach said is kept with the run, under the attempts of `review` and `coach`."
            else if state == "failed" then
              -- One correction more after final checks that failed (#797): the report, the status and the refusal of a new run read one way.
              "To go on IN THIS RUN: " <> (loopWays ctx l).afterFinal <> ". To begin from nothing: `flow start --id "
                <> ctx.workspace
                <> " --fresh …` (the research and the fix are made again). What the review and the coach said is kept with the run, under the attempts of `review` and `coach`."
            else
              "The loop is not opened again: the final checks do not run twice in one run. Another try is a new run (`flow start --id "
                <> ctx.workspace
                <> " --fresh …`), and that is a decision."
          ]
      _ -> stop 3 [ "adw-flow: the loop stands in the middle of round " <> show l.round <> ": `flow resume` goes on from its journal" ]
    _ -> orStopM (readLedger ctx) \t -> do
      let
        refused = s.state == "denied"

        what =
          if refused then "was DENIED by the task controls"
          else "failed (exit code " <> show s.exitCode <> ")"

        -- A check prints what it printed in its log; a job keeps its own files, private.
        whereToLook =
          case step.kind of
            Check _ -> "what the check printed is in " <> ctx.dir <> "/receipts/" <> s.request <> ".log"
            Model _ _ -> "the private files of the job are under " <> attemptDir (stageDir ctx.agents ctx.workspace ctx.run s.name) s.attempts
            Loop _ -> ""
            DocsStep -> ""

        -- The ways out of this block: the same that the refusal of a new run beside it names.
        advice = stepWays ctx (Just step) s

        lastA = last (filter (\a -> Str.take (Str.length s.name + 1) a.request == s.name <> ".") t.attempts)
      -- Why the step blocks the run and the way out, in the FIRST line: one a person can act on (SPEC-886).
      cause <- blockCauseOf ctx r wt t s
      stop (if refused then 4 else 1)
        [ "the flow `" <> r.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is BLOCKED at step "
            <> show (positionOf r s.name) <> " of " <> show (length r.steps) <> ": `" <> s.name <> "` " <> what <> " ("
            <> s.request
            <> ", attempt "
            <> show s.attempts
            <> " of "
            <> show attemptCap
            <> ")"
            <> fromMaybe "" (map deadlineSaid lastA)
            <> ". "
            <> cause.detail
            <> " "
            <> capitalize cause.way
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
          args <- jobArgs ctx step.name "" flags fl wt role (promptFile ctx step.name n 1)
          Job.job ctx (requestOf flags r step n) args true
            (go r fl wt t tail)
        DocsStep -> do
          log "`docs`: the documentation of the change — the impact is read; the decision only"
          args <- jobArgs ctx "impact" "" flags fl wt Review (promptFile ctx "impact" 1 1)
          Job.job ctx (loopRequest flags fl "impact" "" "impact.1" "delegate" "the impact of the change on the documentation" Review) args true
            (go r fl wt t tail)
        Loop _ -> do
          log "`loop`: the bounded loop, on the check of its first round — the decision only"
          out <- dispatch (ctx { childCwd = wt.path }) (loopRequest flags fl "verify" "" "verify.1" "check" "the check of the round" Build) true []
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
        -- What the research of the run holds (#561, #563): a research that does not stand blocks the
        -- run, and the status names its rule and its way; a blocker outside the issue blocks nothing
        -- (the user, 2026-12-20, "Report only"): it is named below.
        researchM <- researchIn ctx kept.recipe t
        researchOfE <- researchOf ctx kept.recipe t
        -- What the engine asked again by itself in the loop of the run (its journal), and what the answer of
        -- the research held beside `research` (SPEC-886): read, nothing run.
        loopAskings <- loopAskingsSaid ctx t
        beside <- researchBesideOf ctx t
        pJudgedE <- standingOf ctx flags kept.recipe kept.flow kept.worktree t l dd false
        let
          -- A research that does not stand: the status names its rule and its way, as the report and
          -- the refusal do (SPEC-560, round 3). A blocker outside the issue blocks nothing (the user,
          -- 2026-12-20, "Report only"): it is named below.
          researchRule = case researchOfE of
            Right (Just (Left _)) -> Just "research-invalid"
            _ -> Nothing

          researchBlocked = isJust researchRule

          loopState = loopStateOf l

          -- Where the run stands, its checks judged by name as a graded run judges them (SPEC-886); a
          -- judgement that could not be read falls back to the plan as the ledger alone gives it.
          plain = plan kept.recipe t { loop: loopState, docs: docsState }

          p = either (const plain) identity pJudgedE

          -- The deadline of the jobs of the run (kept at its start, given here, or the default), and every
          -- asking again of the engine (SPEC-886).
          deadlineLines = [ "the deadline of the jobs of this run: " <> jobDeadlineSaid kept.flow flags ]

          againLines = [ againHeadSaid (againOfLedger t <> loopAskings) ]

          docsState = docsStateOf dd

          -- A proof that failed at every try of the step that writes (#562), or that the task controls
          -- denied: no round can open.
          proofBlocked = case proofStateOf kept.recipe kept.flow t l of
            Just pf -> pf.atCap || pf.denied
            Nothing -> false

          state
            | isJust t.held = "held"
            | proofBlocked || researchBlocked = "blocked"
            | otherwise = case p.current of
                Nothing -> "done"
                Just s
                  | s.state == "pending" || s.state == "open" -> "in-progress"
                  | otherwise -> "blocked"

          -- A research that does not stand: named by its rule, not by a step that is pending.
          current = case researchRule of
            Just rule -> " (" <> rule <> ")"
            Nothing -> case p.current of
              Nothing -> ""
              Just s -> " (at step " <> show (positionOf kept.recipe s.name) <> " of " <> show (length kept.recipe.steps) <> ": `" <> s.name <> "` " <> s.state <> ")"

          said = case state of
            "done" -> "DONE"
            "blocked" -> "BLOCKED"
            "held" -> "HELD"
            _ -> "IN PROGRESS"

          -- A graded run says where its loop stands: the next action, or the rule that ended it.
          -- The blocks of the run, read in ONE place with the refusal of a new run (`blocksOf`); under the
          -- line of each block in the status: its way (SPEC-560, round 5). The research says its way in its lines.
          blocks = blocksOf ctx kept t l dd researchOfE

          wayOf kind = case find (\b -> b.block == kind) blocks of
            Just b -> [ "  its way: " <> b.way ]
            Nothing -> []

          -- The line of a step, and under the line of the CURRENT step its way when a step is what blocks.
          stepLines s = [ statusLine kept.recipe t (positionOf kept.recipe s.name) s ] <> (case p.current of
            Just c | c.name == s.name -> wayOf "step"
            _ -> [])

          -- A proof that failed (#562): the loop is not opened until a try of the step that writes is proven.
          -- Under the line of a proof that blocks the run: its way.
          proofLines = case kept.flow.graded, proofStateOf kept.recipe kept.flow t l of
            false, _ -> []
            _, Nothing -> []
            _, Just pf ->
              [ "the proof of `" <> pf.step <> "`: "
                  <> ( if pf.denied then
                        "DENIED (" <> pf.request <> ") — the task controls refused it: no round opens until the proof is asked again and runs; the run is blocked before its loop"
                      else
                        "FAILED (" <> pf.request <> ", exit code " <> show (fromMaybe 0 pf.exitCode) <> ")"
                          <> (if pf.atCap then " — the step has no try left: the run is blocked before its loop (fix-unproven)" else " — the step is tried again, told what the proof printed; the loop is not opened until a try is proven")
                    )
              ]
                <> (if pf.atCap || pf.denied then wayOf "proof" else [])
          loopLines = case kept.flow.graded, loopState of
            false, _ -> []
            _, "" -> [ "the loop: not begun" ]
            _, _ ->
              [ "the loop: " <> loopSaid l ]
                <> loopAgainSaid t l
                <> [ "rounds reviewed: " <> show (length l.scores) <> "; scores: " <> scoresText l
                      <> "; the candidate last pinned: " <> Str.take 12 l.candidate
                  ]
                <> ( case l.coach of
                      Nothing -> []
                      Just c -> [ "the coach was asked in round " <> show c.round <> " for " <> reasonSaid c.why ]
                  )
                <> (if l.reopened > 0 then [ "opened again in this run: " <> show l.reopened <> " of " <> show L.reopenCap <> " time(s)" ] else [])
                <> wayOf "loop"

          -- What the research of the run holds (#561, #563), when it ended well.
          researchLines =
            ( case researchBlockOf ctx kept.recipe t researchOfE of
                Just b -> [ b.way ]
                Nothing -> []
            )
              <> ( case researchM of
            Nothing -> []
            Just rs ->
              [ "the research: " <> show (length (R.toMeasure rs)) <> " fact(s) not measured (the step that writes is told them, with how); sized at "
                  <> show rs.size.files
                  <> " file(s) and "
                  <> show rs.size.lines
                  <> " line(s), in "
                  <> show (length rs.size.pieces)
                  <> " piece(s) named"
                  <> ( case uncons rs.size.pieces of
                        -- every piece with its number; the ones after the first are out of this run
                        Just { head: piece, tail: others }
                          | length others == 0 -> ": this run does piece 1 of 1, `" <> piece.name <> "`"
                          | otherwise ->
                              ": this run does piece 1 of " <> show (length rs.size.pieces) <> ", `" <> piece.name <> "`; out of this run: "
                                <> joinWith ", " (map (\x -> "`" <> x.name <> "`") others)
                        Nothing -> ""
                    )
                  <> "; "
                  <> show (length rs.blockers)
                  <> " blocker(s) outside the issue"
                  -- each one named: what, and where (filing it is by hand)
                  <> ( case uncons rs.blockers of
                        Nothing -> ""
                        Just _ -> ": " <> joinWith "; " (map (\x -> x.what <> " (" <> x.at <> ")") rs.blockers)
                    )
              ]
            )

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
        if on "--json" flags then
          log
            (jsonWithAgain
              (jsonOf ctx kept state t p l dd live.json researchM researchOfE)
              (againOfLedger t <> loopAskings)
              (jobDeadlineSaid kept.flow flags))
          else            log
              ( joinWith "\n"
                  ( [ "the flow `" <> kept.recipe.name <> "` in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> ": " <> said <> current
                    , "the recipe ends at: "
              <> (if kept.flow.graded then "GRADED (the loop below); not landed" else kept.recipe.said)
                    , "base " <> Str.take 12 kept.flow.base <> "; the worktree " <> kept.worktree.path <> " (branch " <> kept.worktree.branch
                        <> "), as it was recorded: this command does not read it"
                    ]
                      <> concatMap stepLines p.steps
                      <> budgetLines t
                      <> deadlineLines
                      <> againLines
                      <> baselineLines
                      <> live.lines
                      <> proofLines
                      <> researchLines
                      <> ( case beside of
                            Nothing -> []
                            Just parts ->
                              [ "the answer of the research holds " <> joinWith " and " (map (\x -> "`" <> x <> "`") parts)
                                  <> " beside `research`, not inside it: read there (the record: " <> researchBesideFile ctx 0
                                  <> "<attempt>.beside.txt)"
                              ]
                        )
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
      -- The deadline its job had and how it ended, in the words of its class (SPEC-886); an asking again of the engine says so.
      <> deadlineSaid a
      <> (if a.state == "settled" && a.exitCode /= 0 then " (" <> endSaid a.exitCode <> ")" else "")
      <> (if isAgain a then " (asked again by the engine: " <> againSaid a.why <> ")" else "")
      <> (case step.kind of
          Model _ _ -> "  its result: " <> (if a.state /= "settled" then "not yet" else if a.used == "" then "outcome not recorded" else a.used)
          Check _ -> ""
          Loop _ -> ""
          DocsStep -> "")
  _, _ -> show i <> ". " <> s.name <> "  " <> s.state

-- The exit code of an attempt, as far as it is known. Of an attempt that is not settled nothing is
-- known: its job runs, or waits for its turn. It is said so: the line read `exit 0` for a build still
-- running, as if it had ended well (RFC-056, 2026-12-14).
-- An attempt the task controls denied is said as denied: it never ran (SPEC-560, round 4).
exitOf :: Attempt -> String
exitOf a
  | a.state == "settled" = "exit " <> show a.exitCode
  | a.state == "denied" = "denied: it never ran"
  | otherwise = "exit pending"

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
jsonOf :: Ctx -> Kept -> String -> Task -> { steps :: Array StepState, current :: Maybe StepState } -> L.Loop -> D.Docs -> Json -> Maybe R.Research -> Either String (Maybe (Either String R.Research)) -> String
jsonOf ctx kept state t p l dd live researchM found = stringify (enc fields)
  where
  -- What the research holds: a part that does not stand, by its reason.
  researchJson = case found of
    Right (Just (Left why)) -> enc [ { k: "invalid", v: jStr why } ]
    _ ->
      fromMaybe
        jNull
        ( map
            ( \rs ->
                enc
                  [ { k: "factsToMeasure", v: jInt (length (R.toMeasure rs)) }
                  , { k: "files", v: jInt rs.size.files }
                  , { k: "lines", v: jInt rs.size.lines }
                  , { k: "pieces", v: jArr (map (\piece -> jStr piece.name) rs.size.pieces) }
                  , { k: "blockers", v: jInt (length rs.blockers) }
                  ]
            )
            researchM
        )

  fields =
    [ { k: "v", v: jInt 1 }
    , { k: "workspace", v: jStr ctx.workspace }
    , { k: "run", v: jStr ctx.run }
    , { k: "recipe", v: jStr kept.recipe.name }
    , { k: "state", v: jStr state }
    , { k: "current", v: fromMaybe jNull (map (\s -> jStr s.name) p.current) }
      -- The block of the run (the first of them, as the refusal names it), its rule and its way
      -- (SPEC-560, round 5): null when nothing blocks it.
    , { k: "rule", v: fromMaybe jNull (map (\b -> jStr b.rule) (head (blocksOf ctx kept t l dd found))) }
    , { k: "way", v: fromMaybe jNull (map (\b -> jStr b.way) (head (blocksOf ctx kept t l dd found))) }
    , { k: "base", v: jStr kept.flow.base }
    , { k: "worktree", v: enc [ { k: "path", v: jStr kept.worktree.path }, { k: "branch", v: jStr kept.worktree.branch }, { k: "source", v: jStr kept.worktree.source } ] }
    , { k: "loop", v: loopJson }
    , { k: "docs", v: docsJson }
    , { k: "live", v: live }
    , { k: "proof", v: fromMaybe jNull (map (\pf -> enc [ { k: "step", v: jStr pf.step }, { k: "request", v: jStr pf.request }, { k: "exitCode", v: fromMaybe jNull (map jInt pf.exitCode) }, { k: "denied", v: jBool pf.denied }, { k: "atCap", v: jBool pf.atCap } ]) (proofStateOf kept.recipe kept.flow t l)) }
    , { k: "research", v: researchJson }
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
        , { k: "reopened", v: jInt l.reopened }
        -- What is asked again in the phase (#739): how many times, at what limit, and the id of the next asking.
        , { k: "again", v: jInt l.again }
        , { k: "limit", v: jInt l.limit }
        , { k: "request", v: jStr (L.requestId l) }
        , { k: "coach", v: fromMaybe jNull (map (\c -> enc [ { k: "round", v: jInt c.round }, { k: "why", v: jStr c.why } ]) l.coach) }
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
        args <- jobArgs ctx stage "" flags fl wt role file
        Job.job ctx (loopRequest flags fl stage "" (stage <> ".1") "delegate" title role) args false (pass d)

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
            -- Verified by its final checks, or by the re-judgement of them (`rejudged`: the same candidate).
            | l.seqOf >= 0, L.Over "verified" _ <- l.phase -> Just l.candidate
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
      out <- dispatch (ctx { childCwd = wt.path }) (loopRequest flags fl "docs" "" "docs.1" "check" "the validation of the documentation" Build) false argv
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

-- What a check printed, for a prompt (#556): the whole of it while it is short, and beyond that a
-- window of it — its head, the lines before and after each line that names a failing test or
-- carries `error`, and its end — under a line that says how many lines were left out and where the
-- whole of it is (ADW.Flow.Printed). Until 2026-12-20 the last 60 lines alone were carried: a
-- typecheck that fails at its first file was told by its summary.
printedOf :: String -> Effect String
printedOf file = do
  there <- pathExists file
  text <- if there then readText file else pure ""
  let
    ls = filter (\x -> x /= "") (split (Pattern "\n") text)

    w = P.windowOf ls (\l -> B.failuresOf l /= [] || Str.contains (Pattern "error") (Str.toLower l))

    -- A window that leaves lines out is followed by every failing test it names, apart (#560).
    apart = P.apartOf w (B.failuresOf text)
  pure
    if length ls == 0 then "(the check left no output)"
    else joinWith "\n" ([ P.headerOf w file, "", "```" ] <> w.lines <> [ "```" ] <> apart)

-- The round a request of the loop names: the second of its parts. `coach.4` is the first asking of the coach of
-- round 4, and `coach.4.2` an asking again of it (#739): both name round 4.
roundPart :: String -> String
roundPart request = case drop 1 (split (Pattern ".") request) of
  parts -> fromMaybe "" (head parts)

-- The asking again a request names, when it does: the third of its parts (`coach.4.2` is the second asking of the coach of round 4).
-- The question of a request must be one the task controls did not assign already: an asking again says that it is one.
askedAgainPart :: String -> String
askedAgainPart request = case drop 2 (split (Pattern ".") request) of
  [] -> ""
  parts -> ", asked again " <> fromMaybe "" (last parts)

-- The request of a phase of the loop, as the ledger of the run knows it. Its question
-- names the round, so no two rounds ask the same thing. A coach carries the reason it
-- was asked (#738).
loopRequest :: Flags -> Flow -> String -> String -> String -> String -> String -> Role -> Request
loopRequest flags fl stage why request kind title role =
  { id: request
  , kind
  , question: title <> " (round " <> roundPart request <> ")" <> askedAgainPart request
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
      if kind == "delegate" then fi "estimate-ms" (fi "deadline-ms" 1200000 flags) flags
      else if stage == "final" then fi "final-estimate-ms" 1800000 flags
      else 600000
  , estimateTokens: if kind == "delegate" then fi "estimate-tokens" 100000 flags else 1
  , role: if kind == "delegate" then roleName role else "check"
  , provider: ""
  , model: ""
  , note: ""
  , why
  , deadlineMs: if kind == "delegate" then fi "deadline-ms" 1200000 flags else 0
  , stage
  , attempt: 0
  , findings: ""
  , remaining: ""
  , proposal: ""
  }

-- The command the operator gave for a check.
commandOf :: Flow -> String -> Array String
commandOf fl name = fromMaybe [] (map (_.argv) (find (\c -> c.name == name) fl.checks))

-- -- -- a failure that the baseline of main has not, run ALONE in the worktree of the run
--
-- (The word of the user of 2026-12-22 on question 11, "Fix the engine first".) Two final checks of one run on
-- 2026-12-21 ended on rows that fail only in a whole run under load: three names that the baseline of the run held
-- not, each green alone. The rule of scripts/main-baseline.ts alone: a name that is new is run alone once before it is
-- called new. The engine knows no runner: the OPERATOR gives the command of a row alone (`--check-alone`), with
-- `{file}`, `{name}` and `{pattern}` in it, and a run alone is a check of the ledger under `alone.<check>.<12 hex>`
-- — the id of WHAT THE RUN IS (#881: `runAlone`, `aloneAll`): a receipt, no tokens, no lock of the machine.
-- What a run alone says is read from its receipt (ADW.Flow.Baseline):
-- red on the line of the row; green when it ended well and names no failing test; anything else is NOT MADE, and
-- the name stays one that main has not.

-- What one run alone of one name said.
type AloneRun =
  { name :: String
  , file :: String -- "" when the log of the check names none for the name
  , request :: String -- the id of the request of the ledger; "" when none was asked
  , exitCode :: Int -- of the command; 0 when none was asked
  , ran :: Int -- the rows the run says it ran
  , outcome :: String -- green | red | not-made
  , why :: String
  }

-- The record of the runs alone of a check (`<run>/alone-<check>.json`): written once, when every name has its answer.
aloneRecordFile :: Ctx -> String -> String
aloneRecordFile ctx request = runDir ctx.agents ctx.workspace ctx.run <> "/alone-" <> request <> ".json"

-- The command of a row alone kept with a run that was started without one (`flow resume --check-alone …`).
aloneFile :: Ctx -> String
aloneFile ctx = runDir ctx.agents ctx.workspace ctx.run <> "/alone.json"

-- The command of a row alone, as the run knows it: the one its flow was started with; else the one a resume gave,
-- kept with the run the first time it is read (a later resume needs it no more, as a run keeps its baseline); else
-- none (`[]`). A command that names no `{pattern}` is refused, as a start refuses it.
aloneCommandOf :: Ctx -> Flags -> Flow -> Effect (Either String (Array String))
aloneCommandOf ctx flags fl = case filter (\c -> c.name == "alone" && length c.argv > 0) fl.checks of
  [ c ] ->
    pure
      if given /= [] && given /= c.argv then
        Left ("the run " <> ctx.run <> " was started with a command for a row alone (`--check-alone`, in the record of its flow): `--check-alone` is not given again at a resume of that run")
      else
        Right c.argv
  _ -> do
    keptM <- readIfThere (aloneFile ctx)
    case keptM of
      Just text -> pure (keptCommand text)
      Nothing
        | given == [] -> pure (Right [])
        | not (any (\w -> Str.contains (Pattern "{pattern}") w) given) -> pure (Left aloneRefused)
        | otherwise -> do
            made <- writePrivateExclusive (aloneFile ctx) (stringify (enc [ { k: "v", v: jInt 1 }, { k: "argv", v: jArr (map jStr given) } ]))
            pure
              ( if made then Right given
                else Left ("the command of a row alone could not be kept with the run (" <> aloneFile ctx <> " is there already, and could not be read)")
              )
  where
  given = wordsOf (f "check-alone" "" flags)

  keptCommand text = do
    o <- Json.parse text >>= decObj "the command of a row alone kept with the run"
    decArrStr "argv" o

-- A word of the command of a row alone, with the file of the row, its name and its pattern where `{file}`, `{name}`
-- and `{pattern}` stand.
aloneWord :: String -> String -> String -> String -> String
aloneWord file name pattern word =
  StrR.replaceAll (Pattern "{file}") (Replacement file)
    (StrR.replaceAll (Pattern "{name}") (Replacement name) (StrR.replaceAll (Pattern "{pattern}") (Replacement pattern) word))

-- ONE try of one name: the command of the operator in the worktree of the run, a check of the ledger under
-- `alone.<check>.<twelve signs>` — the id of WHAT THE RUN IS (#881, 2026-12-24: `ADW.Flow.Baseline.aloneText`:
-- the row, its pattern, the command as it is run and the tree it runs on). A request that settled (now, or
-- before: a resume finds it) is read from its receipt, never from the exit of the dispatch: it is the same run.
-- Before this the id was a NUMBER in a pass, from 1 at each pass; a second pass with another list read the
-- receipts of the first as the answers of other rows (the pilot run 698e9b04: `alone.final.3.1` on disk is the
-- run of `#201`, and the record of that check says it is `#470`, not made). One that did not settle ends the
-- command as a check of the loop does: the loop stands where it stood, and `flow resume` goes on.
runAlone :: Ctx -> Flags -> Flow -> Worktree -> String -> String -> { name :: String, file :: String, pattern :: String } -> Array String -> Effect (Either String AloneRun)
runAlone ctx flags fl wt check candidate row command = do
  let
    argv = map (aloneWord row.file row.name row.pattern) command

  hashed <- hashText (B.aloneText { name: row.name, file: row.file, pattern: row.pattern, words: argv, candidate })
  case B.aloneIdOf check hashed.out of
    Nothing -> do
      log ("the row `" <> Str.take 100 row.name <> "` is NOT run alone: Git gave no id of what the run is (" <> Str.take 120 hashed.out <> "): nothing is launched")
      pure (Right { name: row.name, file: row.file, request: "", exitCode: 0, ran: 0, outcome: "not-made", why: "Git gave no id of the run: nothing was launched" })
    Just request -> do
      let
        ask =
          (loopRequest flags fl "alone" "" request "check" "the row alone" Build)
            { question = "the row `" <> Str.take 80 row.name <> "` alone, for `" <> check <> "` (the pattern `" <> Str.take 60 row.pattern <> "`)" }
      log ("a failure that main has not is run alone: `" <> Str.take 100 row.name <> "` (the pattern `" <> Str.take 80 row.pattern <> "`), `" <> joinWith " " argv <> "`")
      out <- dispatch (ctx { childCwd = wt.path }) ask false argv
      if out.kind == "settled" || out.kind == "settled-before" then do
        codeM <- readIfThere (ctx.dir <> "/receipts/" <> request <> ".json")
        printedM <- readIfThere (ctx.dir <> "/receipts/" <> request <> ".log")
        let
          code = case codeM of
            Nothing -> 0
            Just text -> either (const 0) identity (Json.parse text >>= decObj "the receipt" >>= decInt "exitCode")

          printed = fromMaybe "" printedM

          ran = fromMaybe 0 (B.ranOf printed)

          red = elem row.name (B.failuresOf printed)

          outcome
            | red = "red"
            | ran > 1 = "not-made"
            | ran == 0 = "not-made"
            | code == 0 = "green"
            | otherwise = "not-made"

          why
            | red = "red alone: the line of the row"
            | ran > 1 = "the pattern names " <> show ran <> " rows: not one"
            | ran == 0 = "the pattern named no row"
            | code == 0 = "green alone: the run ended well and names no failing test"
            | otherwise = "the run ended with exit code " <> show code <> " and no line of the row"
        log ("`" <> request <> "`: " <> outcome <> " (exit code " <> show code <> ", " <> show ran <> " row(s) ran): " <> why)
        pure
          ( Right
              { name: row.name
              , file: row.file
              , request
              , exitCode: code
              , ran
              , outcome
              , why
              }
          )
      else do
        _ <- mirror ctx flags
        stop
          (if out.code == 0 then 3 else out.code)
          [ (if out.kind == "held" then "the loop in run " <> ctx.run <> " of the workspace " <> ctx.workspace <> " is HELD: the request `" else "the loop stops here: the request `")
              <> request
              <> "` was not launched ("
              <> out.kind
              <> ")."
          , "what ends it is on record (an extension, an approval); then `flow resume --id " <> ctx.workspace <> " --run " <> ctx.run
              <> "` goes on from the journal of the loop."
          ]
        pure (Left "the command was stopped")

-- EVERY name given, run alone for a check that settled and failed: the patterns of a name in order until one names
-- rows (`ADW.Flow.Baseline.patternsFor`); a name whose log names no file is not made. Each run is named by what
-- it is (#881: `runAlone`), on the tree CANDIDATE, the one the check ran on. When every name has its answer
-- the record of the check is written (`aloneRecordFile`): one that is there already stands.
--
-- A PASS, and what closes it (#881). A receipt of a run alone answers in the pass that made it and in no other:
-- a pass ends when the record of the check is written; it is CUT when a hold of the task ends the command —
-- and between a hold and the resume that follows it the operator acts on the run (an extension, the baseline
-- completed by hand, a file of the worktree rebuilt). So the number of holds the ledger of the task holds
-- (`t.holds`) names the pass: it is read when the pass opens, and every id of the pass carries it. A resume
-- with no hold between (a stop, a kill) reads the same number: the pass goes on and its receipts stand. After
-- a hold the number is another: the pass that follows is another pass, and none of the receipts of the pass
-- before is read as the answer of a row. In the pilot run 698e9b04 the pass before the hold left 22 receipts
-- under `alone.final.3.*`; the pass after it read them as it went.
aloneAll :: Ctx -> Flags -> Flow -> Worktree -> String -> String -> Array { name :: String, file :: String } -> Array String -> Effect (Either String (Array AloneRun))
aloneAll ctx flags fl wt check candidate targets command = do
  tE <- readLedger ctx
  let
    -- A ledger that cannot be read numbers no pass: the runs are made, and none of a pass before is trusted.
    holds = either (const 0) (_.holds) tE
  go holds [] targets
  where
  go holds runs rest = case uncons rest of
    Nothing -> keep (Right runs)
    Just { head: t, tail: more }
      | t.file == "" -> go holds (runs <> [ notMade t "the log of the check names no file for it" ]) more -- no request, no id
      | otherwise -> try holds runs t more (B.patternsFor t.name)

  -- The patterns of one name in order. The one that named no row is followed by the next, where there is one;
  -- anything else is the answer of the name.
  try holds runs' t' more' ps = case uncons ps of
    Nothing -> go holds runs' more' -- `patternsFor` always gives one
    Just { head: p, tail: left } -> do
      rE <- runAlone ctx flags fl wt check (show holds <> "\n" <> candidate) { name: t'.name, file: t'.file, pattern: p } command
      case rE of
        Left why -> pure (Left why)
        Right r
          | r.outcome == "not-made" && r.ran == 0, Just _ <- uncons left -> try holds (runs' <> [ r ]) t' more' left
          | otherwise -> go holds (runs' <> [ r ]) more'

  notMade t why ={ name: t.name, file: "", request: "", exitCode: 0, ran: 0, outcome: "not-made", why }

  keep (Left why) = pure (Left why)
  keep (Right runs) = do
    there <- pathExists (aloneRecordFile ctx check)
    if there then pure (Right runs)
    else do
      let
        ofOutcome o = map (_.name) (filter (\a -> a.outcome == o) (answersOf runs))
      _ <- writePrivateExclusive (aloneRecordFile ctx check) (stringify (enc [
          { k: "v", v: jInt 1 }
        , { k: "request", v: jStr check }
        , { k: "command", v: jArr (map jStr command) }
        , { k: "chance", v: jArr (map jStr (ofOutcome "green")) }
        , { k: "red", v: jArr (map jStr (ofOutcome "red")) }
        , { k: "notMade", v: jArr (map jStr (ofOutcome "not-made")) }
        , { k: "runs", v: jArr (map runJson runs) }
        ]))
      pure (Right runs)

  runJson r =
    enc
      [ { k: "name", v: jStr r.name }
      , { k: "file", v: jStr r.file }
      , { k: "request", v: jStr r.request }
      , { k: "exitCode", v: jInt r.exitCode }
      , { k: "ran", v: jInt r.ran }
      , { k: "outcome", v: jStr r.outcome }
      , { k: "why", v: jStr r.why }
      ]

-- The names to run alone, each with the file the log of their check names for it (`ADW.Flow.Baseline.fileOf`).
targetsOf :: String -> Array String -> Array { name :: String, file :: String }
targetsOf printed names = map (\name -> { name, file: B.fileOf printed name }) names

-- The answer of each NAME among the runs alone made for a check: its last run, the one that settled it (the pattern
-- that named its rows comes after the ones that named none: those are tries, not answers). By name.
answersOf :: Array AloneRun -> Array { name :: String, outcome :: String }
answersOf runs =
  map
    ( \name ->
        { name
        , outcome: fromMaybe "not-made" (last (map (_.outcome) (filter (\r -> r.name == name) runs)))
        }
    )
    (nub (sort (map (_.name) runs)))

-- The failures of a check that settled, against the baseline of main: what it named, what the baseline has not, and
-- — among those — the rows of CHANCE, green alone (`aloneRecordFile`). Without a baseline nothing is allowed and
-- nothing is new by name: a failed check fails, as before.
freshOf :: Ctx -> String -> Effect { named :: Array String, new :: Array String, chance :: Array String, withBaseline :: Boolean }
freshOf ctx request = do
  baseM <- readIfThere (baselineFile ctx)
  printedM <- readIfThere (ctx.dir <> "/receipts/" <> request <> ".log")
  chanceM <- chanceOf ctx request
  let
    named = B.failuresOf (fromMaybe "" printedM)

    withBaseline = maybe false (\text -> not (B.isNoneGiven text)) baseM

    baseNew = if withBaseline then B.fresh named (B.namesOf (fromMaybe "" baseM)) else []

    chance = filter (\name -> elem name baseNew) (fromMaybe [] chanceM)
  pure
    { named
    , new: filter (\name -> not (elem name chance)) baseNew
    , chance
    , withBaseline
    }

-- The names green alone for a check, from the record of its runs alone; Nothing where no record is there (none was
-- run alone, or a record that cannot be read: then nothing is allowed by it).
chanceOf :: Ctx -> String -> Effect (Maybe (Array String))
chanceOf ctx request = do
  textM <- readIfThere (aloneRecordFile ctx request)
  pure
    ( textM >>= \text ->
        either (const Nothing) Just (Json.parse text >>= decObj "the record of the runs alone" >>= decArrStr "chance")
    )

-- What `--check-alone` says when its command names no pattern.
aloneRefused :: String
aloneRefused = "--check-alone is a command with {pattern} in it, the pattern that names the row: `--check-alone \"bun … {file} -t {pattern}\"`"

reviewInstruction :: String
reviewInstruction = "Review the changes of this run against the criteria this candidate is held to. Read `git status` and `git diff HEAD~1` of the checkout you are given (its parent is the commit the run started from; the diff of the round is also given, as a file), and what each changed behaviour depends on. Do not change anything. Report only what you verified: a finding whose evidence does not hold is worse than no finding."

coachInstruction :: String
coachInstruction = "You are the coach of a correction. For every finding of the review, name the defect class, every location of that class in this checkout, and the smallest correction that covers the whole class. Do not change anything."

-- The instruction of the coach by the reason it is asked. Of a check or a build that FAILED twice
-- in a row (#560) there is no verdict of a review to read: the failures are the findings, and the
-- coach reads what each try printed.
coachInstructionOf :: String -> String
coachInstructionOf why
  | why == "below-the-bar" = coachInstruction
  | otherwise =
      "You are the coach of a correction. The "
        <> (if why == "verify-failed" then "check" else "build")
        <> " of the operator failed twice in a row, and a correction told by what it printed did not make it pass. Read what each try printed. For every failing test named below, name the defect class, every location of that class in this checkout, and the smallest correction that covers the whole class. When the cause is outside this checkout (a tool, a dependency, a test that is wrong itself, a file that is built elsewhere), say so as the class and name what the operator has to do. Do not change anything."

-- The most failing tests the engine makes findings of (#560): a plan has to cover every finding.
namedLimit :: Int
namedLimit = 20

-- What a coach was asked for, for a reader.
reasonSaid :: String -> String
reasonSaid why = case why of
  "verify-failed" -> "a check that failed (verify-failed)"
  "build-failed" -> "a build that failed (build-failed)"
  "below-the-bar" -> "a review below the bar (below-the-bar)"
  _ -> why
correctInstruction :: String
correctInstruction = "Correct the checkout as you are told below: the smallest change that covers what the review found, or that makes the check pass. Add or change the tests it needs, and run them if your tools let you."
afterFinalInstruction :: String
afterFinalInstruction = "The candidate was accepted by its review and FAILED the final checks on the failures named first, above. Correct the checkout: the smallest change that makes each of them pass and covers its class. Change nothing else of what the review accepted. Add or change the tests it needs, and run them if your tools let you."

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

-- The same prompt, with a LEAD before everything (#797): what a correction after final checks that failed is told
-- FIRST stands before the step itself — the failures that main has not, by name. An empty lead adds nothing.
loopPromptWith :: Ctx -> Recipe -> Flow -> Worktree -> L.Loop -> String -> Role -> String -> String -> String -> Effect (Either String String)
loopPromptWith ctx r fl wt l stage role instruction lead more = do
  promptE <- loopPrompt ctx r fl wt l stage role instruction more
  pure
    ( (\prompt -> if lead == "" then prompt else lead <> "\n\n" <> prompt) <$> promptE
    )

-- What the checks of a round RAN, told to the review, the coach and the correction (2026-12-18; the question 3
-- of the tab work-adw-056, built on its recommended option). No step of a model has a shell: a review that is
-- not told judges "nothing was run". The review of the second run of #481 scored 5 and marked its three criteria
-- not met, while the check of its round had just run the tests and the typechecks (233 pass, 0 fail; both
-- typechecks exit 0). Each check of the round is given as it ended: its command, its exit code, what the loop
-- made of it (a failure allowed by name says so), and what it printed: the whole of it, or a window
-- of it when it is long (#556, `printedOf`). Nothing is summed and
-- nothing is judged here: the receipt is given as it is.
checksOfRound :: Ctx -> Flow -> Int -> Effect String
checksOfRound ctx fl round =
  -- The build of the operator (when one was given) and the check of the round; a check that left no receipt
  -- is not spoken of.
  checksOf ctx fl "this round"
    [ { stage: "build", request: "build." <> show round }
    , { stage: "verify", request: "verify." <> show round }
    ]

-- The same, for any checks of the loop that ran (`checksOfRound`; and the final checks of the round before a
-- correction that follows them: #797). `said` names them in the heading: `this round`, or `round 3`.
checksOf :: Ctx -> Flow -> String -> Array { stage :: String, request :: String } -> Effect String
checksOf ctx fl said checks = do
  parts <- mapMaybe identity <$> traverse one checks
  pure
    if length parts == 0 then ""
    else
      joinWith "\n"
        [ "## The checks of " <> said <> ", as they ended"
        , ""
        , "Commands of the OPERATOR, run in this checkout before you were asked. Their exit code and what they printed are facts of "
            <> said
            <> ": a criterion that asks whether a test or a typecheck passes is read in them. What they did not run is still to be said."
        , ""
        , joinWith "\n\n" parts
        , ""
        ]
  where
  one check = case commandOf fl check.stage of
    [] -> pure Nothing
    argv -> do
      let
        request = check.request

        base = ctx.dir <> "/receipts/" <> request
      codeM <- readIfThere (base <> ".json")
      journalM <- readIfThere (runDir ctx.agents ctx.workspace ctx.run <> "/loop.jsonl")
      printed <- printedOf (base <> ".log")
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
                <> "\n\n"
                <> printed
            )
        )

-- The last ASKING of a request the ledger knows (#739): the first, or the last of those after it. The askings
-- of a request are numbered without a gap, each following the one its limit of tokens ended.
latestAsk :: Task -> String -> Maybe Attempt
latestAsk t base = go 0 Nothing
  where
  go n found = case findAttempt t (L.askId base n) of
    Just a -> go (n + 1) (Just a)
    Nothing -> found

-- What is asked again in the phase the loop stands in (#739; SPEC-886): the job of the phase asked again, and
-- the asking that follows it. HOW the asking before ended is read from the ledger (its exit code: the limit
-- of tokens in flight ended it, or the engine asked it again). Nothing while no job of the phase was asked again.
loopAgainSaid :: Task -> L.Loop -> Array String
loopAgainSaid t l
  | l.again <= 0 = []
  -- The limit of tokens in flight ended the asking before (#739): said as it always was.
  | loopAtLimit t l =
      [ "`" <> L.baseId l <> "` was ended by its limit of tokens in flight and is asked again (" <> show l.again <> " time" <> (if l.again == 1 then "" else "s")
          <> " so far): the next asking is `"
          <> L.requestId l
          <> "`, bounded at "
          <> show l.limit
          <> " tokens"
      ]
  -- The engine asked it again because its try did not stand (SPEC-886).
  | otherwise =
      [ "`" <> L.baseId l <> "` is asked again (" <> show l.again <> " time" <> (if l.again == 1 then "" else "s")
          <> " so far): the last asking ended as " <> loopLastEnded t l
          <> "; the next asking is `"
          <> L.requestId l
          <> "`"
          <> (if l.limit > 0 then ", bounded at " <> show l.limit <> " tokens" else "")
      ]

-- Whether the limit of tokens in flight ended the last asking of the phase's job (#739).
loopAtLimit :: Task -> L.Loop -> Boolean
loopAtLimit t l = case latestAsk t (L.baseId l) of
  Just a -> a.state == "settled" && a.exitCode == 125
  Nothing -> false

-- How the last asking of the phase's job ended ("" when it left none).
loopLastEnded :: Task -> L.Loop -> String
loopLastEnded t l = case latestAsk t (L.baseId l) of
  Just a | a.state == "settled" -> endSaid a.exitCode
  _ -> "not settled"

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
      -- A JOB of the loop whose LIMIT OF TOKENS IN FLIGHT ended it is ASKED AGAIN (#739, 2026-12-21): never a
      -- block that needs a hand change of the worktree. Exit code 125 with the usage it reported (a lower
      -- bound) is that end, and nothing else: a check, an opening and the final checks are never asked again
      -- by it.
      | a.exitCode == 125 && a.reported && a.rkind == "delegate" && jobOf l.phase -> askAgain l a
      -- A JOB of the loop whose try did not stand in a way nobody bounds is ASKED AGAIN BY THE ENGINE
      -- (SPEC-886): its deadline ended it, it failed, its answer could not be read, it crashed. Inside
      -- three askings of the job of the phase: at the third the loop is BLOCKED, by the rule it had before.
      -- The next asking is told how the one before ended.
      | jobOf l.phase, againWhy a.exitCode /= "", l.again < attemptCap - 1 -> askedAgainJob l a
      -- A JOB that ended badly is an end of the loop. A CHECK is read whatever its exit
      -- code is: the code is what the rules of the loop act on (a correction, a second
      -- failure, the final checks that fail).
      | a.exitCode /= 0 && a.rkind /= "check" ->
          end l "blocked" rule
            ( "the request `" <> rid <> "` did not end well: " <> endSaid a.exitCode
                <> (if l.again > 0 then "; it was asked again " <> show l.again <> " time(s) by the engine, and no try remains" else "")
            )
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

  -- The phases whose request is a job of a model that answers: the review, the coach and the correction.
  jobOf phase = case phase of
    L.ReviewRound -> true
    L.CoachRound _ -> true
    L.CorrectRound _ -> true
    _ -> false

  -- The asking again: the event `extended` is its record — the request that was ended, and the limit of the
  -- next asking, three times what it reported (ADW.Flow.Loop.againLimit: a job its limit ended counts for twice
  -- what it reported, as in the measure of its stage). The phase does not change; the next asking has its own
  -- id (`coach.4.2`), so the ledger never takes it for the one it knows. No count caps the askings again: each
  -- may use three times what the one before reported, and the allowance of the task ends them — the gate holds
  -- the next reservation, as for any job, and a recorded extension of the allowance lets the run go on.
  askAgain l a = do
    -- The hook of a test, as before every other event of the loop: a crash between the settlement of the request
    -- and its event.
    stopIt <- testStopBefore "extended"
    if stopIt then
      stop 0
        [ "STOPPED BY THE TEST HOOK before `extended` (the request `" <> a.request <> "` settled; its event is not in the journal): `flow resume` goes on from the journal" ]
      else
        askedAgain l a

  askedAgain l a = do
    let
      limit = L.againLimit a.tokens

      next = L.askId (L.baseId l) (l.again + 1)
    log
      ( "the request `" <> a.request <> "` was ended by its limit of tokens in flight (exit code 125; it reported " <> show a.tokens
          <> " tokens, a lower bound): it is asked again as `"
          <> next
          <> "`, bounded at "
          <> show limit
          <> " tokens (three times what it reported)"
      )
    emitThen l "extended"
      (_ { kind = "extended", round = l.round, request = a.request, exitCode = a.exitCode, rule = "limit-tokens", limit = limit, why = "it is asked again as `" <> next <> "`, bounded at " <> show limit <> " tokens" })
      pass
  -- The asking again BY THE ENGINE of a job of the loop (SPEC-886): the event `extended` is its record, with
  -- the name of the asking (`asked-again-…`) and the id of the next asking in its `why`. The limit of tokens in
  -- flight is what it was: this is not #739, and no count of the limit is spent.
  askedAgainJob l a = do
    -- The hook of a test, as before every other event of the loop.
    stopIt <- testStopBefore "extended"
    if stopIt then
      stop 0
        [ "STOPPED BY THE TEST HOOK before `extended` (the request `" <> a.request <> "` settled; its event is not in the journal): `flow resume` goes on from the journal" ]
      else do
        let
          next = L.askId (L.baseId l) (l.again + 1)
        log
          ( "the request `" <> a.request <> "` " <> endSaid a.exitCode <> ": it is asked again BY THE ENGINE as `" <> next
              <> "` (try "
              <> show (l.again + 2)
              <> " of "
              <> show attemptCap
              <> "), told how the try before ended"
          )
        emitThen l "extended"
          (_ { kind = "extended", round = l.round, request = a.request, exitCode = a.exitCode, rule = againWhy a.exitCode, limit = l.limit
             , why = "asked again by the engine as `" <> next <> "`: " <> endSaid a.exitCode })
          pass

  -- Why a job of the loop is asked again (SPEC-886): the try before did not finish the work.
  againLead l
    | l.again <= 0 = pure ""
    | otherwise = do
        tE <- readLedger ctx
        pure
          ( case tE of
              Right t
                | Just before <- latestAsk t (L.baseId l) ->
                    joinWith
                      "\n"
                      [ "## Why you are asked again"
                      , ""
                      , "Your try before, `" <> before.request <> "`, did not finish the work: " <> endSaid before.exitCode
                          <> ". Do the same work again, and give your answer before the deadline of this try."
                      , ""
                      ]
              _ -> ""
          )

  -- Whether a command of the operator builds before each round, and whether the round `n` is  -- to be built: once by round (the user, 2026-12-17: "A build step in the engine").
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
            -- The event carries the tree the build left (SPEC-560, round 4): a loop blocked at the
            -- build of a round pinned no candidate, and the reopening is refused on that tree.
            ( \a -> do
                treeE <- candidateOf wt.path (loopIndex ctx)
                let
                  event = case treeE of
                    Left why -> Left ("the tree of the worktree cannot be read after the build: " <> why)
                    Right tree -> Right (blankEvent { kind = "build", round = n, request = "build." <> show n, exitCode = a.exitCode, candidate = tree })
                pure event
            )
            (\why -> end l "blocked" "build-failed" why)
      | otherwise ->
          orStopM (candidateOf wt.path (loopIndex ctx)) \cand ->
            emitThen l "round" (_ { kind = "round", round = n, candidate = cand }) pass
    L.VerifyRound ->
      aloneFirst t l \l' ->
        withRequest l' t "verify-failed"
          (launchCheck l' "verify" (commandOf fl checkName))
          (\a -> judged (blankEvent { kind = "verify", round = l'.round, request = L.requestId l', exitCode = a.exitCode }))
          (\why -> end l' "blocked" "verify-failed" why)
    L.ReviewRound ->
      unchanged l \l' ->
        withRequest l' t "review-failed" (launchReview l') (readVerdict l') (end l' "blocked" "verdict-invalid")
    L.CoachRound why ->
      withRequest l t "coach-failed" (launchCoach l why) (readCoach l why) (end l "blocked" "coach-invalid")
    L.CorrectRound why ->
      withRequest l t "correct-failed"
        (if why == L.afterFinalChecks then launchCorrectAfterFinal l else launchCorrect l why)
        (\_ -> pure (Right (blankEvent { kind = "corrected", round = l.round, request = L.requestId l })))
        (end l "blocked" "correct-failed")
    L.FinalChecks ->
      unchanged l \l' ->
        aloneFirst t l' \l'' ->
          withRequest l'' t "final-failed" (launchCheck l'' "final" (commandOf fl "final"))
            (\a -> judged (blankEvent { kind = "final", round = l''.round, request = L.requestId l'', exitCode = a.exitCode, candidate = l''.candidate }))
            (end l'' "blocked" "final-failed")
    L.Over state rule -> report l state rule Nothing

  -- A CHECK that SETTLED and failed is measured ALONE before it is judged (the word of the user of 2026-12-22 on
  -- question 11): every failure the baseline of main has not is run alone in the worktree of the run, when the run has
  -- a command for a row alone (`--check-alone`). Once by check: a record that is there stands (a resume after a stop
  -- finds every request settled, and writes it). A request that did not settle ends the command, and the check is not
  -- judged: the loop stands where it stood. Without a command, or without a baseline: nothing runs.
  aloneFirst t l next = case findAttempt t (L.requestId l) of
    Just a
      | a.state == "settled" && a.exitCode /= 0 -> do
          commandE <- aloneCommandOf ctx flags fl
          case commandE of
            Left why -> stop 2 [ "adw-flow: " <> why ]
            Right [] -> next l
            Right command -> do
              doneM <- readIfThere (aloneRecordFile ctx (L.requestId l))
              case doneM of
                Just _ -> next l
                Nothing -> do
                  fresh <- freshOf ctx (L.requestId l)
                  if not fresh.withBaseline || length fresh.new == 0 then next l
                    else do
                      printedM <- readIfThere (ctx.dir <> "/receipts/" <> L.requestId l <> ".log")
                      rE <- aloneAll ctx flags fl wt (L.requestId l) l.candidate (targetsOf (fromMaybe "" printedM) fresh.new) command
                      case rE of
                        Left _ -> pure unit -- the command was stopped: nothing is judged
                        -- A run alone that changed the worktree is no measure of the candidate: it is read again.
                        Right _ -> unchanged l next
    _ -> next l

  -- A CHECK that failed is judged BY NAME (the user, 2026-12-17: "Allow, by name"). The failures of
  -- what it printed are compared with the baseline of main kept in the run. All in it, or green
  -- alone (rows of chance: named apart in the record): the check is VERIFIED — the code the rules of
  -- the loop act on is 0, and the event, a record beside the journal and the line say what the
  -- receipt really said. One that main has not and that is not green alone: BLOCKED, and the check
  -- fails as it would have. A run without a baseline: as before. A baseline that cannot be read:
  -- said, and the check fails. A count is never compared: a name is, or nothing is allowed.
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
            fresh <- freshOf ctx ev.request
            runsM <- readIfThere (aloneRecordFile ctx ev.request)
            let
              failures = fresh.named

              new = fresh.new

              chance = fresh.chance

              allowed = length new == 0 && length failures > 0

              why
                | allowed && length chance == 0 = show (length failures) <> " failures, all in the baseline of main: the receipt says exit code " <> show ev.exitCode
                | allowed =
                    show (length failures) <> " failures: " <> show (length failures - length chance) <> " in the baseline of main, " <> show (length chance)
                      <> " green alone (rows of chance): the receipt says exit code "
                      <> show ev.exitCode
                | length failures == 0 = "the check named no failing test (exit code " <> show ev.exitCode <> "): nothing allows it by name"
                | otherwise = "a failure that main has not: " <> joinWith ", " new

              recordFile = runDir ctx.agents ctx.workspace ctx.run <> "/baseline-" <> ev.request <> ".json"

              -- What the runs alone said is kept with the comparison, when runs alone were made (a record of the rule
              -- before has no such keys, and keeps its shape).
              aloneKeys = case runsM >>= \text -> either (const Nothing) Just (Json.parse text >>= decObj "the record of the runs alone") of
                Nothing -> []
                Just o -> [ { k: "chance", v: jArr (map jStr chance) }, { k: "alone", v: fromMaybe (jArr []) (lookup "runs" o) } ]
            _ <-
              writePrivateExclusive recordFile
                ( stringify
                    ( enc
                        ( [ { k: "v", v: jInt 1 }
                          , { k: "request", v: jStr ev.request }
                          , { k: "exitCode", v: jInt ev.exitCode }
                          , { k: "failures", v: jArr (map jStr failures) }
                          , { k: "baseline", v: jInt (length (B.namesOf baseText)) }
                          , { k: "new", v: jArr (map jStr new) }
                          , { k: "allowedByName", v: jBool allowed }
                          ]
                            <> aloneKeys
                        )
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
      -- (RFC-060, S2). The lock is taken BEFORE the reservation of `final.<round>` and released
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
      (loopRequest flags fl stage "" (L.requestId l) "check" (if stage == "final" then "the final checks" else "the check of the round") Build)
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
          (loopRequest flags fl "build" "" ("build." <> show n) "check" "the build of the round" Build)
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

  -- A job of the loop: its prompt is written, then it goes through `task job`, in the checkout `wt'`
  -- gives (the worktree of the run for a step that writes; the frozen checkout of the round for a
  -- review and a coach). `settled` runs when the job has settled, whatever way it settled: the loop
  -- goes on from there (and a frozen checkout is released before it does). The coach carries the
  -- reason it was asked into the ledgers (#738). A job asked again after its limit ended it (#739)
  -- is bounded at the limit its event names, whatever the flags or the ledgers would give.
  launchJob l stage role title promptE wt' settled = orStopM promptE \body -> do
    -- A job the engine asked again is told FIRST how the try before ended (SPEC-886), and every job how long
    -- its try is.
    lead <- againLead l
    let
      prompt = lead <> body <> timeTold ((argsOf flags fl wt' role "").deadlineMs)
    fileE <- writePrompt ctx stage l.round prompt
    case fileE of
      Nothing -> stop 2 [ "adw-flow: no free name was found for the prompt of the " <> stage <> " of round " <> show l.round <> ": nothing was dispatched" ]
      Just file -> do
        log ("round " <> show l.round <> ": a job of a model, " <> stage <> ", role " <> roleName role)
        args <-
          if l.limit > 0 then do
            log ("the limit of tokens in flight of this job: " <> show l.limit <> " (asked again: `" <> L.baseId l <> "` was ended by its limit)")
            pure ((argsOf flags fl wt' role file) { maxTokens = l.limit })
            else jobArgs ctx stage (askedWhy l) flags fl wt' role file
        Job.job ctx (loopRequest flags fl stage (askedWhy l) (L.requestId l) "delegate" title role) args false settled

  -- GRADING APART (RFC-056 §3; step 9 of the order of the engine, 2026-12-23): a review and a coach
  -- read a FROZEN CHECKOUT of the candidate the round pinned (ADW.Flow.Frozen), never the live
  -- worktree. The checkout is made fresh for the job, the diff of the round is written beside the
  -- prompt, and the checkout is released when the job has settled — before the loop goes on.
  --
  -- WHICH TREE is frozen. A review always has the candidate of its round. A coach has it when it is
  -- asked for a review below the bar; asked for a check or a build that failed, it is asked BEFORE any
  -- round pinned a candidate (the round opens on its candidate after the build), and the tree it reads
  -- is the one the build ran on (`builtOn`, SPEC-560: the loop blocked by its build keeps it). When
  -- neither is there, nothing is pinned to freeze: the coach reads the worktree, as it did before this
  -- piece. (The first version gave the empty id to Git: "the commit of the pinned tree cannot be
  -- made", and seven rows of the flow — every one a coach — stopped for it.)
  frozenLead frozen =
    "## Where you read\n\nYou are given a FROZEN CHECKOUT of the candidate this round pinned: `" <> frozen.path
      <> "` — a checkout of its own, detached at a commit whose tree is that candidate, whose parent is the commit the run started from. The worktree of the run is not where you read, and may change while you read: read nothing from it. The change of this round is also given as a diff, at `"
      <> frozen.diff
      <> "`."

  treeToFreeze l
    | l.candidate /= "" = Just l.candidate
    | l.builtOn /= "" = Just l.builtOn
    | otherwise = Nothing

  launchFrozen l stage title promptOf = case treeToFreeze l of
    -- Nothing is pinned: there is no tree to freeze the reading of. The job reads the worktree.
    Nothing -> launchJob l stage Review title (promptOf wt) wt (pass l)
    Just tree -> do
      frozenE <- Frozen.make wt (L.requestId l) l.round tree (runDir ctx.agents ctx.workspace ctx.run)
      case frozenE of
        -- Git could not make the checkout. The job reads the WORKTREE, as every job did before this piece, and
        -- the reason is said: a frozen checkout protects a reading, it is not what makes the reading possible.
        Left why -> do
          log ("the frozen checkout of the candidate could not be made (" <> why <> "): the job reads the worktree of the run")
          launchJob l stage Review title (promptOf wt) wt (pass l)
        Right frozen -> do
          let
            frozenWt = wt { path = frozen.path, branch = "HEAD" }

            settled = do
              _ <- Frozen.release wt frozen
              pass l
          launchJob l stage Review title (map (frozenLead frozen <> _) <$> promptOf frozenWt) frozenWt settled

  -- Why the job of the phase is asked: the reason of a coach; "" for a review and a correction.
  askedWhy l = case l.phase of
    L.CoachRound why -> why
    _ -> ""
  launchReview l = launchFrozen l "review" "the verdict of the round"
    (\fwt -> loopPrompt ctx r fl fwt l "review" Review reviewInstruction (criteriaText fl <> "\n\n## The shape of your answer\n" <> L.verdictFormat fl.criteria))

  launchCoach l why = orStopM (askedOf l why) \v -> do
    failed <- if why == "below-the-bar" then pure "" else failedText l why
    launchFrozen l "coach" "the plan of the coach"
      ( \fwt ->
          loopPrompt ctx r fl fwt l "coach" Review (coachInstructionOf why)
            ( ( if why == "below-the-bar" then
                  "## The verdict of the review (round " <> show l.round <> ")\n\n"
                else
                  "## The checks that failed, one after the other\n\n"
                    <> failed
                    <> "\n\n## The findings these failures make, and the shape of your answer\n\n"
              )
                <> verdictText v
                <> "\n\n## The shape of your answer\n"
                <> L.coachFormat v
            )
      )

  -- What the coach of the round is asked about: the verdict of the review, or, when a check or a
  -- build failed twice in a row, the verdict the ENGINE makes of the failures.
  askedOf l why = if why == "below-the-bar" then verdictOf l else failingsOf l why

  -- The checks of this row that failed: the last `k` events of the journal of that kind whose code
  -- is not 0, in their order.
  failedEventsOf name k = do
    textM <- readIfThere (loopFile ctx)
    let
      es =
        mapMaybe
          (\line -> either (const Nothing) Just (L.decodeEvent line))
          (filter (\x -> x /= "") (split (Pattern "\n") (fromMaybe "" textM)))

      failed = filter (\e -> e.kind == name && e.exitCode /= 0) es
    pure (drop (max 0 (length failed - k)) failed)

  -- What each failed check or build of the row ended with, and the failing tests it names: what
  -- the coach reads beside what the last one printed (#560).
  failedText l why = do
    let
      name = if why == "verify-failed" then "verify" else "build"

      kind = if why == "verify-failed" then "check" else "build"

      k = if why == "verify-failed" then l.verifyFails else l.buildFails
    failed <- failedEventsOf name k
    roundsText <- sequence (map (one name) failed)
    pure
      ( joinWith "\n"
          ( [ "The "
                <> kind
                <> " of the OPERATOR failed "
                <> show (length failed)
                <> " time(s) in a row, in round "
                <> show (fromMaybe 0 (map (_.round) (head failed)))
                <> " and in round "
                <> show (fromMaybe 0 (map (_.round) (last failed)))
                <> ". What the last one printed is under \"The checks of this round\"; each is given here as it ended."
                <> " Read what they printed before you name a class: the first failure is usually the class, and the next one the correction that did not cover it."
            ]
              <> map (\line -> "- " <> line) roundsText
          )
      )
    where
    one name e = do
      let
        base = ctx.dir <> "/receipts/" <> e.request
      codeM <- readIfThere (base <> ".json")
      printedM <- readIfThere (base <> ".log")
      let
        code = case codeM of
          Nothing -> "not kept"
          Just text -> case Json.parse text >>= decObj "the receipt" >>= \o -> decInt "exitCode" o of
            Right c -> show c
            Left _ -> "not read"

        names = B.failuresOf (fromMaybe "" printedM)
      pure
        ( "`" <> e.request <> "` (`" <> joinWith " " (commandOf fl name) <> "`): exit code " <> code
            <> ( if length names == 0 then
                  "; it names no failing test: read what it printed"
                else
                  "; the failing tests it names: " <> joinWith ", " names
              )
        )

  -- The verdict the ENGINE makes of a check or a build that failed (#560): the coach has no review
  -- to read there. Each failing test the check of the round names is one finding (C1, C2…, at most
  -- `namedLimit`); with a baseline of main, the failures it has NOT are the findings, since they
  -- are what made the check fail. A check that names none, and a build, have one finding: what it
  -- printed last.
  failingsOf l why = do
    let
      name = if why == "verify-failed" then "verify" else "build"

      kind = if why == "verify-failed" then "check" else "build"

      base = ctx.dir <> "/receipts/" <> name <> "." <> show l.round
    codeM <- readIfThere (base <> ".json")
    printedM <- readIfThere (base <> ".log")
    fresh <- freshOf ctx (name <> "." <> show l.round)
    let
      ls = filter (\x -> x /= "") (split (Pattern "\n") (fromMaybe "" printedM))

      code = case codeM of
        Nothing -> "not kept"
        Just text -> case Json.parse text >>= decObj "the receipt" >>= \o -> decInt "exitCode" o of
          Right c -> show c
          Left _ -> "not read"

      allNames = B.failuresOf (fromMaybe "" printedM)

      -- With a baseline of main, the failures it has not are the findings. A row of chance (green alone) is not a
      -- finding: the check was not failed by it.
      freshNames = if fresh.withBaseline then fresh.new else []

      names = if length freshNames > 0 then freshNames else allNames

      criterion = fromMaybe "" (map (_.id) (head fl.criteria))

      lineOf n = fromMaybe n (find (\line -> B.failuresOf line == [ n ]) ls)

      finding k n =
        { id: "C" <> show (k + 1)
        , criterion
        , severity: "major"
        , location: "the output of the " <> kind
        , what: n
        , evidence: "the " <> kind <> " printed: " <> lineOf n
        }

      unnamed =
        [ { id: "C1"
          , criterion
          , severity: "major"
          , location: "the output of the " <> kind
          , what: "the " <> kind <> " failed and named no failing test (exit code " <> code <> ")"
          , evidence: "the " <> kind <> " printed last: " <> fromMaybe "nothing" (last ls)
          }
        ]
    pure
      ( Right
          { score: 0
          , criteria: map (\c -> { id: c.id, met: false, evidence: "" }) fl.criteria
          , findings: if length names == 0 then unnamed else mapWithIndex finding (take namedLimit names)
          }
      )

  -- What a correction is given: what the failed check or build printed (the whole of it, or a
  -- window of it: #556), the plan of the coach before it when the coach was asked (#560), or the
  -- plan of the coach of the round alone, after a review below the bar.
  launchCorrect l why = do
    given <-
      if why == "verify-failed" || why == "build-failed" then do
        let
          name = if why == "verify-failed" then "verify" else "build"

        plan <- planOf l
        -- A failure that main has not is named to the correction first: what the check printed
        -- may not show which of its failures is the new one. A row of chance (green alone) is not: the
        -- check was not failed by it.
        fresh <- freshOf ctx (name <> "." <> show l.round)
        let
          newNames = if fresh.withBaseline then fresh.new else []

          named =
            if length newNames == 0 then
              ""
            else
              "## The failures that main has NOT (the others are in its baseline, allowed by name)\n\n"
                <> joinWith "\n"
                  ( map (\name' -> "- " <> name') newNames
                )
                <> "\n\n"
        -- What the check printed is not repeated here: the prompt carries it under "The checks of this round"
        -- (the same window, whole or bounded), once.
        pure (plan <> named)
      else coachAnswer l
    launchJob l "correct" Build "the correction of the round"
      (loopPrompt ctx r fl wt l "correct" Build correctInstruction ("## What this correction answers\n\n" <> given))
      wt
      (pass l)

  -- The correction after FINAL CHECKS THAT FAILED (#797). Its prompt begins with the failures that main has
  -- NOT, by name (`finalLead`): the FIRST thing a correction reads. Then what those checks printed (a window
  -- of it, as a check of a round is told) and the verdict of the review that accepted the candidate. The
  -- round it stands in is the one AFTER the round that failed (ADW.Flow.Loop).
  launchCorrectAfterFinal l = do
    lead <- finalLead l
    checks <- checksOf ctx fl ("round " <> show (l.round - 1)) [ { stage: "final", request: finalOf l } ]
    verdictE <- verdictIn (l.round - 1)
    let
      verdict = case verdictE of
        Left why -> "(the verdict of the review that accepted the candidate of round " <> show (l.round - 1) <> " could not be read: " <> why <> ")"
        Right v -> verdictText v

      told =
        "## What this correction answers\n\n"
          <> checks
          <> "## The verdict of the review that accepted the candidate of round "
          <> show (l.round - 1)
          <> "\n\n"
          <> verdict
    launchJob l "correct" Build "the correction after the final checks"
      (loopPromptWith ctx r fl wt l "correct" Build afterFinalInstruction lead told)
      wt
      (pass l)

  -- The request of the final checks of the round before the correction.
  finalOf l = "final." <> show (l.round - 1)

  -- The failures of the final checks of the round before that main has NOT (#797): read where the check was
  -- judged. Its record (`baseline-final.<round>.json`) keeps them under `new` when the run has a baseline;
  -- where the run has none, every failure the check named is one. With a baseline and no record (none could
  -- be kept), they are read again from what the check printed.
  finalFailuresOf l = do
    let
      request = finalOf l

      recordFile = runDir ctx.agents ctx.workspace ctx.run <> "/baseline-" <> request <> ".json"
    recordM <- readIfThere recordFile
    printedM <- readIfThere (ctx.dir <> "/receipts/" <> request <> ".log")
    baseM <- readIfThere (baselineFile ctx)
    -- A row of chance (green alone, `aloneRecordFile`) is not one the correction mends, whatever the record of the
    -- comparison says: a record written before the runs alone names it under `new`.
    chanceM <- chanceOf ctx request
    let
      named = B.failuresOf (fromMaybe "" printedM)

      withBaseline = case baseM of
        Just baseText -> not (B.isNoneGiven baseText)
        Nothing -> false

      chance = fromMaybe [] chanceM

      kept = do
        text <- recordM
        pure (Json.parse text >>= decObj "the comparison of a check with the baseline" >>= decArrStr "new")

      keptNew = case kept of
        Just (Right names) -> names
        _
          | withBaseline -> B.fresh named (B.namesOf (fromMaybe "" baseM))
          | otherwise -> named

      new = filter (\n -> not (elem n chance)) keptNew
    pure { named, new, withBaseline, chance }

  -- The LEAD of that prompt: the failures that main has NOT, by name. With a baseline, the others are said
  -- as allowed by name or as rows of chance (green alone); a check that named no failing test says so.
  finalLead l = do
    final <- finalFailuresOf l
    let
      others = length final.named - length final.new

      inBaseline = others - length final.chance

      note
        | not final.withBaseline = "(No baseline of main was given to this run: no failure is allowed by name.)"
        | others == 0 = "(No other failure is named: every one the final checks named is above.)"
        | length final.chance == 0 =
            "(" <> show others <> " other " <> (if others == 1 then "failure is" else "failures are")
              <> " in the baseline of main: allowed by name, not this correction's to mend.)"
        | otherwise =
            "(" <> show others <> " other " <> (if others == 1 then "failure is" else "failures are")
              <> " in the baseline of main ("
              <> show inBaseline
              <> ") or green alone ("
              <> show (length final.chance)
              <> (if length final.chance == 1 then ": a row of chance" else ": rows of chance")
              <> "): allowed, not this correction's to mend.)"
    pure
      if length final.new == 0 then
        joinWith "\n"
          [ "## The final checks failed and named no failing test", ""
          , "Read what they printed, below, and correct what made them fail."
          ]
      else
        joinWith "\n"
          ( [ "## The failures that main has NOT: this correction makes them pass", "" ]
              <> map (\n -> "- " <> n) final.new
              <> [ "", note ]
          )

  -- The plan of the coach of the round, as the correction after it is told it ("" when no coach
  -- was asked in the round).
  planOf l = do
    plan <- coachAnswer l
    pure
      ( if Str.startsWith (Pattern "(the plan of the coach") plan then ""
        else "### The plan of the coach of this round\n\n" <> plan <> "\n\n"
      )

  coachAnswer l = do
    tE <- readLedger ctx
    let
      found = case tE of
        Right t -> latestAsk t ("coach." <> show l.round)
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

  -- The plan of the coach, read against what it was asked about: the verdict of the review, or the
  -- verdict the engine made of a failed check or build. Its event names the reason it was asked.
  readCoach l why a = do
    planText <- answerAt ctx "coach" a.attempt
    askedE <- askedOf l why
    pure
      ( if planText == "" then Left "the coach left no answer"
        else case askedE of
          Left because -> Left because
          Right v -> case L.parseCoach v planText of
            Left because -> Left ("the answer of the coach is not a plan that covers the findings: " <> because)
            Right _ -> Right (blankEvent { kind = "coach", round = l.round, request = L.requestId l, why = why })
      )

  -- The verdict of the review of a round, read again from its answer.
  verdictOf l = verdictIn l.round

  -- The same, for the round given (the round before a correction after failed final checks: #797).
  verdictIn round = do
    tE <- readLedger ctx
    case tE of
      Left why -> pure (Left why)
      Right t -> case latestAsk t ("review." <> show round) of
        Nothing -> pure (Left ("no review of round " <> show round <> " is settled"))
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
