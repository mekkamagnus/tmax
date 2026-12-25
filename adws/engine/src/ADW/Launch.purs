-- ADW.Launch — `launch`: the door of a caller (RFC-056, the default switch; SPEC-885).
--
--   bun adws/engine/bundle/adw-gate.js launch [--plan] [--resume <workspace>] [--foreground] [--session <name>]
--          [--window <name>] [--dry-run] [--profile <file>] [--baseline-of <rev>] <a specification or a description>
--          [the flags of `flow`]
--
-- Every caller of the pipeline comes through here: the scripts `adw` and `adw:resume` of package.json and the
-- skills `/adw-plan` and `/adw-implement` name this command, and the entry scripts of the TypeScript runner hand
-- their words to it (adws/adw-forward.ts). Until SPEC-885 the default was that runner.
--
-- What the door does with what the caller gives:
--   * A path of a specification that is in the commit the run starts from: a graded `implement`, its criteria
--     pinned from the table `## Criteria` of the file.
--   * A description with `--plan`: the recipe `planning`. With `--recipe <name>`: that recipe.
--   * `--resume <id>`: eight hexadecimal characters go to `flow resume`; the ten characters of an old workspace
--     go to the old runner, which keeps its runs whatever the switch says (RFC-056, 5.1).
--   * The profile of the operator (adws/operator.json of the checkout) gives every flag of `flow` the caller
--     did not: the commands of the checks, the bounds and the allowances. The baseline of a graded run is
--     `<baseline>/<sha>.json`, the file scripts/main-baseline.ts writes for the commit the run starts from.
--   * By default the run is detached in a window of the tmux session `tmax`; `--foreground` runs it here.
--   * `ADW_RUNNER=typescript` hands the words to the old runner. Nothing is guessed: what the engine cannot do
--     from what it is given is refused (exit 2) and nothing is started.
--
-- The pure part is tested in Test.ADW.Launch; the command, with the stand-ins, in test/unit/adw-default-switch.test.ts.
module ADW.Launch
  ( launch
  , usage
  , Ask
  , askOf
  , IdKind(..)
  , idKindOf
  , criteriaOf
  , Profile
  , noProfile
  , operatorFlags
  , jobFlags
  , operatorFlag
  , profileOf
  , withProfile
  , flagsForRecipe
  , startOf
  , looksLikePath
  , baselineNames
  , baselineText
  , oldOnly
  , windowName
  , shellQuote
  , tmuxCommand
  , oldWordsOf
  ) where

import Prelude

import Data.Argonaut.Core (Json, toArray, toObject, toString)
import Data.Array (all, concatMap, drop, dropWhile, elem, filter, head, init, length, mapMaybe, sort, sortBy, take, takeWhile, uncons)
import Data.Either (Either(..), note)
import Data.Int (fromString)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (drop, endsWith, length, take) as Str
import Data.String (replaceAll) as StrR
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..), Replacement(..))
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Foreign.Object (Object, keys, lookup)
import Node.Process (exit, setExitCode)

import ADW.Flow (checkNames, extraChecks, givenCheckNames, hasCheck, recipeOf)
import ADW.Flow.CLI (flow, valueFlags)
import ADW.Flow.Worktree (resolveBase)
import ADW.Host (getEnv, gitIn, listDir, nowMs, pathExists, putEnv, readText, realPath, runInherit, runStatus, thisCwd, thisExec, thisScript, writeAtomic)
import ADW.Json (decObj, decStr)
import ADW.Json (parse) as Json
import ADW.Route (utcStamp)
import ADW.Workspace (isHexOf)

usage :: String
usage =
  "usage: bun adws/engine/bundle/adw-gate.js launch [door-flags] <a specification or a description> [the flags of `flow`]\n"
    <> "  The door of a caller (RFC-056, the default switch; SPEC-885): what `bun run adw`, `adw:resume`,\n"
    <> "  /adw-plan and /adw-implement run. By default the run is detached in a window of the tmux session `tmax`.\n"
    <> "    <a specification>      a file of the checkout that ends in `.md`, in the commit the run starts from:\n"
    <> "                           a graded `implement`, its criteria pinned from the table `## Criteria` of the file\n"
    <> "    <a description>        with --plan (the recipe `planning`: a specification is written, then reviewed),\n"
    <> "                           or with --recipe <name> (that recipe, the description as its --input)\n"
    <> "  --resume <workspace>    go on where a run stands: eight hexadecimal characters (`flow resume`). A ten-character\n"
    <> "                           id is a workspace of the old runner: it runs there, whatever ADW_RUNNER says\n"
    <> "  --plan                  the recipe `planning` on a description\n"
    <> "  --foreground            run here (default: tmux)      --session <name>   (default: tmax)\n"
    <> "  --window <name>         (default: adw-<HHMMSS>)       --dry-run          print the command and run `flow preview`\n"
    <> "  --profile <file>        the flags of the operator the caller did not give (default: <repo>/adws/operator.json)\n"
    <> "  --baseline-of <rev>     a commit that has a baseline of main, an ancestor of the base (default: the base)\n"
    <> "  Every other flag is a flag of `flow` and goes to it as given (--repo, --base, --issue, --route, --calls, --criterion …).\n"
    <> "  ADW_RUNNER=typescript   the words go to the TypeScript runner (adws/adw-launch.ts), the way back.\n"
    <> "  Exit: 0 launched or done; the exit of `flow` with --foreground; 1 tmux failed; 2 refused (nothing was started)."

-- -- -- what the caller gave

-- The words after `launch`: the flags of the door, and the flags of the engine as they were given.
type Ask =
  { plan :: Boolean
  , foreground :: Boolean
  , dryRun :: Boolean
  , help :: Boolean
  , session :: String -- "" : the default
  , window :: String -- "" : the default
  , profile :: String -- "" : the file of the checkout, when there is one
  , baselineOf :: String -- "" : the base itself
  , resume :: String -- "" : a new run
  , repo :: String -- "" : this folder
  , base :: String -- "" : HEAD
  , input :: String -- the specification or the description (the word alone, or --input)
  , rest :: Array String -- the flags of the engine: a flag with its value, or a flag alone, as given
  }

doorValues :: Array String
doorValues = [ "--session", "--window", "--profile", "--baseline-of", "--resume", "--repo", "--base", "--input" ]

doorBooleans :: Array String
doorBooleans = [ "--plan", "--foreground", "--dry-run", "--help" ]

-- The flags of `flow` that take no value (`takeFlags` of ADW.Flow.CLI; `--json` of ADW.Args).
engineBooleans :: Array String
engineBooleans = [ "--shadow", "--fresh", "--retry", "--graded", "--docs", "--no-token-limit", "--no-quota", "--json" ]

-- The flags of the old runner that the engine does not read. At this door they are refused and the way back is
-- named; at the door of the old runner (adws/adw-forward.ts) the same.
oldOnly :: Array String
oldOnly =
  [ "--remote"
  , "--watchdog"
  , "--no-watchdog"
  , "--feature"
  , "--bug"
  , "--chore"
  , "--model"
  , "--max-retries"
  , "--max-resumes"
  , "--from-stage"
  , "--setup-only"
  , "--goal"
  , "--full-gate"
  , "--description"
  , "--script"
  ]

-- Whether a flag is among words of the engine as they were given (`--k v` pairs and flags alone).
has :: String -> Array String -> Boolean
has k = go
  where
  go rest = case uncons rest of
    Nothing -> false
    Just { head, tail } ->
      if head == k then true else go (if elem head valueFlags then drop 1 tail else tail)

-- The last value of a flag among words given, "" when it was not.
lastOf :: String -> Array String -> String
lastOf k = go ""
  where
  go found rest = case uncons rest of
    Nothing -> found
    Just { head, tail } -> case uncons tail of
      Just { head: v, tail: more } | head == k -> go v more
      _ -> go found (if elem head valueFlags then drop 1 tail else tail)

askOf :: Array String -> Either String Ask
askOf = go emptyAsk
  where
  go a rest = case uncons rest of
    Nothing ->
      if a.plan && has "--recipe" a.rest then Left "`--plan` and `--recipe` name the recipe twice: one of them."
      else if a.resume /= "" && (a.input /= "" || a.plan) then Left "`--resume` names the run that goes on: no specification and no description beside it."
      else Right a
    Just { head, tail } -> case uncons tail of
      Just { head: v, tail: more }
        | elem head doorValues -> go (door a head v) more
        | elem head valueFlags -> go a { rest = a.rest <> [ head, v ] } more
      _ ->
        if elem head doorBooleans then go (doorBool a head) tail
        else if elem head engineBooleans then go a { rest = a.rest <> [ head ] } tail
        else if elem head (doorValues <> valueFlags) then Left (head <> " needs a value.")
        else if Str.take 2 head == "--" then Left (unknown head)
        else if a.input /= "" then Left ("the work is given twice: `" <> a.input <> "` and `" <> head <> "`: one specification, or one description.")
        else go a { input = head } tail

  emptyAsk =
    { plan: false
    , foreground: false
    , dryRun: false
    , help: false
    , session: ""
    , window: ""
    , profile: ""
    , baselineOf: ""
    , resume: ""
    , repo: ""
    , base: ""
    , input: ""
    , rest: []
    }

  door a flag v = case flag of
    "--session" -> a { session = v }
    "--window" -> a { window = v }
    "--profile" -> a { profile = v }
    "--baseline-of" -> a { baselineOf = v }
    "--resume" -> a { resume = v }
    "--repo" -> a { repo = v }
    "--base" -> a { base = v }
    _ -> a { input = v }

  doorBool a flag = case flag of
    "--plan" -> a { plan = true }
    "--foreground" -> a { foreground = true }
    "--dry-run" -> a { dryRun = true }
    _ -> a { help = true }

  unknown flag =
    if elem flag oldOnly then
      "`" <> flag <> "` is a flag of the TypeScript runner; the engine does not read it. The old runner takes it: set ADW_RUNNER=typescript before the command (the way back, RFC-056, section 6)."
    else "unknown argument `" <> flag <> "`. The flags are those of the door and those of `flow` (`flow` alone prints them)."

-- An id: eight lowercase hexadecimal characters name a workspace of the engine; ten characters of a Crockford
-- base32 ULID name one of the old runner (adws/adws-modules/workspace.ts); anything else names none.
data IdKind
  = EngineId
  | LegacyId
  | NoId

derive instance eqIdKind :: Eq IdKind

idKindOf :: String -> IdKind
idKindOf text
  | isHexOf 8 text = EngineId
  | Str.length text == 10 && all (\c -> elem c crockford) (split (Pattern "") text) = LegacyId
  | otherwise = NoId

-- The alphabet of a Crockford base32 ULID.
crockford :: Array String
crockford = split (Pattern "") "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

-- -- -- the criteria of a specification

-- A word that looks like the path of a file in the checkout.
looksLikePath :: String -> Boolean
looksLikePath text = Str.endsWith (Pattern ".md") text || elem "/" (split (Pattern "") text)

-- The table `## Criteria` of a specification (rules/specs.md): one criterion by row, `<id>: <the criterion>`.
-- The column of the evidence is not pinned. A file without the table, or with a table of no row, is refused:
-- a graded run is held to criteria, and none is invented here.
criteriaOf :: String -> Either String (Array String)
criteriaOf text = case uncons (dropWhile (\l -> trim l /= "## Criteria") (split (Pattern "\n") text)) of
  Nothing -> Left noHeading
  Just { tail: after } -> case uncons (filter isRow (takeWhile (\l -> Str.take 3 l /= "## ") after)) of
    Nothing -> Left noTable
    Just { tail: more } -> do
      -- The line under the head of the table is one of dashes and colons: the head and it are not rows.
      let
        rows = case uncons more of
          Just { head: second } | isRule second -> drop 1 more
          _ -> more
      cs <- traverse one (map cellsOf rows)
      if length cs == 0 then Left noTable else Right cs
  where
  isRow l = Str.take 1 l == "|"

  -- The line between the head of the table and its rows.
  isRule l =
    let
      marks = joinWith "" (cellsOf l)
    in
      Str.length marks > 0 && all (\c -> c == "-" || c == ":" || c == " ") (split (Pattern "") marks)

  -- A `|` a cell escapes (`\|`) is not where the line is cut.
  cellsOf l = map (trim <<< unhide) (fromMaybe [] (init (drop 1 (split (Pattern "|") (hide l)))))
  hide = StrR.replaceAll (Pattern "\\|") (Replacement "\x0001")
  unhide = StrR.replaceAll (Pattern "\x0001") (Replacement "|")

  one cells = case cells of
    [ id, criterion ] -> mk id criterion
    [ id, criterion, _ ] -> mk id criterion
    _ -> Left "a row of the table `Criteria` does not have its ID, its criterion and (at most) its evidence."
  mk id criterion =
    let
      i = trim id

      c = trim criterion
    in
      if i == "" || c == "" then Left "a row of the table `Criteria` has no ID, or no criterion."
      else Right (i <> ": " <> c)
  noHeading = "no line `## Criteria` in the specification: a graded run is held to the criteria of that table (rules/specs.md). Give them yourself with --criterion, or run the planning first (--plan)."
  noTable = "no row under `## Criteria` in the specification: a graded run is held to at least one criterion (rules/specs.md)."

-- -- -- the profile of the operator

-- The flags of the OPERATOR: what a run of a repository needs, and no caller wants to type each time. The
-- scope of a run (`--recipe`, `--input`, `--spec`, `--issue`, `--criterion`, `--id`, `--base`, `--repo` …) is
-- never the profile's.
operatorFlags :: Array String
operatorFlags =
  [ "--route"
  , "--codex"
  , "--glm"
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
  , "--final-estimate-ms"
  , "--heavy-lock-dir"
  ]

-- Of those, the ones a RESUME gives again: the bounds of a job and where it goes. The allowances are the
-- task's (a run that has them keeps them) and the commands of the checks are the run's; neither is re-given.
jobFlags :: Array String
jobFlags = [ "--route", "--codex", "--glm", "--deadline-ms", "--quota-deadline-ms", "--max-tokens", "--quota-url", "--quota-settings", "--quota-limit", "--heavy-lock-dir" ]

-- A flag of the operator, or a check of a recipe the engine knows (`--check-verify`, `--check-final`, …).
operatorFlag :: String -> Boolean
operatorFlag flag = elem flag operatorFlags || (Str.take 8 flag == "--check-" && elem (Str.drop 8 flag) givenCheckNames)

type Profile =
  { flags :: Array { k :: String, v :: String }
  , baseline :: String -- the folder of the baselines of main (scripts/main-baseline.ts); "" : none
  }

noProfile :: Profile
noProfile = { flags: [], baseline: "" }

-- The file of the profile: an object with `flags` (an object: a flag of the operator, and its value as a
-- string) and, optional, `baseline` (a folder). Anything else in it is refused: a key nobody reads is a typo.
profileOf :: String -> Either String Profile
profileOf text = do
  j <- Json.parse text
  o <- decObj "the profile" j
  fo <- note "field `flags`: missing, or not an object" (lookup "flags" o >>= toObject)
  baseline <- case lookup "baseline" o of
    Nothing -> Right ""
    Just b -> note "field `baseline`: not a string" (toString b)
  case filter (\k -> k /= "flags" && k /= "baseline") (keys o) of
    [] -> Right unit
    other -> Left ("field `" <> fromMaybe "" (head other) <> "`: the profile has `flags` and `baseline`, nothing else.")
  pairs <- traverse (one fo) (sort (keys fo))
  Right { flags: pairs, baseline }
  where
  one :: Object Json -> String -> Either String { k :: String, v :: String }
  one fo k = do
    v <- note ("field `flags." <> k <> "`: not a string") (lookup k fo >>= toString)
    if v == "" then Left ("field `flags." <> k <> "`: an empty value. Leave the flag out.")
    else if not (operatorFlag k) then
      Left
        ( "field `flags." <> k <> "`: not a flag of the operator. The profile gives the commands of the checks, the bounds and the allowances; the scope of a run ("
            <> "`--recipe`, `--input`, `--spec`, `--issue`, `--criterion`, `--id`, `--base`, `--repo` …) is the caller's."
        )
    else Right { k, v }

-- The words of the engine as they were given, then every flag of the profile the caller did not give: a flag
-- of the caller wins.
withProfile :: Array { k :: String, v :: String } -> Array String -> Array String
withProfile flags rest = rest <> concatMap (\f -> if has f.k rest then [] else [ f.k, f.v ]) flags

-- The flags of the profile a recipe can take. A check is given only to a recipe that HAS it: the engine refuses
-- a check given to a recipe that has none ("the recipe `planning` has no such check"), and the profile of a
-- repository names the checks of its graded runs for every caller, the planning too. So `--check-verify` goes
-- to `implement` and not to `planning`; `--check-final` goes to a graded run alone.
flagsForRecipe :: String -> Boolean -> Boolean -> Array { k :: String, v :: String } -> Array { k :: String, v :: String }
flagsForRecipe recipe graded docs = filter (\f -> Str.take 8 f.k /= "--check-" || elem (Str.drop 8 f.k) names)
  where
  names = case recipeOf recipe of
    Right r -> checkNames r <> extraChecks recipe graded docs
    Left _ -> []

-- -- -- what the engine runs

-- The words of `flow start` for what the caller gave. `spec` is the text of the specification when the word of
-- the caller is a file of the checkout, Nothing when it is not there. `path` is that file, relative to the root
-- of the checkout.
startOf :: Ask -> Maybe { path :: String, text :: String } -> Either String (Array String)
startOf a spec
  | a.plan = case spec of
      Just { path } -> Left (planOfFile path)
      Nothing -> Right ([ "--recipe", "planning", "--input", a.input ] <> a.rest)
  | has "--recipe" a.rest = Right ([ "--input", a.input ] <> a.rest)
  | otherwise = case a.input of
      "" -> Left "no work was given: a specification (a file of the checkout), or a description with --plan or --recipe <name>."
      _ -> case spec of
        Just { path, text } -> do
          cs <- criteriaOf text
          Right
            ( [ "--graded", "--recipe", "implement", "--spec", path, "--input", "Implement the specification `" <> path <> "`: its goal, and every criterion of its table `Criteria`." ]
                <> concatMap (\c -> [ "--criterion", c ]) cs
                <> a.rest
            )
        Nothing ->
          if looksLikePath a.input then Left ("no file `" <> a.input <> "` in the checkout: a specification is a file that is there.")
          else
            Left
              ( "a run from a description is planned first: `--plan` (the recipe `planning`: a specification is written, then reviewed), or names its recipe: `--recipe <name> --criterion \"<id>: <the criterion>\"`. A graded run is held to criteria pinned at its start, and none is invented here."
              )

planOfFile :: String -> String
planOfFile path =
  "`--plan` with a file: `" <> path <> "` is a specification that is there already. The engine has no step that reviews a specification alone: its review of one is the second step of a planning. The old runner reviews one in place: ADW_RUNNER=typescript before the command."

-- -- -- the baseline of main

-- The names in a file scripts/main-baseline.ts writes (`<sha>.json`): `failures`, each with its `name`.
baselineNames :: String -> Either String (Array String)
baselineNames text = do
  j <- Json.parse text
  o <- decObj "the baseline" j
  js <- note "field `failures`: missing, or not an array" (lookup "failures" o >>= toArray)
  traverse (\x -> decObj "a failure" x >>= decStr "name") js

-- The file the engine reads (ADW.Flow.Baseline.namesOf): two comments that say what it is, then a name by line.
baselineText :: { sha :: String, base :: String, names :: Array String } -> String
baselineText b =
  joinWith
    "\n"
    ( [ "# the baseline of main: " <> b.sha
      , "# for a run that starts from " <> b.base <> " (" <> show (length b.names) <> " failing name(s))"
      ]
        <> b.names
    )
    <> "\n"

-- -- -- tmux

-- The name of a window: the clock of UTC, as the old launcher named it.
windowName :: Number -> String
windowName ms = "adw-" <> joinWith "" (filter (\p -> p /= "") (split (Pattern ":") (Str.take 8 (Str.drop 11 (utcStamp ms)))))

-- One word for a shell: every character between two single quotes is literal; a single quote closes the quote,
-- is escaped, and opens it again.
shellQuote :: String -> String
shellQuote text = "'" <> StrR.replaceAll (Pattern "'") (Replacement "'\\''") text <> "'"

-- The command of a tmux window: the folder, the PATH of the caller (the server of tmux has its own), then the
-- engine with the words given (the first is the command of `flow`: `start` or `resume`).
tmuxCommand :: String -> String -> String -> String -> Array String -> String
tmuxCommand folder path exec script words =
  "cd " <> shellQuote folder <> " && PATH=" <> shellQuote path <> " exec " <> shellQuote exec <> " " <> shellQuote script <> " flow " <> joinWith " " (map shellQuote words)

-- -- -- the words for the old runner, when the switch sends a caller of this door to it

-- `--plan` becomes what the old launcher reads. The profile and the baseline by commit are the engine's.
oldWordsOf :: Array String -> Either String (Array String)
oldWordsOf = go []
  where
  go acc rest = case uncons rest of
    Nothing -> Right acc
    Just { head, tail }
      | head == "--plan" -> go (acc <> [ "--script", "adw-plan-reviewspec.ts" ]) tail
      | head == "--profile" || head == "--baseline-of" ->
          Left ("`" <> head <> "` is the engine's: the old runner has no profile and no baseline by commit. Leave it out under ADW_RUNNER=typescript.")
      | otherwise -> go (acc <> [ head ]) tail

-- -- -- the command

launch :: Array String -> Effect Unit
launch words' = do
  runner <- getEnv "ADW_RUNNER"
  case runner of
    Just v | v /= "" && v /= "engine" && v /= "typescript" ->
      refuse
        [ "ADW_RUNNER is `engine` (the default) or `typescript`, not `" <> v <> "`."
        , "Nothing was started. Unset it, or set it to `engine`, for the engine; `typescript` is the way back."
        ]
    Just "typescript" -> case oldWordsOf words' of
      Left why -> refuse [ why ]
      Right old -> do
        error "ADW_RUNNER=typescript: the TypeScript runner (adws/adw-launch.ts) runs, as it did before the default switched."
        handOver old
    _ -> case askOf words' of
      Left why -> do
        error ("adw-launch: " <> why)
        error usage
        setExitCode 2
      Right a
        | a.help -> log usage
        | a.resume /= "" -> resume a
        | otherwise -> start a

-- Says why on the error output (the name of the tool once, before the first line), and exits 2.
refuse :: Array String -> Effect Unit
refuse lines = do
  error (joinWith "\n" (case uncons lines of
    Just { head: first, tail: more } | Str.take 11 first /= "adw-launch:" -> [ "adw-launch: " <> first ] <> more
    _ -> lines))
  setExitCode 2

-- The switch, and a resume of an old workspace: the words go to the old runner, in the place of this one. The
-- switch is set in the environment of the child: at its door the old launcher lets the run pass (no going
-- back and forth between the two doors).
handOver :: Array String -> Effect Unit
handOver old = do
  script <- thisScript
  exec <- thisExec
  putEnv "ADW_RUNNER" "typescript"
  code <- runInherit exec ([ oldLauncherOf script ] <> old)
  -- The exit is the child's own: set, and the process ends here (nothing of this door runs after a hand-over).
  setExitCode code
  exit

-- The entry of the old runner in the checkout the bundle is in (`<checkout>/adws/engine/bundle/<file>`).
oldLauncherOf :: String -> String
oldLauncherOf script = joinWith "/" (take (length parts - 4) parts) <> "/adws/adw-launch.ts"
  where
  parts = split (Pattern "/") script

-- A resume: to the runner that owns the workspace.
resume :: Ask -> Effect Unit
resume a = case idKindOf a.resume of
  LegacyId -> do
    error
      ( "the workspace `" <> a.resume <> "` is of the old runner (a ten-character id): it keeps its runs, whatever ADW_RUNNER says (RFC-056, 5.1: never both runners on one workspace)."
      )
    handOver (doorFlags a <> [ "--resume", a.resume ])
  EngineId -> do
    profE <- profileFor a
    case profE of
      Left why -> refuse [ why ]
      Right p -> run a ([ "resume", "--id", a.resume ] <> repoFlag a <> a.rest <> withProfile (filter (\f -> elem f.k jobFlags) p.flags) a.rest)
  NoId ->
    refuse
      [ "`" <> a.resume <> "` is not a workspace: eight lowercase hexadecimal characters (the engine), or ten characters of a Crockford base32 ULID (the old runner)."
      , "Nothing was started."
      ]

-- The flags of the door that the old launcher reads too.
doorFlags :: Ask -> Array String
doorFlags a =
  (if a.foreground then [ "--foreground" ] else [])
    <> (if a.dryRun then [ "--dry-run" ] else [])
    <> (if a.session == "" then [] else [ "--session", a.session ])
    <> (if a.window == "" then [] else [ "--window", a.window ])

repoFlag :: Ask -> Array String
repoFlag a = if a.repo == "" then [] else [ "--repo", a.repo ]

-- A new run.
start :: Ask -> Effect Unit
start a = do
  cwd <- thisCwd
  let given = if a.repo == "" then cwd else a.repo
  there <- pathExists given
  if not there then
    refuse
      [ "`--repo " <> given <> "` is not a folder."
      , "Nothing was started."
      ]
  else do
    repo <- realPath given
    profE <- profileFor a
    case profE of
      Left why -> refuse [ why ]
      Right p -> do
        baseE <- resolveBase repo (if a.base == "" then "HEAD" else a.base)
        case baseE of
          Left why -> refuse [ why, "Nothing was started." ]
          Right base -> do
            specE <- specOf repo a
            case specE of
              Left why -> refuse [ why, "Nothing was started." ]
              Right spec -> case startOf a spec of
                -- What the engine runs is settled first: a refusal of the builder is said before Git is asked.
                Left why -> refuse [ why, "Nothing was started." ]
                Right w -> do
                  -- The specification must be in the commit the run starts from: what is not committed is not
                  -- in the worktree of the run.
                  inBase <- case spec of
                    Just { path } -> (\r -> r.code == 0) <$> gitIn repo [ "cat-file", "-e", base <> ":" <> path ]
                    Nothing -> pure true
                  if not inBase then
                    refuse
                      [ "the specification `" <> a.input <> "` is in the checkout, but not in the commit the run starts from (" <> Str.take 8 base <> "): what is not committed is not in the worktree of the run."
                      , "Commit it first, then launch again. Nothing was started."
                      ]
                  else do
                    -- The words of the builder, the checkout, then every flag of the profile the caller did not give.
                    let rest = withProfile (flagsForRecipe (lastOf "--recipe" w) (has "--graded" w) (has "--docs" w) p.flags) (w <> repoFlagOf repo)
                    baselineE <- baselineFor cwd a repo base p rest
                    case baselineE of
                      Left lines -> refuse lines
                      Right more -> run a ([ "start" ] <> rest <> more)
  where
  repoFlagOf repo = [ "--repo", repo ]

-- The text of the specification when the word of the caller is a file of the checkout that looks like a path:
-- not beside `--recipe`. A planning is told of it too: with a file that is there `--plan` is refused by the
-- builder (the engine reviews no specification alone). Until 2026-12-25 a planning was never told, and a
-- caller's `--plan <a specification>` ran the planning on its path as if it were a description.
specOf :: String -> Ask -> Effect (Either String (Maybe { path :: String, text :: String }))
specOf repo a
  | has "--recipe" a.rest || a.input == "" || not (looksLikePath a.input) = pure (Right Nothing)
  | otherwise = case relativeTo repo a.input of
      Left why -> pure (Left why)
      Right path -> do
        there <- pathExists (repo <> "/" <> path)
        if not there then pure (Right Nothing)
        else do
          text <- readText (repo <> "/" <> path)
          pure (Right (Just { path, text }))

-- The path of a file of the checkout, relative to its root; absolute only under the root.
relativeTo :: String -> String -> Either String String
relativeTo repo text
  | Str.take 1 text /= "/" = Right text
  | Str.take (Str.length repo + 1) text == repo <> "/" = Right (Str.drop (Str.length repo + 1) text)
  | otherwise = Left ("`" <> text <> "` is not under the checkout `" <> repo <> "`.")

-- Whether a run reads the failures of its check by name, and so needs a baseline of main: a graded run, and — since
-- SPEC-886 (#911) — any run of a recipe that HAS a check. The first real run, on `bugfix` (not graded), blocked on a
-- row past thirty seconds on a loaded machine: nothing could tell it from a row of logic.
needsBaseline :: Array String -> Boolean
needsBaseline words = has "--graded" words
  || case recipeOf (lastOf "--recipe" words) of
    Right r -> hasCheck r
    Left _ -> false

-- The baseline of a graded run: the file the caller gave, else the one of the commit the run starts from (or
-- of the commit `--baseline-of` names), written under the folder of the agents for the engine to read. An empty
-- array when nothing is added.
baselineFor :: String -> Ask -> String -> String -> Profile -> Array String -> Effect (Either (Array String) (Array String))
baselineFor cwd a repo base p words
  | not (needsBaseline words) || has "--baseline" words || p.baseline == "" = pure (Right [])
  | otherwise = do
      let folder = if Str.take 1 p.baseline == "/" then p.baseline else repo <> "/" <> p.baseline
      shaE <-
        if a.baselineOf == "" then pure (Right base)
        else do
          r <- resolveBase repo a.baselineOf
          case r of
            Left why -> pure (Left [ why ])
            Right sha -> do
              anc <- gitIn repo [ "merge-base", "--is-ancestor", sha, base ]
              pure
                ( if anc.code == 0 then Right sha
                  else Left [ "--baseline-of `" <> a.baselineOf <> "` is not an ancestor of the base " <> Str.take 8 base <> ".", "Nothing was started." ]
                )
      case shaE of
        Left lines -> pure (Left lines)
        Right sha -> do
          there <- pathExists (folder <> "/" <> sha <> ".json")
          if not there then do
            nearest <- nearestOf repo base folder
            pure
              ( Left
                  ( [ "the commit the run starts from (" <> Str.take 8 sha <> ") has no baseline in `" <> folder <> "`."
                    , "Make it (a heavy run: the unit suite of main once, behind the lock): bun scripts/main-baseline.ts make --sha " <> sha
                    ]
                      <> nearest
                  )
              )
          else do
            text <- readText (folder <> "/" <> sha <> ".json")
            case baselineNames text of
              Left why -> pure (Left [ "the baseline `" <> folder <> "/" <> sha <> ".json`: " <> why, "Nothing was started." ])
              Right names -> do
                let file = agentsFile cwd (lastOf "--agents-dir" words) ("baseline-" <> sha <> ".txt")
                writeAtomic file (baselineText { sha, base, names })
                pure (Right [ "--baseline", file ])

-- A file under the folder of the agents of the run (the default of the engine is `agents`, beside the caller).
agentsFile :: String -> String -> String -> String
agentsFile cwd given name = (if Str.take 1 agents == "/" then agents else cwd <> "/" <> agents) <> "/" <> name
  where
  agents = if given == "" then "agents" else given

-- The ancestor of the base that has a baseline, the nearest one, said when the base has none.
nearestOf :: String -> String -> String -> Effect (Array String)
nearestOf repo base folder = do
  names <- listDir folder
  let
    stems = filter (\n -> isHexOf 40 n) (map (\n -> Str.take (Str.length n - 5) n) (filter (\n -> Str.endsWith (Pattern ".json") n) names))
  found <- traverse one stems
  pure
    ( case uncons (sortBy (\x y -> compare x.n y.n) (mapMaybe identity found)) of
        Nothing -> [ "No ancestor of the base has one there either. Nothing was started." ]
        Just { head: nearest } ->
          [ "The nearest ancestor that has one is " <> nearest.stem <> " (" <> show nearest.n <> " commit(s) before the base)." ]
    )
  where
  one stem = do
    anc <- gitIn repo [ "merge-base", "--is-ancestor", stem, base ]
    if anc.code /= 0 then pure Nothing else do
      n <- gitIn repo [ "rev-list", "--count", stem <> ".." <> base ]
      pure (Just { stem, n: fromMaybe 0 (fromString (trim n.out)) })

-- The profile of the operator: the file named, else the file of the checkout, else none.
profileFor :: Ask -> Effect (Either String Profile)
profileFor a = do
  cwd <- thisCwd
  let repo = if a.repo == "" then cwd else a.repo
  file <-
    if a.profile /= "" then pure (Just a.profile)
    else do
      there <- pathExists (repo <> "/adws/operator.json")
      pure (if there then Just (repo <> "/adws/operator.json") else Nothing)
  case file of
    Nothing -> pure (Right noProfile)
    Just f -> do
      there <- pathExists f
      if not there then pure (Left ("the profile `" <> f <> "` is not there. Nothing was started.")) else do
        text <- readText f
        pure (profileOf text)

-- What the engine runs: here, in a window of tmux, or (`--dry-run`) a preview of it.
run :: Ask -> Array String -> Effect Unit
run a words
  | a.dryRun = do
      script <- thisScript
      error ("[dry-run] the command of the engine:\n  " <> showWords script words)
      case uncons words of
        Just { head: "start" } -> flow ([ "preview" ] <> drop 1 words)
        _ -> setExitCode 0
  | a.foreground = flow words
  | otherwise = do
      cwd <- thisCwd
      script <- thisScript
      exec <- thisExec
      path <- fromMaybe "" <$> getEnv "PATH"
      ms <- nowMs
      let
        session = if a.session == "" then "tmax" else a.session

        window = if a.window == "" then windowName ms else a.window

        command = tmuxCommand cwd path exec script words
      version <- runStatus "tmux" [ "-V" ]
      if version /= 0 then
        failed [ "tmux is not installed. Install it first (brew install tmux). Nothing was started." ]
      else do
        hasSession <- runStatus "tmux" [ "has-session", "-t", session ]
        made <- if hasSession == 0 then pure 0 else runStatus "tmux" [ "new-session", "-d", "-s", session ]
        if made /= 0 then
          failed [ "failed to create the tmux session `" <> session <> "`. Nothing was started." ]
        else do
          opened <- runStatus "tmux" [ "new-window", "-t", session <> ":", "-n", window, command ]
          if opened /= 0 then
            failed [ "failed to open the window `" <> window <> "` in the tmux session `" <> session <> "`. Nothing was started." ]
          else do
            error ("Launched in tmux session `" <> session <> "`, window `" <> window <> "`.")
            error ("  The command of the engine:\n  " <> showWords script words)
            error ("  Read the run with: " <> exec <> " " <> script <> " flow status --id <workspace>  (the workspace is said in the window)")
            error ("  Attach:  tmux attach -t " <> session)
            setExitCode 0
  where
  failed lines = do
    error (joinWith "\n" lines)
    setExitCode 1

showWords :: String -> Array String -> String
showWords script words = joinWith " " (map shellQuote ([ script, "flow" ] <> words))
