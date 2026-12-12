-- ADW.Recording — reads a recording (JSON) into observations. This is the
-- boundary: every value is checked here and a recording with a missing field,
-- a value of another kind or an unknown name is refused whole. Pure.
--
-- A recording is
--   { "basis": "observed" | "synthetic"
--   , "run": "issue-452"
--   , "note": "..."
--   , "unknowns": [ "..." ]
--   , "entries": [ { "source": "...", "at": "YYYY-MM-DDTHH:MM:SS" | "", "kind": "...", ...fields } ]
--   }
-- In an observed recording every entry names its source; the first entry is
-- run-started and names the run of the header; the history of the requests
-- stands on its own (checkHistory).
module ADW.Recording (Recording, decodeRecording) where

import Prelude

import Data.Argonaut.Core (Json, toArray, toNumber, toObject, toString)
import Data.Array (find, index, mapWithIndex, uncons)
import Data.Either (Either(..), note)
import Data.Int (fromNumber)
import Data.Maybe (Maybe(..), isJust)
import Data.String.Common (joinWith, null)
import Data.Traversable (traverse)
import Foreign.Object (Object, lookup)

import ADW.Event (Decision, Entry, Grade, Observation(..), Subject(..), observationName, subjectName)
import ADW.Replay (Basis(..), basisName)
import ADW.Workflow (CandidateChange(..), CheckKind(..), CheckOutcome(..), Variant(..), Verdict(..), checkName, variantName, verdictName)

type Recording =
  { basis :: Basis
  , run :: String
  , note :: String
  , unknowns :: Array String
  , entries :: Array Entry
  }

decodeRecording :: Json -> Either String Recording
decodeRecording j = do
  o <- object "the recording" j
  basis <- pick "basis" [ { k: basisName Observed, v: Observed }, { k: basisName Synthetic, v: Synthetic } ] o
  run <- str "run" o
  noteText <- str "note" o
  unknowns <- strs "unknowns" o
  raw <- field "entries" toArray o
  entries <- traverse (entry basis) (mapWithIndex (\i x -> { i: i + 1, x }) raw)
  _ <- case index entries 0 of
    Just e | started e -> Right unit
    _ -> Left "entry 1: a recording begins with run-started"
  _ <- checkHistory run entries
  pure { basis, run, note: noteText, unknowns, entries }
  where
  started e = case e.o of
    RunStarted _ -> true
    _ -> false

-- The history of the requests must stand on its own: a request is asked for
-- once, started once and ended once, and nothing speaks of a request that was
-- never asked for. The fold of ADW.State would merge two entries that name one
-- request without a word, so they are refused here. The run an entry names is
-- the run of the header.
checkHistory :: String -> Array Entry -> Either String Unit
checkHistory runId entries = go 1 [] entries
  where
  go _ _ [] = Right unit
  go n known entries' = case uncons entries' of
    Nothing -> Right unit
    Just { head: e, tail: rest } -> do
      known' <- judge n known e
      go (n + 1) known' rest

  judge n known e = case e.o of
    RunStarted { run: r }
      | r /= runId -> Left (why n e "names another run than the header of the recording")
      | n > 1 -> Left (why n e "a run is started twice")
      | otherwise -> Right known
    CheckRequested { request } ->
      if isJust (knownRequest request known) then
        Left (why n e ("the request `" <> request <> "` is asked for twice"))
      else
        Right (known <> [ { request, started: false, ended: false } ])
    CheckStarted { request } ->
      ofRequest n e request known startedProblem markStarted
    CheckFinished { request } ->
      ofRequest n e request known endedProblem markEnded
    CheckRefused { request } ->
      ofRequest n e request known refusedProblem markEnded
    CheckWaited { request } ->
      ofRequest n e request known waitedProblem identity
    CheckAbandoned { request } ->
      ofRequest n e request known refusedProblem markEnded
    Reconciled { about } ->
      if about /= "" && not (isJust (knownRequest about known)) then
        Left (why n e ("reconciles the request `" <> about <> "`, which was never asked for"))
      else
        Right known
    _ -> Right known

  markStarted = \k -> k { started = true }

  markEnded = \k -> k { ended = true }

  startedProblem k
    | k.started = Just "is started twice"
    | k.ended = Just "is started after its end"
    | otherwise = Nothing

  endedProblem k
    | k.ended = Just "is ended twice"
    | not k.started = Just "ends without a start"
    | otherwise = Nothing

  refusedProblem k
    | k.started = Just "is refused after a start"
    | k.ended = Just "is refused after its end"
    | otherwise = Nothing

  waitedProblem k
    | k.ended = Just "waits after its end"
    | otherwise = Nothing

  -- The entry speaks of a request: it is on record, and `problem` says whether
  -- it can stand; then the request is written on as `write` says.
  ofRequest n e request known problem write =
    case knownRequest request known of
      Nothing -> Left (why n e ("speaks of the request `" <> request <> "`, which was never asked for"))
      Just k -> case problem k of
        Just text -> Left (why n e ("the request `" <> request <> "` " <> text))
        Nothing -> Right (map (\k' -> if k'.request == request then write k' else k') known)

  knownRequest request known = find (\k -> k.request == request) known

  why n e text = "entry " <> show n <> " (" <> observationName e.o <> "): " <> text

-- -- -- the shapes

entry :: Basis -> { i :: Int, x :: Json } -> Either String Entry
entry basis { i, x } = ctx ("entry " <> show i <> ": ") do
  o <- object "not an object" x
  source <- str "source" o
  at <- str "at" o
  kind <- str "kind" o
  obs <- observation o kind
  _ <- if basis == Synthetic || not (null source) then Right unit
    else Left "an entry of an observed recording names no source"
  pure { source, at, o: obs }

observation :: Object Json -> String -> Either String (Observation)
observation o = case _ of
  "run-started" -> do
    run <- str "run" o
    variant <- pick "variant" variants o
    pure (RunStarted { run, variant })
  "decision-recorded" -> DecisionRecorded <$> decision o
  "scope-changed" -> do
    revision <- int "revision" o
    added <- ints "added" o
    decisionId <- str "decision" o
    pure (ScopeChanged { revision, added, decision: decisionId })
  "policy-changed" -> (\text -> PolicyChanged { text }) <$> str "text" o
  "candidate-recorded" -> do
    sha <- str "sha" o
    change <- pick "change" changes o
    pure (CandidateRecorded { sha, change })
  "check-requested" -> do
    request <- str "request" o
    check <- pick "check" checks o
    sha <- str "sha" o
    pure (CheckRequested { request, check, sha })
  "check-refused" -> do
    request <- str "request" o
    by <- str "by" o
    pure (CheckRefused { request, by })
  "check-abandoned" -> do
    request <- str "request" o
    by <- str "by" o
    pure (CheckAbandoned { request, by })
  "check-started" -> do
    request <- str "request" o
    loads <- nums "loads" o
    pure (CheckStarted { request, loads })
  "check-waited" -> do
    request <- str "request" o
    seconds <- num "seconds" o
    result <- str "result" o
    pure (CheckWaited { request, seconds, result })
  "check-finished" -> do
    request <- str "request" o
    outcomeName' <- str "outcome" o
    outcome <- case outcomeName' of
      "passed" -> Right Passed
      "failed" -> Right Failed
      "unknown" -> Unknown <$> str "outcomeNote" o
      other -> Left ("field `outcome`: `" <> other <> "` is not passed, failed or unknown")
    seconds <- num "seconds" o
    passed <- int "passed" o
    failed <- int "failed" o
    pure (CheckFinished { request, outcome, seconds, passed, failed })
  "coach-recorded" -> do
    round <- int "round" o
    reader <- str "reader" o
    pure (CoachRecorded { round, reader })
  "grade-recorded" -> GradeRecorded <$> grade o
  "evidence-reviewed" -> do
    verdict <- str "verdict" o
    reader <- str "reader" o
    pure (EvidenceReviewed { verdict, reader })
  "reconciled" -> do
    about <- str "about" o
    text <- str "text" o
    pure (Reconciled { about, text })
  other -> Left ("unknown kind `" <> other <> "`")

decision :: Object Json -> Either String Decision
decision o = do
  idText <- str "id" o
  by <- str "by" o
  subject <- pick "subject" subjects o
  about <- str "about" o
  text <- str "text" o
  pure { id: idText, by, subject, about, text }

grade :: Object Json -> Either String Grade
grade o = do
  round <- int "round" o
  sha <- str "sha" o
  grader <- str "grader" o
  score <- num "score" o
  raw <- field "criteria" toArray o
  criteria <- traverse criterion raw
  high <- int "high" o
  medium <- int "medium" o
  low <- int "low" o
  pure { round, sha, grader, score, criteria, high, medium, low }
  where
  criterion j = ctx "a criterion verdict: " do
    c <- object "not an object" j
    idNumber <- int "id" c
    verdict <- pick "verdict" verdicts c
    pure { id: idNumber, verdict }

-- -- -- names

variants :: Array { k :: String, v :: Variant }
variants =
  [ { k: variantName PlanOnly, v: PlanOnly }
  , { k: variantName PlanReviewBuild, v: PlanReviewBuild }
  , { k: variantName FullGraded, v: FullGraded }
  ]

checks :: Array { k :: String, v :: CheckKind }
checks =
  [ { k: checkName FocusedTests, v: FocusedTests }
  , { k: checkName Typecheck, v: Typecheck }
  , { k: checkName UnitSuite, v: UnitSuite }
  , { k: checkName E2eSweep, v: E2eSweep }
  , { k: checkName BaselineSuite, v: BaselineSuite }
  ]

changes :: Array { k :: String, v :: CandidateChange }
changes =
  [ { k: "first-candidate", v: FirstCandidate }
  , { k: "source-changed", v: SourceChanged }
  , { k: "tests-changed", v: TestsChanged }
  , { k: "prose-changed", v: ProseChanged }
  ]

verdicts :: Array { k :: String, v :: Verdict }
verdicts =
  [ { k: verdictName Met, v: Met }
  , { k: verdictName NotMet, v: NotMet }
  , { k: verdictName NotChecked, v: NotChecked }
  , { k: verdictName NotJudged, v: NotJudged }
  ]

subjects :: Array { k :: String, v :: Subject }
subjects =
  [ { k: subjectName GraderFallback, v: GraderFallback }
  , { k: subjectName Scope, v: Scope }
  , { k: subjectName Policy, v: Policy }
  , { k: subjectName CandidateDisposition, v: CandidateDisposition }
  , { k: subjectName Renewal, v: Renewal }
  , { k: subjectName Resume, v: Resume }
  ]

-- -- -- reading one field

ctx :: forall a. String -> Either String a -> Either String a
ctx prefix (Left e) = Left (prefix <> e)
ctx _ (Right a) = Right a

object :: String -> Json -> Either String (Object Json)
object what j = note (what <> ": not an object") (toObject j)

field :: forall a. String -> (Json -> Maybe a) -> Object Json -> Either String a
field k read o = case lookup k o >>= read of
  Just a -> Right a
  Nothing -> Left ("field `" <> k <> "`: missing, or of another kind")

str :: String -> Object Json -> Either String String
str k o = field k toString o

num :: String -> Object Json -> Either String Number
num k o = field k toNumber o

int :: String -> Object Json -> Either String Int
int k o = do
  n <- num k o
  note ("field `" <> k <> "`: " <> show n <> " is not a whole number") (fromNumber n)

strs :: String -> Object Json -> Either String (Array String)
strs k o = do
  raw <- field k toArray o
  traverse (\x -> note ("field `" <> k <> "`: an element is not a string") (toString x)) raw

nums :: String -> Object Json -> Either String (Array Number)
nums k o = do
  raw <- field k toArray o
  traverse (\x -> note ("field `" <> k <> "`: an element is not a number") (toNumber x)) raw

ints :: String -> Object Json -> Either String (Array Int)
ints k o = do
  raw <- nums k o
  traverse (\x -> note ("field `" <> k <> "`: " <> show x <> " is not a whole number") (fromNumber x)) raw

pick :: forall a. String -> Array { k :: String, v :: a } -> Object Json -> Either String a
pick k table o = do
  x <- str k o
  case find (\t -> t.k == x) table of
    Just t -> Right t.v
    Nothing -> Left ("field `" <> k <> "`: `" <> x <> "` is not one of " <> joinWith ", " (map (\t -> t.k) table))
