-- ADW.Flow.Limits — the limit of a job of a model, measured from the committed ledgers (#555, #559).
--
-- The limit of tokens in flight of a job was a number typed by hand (`--max-tokens 4000000`: word 18
-- of the pilot), and it stopped the fix of #499, a piece larger than the two before, at eighteen
-- minutes with no test written. Nothing told beforehand how much a run of a recipe needs.
--
-- The committed ledgers (agents/ledger/*.jsonl: a `telemetry` record by usage of a unit) hold what
-- the jobs of earlier runs used. By stage (`research`, `fix`, `correct`, `coach`, `review`…):
--   the jobs of a model that reported their usage, the most tokens one used, the longest one took;
--   a limit: the most x 1.5, rounded up to a thousand.
-- `flow limits` says it; a start or a resume without `--max-tokens` gives each job the limit of ITS
-- stage and says where it comes from; with no job of that stage in the ledgers, the job ends at what
-- remains of the allowance of the task, as before. A record that cannot be read is counted, never
-- guessed.
module ADW.Flow.Limits
  ( Use
  , Stage
  , Need
  , margin
  , limitOf
  , stagesOf
  , limitFor
  , needsOf
  , mostOf
  , usesOf
  , recipesIn
  , stagesText
  , stagesJson
  , minutesText
  , limits
  ) where

import Prelude

import Data.Argonaut.Core (Json)
import Data.Array (concat, filter, find, foldl, length, mapMaybe, nub, sort, uncons)
import Data.Either (Either(..), either, note)
import Data.Int (ceil, round, toNumber)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (setExitCode)
import Foreign.Object (Object, lookup)

import ADW.Args (Flags, on, valueOf)
import ADW.Flow (decodeFlow)
import ADW.Host (listDir, pathExists, readText)
import ADW.Json (compact, decBool, decInt, decNum, decObj, decStr, enc, jArr, jInt, jNum, jStr, parse, stringify)
import ADW.Ledger (isLedgerFile)
import ADW.Workspace (isHexOf, newIdLength)

-- How far over the most a limit sits.
margin :: Number
margin = 1.5

-- A limit from the most a job used: the most x `margin`, rounded up to a thousand.
limitOf :: Int -> Int
limitOf most = thousands (ceil (toNumber most * margin))
  where
  thousands n = n - mod n 1000 + (if mod n 1000 > 0 then 1000 else 0)

-- One record of usage in a ledger: a unit of a run, and what it used.
type Use =
  { workspace :: String
  , run :: String
  , kind :: String -- delegate (a job of a model) | check
  , stage :: String
  , tokens :: Maybe Int -- what the job reported; Nothing when it reported none
  , minutes :: Number -- the wall minutes of its record
  }

-- What the jobs of one stage used, at the most.
type Stage =
  { stage :: String
  , jobs :: Int -- the jobs of a model that reported their usage
  , most :: Int -- the most tokens one of them used
  , minutes :: Number -- the longest one of them took
  }

-- What one run of a recipe used.
type Need =
  { recipe :: String
  , workspace :: String
  , run :: String
  , tokens :: Int
  , minutes :: Number
  }

-- By stage, over the jobs of a model that reported their usage, in the order of their names.
stagesOf :: Array Use -> Array Stage
stagesOf uses = map one (nub (sort (map (_.stage) jobs)))
  where
  jobs = filter (\u -> u.kind == "delegate" && u.tokens /= Nothing) uses

  one stage =
    let
      mine = filter (\u -> u.stage == stage) jobs

      tokens = mapMaybe (_.tokens) mine
    in
      { stage
      , jobs: length tokens
      , most: foldl max 0 tokens
      , minutes: foldl max 0.0 (map (_.minutes) mine)
      }

-- The limit measured for a stage: Nothing when no job of it is in the ledgers.
limitFor :: Array Stage -> String -> Maybe Int
limitFor stages stage = case uncons (filter (\s -> s.stage == stage) stages) of
  Just { head: s } -> Just (limitOf s.most)
  Nothing -> Nothing

-- What each run used: its tokens and its wall minutes, summed over its records. The recipe of a
-- run is read beside (`recipesIn`); "" when it is not known.
needsOf :: Array { workspace :: String, run :: String, recipe :: String } -> Array Use -> Array Need
needsOf recipes uses = map one (nub (map (\u -> { workspace: u.workspace, run: u.run }) uses))
  where
  one key =
    let
      mine = filter (\u -> u.workspace == key.workspace && u.run == key.run) uses

      recipeOf = fromMaybe "" (map (_.recipe) (find (\x -> x.workspace == key.workspace && x.run == key.run) recipes))
    in
      { recipe: recipeOf
      , workspace: key.workspace
      , run: key.run
      , tokens: foldl (+) 0 (mapMaybe (_.tokens) (filter (\u -> u.kind == "delegate") mine))
      , minutes: foldl (+) 0.0 (map (_.minutes) mine)
      }

-- The runs of a recipe, and the one of them that used the most tokens: how many, and its tokens
-- and its minutes. Nothing when no run of the recipe is there.
mostOf :: String -> Array Need -> Maybe { runs :: Int, need :: Need }
mostOf recipe needs = case uncons (filter (\n -> n.recipe == recipe) needs) of
  Just { head: first, tail: rest } ->
    Just { runs: length rest + 1, need: foldl (\a b -> if b.tokens > a.tokens then b else a) first rest }
  Nothing -> Nothing

-- Every record of usage in the ledgers of a folder: a `telemetry` record by line. A line that is
-- not a record of the convention, or a record of telemetry that cannot be read, is counted in
-- `unread`: none of them is guessed.
usesOf :: String -> Effect (Either String { uses :: Array Use, unread :: Int })
usesOf dir = do
  there <- pathExists dir
  if not there then pure (Right { uses: [], unread: 0 })
  else do
    names <- listDir dir
    texts <- traverse (\n -> readText (dir <> "/" <> n)) (filter isLedgerFile names)
    pure (Right (foldl ofText { uses: [], unread: 0 } texts))
  where
  ofText acc text = foldl ofLine acc (filter (\l -> l /= "") (split (Pattern "\n") text))

  ofLine acc line = case parse line >>= decObj "a record" of
    Left _ -> acc { unread = acc.unread + 1 }
    Right o -> case decStr "event" o of
      Right "telemetry" -> case telemetryOf o of
        Just u -> acc { uses = acc.uses <> [ u ] }
        Nothing -> acc { unread = acc.unread + 1 }
      _ -> acc

-- A record of telemetry as a use: its run, its kind, its stage, the tokens a job reported (Nothing
-- when it reported none), and its wall minutes.
telemetryOf :: Object Json -> Maybe Use
telemetryOf o = case decStr "event" o of
  Right "telemetry" -> do
    a <- either (const Nothing) Just (note "no `adw`" (lookup "adw" o) >>= \j -> parse (compact j) >>= decObj "adw")
    workspace <- either (const Nothing) Just (decStr "workspace" a)
    run <- either (const Nothing) Just (decStr "run" a)
    kind <- either (const Nothing) Just (decStr "kind" a)
    stage <- either (const Nothing) Just (decStr "stage" a)
    let
      reported = either (const false) identity (decBool "tokens-reported" a)

      tokens = if reported then either (const Nothing) Just (decInt "tokens" a) else Nothing

      minutes = either (const 0.0) identity (decNum "wall-minutes" o)
    Just { workspace, run, kind, stage, tokens, minutes }
  _ -> Nothing

-- The recipe of every run under a folder of the agents that was given a flow: read from the
-- `flow.json` of the run. A run whose record cannot be read is left out.
recipesIn :: String -> Effect (Array { workspace :: String, run :: String, recipe :: String })
recipesIn agents = do
  there <- pathExists agents
  if not there then pure []
  else do
    names <- listDir agents
    found <- traverse ofWorkspace (filter (\n -> isHexOf newIdLength n) names)
    pure (concat found)
  where
  ofWorkspace ws = do
    let
      runs = agents <> "/" <> ws <> "/runs"
    there <- pathExists runs
    if not there then pure []
    else do
      names <- listDir runs
      found <- traverse (ofRun ws runs) (filter (\n -> isHexOf newIdLength n) names)
      pure (concat found)

  ofRun ws runs run = do
    let
      file = runs <> "/" <> run <> "/flow.json"
    there <- pathExists file
    if not there then pure []
    else do
      text <- readText file
      pure
        ( case map (_.recipe) (decodeFlow text) of
            Left _ -> []
            Right recipe -> [ { workspace: ws, run, recipe } ]
        )

-- A number of minutes as it reads: a hundredth at the most (`2.5`, `3.25`, `25.75`).
minutesText :: Number -> String
minutesText m = show (toNumber (round (m * 100.0)) / 100.0)

-- The stages, one line each.
stagesText :: Array Stage -> Array String
stagesText = map one
  where
  one s =
    "  " <> s.stage <> ": " <> show s.jobs <> " job(s); the most used " <> show s.most <> " token(s); the longest took " <> minutesText s.minutes
      <> " minute(s); the limit " <> show (limitOf s.most) <> " token(s)"

-- The stages as JSON (version 1).
stagesJson :: String -> Array Stage -> Int -> Json
stagesJson dir stages unread =
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "ledgerDir", v: jStr dir }
      , { k: "stages", v: jArr (map stageJson stages) }
      , { k: "unread", v: jInt unread }
      ]
  )
  where
  stageJson s =
    enc
      [ { k: "stage", v: jStr s.stage }
      , { k: "jobs", v: jInt s.jobs }
      , { k: "most", v: jInt s.most }
      , { k: "minutes", v: jNum s.minutes }
      , { k: "limit", v: jInt (limitOf s.most) }
      ]

-- `flow limits`: read only. The committed ledgers under `--ledger-dir`, or under the folder of the
-- agents (`--agents-dir`, `agents` by default). Exit 0; 2 when they cannot be read.
limits :: Flags -> Effect Unit
limits flags = do
  r <- usesOf ledgerDir
  case r of
    Left why -> do
      error ("adw-flow: the committed ledgers under " <> ledgerDir <> " cannot be read: " <> why)
      setExitCode 2
    Right { uses, unread } -> do
      let
        stages = stagesOf uses

        said =
          [ "the limits of a job of a model, measured from the committed ledgers under " <> ledgerDir ]
            <> stagesText stages
            <> ( if length stages == 0 then
                  [ "  no job of a model that reported its usage is recorded there: no limit is measured (a job ends at what remains of the allowance of tokens of its task)" ]
                else
                  []
              )
            <> ( if unread > 0 then
                  [ show unread <> " record(s) there could not be read: none of them is counted" ]
                else
                  []
              )
      if on "--json" flags then log (stringify (stagesJson ledgerDir stages unread))
      else log (joinWith "\n" said)
      setExitCode 0
  where
  ledgerDir = valueOf "--ledger-dir" (valueOf "--agents-dir" "agents" flags <> "/ledger") flags
