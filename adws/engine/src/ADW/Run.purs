-- ADW.Run — what a run holds, said from its durable evidence (RFC-056, checkpoint 4):
--   run show --id <workspace> [--run <run>] [--json]
-- Everything here is READ from the files of the run, and nothing is written:
--   the journal: the records of the ledger of the run, in the order they were written;
--   the attempts: by their stage and their number, as the ledger settled them (a number
--   whose folder is there and whose reservation is not in the ledger is said so);
--   the usage: folded from the settled records, once by attempt, by the same fold as
--   `task status` (nothing is counted twice);
--   the cost: the credits that were reported, summed once, with who reported them; and
--   what the CLIs estimated in dollars, kept apart (an estimate is not a credit);
--   the private record of each job of a model (job.json: counts only), read to check
--   that its model and its tokens are those of the ledger.
-- The prompt, the answer and the raw output of a job are not read, and nothing of them
-- is said here.
module ADW.Run
  ( showRun
  ) where

import Prelude

import Data.Argonaut.Core (Json)
import Data.Array (concat, elem, filter, length, mapMaybe, nub, null, sortBy)
import Data.Either (Either(..), either)
import Data.Foldable (sum)
import Data.Maybe (Maybe(..), isJust)
import Data.String.Common (joinWith)
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Class.Console (log)
import Foreign.Object (lookup)
import Node.Process (setExitCode)

import ADW.Args (Flags, givenOrNothing, on, refuseWith, valueOf)
import ADW.Host (listDir, pathExists, readText)
import ADW.Json (compact, decInt, decObj, decStr, enc, jArr, jBool, jInt, jNull, jNum, jStr, parse, stringify)
import ADW.Route (utcStamp)
import ADW.Task.Decide (Group, usageOf, used)
import ADW.Task.Ledger (Attempt, Line, Task, foldLines, unknownCredits, unknownTokens)
import ADW.Task.Run (Ctx, ctxOf, readLedgerLines)
import ADW.Workspace (Run, Workspace, attemptName, attemptsOf, readWorkspace, resolveRun, runDir)

-- -- -- the journal

-- The records of the ledger, one line each, in the order they were written. Under a
-- reservation, why the job went where it went (its note).
journalLines :: Array Line -> Array String
journalLines records = [ "journal (" <> show (length records) <> " record(s), in the order they were written):" ] <> concat (map recordLines records)

recordLines :: Line -> Array String
recordLines l = [ utcStamp l.at <> "  " <> l.kind <> req <> whereIs <> what ] <> noteLines
  where
  req = if l.request == "" then "" else " " <> l.request

  whereIs = if l.stage == "" then "" else " [" <> l.stage <> "/" <> attemptName l.attempt <> "]"

  tokensSaid = if l.tokens == unknownTokens then ", no token allowance" else ", " <> show l.tokens <> " tokens"

  creditsSaid = if l.credits == unknownCredits then "" else ", " <> show l.credits <> " USD"

  bySaid = if l.by == "" then "" else " by " <> l.by

  what = case l.kind of
    "task-opened" -> ": opened with " <> show l.calls <> " calls, " <> show l.timeMs <> " ms" <> tokensSaid <> bySaid
    "resumed" -> ": worked in again" <> bySaid
    "reserved" -> ": reserved for " <> l.role <> " " <> l.provider <> "/" <> l.model <> ": " <> show l.calls <> " call, " <> show l.timeMs <> " ms" <> tokensSaid
    "settled" ->
      ": settled (exit " <> show l.exitCode <> "): " <> show l.timeMs <> " ms"
        <> (if l.tokens == unknownTokens then "; tokens not reported (the reservation stays charged)" else "; " <> show l.tokens <> " tokens")
        <> (if l.credits == unknownCredits then "; credits unknown" else "; " <> show l.credits <> " USD, by " <> (if l.costSource == "" then "the receipt" else l.costSource))
        <> (if l.how == "abandoned" then "; as abandoned, by a reconciliation" else "")
    "denied" -> ": denied (" <> l.rule <> "): " <> l.reason
    "held" -> ": held (" <> l.rule <> "): " <> l.reason
    "extended" -> ": extended" <> bySaid <> ": " <> l.reason
    "approved" -> ": a new tool approved" <> bySaid <> " for " <> l.request <> ": " <> l.note
    "delegation" -> ": the result was " <> l.used
    "reported" -> ": a usage reported by hand for " <> l.request <> ": " <> show l.tokens <> " tokens" <> creditsSaid
    "warned" -> ": warned at 80 per cent of the " <> l.resource <> " allowance"
    other -> ": " <> other

  noteLines =
    if l.kind /= "reserved" || l.note == "" || l.note == "new-tool" then []
    else [ "    why: " <> l.note ]

-- -- -- the attempts, by stage

-- One attempt of a stage. `none`: its number was taken (its folder is there) and no
-- reservation of it is in the ledger.
type AttemptView =
  { attempt :: Int
  , request :: String
  , state :: String
  , role :: String
  , provider :: String
  , model :: String
  , exitCode :: Int
  , tokens :: Int
  }

type StageView =
  { stage :: String
  , attempts :: Array AttemptView
  }

viewOf :: Attempt -> AttemptView
viewOf a =
  { attempt: a.attempt
  , request: a.request
  , state: a.state
  , role: a.role
  , provider: a.provider
  , model: a.model
  , exitCode: a.exitCode
  , tokens: a.tokens
  }

-- The stages of a run: those the ledger knows, and those its folders hold.
stageViews :: String -> Task -> Effect (Array StageView)
stageViews stages t = do
  names <- listDir stages
  folderNumbers <- traverse (\stage -> map (\numbers -> { stage, numbers }) (attemptsOf (stages <> "/" <> stage))) names
  pure
    ( sortBy (\a b -> compare a.stage b.stage)
        (map (view folderNumbers) (nub (ledgerStages <> map (_.stage) folderNumbers)))
    )
  where
  ledgerStages = nub (map (_.stage) (filter (\a -> a.stage /= "") t.attempts))

  ofStage stage = filter (\a -> a.stage == stage) t.attempts

  view folderNumbers stage =
    let
      reserved = map (_.attempt) (ofStage stage)

      taken = case filter (\f -> f.stage == stage) folderNumbers of
        [ f ] -> f.numbers
        _ -> []
    in
      { stage
      , attempts:
          sortBy (\a b -> compare a.attempt b.attempt)
            ( map viewOf (ofStage stage)
                <> map (\n -> { attempt: n, request: "", state: "none", role: "", provider: "", model: "", exitCode: 0, tokens: unknownTokens })
                    (filter (\n -> not (elem n reserved)) taken)
            )
      }

-- -- -- the private record of a job of a model, read to be checked against the ledger

type Evidence =
  { stage :: String
  , attempt :: Int
  , request :: String
  , tool :: String
  , model :: String
  , tokens :: Int
  , estimatedMilliUsd :: Maybe Int -- what the CLI estimated, in thousandths of a dollar: not credits
  , matchesLedger :: Boolean
  }

evidenceOf :: Ctx -> Task -> Effect (Array Evidence)
evidenceOf ctx t = concat <$> traverse read (filter (\a -> a.stage /= "" && a.provider /= "unknown" && a.state /= "denied") t.attempts)
  where
  read a = do
    let
      file = ctx.stages <> "/" <> a.stage <> "/" <> attemptName a.attempt <> "/private/job.json"
    there <- pathExists file
    if not there then pure []
    else do
      text <- readText file
      pure case parse text >>= decObj "job.json" of
        Left why ->
          [ { stage: a.stage, attempt: a.attempt, request: a.request, tool: "(not read: " <> why <> ")", model: "", tokens: unknownTokens
            , estimatedMilliUsd: Nothing, matchesLedger: false
            }
          ]
        Right o ->
          let
            said key = either (const "") identity (decStr key o)

            count key u = either (const unknownTokens) identity (decInt key u)

            tokens = case lookup "tokens" o of
              Just j -> case parse (compact j) >>= decObj "tokens" of
                Right u -> count "inputTokens" u + count "outputTokens" u
                Left _ -> unknownTokens
              Nothing -> unknownTokens

            model = said "model"

            estimate = either (const Nothing) Just (decInt "estimatedMilliUsd" o)
          in
            [ { stage: a.stage, attempt: a.attempt, request: a.request, tool: said "tool", model, tokens, estimatedMilliUsd: estimate
              , matchesLedger: model == a.model && tokens == a.tokens
              }
            ]

-- -- -- the usage and the cost, each summed once

type Cost =
  { creditsKnown :: Maybe Number
  , creditsUnknown :: Int
  , sources :: Array String
  , estimatesMilliUsd :: Maybe Int
  , evidence :: Array Evidence
  }

-- The credits that were reported are summed once, over the groups of usage (the same fold
-- as the status); the attempts whose credits nobody reported are counted, never read as
-- zero. The estimates of the CLIs are kept apart: they are not credits, and no bill.
costOf :: Task -> Array Evidence -> Cost
costOf t evidence =
  let
    groups = usageOf t

    withKnown = filter (\g -> g.creditsUnknown /= g.attempts) groups

    estimates = mapMaybe (_.estimatedMilliUsd) evidence
  in
    { creditsKnown: if null withKnown then Nothing else Just (sum (map (_.creditsKnown) withKnown))
    , creditsUnknown: sum (map (_.creditsUnknown) groups)
    , sources: nub (map (_.costSource) (filter (\a -> a.costSource /= "") t.attempts))
    , estimatesMilliUsd: if null estimates then Nothing else Just (sum estimates)
    , evidence
    }

-- -- -- the report

type Report =
  { agents :: String
  , workspace :: Workspace
  , run :: Run
  , task :: Task
  , records :: Array Line
  , stages :: Array StageView
  , cost :: Cost
  }

reportOf :: Ctx -> Workspace -> Run -> Effect (Either String Report)
reportOf ctx w r = do
  recordsE <- readLedgerLines ctx
  case recordsE of
    Left why -> pure (Left why)
    Right records -> case foldLines records of
      Left why -> pure (Left why)
      Right t -> do
        stages <- stageViews ctx.stages t
        evidence <- evidenceOf ctx t
        pure (Right { agents: ctx.agents, workspace: w, run: r, task: t, records, stages, cost: costOf t evidence })

resumedOf :: Array Line -> Int
resumedOf records = length (filter (\l -> l.kind == "resumed") records)

linesFor :: Report -> Array String
linesFor p =
  [ "the run " <> p.run.id <> " of the workspace " <> p.workspace.id <> " (" <> p.run.createdAt <> ", its run number " <> show p.run.sequence <> "): "
      <> (if p.run.description == "" then "(no description)" else p.run.description)
      <> (if resumedOf p.records > 0 then "; worked in again " <> show (resumedOf p.records) <> " time(s)" else "")
  , "its files: " <> runDirOf <> "/ (run.json, p2-task/, stages/)"
  , "allowance: " <> show t.calls <> " calls, " <> show t.timeMs <> " ms" <> allowanceTokens
      <> "; used (settled and reserved): " <> show u.calls <> " calls, " <> show u.timeMs <> " ms"
      <> (if t.tokens == unknownTokens then "" else ", " <> show u.tokens <> " tokens")
      <> "; " <> (if isJust t.held then "HELD" else "not held")
  ]
    <> stageLines
    <> journalLines p.records
    <> [ "usage by role, provider and model (each attempt once):" ] <> concat (map groupLines (usageOf t))
    <> costLines p.cost
  where
  t = p.task

  u = used t

  runDirOf = runDir p.agents p.workspace.id p.run.id

  allowanceTokens = if t.tokens == unknownTokens then ", no token allowance" else ", " <> show t.tokens <> " tokens"

  stageLines =
    [ "attempts by stage (" <> show (length p.stages) <> " stage(s)):"
    ] <> concat (map stageLinesFor p.stages)

  stageLinesFor v =
    [ "  " <> v.stage <> ": " <> (if null v.attempts then "(no attempt)" else joinWith "; " (map attemptLine v.attempts)) ]

  attemptLine a = case a.state of
    "none" -> attemptName a.attempt <> " (no reservation in the ledger: taken and given back, or never reserved)"
    _ ->
      attemptName a.attempt <> " " <> a.request <> " " <> a.state
        <> (if a.provider /= "" && a.provider /= "unknown" then " " <> a.provider <> "/" <> a.model else "")
        <> (if a.state == "settled" then " (exit " <> show a.exitCode <> ")" else "")
        <> (if a.tokens == unknownTokens then "" else ", " <> show a.tokens <> " tokens")

groupLines :: Group -> Array String
groupLines g =
  [ "  " <> g.role <> ", " <> g.provider <> ", " <> g.model <> ": " <> show g.attempts <> " attempt(s), " <> show g.calls <> " call(s), " <> show g.timeMs <> " ms"
      <> "; tokens charged " <> show g.tokensCharged <> " (reported " <> show g.tokensReported
      <> (if g.tokensUnknown > 0 then "; " <> show g.tokensUnknown <> " attempt(s) not reported, their reservation charged" else "")
      <> ")"
  , "    credits " <> (if g.creditsUnknown == g.attempts then "unknown" else show g.creditsKnown <> " USD known, " <> show g.creditsUnknown <> " unknown")
  ]

costLines :: Cost -> Array String
costLines c =
  [ "cost: "
      <> (case c.creditsKnown of
          Just known -> show known <> " USD of credits reported, by " <> joinWith ", " c.sources
          Nothing -> "no credits were reported (" <> show c.creditsUnknown <> " attempt(s): unknown, never read as zero)")
      <> "; the estimates of the CLIs are kept apart: "
      <> (case c.estimatesMilliUsd of
          Just milli -> show milli <> " milli-USD over " <> show (length (filter (\e -> e.estimatedMilliUsd /= Nothing) c.evidence)) <> " job(s) (an estimate by a price table: not credits, and no bill)"
          Nothing -> "none")
  ]
    <> evidenceLines
  where
  evidenceLines =
    if null c.evidence then []
    else
      [ "the private record of each job of a model (job.json: counts only), read against the ledger:" ]
        <> map said c.evidence

  said e =
    "  " <> e.stage <> "/" <> attemptName e.attempt <> " " <> e.request <> ": " <> e.tool <> ", the model " <> e.model <> ", "
      <> (if e.tokens == unknownTokens then "tokens unknown" else show e.tokens <> " tokens")
      <> (if e.matchesLedger then " (the same as in the ledger)" else " (NOT the same as in the ledger)")
      <> "; the estimate of the CLI: " <> (case e.estimatedMilliUsd of
          Just milli -> show milli <> " milli-USD"
          Nothing -> "none")

jsonOf :: Report -> Json
jsonOf p =
  enc
    [ { k: "workspace", v: jStr p.workspace.id }
    , { k: "run", v: jStr p.run.id }
    , { k: "createdAt", v: jStr p.run.createdAt }
    , { k: "sequence", v: jInt p.run.sequence }
    , { k: "description", v: jStr p.run.description }
    , { k: "resumed", v: jInt (resumedOf p.records) }
    , { k: "stages", v: jArr (map stageJson p.stages) }
    , { k: "journal", v: jArr (map recordJson p.records) }
    , { k: "usage", v: jArr (map groupJson (usageOf p.task)) }
    , { k: "cost", v: costJson p.cost }
    ]
  where
  stageJson v = enc
    [ { k: "stage", v: jStr v.stage }
    , { k: "attempts", v: jArr (map attemptJson v.attempts) }
    ]

  attemptJson a = enc
    [ { k: "attempt", v: jInt a.attempt }
    , { k: "request", v: jStr a.request }
    , { k: "state", v: jStr a.state }
    , { k: "role", v: jStr a.role }
    , { k: "provider", v: jStr a.provider }
    , { k: "model", v: jStr a.model }
    , { k: "exitCode", v: jInt a.exitCode }
    , { k: "tokens", v: if a.tokens == unknownTokens then jNull else jInt a.tokens }
    ]

  recordJson l = enc
    [ { k: "at", v: jStr (utcStamp l.at) }
    , { k: "kind", v: jStr l.kind }
    , { k: "request", v: jStr l.request }
    , { k: "stage", v: jStr l.stage }
    , { k: "attempt", v: jInt l.attempt }
    , { k: "role", v: jStr l.role }
    , { k: "provider", v: jStr l.provider }
    , { k: "model", v: jStr l.model }
    , { k: "tokens", v: if l.tokens == unknownTokens then jNull else jInt l.tokens }
    ]

  groupJson g = enc
    [ { k: "role", v: jStr g.role }
    , { k: "provider", v: jStr g.provider }
    , { k: "model", v: jStr g.model }
    , { k: "attempts", v: jInt g.attempts }
    , { k: "calls", v: jInt g.calls }
    , { k: "timeMs", v: jInt g.timeMs }
    , { k: "tokensCharged", v: jInt g.tokensCharged }
    , { k: "tokensReported", v: jInt g.tokensReported }
    , { k: "tokensUnknown", v: jInt g.tokensUnknown }
    , { k: "creditsKnown", v: if g.creditsUnknown == g.attempts then jNull else jNum g.creditsKnown }
    , { k: "creditsUnknown", v: jInt g.creditsUnknown }
    ]

  costJson c = enc
    [ { k: "creditsKnown", v: maybeJson jNum c.creditsKnown }
    , { k: "creditsUnknown", v: jInt c.creditsUnknown }
    , { k: "sources", v: jArr (map jStr c.sources) }
    , { k: "estimatesMilliUsd", v: maybeJson jInt c.estimatesMilliUsd }
    , { k: "evidence", v: jArr (map evidenceJson c.evidence) }
    ]

  evidenceJson e = enc
    [ { k: "stage", v: jStr e.stage }
    , { k: "attempt", v: jInt e.attempt }
    , { k: "request", v: jStr e.request }
    , { k: "tool", v: jStr e.tool }
    , { k: "model", v: jStr e.model }
    , { k: "tokens", v: if e.tokens == unknownTokens then jNull else jInt e.tokens }
    , { k: "estimatedMilliUsd", v: maybeJson jInt e.estimatedMilliUsd }
    , { k: "matchesLedger", v: jBool e.matchesLedger }
    ]

maybeJson :: forall a. (a -> Json) -> Maybe a -> Json
maybeJson _ Nothing = jNull
maybeJson f (Just a) = f a

-- -- -- the command

showRun :: Flags -> Effect Unit
showRun flags = do
  let
    agents = valueOf "--agents-dir" "agents" flags

    id = valueOf "--id" "" flags
  if id == "" then refuseWith "adw-run" "no --id <workspace>" else pure unit
  wE <- readWorkspace agents id
  case wE of
    Left why -> do
      refuseWith "adw-run" why
      setExitCode 1
    Right w -> do
      rE <- resolveRun agents id (givenOrNothing (valueOf "--run" "" flags))
      case rE of
        Left why -> do
          refuseWith "adw-run" why
          setExitCode 1
        Right r -> do
          ctxE <- ctxOf agents id (Just r.id)
          case ctxE of
            Left why -> do
              refuseWith "adw-run" why
              setExitCode 1
            Right ctx -> do
              pE <- reportOf ctx w r
              case pE of
                Left why -> do
                  refuseWith "adw-run" ("the run cannot be read: " <> why)
                  setExitCode 1
                Right p -> do
                  if on "--json" flags then log (stringify (jsonOf p))
                  else log (joinWith "\n" (linesFor p))
                  setExitCode 0
