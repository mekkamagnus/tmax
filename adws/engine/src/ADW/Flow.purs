-- ADW.Flow — the recipes a run is made of, and where a run stands in its recipe
-- (RFC-056, checkpoint 6). Pure.
--
-- A recipe is an ordered list of typed steps. A step is a job of a model (its role, and
-- what it asks) or a check: a controlled command the operator gives, run by the task
-- controls with a real receipt. Every step is one request of the ledger of the run, named
-- `<step>.<attempt>`: nothing is dispatched twice in a run (the ledger knows a request it
-- reserved), and a retry is the next attempt of the step, never a second launch.
--
-- What is stored, and what is computed:
--   agents/<workspace>/runs/<run>/flow.json      the recipe, the scope (the request, the
--                                                spec, the issue numbers), the commands of
--                                                the checks, the base commit: written once
--   the ledger of the run                          every reservation and settlement
--   the plan (which step is current, how it ended) is COMPUTED from the ledger, always
module ADW.Flow
  ( StepKind(..)
  , Step
  , Recipe
  , Check
  , withDocs
  , Criterion
  , parseCriterion
  , Flow
  , keptJobFlags
  , keptJobOf
  , withKeptJob
  , TryEnd(..)
  , tryEndOf
  , askedAgain
  , endSaid
  , againWhy
  , againSaid
  , againMark
  , researchAgain
  , killedAgain
  , checkAgain
  , verifiedAgain
  , killed
  , hasCheck
  , Framing
  , StepState
  , Plan
  , attemptCap
  , recipes
  , recipeOf
  , checkNames
  , hasLoop
  , pairedSteps
  , extraChecks
  , givenCheckNames
  , scopeOf
  , flowOf
  , knownChecks
  , encodeFlow
  , decodeFlow
  , plan
  , promptText
  ) where

import Prelude

import Data.Argonaut.Core (toArray, toObject)
import Data.Array (all, any, concatMap, elem, filter, find, last, length, nub, uncons)
import Data.Either (Either(..), note)
import Data.Foldable (traverse_)
import Data.Maybe (Maybe(..), fromMaybe, isJust)
import Data.String (contains, drop, indexOf, length, startsWith, take) as Str
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Foreign.Object (lookup)

import ADW.Flow.Research (researchFormat)
import ADW.Json (compact, decArrStr, decBool, decInt, decObj, decStr, enc, jArr, jBool, jInt, jStr, parse, stringify)
import ADW.Route (Role(..), routeOf)
import ADW.Task.Ledger (Task)
import ADW.Workspace (isHexOf)

-- -- -- the steps of a recipe

data StepKind
  = Model Role String -- a job of a model: its role (build writes, review reads), and what the step asks
  | Check String -- a controlled command the operator gives for the name (`--check-<name> "<argv>"`)
  | Loop String -- the bounded loop of build, verify, review and correct (ADW.Flow.Loop), on the check of the name
  | DocsStep -- the documentation of what the run changed, after the others (ADW.Flow.Docs)

type Step =
  { name :: String -- the stage of the run the step is an attempt of, and the first part of its request ids
  , title :: String
  , kind :: StepKind
  }

type Recipe =
  { name :: String
  , said :: String -- what the end of the recipe is, and what it is not
  , steps :: Array Step
  }

-- A check the operator gives: its name (the step it belongs to) and its words. There is
-- no shell: the words are the command.
type Check =
  { name :: String
  , argv :: Array String
  }

-- A criterion a build is held to, as the operator gives it (`--criterion "C1: the count is
-- right"`): the id is what a verdict names, the text is what it is held to.
type Criterion =
  { id :: String
  , text :: String
  }

parseCriterion :: String -> Either String Criterion
parseCriterion given = case Str.indexOf (Pattern ":") given of
  Nothing -> Left ("--criterion is `<id>: <the criterion>`, not `" <> given <> "`")
  Just at ->
    let
      id = Str.take at given

      text = trim (Str.drop (at + 1) given)
    in
      if not (okId id) then Left ("--criterion: the id `" <> id <> "` is not 1 to 32 letters, digits, dashes or underscores")
      else if text == "" then Left ("--criterion " <> id <> " says nothing: the text after the colon is the criterion")
      else Right { id, text }
  where
  okId id = Str.length id >= 1 && Str.length id <= 32 && all (\c -> elem c allowed) (split (Pattern "") id)

  allowed = split (Pattern "") "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"

type Flow =
  { recipe :: String
  , request :: String -- what the work is
  , spec :: String -- the path of the specification in the repository ("" when none)
  , issues :: Array String
  , checks :: Array Check
  , base :: String -- the full id of the commit the worktree of the run starts from
  , by :: String
  , route :: String -- where a job of a model goes (codex-first | glm-auto): a decision of the operator, kept for every try
  , codex :: String -- the executable that is Codex: what the run was started with, so that no try of a job gets another one
  , glm :: String -- the executable that is the Claude CLI for GLM: the same
  , graded :: Boolean -- whether the run is graded: the bounded loop of build, verify, review and correct (ADW.Flow.Loop)
  , criteria :: Array Criterion -- what a graded run is held to; empty when it is not graded
  , docs :: Boolean -- whether the documentation of the change is made after the others (`--docs`)
  , job :: Array { k :: String, v :: String } -- the flags of a JOB the run was given at its start (`keptJobFlags`): a resume gives them again where its own command line does not
  }

-- What a prompt of a step needs to know of where the run works.
type Framing =
  { workspace :: String
  , run :: String
  , worktree :: String
  , branch :: String
  }

-- The recipe with its documentation step: one step more, after all the others.
-- Its name is `document`: the recipe `docs` has a step named `docs` already.
withDocs :: Recipe -> Recipe
withDocs r = r { steps = r.steps <> [ { name: "document", title: "the documentation of what the run changed", kind: DocsStep } ] }

-- -- -- the recipes

-- A step of a model that writes (its documents are stamped by the job, as every build).
-- No instruction asks a step to commit, or to run what needs a shell: a build of GLM has
-- none (its tools are read, edit, search), and the commit is the operator's.
build :: String -> String -> String -> Step
build name title asks = { name, title, kind: Model Build asks }

-- A step of a model that reads only: its answer is what it gives.
read :: String -> String -> String -> Step
read name title asks = { name, title, kind: Model Review asks }

-- A controlled command of the operator.
check :: String -> String -> Step
check name title = { name, title, kind: Check name }

researchStep :: Step
researchStep = read "research" "answer the question from what the repository holds"
  ( "Answer the request from the code, the tests and the documents of this checkout. Read narrowly: the files, the symbols and the tests that the request names, then what they call. Do not change anything. Your final answer states what is there, what is missing, and the files a change would touch, each with its path."
      <> "\n\n"
      -- What the research holds for the steps after it (#561, #563): the facts with how to measure them, the size, the blockers.
      <> "## The structured end of your answer\n\n"
      <> researchFormat
  )

reviewStep :: Step
reviewStep = read "review" "review what the run changed"
  "Review the changes of this run: `git log` and `git diff` from the commit the worktree started at. Read what each changed behaviour depends on: who writes it, who reads it, where it is created and where it ends. Do not change anything. Your final answer is a list of findings, each with the file and line, what is wrong, and why; and a line saying what you did not look at. Report only what you verified: before you report a finding, read the lines again and make sure they say what you will say they say, and for a behaviour you call broken name the concrete input and the wrong output you observed. Leave out what you did not verify, what is a guess, and matters of taste."

verifyTitle :: String
verifyTitle = "the checks the operator named"

recipes :: Array Recipe
recipes =
  [ { name: "research", said: "researched: an answer, and no change", steps: [ researchStep ] }
  , { name: "rfc"
    , said: "drafted: an RFC in the worktree, and nothing approved"
    , steps:
        [ researchStep
        , build "rfc" "write the RFC" "Write the RFC of the request under `docs/rfcs/`, in the form of the RFCs that are there, with the next free number. Add its row to `docs/rfcs/index.md`."
        , check "rfc-check" "the checks of the RFC the operator named"
        ]
    }
  , { name: "planning"
    , said: "planned: a specification, and nothing built or verified"
    , steps:
        [ build "spec" "write the specification" "Write the specification the request asks for under `docs/specs/`, in the form of the specifications that are there, with the next free number: the goal, the criteria a build is held to, and what is out of scope."
        , reviewStep
        ]
    }
  , { name: "implement"
    , said: "built, checked and reviewed: not graded, and not landed"
    , steps:
        [ build "implement" "implement the specification" "Implement the specification in the worktree, in the style of the code around it. Add the tests the specification asks for, and run them if your tools let you."
        , check "verify" verifyTitle
        , reviewStep
        ]
    }
  , { name: "bugfix"
    , said: "fixed, checked and reviewed: not graded, and not landed"
    , steps:
        [ researchStep
        , build "fix" "fix what the research found" "Fix the cause the research found, in the smallest change that holds. Add a test that fails without the fix, and run it if your tools let you."
        , check "verify" verifyTitle
        , reviewStep
        ]
    }
  , { name: "patch"
    , said: "patched, checked and reviewed: not graded, and not landed"
    , steps:
        [ build "patch" "make the change the request names" "Make the change the request names, in the smallest way that holds, in the style of the code around it. Add or change the tests it needs, and run them if your tools let you."
        , check "verify" verifyTitle
        , reviewStep
        ]
    }
  , { name: "docs"
    , said: "documented and checked: not reviewed for what it says"
    , steps:
        [ build "docs" "write the documentation" "Write or change the documents the request names, in the form of the documents that are there, and the indexes that list them. Change nothing outside them."
        , check "docs-check" "the checks of the documentation the operator named"
        ]
    }
  , { name: "delivery"
    , said: "taken from the research to the review: not graded, and not landed"
    , steps:
        [ researchStep
        , build "rfc" "write the RFC" "Write the RFC of the request under `docs/rfcs/`, in the form of the RFCs that are there, with the next free number. Add its row to `docs/rfcs/index.md`."
        , check "rfc-check" "the checks of the RFC the operator named"
        , build "spec" "write the specification" "Write the specification of the RFC under `docs/specs/`, in the form of the specifications that are there, with the next free number."
        , build "implement" "implement the specification" "Implement the specification in the worktree, in the style of the code around it. Add the tests the specification asks for, and run them if your tools let you."
        , check "verify" verifyTitle
        , reviewStep
        ]
    }
]

recipeOf :: String -> Either String Recipe
recipeOf name = case find (\r -> r.name == name) recipes of
  Just r -> Right r
  Nothing -> Left ("--recipe is one of " <> joinWith ", " (map (_.name) recipes) <> " (not `" <> name <> "`)")

-- The names of the checks a recipe has, in the order of its steps: a check of its own, and
-- the check a loop runs.
checkNames :: Recipe -> Array String
checkNames r = map only (filter (\s -> isCheck s.kind) r.steps)
  where
  isCheck (Check _) = true
  isCheck (Loop _) = true
  isCheck _ = false

  only s = case s.kind of
    Check n -> n
    Loop n -> n
    DocsStep -> ""
    _ -> ""

-- -- -- the flow of a run, checked, to and from its file

-- An issue number: digits, with or without a leading `#`.
isIssue :: String -> Boolean
isIssue text =
  let
    body = if Str.take 1 text == "#" then Str.drop 1 text else text
  in
    Str.length body > 0 && all (\c -> elem c allowed) (split (Pattern "") body)
  where
  allowed = split (Pattern "") "0123456789"

-- The scope of a flow from what was given on the command line, as a preview checks it:
-- the recipe is known, the request is said, the issues are numbers, a command given
-- belongs to a check of the recipe (a command nobody asked for is not kept), the base is
-- the full id of a commit, and the route is one the job knows.
scopeOf :: { recipe :: String, request :: String, spec :: String, issues :: Array String, checks :: Array Check, base :: String, by :: String, route :: String, codex :: String, glm :: String, graded :: Boolean, docs :: Boolean, criteria :: Array String } -> Either String Flow
scopeOf given = do
  _ <- recipeOf given.recipe
  _ <- if trim given.request == "" then Left "no --input <text>: what the work is" else Right unit
  _ <- if isHexOf 40 given.base then Right unit else Left ("the base is not the full id of a commit: `" <> given.base <> "`")
  _ <- knownChecks (extraChecks given.recipe given.graded given.docs) given.recipe given.checks
  criteria <- traverse parseCriterion given.criteria
  _ <- if length (nub (map (_.id) criteria)) == length criteria then Right unit else Left "a criterion is given twice under one id"
  _ <- traverse
    (\i ->
      if isIssue i then Right unit
      else Left ("--issue is a number, with or without `#` (not `" <> i <> "`)")
    )
    given.issues
  pure
    { recipe: given.recipe
    , request: trim given.request
    , spec: given.spec
    , issues: given.issues
    , checks: given.checks
    , base: given.base
    , by: given.by
    , route: given.route
    , codex: given.codex
    , glm: given.glm
    , graded: given.graded
    , criteria
    , docs: given.docs
    , job: [] -- what the start was given is kept by the command that starts the run (`keptJobOf`)
    }
-- The flags of a JOB and of its reservation that a resume reads again (SPEC-886, #910): the bounds the
-- operator profile gives. A run keeps those it was started with (`flow.json`, `job`), and a resume that is
-- typed on `flow` gives them to every job where its own command line does not. Until 2026-12-25 the
-- first real run through the door gave its first job the hour of the profile and every job of the resume
-- that followed the default of twenty minutes: the record of the run kept no bound, and the way out of a
-- block names `flow resume`, which has no profile.
keptJobFlags :: Array String
keptJobFlags =
  [ "--deadline-ms"
  , "--quota-deadline-ms"
  , "--max-tokens"
  , "--quota-url"
  , "--quota-settings"
  , "--quota-limit"
  , "--estimate-ms"
  , "--estimate-tokens"
  , "--final-estimate-ms"
  , "--heavy-lock-dir"
  , "--no-token-limit"
  , "--no-quota"
  ]

-- Of the flags a start was given, the ones of a job: only a value GIVEN is kept, never a default (a
-- default filled in here would be read as given: `--max-tokens 0` would silence the limit measured
-- from the ledgers).
keptJobOf :: Array { k :: String, v :: String } -> Array { k :: String, v :: String }
keptJobOf = filter (\g -> elem g.k keptJobFlags)

-- The flags of a resume as its jobs read them: those of its command line, then the kept ones it does
-- not give (a flag of the caller wins).
withKeptJob :: Flow -> Array { k :: String, v :: String } -> Array { k :: String, v :: String }
withKeptJob fl flags = flags <> concatMap (\g -> if elem g.k (map (_.k) flags) then [] else [ g ]) fl.job

-- How a try of a JOB OF A MODEL ended, by the exit code of its stage (SPEC-886; the codes are the host's and
-- the GLM stage's: ADW.Host, ADW.GLM `processStatus` and `responseOutcome`; ADW.Codex ends by the host's).
data TryEnd
  = ByDeadline -- 124: its deadline ended it
  | JobFailed -- 1: the CLI said the job failed (an error of the API, a tool refused …)
  | Unreadable -- 2: its answer could not be read
  | Crashed -- any other code: it crashed
  | TokenLimit -- 125: the limit of tokens in flight ended it
  | OtherModel -- 3: another model answered
  | NotStarted -- 126: the provider could not start
  | NotFound -- 127: the provider cannot be found
  | Signalled -- 129: a signal ended it

-- Each class by its name: how two are told apart, and how one is shown.
endName :: TryEnd -> String
endName = case _ of
  ByDeadline -> "its deadline ended it"
  JobFailed -> "the CLI said the job failed"
  Unreadable -> "its answer could not be read"
  Crashed -> "it crashed"
  TokenLimit -> "the limit of tokens in flight ended it"
  OtherModel -> "another model answered"
  NotStarted -> "the provider could not start"
  NotFound -> "the provider cannot be found"
  Signalled -> "a signal ended it"

instance eqTryEnd :: Eq TryEnd where
  eq a b = endName a == endName b

instance showTryEnd :: Show TryEnd where
  show = endName

tryEndOf :: Int -> TryEnd
tryEndOf code = case code of
  124 -> ByDeadline
  1 -> JobFailed
  2 -> Unreadable
  125 -> TokenLimit
  3 -> OtherModel
  126 -> NotStarted
  127 -> NotFound
  129 -> Signalled
  _ -> Crashed

-- Whether a try that ended so is ASKED AGAIN BY THE ENGINE, inside the three attempts of its step: the try did
-- not stand and nothing bounds it. What stays a stop at its first try: a bound of the operator (the limit of
-- tokens in flight), a configuration (another model answered, the provider cannot start or be found), and a
-- signal. In the LOOP a job its limit ended is asked again as before (#739), uncapped.
askedAgain :: Int -> Boolean
askedAgain code
  | code <= 0 = false -- it ended well (0), or never ran (-1): a class `tryEndOf` does not give
  | otherwise = case tryEndOf code of
      ByDeadline -> true
      JobFailed -> true
      Unreadable -> true
      Crashed -> true
      _ -> false

-- How a try ended, in words (the exit code is said where it tells something). A try that ended well has
-- no class of a try that did not: it is said so (the first build of the rows of 2026-12-25 was asked again
-- as "crashed (exit code 0)" by a reader that gave every code a class).
endSaid :: Int -> String
endSaid code
  | code <= 0 = "it ended well (exit code " <> show code <> ")"
  | otherwise = case tryEndOf code of
  ByDeadline -> "its deadline ended it (exit code 124)"
  JobFailed -> "it failed: the CLI said the job did not succeed (exit code 1)"
  Unreadable -> "its answer could not be read (exit code 2)"
  Crashed -> "it crashed (exit code " <> show code <> ")"
  TokenLimit -> "the limit of tokens in flight ended it (exit code 125)"
  OtherModel -> "another model answered, not the one reserved (exit code 3)"
  NotStarted -> "the provider could not start (exit code 126)"
  NotFound -> "the provider cannot be found (exit code 127)"
  Signalled -> "a signal ended it (exit code 129)"

-- The name a reservation of the ledger keeps for a try the engine asked again (`why`, a rule name as the
-- committed ledger takes them: lowercase letters and dashes, 48 at the most), or "" for a try nobody asked
-- again. `asked-again-` is the mark: the report of a run and `flow status` list every reservation whose `why`
-- begins so.
againWhy :: Int -> String
againWhy code
  | not (askedAgain code) = ""
  | otherwise = case tryEndOf code of
      ByDeadline -> "asked-again-deadline"
      JobFailed -> "asked-again-failed"
      Unreadable -> "asked-again-unreadable"
      _ -> "asked-again-crashed"

-- The mark every asking again begins with, as the reservations of the ledger keep it (`why`).
againMark :: String
againMark = "asked-again-"

-- The name a reservation keeps when a RESEARCH is asked again because its structured end does not stand:
-- the try before ended well by its exit code.
researchAgain :: String
researchAgain = "asked-again-answer"

-- The names a reservation keeps when a CHECK of the recipe is asked again by the engine (SPEC-886, #911): it was
-- killed before it ended (a signal: exit code 128 and the number of the signal, as 137), or it failed where the
-- run has no baseline of main to tell a row of load from a row of logic.
killedAgain :: String
killedAgain = "asked-again-killed"

checkAgain :: String
checkAgain = "asked-again-check"

-- The word by which a failed check that stands (every failure in the baseline of main or green alone) is told
-- apart from the checks that are asked again or that stop the run.
verifiedAgain :: String
verifiedAgain = "verified-by-name"

-- Whether a try was killed before it ended: by a signal (128 and its number), or by its deadline.
killed :: Int -> Boolean
killed code = code >= 128 || code == 124

-- The name of an asking again, in words: how the try before ended.
againSaid :: String -> String
againSaid why = case Str.drop (Str.length againMark) why of
  "deadline" -> "the try before it was ended by its deadline"
  "failed" -> "the try before it failed"
  "unreadable" -> "the answer of the try before it could not be read"
  "crashed" -> "the try before it crashed"
  "answer" -> "the answer of the try before it does not stand"
  "killed" -> "the check before it was killed before it ended"
  "check" -> "the check before it failed, and the run could not tell a row of load from a row of logic"
  _ -> why

-- Whether a recipe has the loop of a graded run (one it has when it is graded counts: `patch` has it
-- only then; `planning`, `rfc` and `research` never have it).
hasLoop :: Recipe -> Boolean
hasLoop r = any (isALoop <<< _.kind) r.steps || pairedSteps r
  where
  isALoop (Loop _) = true
  isALoop _ = false

-- Whether the recipe has a check followed by a review: the pair the loop is made of when the recipe is graded
-- (`ADW.Flow.Loop.withLoop`), so the plain recipe too is known to have a loop when it is graded.
pairedSteps :: Recipe -> Boolean
pairedSteps r = go r.steps
  where
  go steps = case uncons steps of
    Nothing -> false
    Just { head: first, tail: rest } -> case uncons rest of
      Just { head: second }
        | isCheck first.kind && isReview second.kind -> true
      _ -> go rest

  isCheck (Check _) = true
  isCheck _ = false

  isReview (Model Review _) = true
  isReview _ = false

-- The checks a run has beside those of its recipe: a graded run has a build (a command of the
-- operator that runs before each round; optional), the final checks, a proof of what the step
-- that writes produced (optional; #562), and the command of a row alone (optional; the word of the
-- user of 2026-12-22 on question 11, #829) — where its recipe has a LOOP (SPEC-560, round 3: a flag
-- accepted where it does nothing is refused); a run that documents its change has their validation.
-- A row alone (`--check-alone`) goes to every recipe that HAS a check (SPEC-886, #911: until 2026-12-25
-- to a graded run alone, and the first real run, on `bugfix`, blocked on a row past thirty seconds on a
-- loaded machine): a failure of a check is judged by name there as a graded run judges it.
extraChecks :: String -> Boolean -> Boolean -> Array String
extraChecks recipe graded docs = (if graded && loops then [ "build", "final", "prove" ] else []) <> (if checks then [ "alone" ] else []) <> (if docs then [ "docs" ] else [])
  where
  loops = case recipeOf recipe of
    Right r -> pairedSteps r
    Left _ -> true -- said by the recipe itself

  checks = case recipeOf recipe of
    Right r -> hasCheck r
    Left _ -> true -- said by the recipe itself

-- Whether a recipe has a check: a controlled command the operator gives, or the loop of a graded run.
hasCheck :: Recipe -> Boolean
hasCheck r = length (filter isACheck r.steps) > 0
  where
  isACheck s = case s.kind of
    Check _ -> true
    Loop _ -> true
    _ -> false

-- Every name a `--check-<name>` flag can carry on a command line: the checks of EVERY recipe, and those a
-- graded or documented run has beside its own. ONE LIST for a start and for the preview: a door that reads
-- a shorter one lets through a command nobody asked for (SPEC-560, rounds 3 and 4).
givenCheckNames :: Array String
givenCheckNames = nub (concatMap checkNames recipes) <> [ "build", "final", "docs", "prove", "alone" ]

-- A command given belongs to a check of the recipe: a command nobody asked for is refused.
knownChecks :: Array String -> String -> Array Check -> Either String Unit
knownChecks extra recipe cs = case recipeOf recipe of
  Left _ -> Right unit -- said by the recipe itself
  Right r -> traverse_ (one r) cs
  where
  one r c
    | elem c.name (checkNames r) || elem c.name extra = Right unit
    -- A build, the final checks or a proof given to a recipe that never has a loop: said by its cause.
    | elem c.name [ "build", "final", "prove" ] && not (hasLoop r) =
        Left
          ( "the recipe `" <> r.name
              <> "` has no loop: --check-build, --check-final and --check-prove are refused there (a build, the final checks and a proof run in a loop)"
          )
    -- A row alone given to a recipe that has no check (SPEC-886: it goes to every recipe that has one).
    | c.name == "alone" && not (hasCheck r) =
        Left ("the recipe `" <> r.name <> "` has no check: --check-alone is refused there (a row alone runs a failing row of a check)")
    | otherwise = Left ("--check-" <> c.name <> " was given, and the recipe `" <> r.name <> "` has no such check")

-- The record of a flow a run is started with: its scope, and every check of the recipe
-- with its command.
flowOf :: { recipe :: String, request :: String, spec :: String, issues :: Array String, checks :: Array Check, base :: String, by :: String, route :: String, codex :: String, glm :: String, graded :: Boolean, docs :: Boolean, criteria :: Array String } -> Either String Flow
flowOf given = do
  fl <- scopeOf given
  r <- recipeOf fl.recipe
  _ <- routeOf given.route
  _ <- if given.codex /= "" && given.glm /= "" then Right unit else Left "no executable was named for a job of a model"
  _ <- absolute "codex" given.codex
  _ <- absolute "glm" given.glm
  _ <- traverse (hasCommand r) (checkNames r)
  _ <-
    if not fl.docs || isJust (find (\c -> c.name == "docs" && length c.argv > 0) given.checks) then Right unit
    else Left "a run with --docs validates its documentation: --check-docs \"<command>\" (run once, on the documentation)"
  -- A graded run is held to at least one criterion, and its final checks have a command.
  _ <-
    if not fl.graded || length fl.criteria > 0 then Right unit
    else Left "a graded run is held to at least one criterion: --criterion \"<id>: <the criterion>\""
  _ <-
    if not fl.graded || isJust (find (\c -> c.name == "final" && length c.argv > 0) given.checks) then Right unit
    else Left "a graded run has final checks: --check-final \"<command>\" (run once, on the candidate that was accepted)"
  -- The command of a row alone names the pattern that selects the row: a command without it would run the
  -- same thing for every name, and say nothing of the row.
  _ <-
    if all (\c -> c.name /= "alone" || length c.argv == 0 || any (\w -> Str.contains (Pattern "{pattern}") w) c.argv) given.checks then Right unit
    else Left "--check-alone is a command with {pattern} in it, the pattern that names the row: `--check-alone \"bun … {file} -t {pattern}\"`"
  pure fl
  where
  -- A job runs in the worktree of its run: an executable given by a relative path would be
  -- looked for there. It is a name of the PATH, or an absolute path.
  absolute name exe =
    if Str.contains (Pattern "/") exe && not (Str.startsWith (Pattern "/") exe) then
      Left ("--" <> name <> " is a name of the PATH, or an absolute path (not `" <> exe <> "`): a job runs in the worktree of its run")
    else Right unit

  hasCommand r name = case find (\c -> c.name == name && length c.argv > 0) given.checks of
    Just _ -> Right unit
    Nothing -> Left ("the recipe `" <> r.name <> "` has the check `" <> name <> "`: give its command (--check-" <> name <> " \"<command>\")")

encodeFlow :: Flow -> String
encodeFlow fl = stringify
  ( enc
      [ { k: "v", v: jInt 2 }
      , { k: "recipe", v: jStr fl.recipe }
      , { k: "request", v: jStr fl.request }
      , { k: "spec", v: jStr fl.spec }
      , { k: "issues", v: jArr (map jStr fl.issues) }
      , { k: "checks", v: jArr (map (\c -> enc [ { k: "name", v: jStr c.name }, { k: "argv", v: jArr (map jStr c.argv) } ]) fl.checks) }
      , { k: "base", v: jStr fl.base }
      , { k: "by", v: jStr fl.by }
      , { k: "route", v: jStr fl.route }
      , { k: "codex", v: jStr fl.codex }
      , { k: "glm", v: jStr fl.glm }
      , { k: "graded", v: jBool fl.graded }
      , { k: "docs", v: jBool fl.docs }
      , { k: "criteria", v: jArr (map (\c -> enc [ { k: "id", v: jStr c.id }, { k: "text", v: jStr c.text } ]) fl.criteria) }
      , { k: "job", v: jArr (map (\g -> enc [ { k: "k", v: jStr g.k }, { k: "v", v: jStr g.v } ]) fl.job) }
      ]
  ) <> "\n"

-- A record that cannot be read refuses the flow whole: nothing of a run is guessed.
decodeFlow :: String -> Either String Flow
decodeFlow text = do
  o <- parse text >>= decObj "the flow of the run"
  v <- decInt "v" o
  -- Version 1: a run started before 2026-12-25 (SPEC-886); it keeps no flag of a job, and a resume reads
  -- its command line alone, as it always did.
  _ <- if v == 1 || v == 2 then Right unit else Left ("the flow of the run is of version " <> show v <> ": this runner reads versions 1 and 2")
  job <-
    if v == 1 then Right []
    else do
      js <- note "field `job`: missing, or not an array" (lookup "job" o >>= toArray)
      traverse (\j -> parse (compact j) >>= decObj "a flag of a job" >>= \g -> decStr "k" g >>= \k -> decStr "v" g >>= \x -> pure { k, v: x }) js
  recipe <- decStr "recipe" o
  request <- decStr "request" o
  spec <- decStr "spec" o
  issues <- decArrStr "issues" o
  checks <- do
    js <- note "field `checks`: missing, or not an array" (lookup "checks" o >>= toArray)
    traverse oneCheck js
  base <- decStr "base" o
  by <- decStr "by" o
  route <- decStr "route" o
  codex <- decStr "codex" o
  glm <- decStr "glm" o
  graded <- decBool "graded" o
  docs <- decBool "docs" o
  -- Not in the record of a run started before 2026-12-20: none was given.
  criteriaJs <- note "field `criteria`: missing, or not an array" (lookup "criteria" o >>= toArray)
  criteriaTexts <- traverse criterionText criteriaJs
  (flowOf { recipe, request, spec, issues, checks, base, by, route, codex, glm, graded, docs, criteria: criteriaTexts })
    >>= \fl -> Right fl { job = keptJobOf job }
  where
  criterionText j = do
    c <- parse (compact j) >>= decObj "a criterion"
    id <- decStr "id" c
    t <- decStr "text" c
    pure (id <> ": " <> t)

  oneCheck j = do
    c <- toObject j # note "a check: not an object"
    name <- decStr "name" c
    argv <- decArrStr "argv" c
    pure { name, argv }

-- -- -- where a run stands in its recipe

-- A step is tried at most this many times in one run. Then the run is blocked: the next
-- try is a new run, which someone decides on.
attemptCap :: Int
attemptCap = 3

type StepState =
  { name :: String
  , state :: String -- pending | open | ok | failed | denied
  , attempts :: Int
  , exitCode :: Int -- of the last attempt
  , request :: String -- the id of the last attempt
  }

type Plan =
  { steps :: Array StepState
  , current :: Maybe StepState -- the first step that did not end well: where the run stands
  }

-- `loop` and `docs`: the states of the loop and of the documentation of the recipe as
-- their journals end ("" when there is no journal yet): verified, failed, blocked, none,
-- or in-progress.
plan :: Recipe -> Task -> { loop :: String, docs :: String } -> Plan
plan r t journals = { steps, current: find (\s -> s.state /= "ok") steps }
  where
  steps = map one r.steps

  one s =
    let
      mine = filter (\a -> Str.take (Str.length s.name + 1) a.request == s.name <> ".") t.attempts

      lastA = last mine

      -- A loop has no request of its own: its state is that of its journal.
      loopState = case journals.loop of
        "verified" -> "ok"
        "failed" -> "failed"
        "blocked" -> "failed"
        "" -> "pending"
        _ -> "open"

      -- The documentation step has requests of its own; its state is that of its journal.
      docsState = case journals.docs of
        "none" -> "ok"
        "verified" -> "ok"
        "failed" -> "failed"
        "blocked" -> "failed"
        "" -> "pending"
        _ -> "open"

      state = case s.kind of
        Loop _ -> loopState
        DocsStep -> docsState
        _ ->
          case lastA of
            Nothing -> "pending"
            Just a ->
              if a.state == "open" then "open"
              else if a.state == "settled" && a.exitCode == 0 then "ok"
              else if a.state == "settled" then "failed"
              else "denied"
    in
      { name: s.name
      , state
      , attempts: length mine
      , exitCode: fromMaybe 0 (map (_.exitCode) lastA)
      , request: fromMaybe "" (map (_.request) lastA)
      }

-- -- -- the prompt of a step

-- What came before a step: the answers of the steps of a model that ended well.
type Before =
  { step :: String
  , attempt :: Int
  , answer :: String -- the TEXT of the answer, as it is put into the prompt
  }

-- The most of one answer a prompt carries. A model reads the prompt where it cannot read
-- the folder of the run (a job of GLM reads inside its worktree), so the answer itself
-- travels in the prompt; an answer longer than this is cut, and the prompt says so.
answerLimit :: Int
answerLimit = 20000

-- What of an answer a prompt carries: the whole of it, or its first part with a line that
-- says the answer was cut.
carried :: String -> String
carried text =
  if Str.length text <= answerLimit then text
    else
      Str.take answerLimit text <> "\n\n(the answer is cut here: " <> show (Str.length text) <> " characters in all; the whole of it is kept with the run)"

promptText :: Framing -> Flow -> Recipe -> Step -> String -> Array Before -> String
promptText fr fl r s said before = joinWith "\n"
  ( [ "# " <> r.name <> ": " <> s.title
    , ""
    , "You are one step of a workflow in the checkout `" <> fr.worktree <> "` (branch `" <> fr.branch <> "`, started from the commit `"
        <> fl.base <> "`). Workspace `" <> fr.workspace <> "`, run `" <> fr.run <> "`, step `" <> s.name <> "`, " <> said <> "."
    , ""
    , "## The work"
    , ""
    , fl.request
    ]
      <> (if fl.spec == "" then [] else [ "", "The specification, in this checkout: `" <> fl.spec <> "`." ])
      <> (if length fl.issues == 0 then [] else [ "", "The issue" <> (if length fl.issues == 1 then "" else "s") <> ": " <> joinWith ", " fl.issues <> "." ])
      <> [ ""
         , "## What this step asks"
         , ""
         , asks
         ]
      <> (if length before == 0 then [ "", "## What came before", "", "Nothing: this is the first step." ]
          else
            [ "", "## What came before", "" ]
              <> concatMap
                ( \b ->
                    [ "- `" <> b.step <> "` (attempt " <> show b.attempt <> ") ended well. Its answer is below; the checkout holds what it changed."
                    , ""
                    , "### The answer of `" <> b.step <> "`"
                    , ""
                    , carried b.answer
                    ]
                )
                before
          )
      <> [ ""
         , "## Rules"
         , ""
         , "- Work inside that checkout only. Touch no other folder, and push nothing."
         , case s.kind of
             -- A build has no shell: it changes the checkout and commits nothing. The commit
             -- is the operator's, with the trailer of the workspace.
             Model Build _ -> "- Change the checkout and commit nothing: your changes stay in the worktree, and the operator commits them (the last line of the message is `ADW-ID: " <> fr.workspace <> "`)."
             Model Review _ -> "- Change nothing: not a file, not a commit. Your final answer is what this step gives."
             Check _ -> "- Give your result as your final answer."
             Loop _ -> ""
             DocsStep -> ""
         , "- Read narrowly first: what the request names, then what that calls. Read the whole repository only when you say why."
         , "- Stop when the step is done, or when you cannot do it: say which, and why."
         ]
  )
  where
  asks = case s.kind of
    Model _ text -> text
    Check _ -> ""
    Loop _ -> ""
    DocsStep -> ""
