-- ADW.Flow.Loop — the bounded loop of build, verify, review and correct (RFC-056 §3 and
-- §4, checkpoint 7). Pure.
--
-- The loop is driven by typed outcomes and actual receipts, never by a sentence: a check
-- ends with the exit code of its receipt; a review ends with a VERDICT that is read
-- strictly and refused when it is malformed or inconsistent; a coach ends with a plan
-- that covers every finding. Each round pins the candidate (the tree of the worktree), and
-- nothing is reviewed or checked finally on a candidate that changed under it.
--
-- What is stored, and what is computed:
--   agents/<workspace>/runs/<run>/loop.jsonl   append-only: one event a line, in order
--   the ledger of the run                        every reservation and settlement
--   where the loop stands (the phase) is COMPUTED by folding the journal
module ADW.Flow.Loop
  ( Finding
  , Verdict
  , Coach
  , CoachAsked
  , Phase(..)
  , Event
  , Loop
  , bar
  , maxRounds
  , reopenCap
  , afterFinalChecks
  , severities
  , blankEvent
  , emptyLoop
  , limitFrom
  , againLimit
  , askId
  , baseId
  , parseVerdict
  , parseCoach
  , withLoop
  , requestId
  , phaseName
  , ruleSaid
  , encodeEvent
  , decodeEvent
  , foldEvents
  , step
  , verdictFormat
  , coachFormat
  ) where

import Prelude

import Data.Argonaut.Core (Json, toArray)
import Data.Array ((:), all, drop, elem, filter, foldl, length, nub, uncons)
import Data.Either (Either(..), either, note)
import Data.Maybe (Maybe(..))
import Data.Int (ceil, toNumber)
import Data.String (contains, drop, indexOf, lastIndexOf, take) as Str
import Data.String.Common (joinWith, trim)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Foreign.Object (Object, lookup, member)

import ADW.Flow (Criterion, Recipe, StepKind(..))
import ADW.Route (Role(..))
import ADW.Json (compact, decArrStr, decBool, decInt, decNum, decObj, decStr, enc, jArr, jInt, jNum, jStr, parse)

-- -- -- what the operator pins

-- The score a candidate is accepted at (out of 10), and the rounds a loop may run.
bar :: Int
bar = 9

maxRounds :: Int
maxRounds = 10

-- The times a blocked loop is opened again in one run (#519, #559: a blocked run is continued,
-- never begun again), and a loop that failed its final checks (#797). Then the command is
-- refused and a new run is a decision.
reopenCap :: Int
reopenCap = 3

-- The rule that ends a loop whose final checks failed, and the reason of the correction that
-- follows when the loop is opened again after it (#797).
afterFinalChecks :: String
afterFinalChecks = "final-checks-failed"

severities :: Array String
severities = [ "blocking", "major", "minor" ]

-- How far over the most a limit of tokens in flight sits, and how it is rounded: ONE number for the limit of a
-- stage measured from the ledgers (ADW.Flow.Limits) and for the limit of a job asked again.
margin :: Number
margin = 1.5

-- A limit from the most a job used: the most x `margin`, rounded up to a thousand.
limitFrom :: Int -> Int
limitFrom most = thousands (ceil (toNumber most * margin))
  where
  thousands n = n - mod n 1000 + (if mod n 1000 > 0 then 1000 else 0)

-- The limit a job of the loop is ASKED AGAIN at (#739, #741): its limit of tokens in flight ended it, so it
-- needed MORE than it reported (a lower bound). It counts for twice what it reported, as in the measure of its
-- stage (ADW.Flow.Limits): three times what it reported, rounded up to a thousand. 298,000 ended `coach.2` of
-- run 2 of #499 at 308,523; by half of itself the next limit was 463,000, and it ended `coach.4` at 483,359.
againLimit :: Int -> Int
againLimit reported = limitFrom (2 * reported)

-- -- -- the verdict and the plan of the coach

type Finding =
  { id :: String
  , criterion :: String -- the criterion the finding is about
  , severity :: String
  , location :: String
  , what :: String
  , evidence :: String -- what was read or observed: the lines quoted, or the input and the wrong output
  }

type Verdict =
  { score :: Int
  , criteria :: Array { id :: String, met :: Boolean, evidence :: String }
  , findings :: Array Finding
  }

type Coach =
  { finding :: String
  , classOf :: String -- the defect class: the kind of defect, named so that every place of that class is found
  , locations :: Array String
  , correction :: String
  }

-- The first JSON object of a text (an answer may surround it with prose or a fence): from
-- its first brace to its last.
objectIn :: String -> Either String (Object Json)
objectIn text = case Str.indexOf (Pattern "{") text, Str.lastIndexOf (Pattern "}") text of
  Just from, Just upto
    | upto > from -> parse (Str.take (upto - from + 1) (Str.drop from text)) >>= decObj "not a JSON object"
  _, _ -> Left "no JSON object in the answer"

-- The verdict of a review, read strictly. The answer must hold one JSON object under
-- `verdict`. Every criterion the operator pinned has its verdict, once, and no other id is
-- there; a finding names a criterion, with a severity that is known and an id of its own.
-- A score at or over the bar with a blocking or major finding, or with a criterion not
-- met, is inconsistent: a 9 with a blocking finding is not a 9. Below the bar, a verdict
-- with nothing found and everything met says nothing: inconsistent too.
parseVerdict :: Array Criterion -> String -> Either String Verdict
parseVerdict pinned text = do
  o <- objectIn text
  v <-
    note "no `verdict` in the answer" (lookup "verdict" o)
      >>= \j -> parse (compact j) >>= decObj "`verdict` is not an object"
  score <- decInt "score" v
  _ <- if score >= 0 && score <= 10 then Right unit else Left ("the score " <> show score <> " is not between 0 and 10")
  cs <- note "field `criteria`: missing, or not an array" (lookup "criteria" v >>= toArray) >>= traverse oneCriterion
  fs <- note "field `findings`: missing, or not an array" (lookup "findings" v >>= toArray) >>= traverse oneFinding
  let
    ids = map (_.id) cs

    wanted = map (_.id) pinned

    findingIds = map (_.id) fs

    heavy = length (filter (\f -> f.severity == "blocking" || f.severity == "major") fs) > 0

    unmet = length (filter (not <<< _.met) cs) > 0
  _ <- if length ids == length (nub ids) then Right unit else Left "a criterion has a verdict twice"
  _ <-
    if all (\i -> elem i wanted) ids && all (\i -> elem i ids) wanted then Right unit
    else Left ("the verdict is not about the criteria pinned (" <> joinWith ", " wanted <> "): it names " <> joinWith ", " ids)
  _ <- if length findingIds == length (nub findingIds) then Right unit else Left "a finding has an id twice"
  _ <- if all (\f -> elem f.criterion ids && f.id /= "") fs then Right unit else Left "a finding names no criterion of the verdict, or has no id"
  if score >= bar && heavy then Left ("inconsistent: the score " <> show score <> " with a blocking or major finding")
  else if score >= bar && unmet then Left ("inconsistent: the score " <> show score <> " with a criterion not met")
  else if score < bar && length fs == 0 && not unmet then Left ("inconsistent: the score " <> show score <> " with nothing found and every criterion met")
  else Right { score, criteria: cs, findings: fs }
  where
  oneCriterion j = do
    c <- parse (compact j) >>= decObj "a criterion"
    id <- decStr "id" c
    met <- decBool "met" c
    evidence <- decStr "evidence" c
    pure { id, met, evidence }

  oneFinding j = do
    f <- parse (compact j) >>= decObj "a finding"
    id <- decStr "id" f
    criterion <- decStr "criterion" f
    severity <- decStr "severity" f
    _ <- if elem severity severities then Right unit else Left ("the severity `" <> severity <> "` is not one of " <> joinWith ", " severities)
    location <- decStr "location" f
    what <- decStr "what" f
    -- A finding without what was read or observed is a claim, not a finding.
    -- Missing or blank: said the same, by the finding it is about.
    let
      evidence = either (const "") identity (decStr "evidence" f)

    _ <-
      if trim evidence /= "" then Right unit
      else Left ("the finding " <> id <> " has no evidence: say what you read, or the input and the wrong output you observed")
    pure { id, criterion, severity, location, what, evidence }

-- The plan of the coach, read strictly: one entry for every finding of the verdict, none
-- for an id that is not a finding, each naming the defect class, every location of that
-- class and the smallest correction that covers the class.
parseCoach :: Verdict -> String -> Either String (Array Coach)
parseCoach v text = do
  o <- objectIn text
  js <- note "no `coach` list in the answer" (lookup "coach" o >>= toArray)
  plan <- traverse one js
  let
    ids = map (_.finding) plan

    wanted = map (_.id) v.findings
  _ <- if length ids == length (nub ids) then Right unit else Left "a finding is in the plan twice"
  _ <-
    if all (\i -> elem i wanted) ids && all (\i -> elem i ids) wanted then Right unit
    else Left "the plan does not cover every finding of the verdict, or names one that is not a finding"
  pure plan
  where
  one j = do
    c <- parse (compact j) >>= decObj "an entry of the plan"
    finding <- decStr "finding" c
    classOf <- nonEmpty "class" c
    locations <- decArrStr "locations" c
    _ <- if length locations > 0 then Right unit else Left ("the plan names no location for the finding " <> finding)
    correction <- nonEmpty "correction" c
    pure { finding, classOf, locations, correction }

  nonEmpty k o = do
    s <- decStr k o
    _ <- if trim s /= "" then Right unit else Left ("field `" <> k <> "` is empty")
    pure s

-- What a review is asked to give, and what a coach is: the shape, so that nothing is guessed.
verdictFormat :: Array Criterion -> String
verdictFormat pinned = joinWith "\n"
  [ "Your final answer is ONE JSON object, and nothing else:"
  , "{\"verdict\":{\"score\":<0 to 10>,\"criteria\":[{\"id\":\"<id>\",\"met\":<true or false>,\"evidence\":\"<what you read that shows it>\"}],"
      <> "\"findings\":[{\"id\":\"F1\",\"criterion\":\"<id>\",\"severity\":\"blocking|major|minor\",\"location\":\"<file:line>\",\"what\":\"<the defect>\","
      <> "\"evidence\":\"<the lines you read, quoted; or the input and the wrong output you observed>\"}]}}"
  , "The criteria, each once, by these ids and no others: "
      <> joinWith "; " (map (\c -> c.id <> " (" <> c.text <> ")") pinned)
  , "A finding is about one of them, has an id of its own, a severity among blocking, major and minor, a location, what is wrong, and its evidence."
  , "The score agrees with the rest: 9 or 10 only with every criterion met and no blocking or major finding; below 9 only with a finding or a criterion not met."
  , "Report only what you verified. Before you report a finding, read the lines again and make sure they say what you will say they say;"
      <> " for a behaviour you call broken, name the concrete input and the wrong output you observed, or that the code plainly produces. A finding whose evidence does not hold is worse than no finding."
  , "Leave out what you did not verify, what is a guess, what might be a problem in other circumstances, and matters of taste."
  ]

coachFormat :: Verdict -> String
coachFormat v = joinWith "\n"
  [ "Your final answer is ONE JSON object, and nothing else:"
  , "{\"coach\":[{\"finding\":\"<id of a finding>\",\"class\":\"<the defect class>\",\"locations\":[\"<file:line>\",\"<every other place of that class>\"],"
      <> "\"correction\":\"<the smallest correction that covers the whole class>\"}]}"
  , "One entry for every finding, by its id: "
      <> joinWith ", " (map (\f -> f.id <> " (" <> f.severity <> ", " <> f.criterion <> ", " <> f.location <> ": " <> f.what <> ")") v.findings)
  ]

-- -- -- the recipe with the loop in it

-- The recipe with its loop: where a check is followed by a review, the two are one step,
-- the loop, named for the check. A recipe without that pair keeps its steps.
withLoop :: Recipe -> Recipe
withLoop r = r { steps = go r.steps }
  where
  go steps = case uncons steps of
    Nothing -> []
    Just { head: first, tail: rest } -> case uncons rest of
      Just { head: second, tail: more }
        | isCheck first.kind && isReview second.kind -> loop (checkNameOf first.kind) : go more
      _ -> first : go rest

  isCheck (Check _) = true
  isCheck _ = false

  isReview (Model Review _) = true
  isReview _ = false

  checkNameOf (Check n) = n
  checkNameOf _ = ""

  loop name = { name: "loop", title: "the bounded loop of build, verify, review and correct", kind: Loop name }

-- -- -- the journal of the loop

-- Where the loop stands.
data Phase
  = OpenRound Int -- the round is to be opened: the candidate is pinned, then the check runs
  | VerifyRound -- the check of the round runs, once
  | ReviewRound -- the candidate of the round is reviewed
  -- The coach is asked: `below-the-bar` after a review under the bar; `verify-failed` and
  -- `build-failed` after a check or a build of the operator failed twice in a row (#560: the
  -- coach reads what was printed before the block, and one correction follows its plan).
  | CoachRound String
  -- A correction is made: the text is what it answers — what a check or a build printed, the plan
  -- of the coach, or (after final checks that failed: #797) the failures that main has not. In
  -- that last case the round is the one AFTER the round that failed, and the correction is its
  -- first request.
  | CorrectRound String
  | FinalChecks -- accepted: the final checks run once, on the candidate that was accepted
  | Over String String -- the loop is over: verified | failed | blocked, and by which rule

derive instance eqPhase :: Eq Phase

-- The name of a phase, as a test shows it.
instance showPhase :: Show Phase where
  show (OpenRound r) = "(OpenRound " <> show r <> ")"
  show VerifyRound = "VerifyRound"
  show ReviewRound = "ReviewRound"
  show (CoachRound why) = "(CoachRound " <> show why <> ")"
  show (CorrectRound why) = "(CorrectRound " <> show why <> ")"
  show FinalChecks = "FinalChecks"
  show (Over state rule) = "(Over " <> show state <> " " <> show rule <> ")"

phaseName :: Phase -> String
phaseName (OpenRound r) = "the opening of round " <> show r
phaseName VerifyRound = "the check of the round"
phaseName ReviewRound = "the verdict of the round"
phaseName (CoachRound _) = "the plan of the coach"
phaseName (CorrectRound why)
  | why == afterFinalChecks = "the correction after the final checks"
  | otherwise = "the correction (" <> why <> ")"
phaseName FinalChecks = "the final checks"
phaseName (Over _ _) = "nothing: the loop is over"

type Event =
  { seq :: Int
  , at :: Number
  , kind :: String -- round | build | verify | verdict | coach | corrected | final | over | reopened | extended | rejudged
  , round :: Int
  , request :: String
  , exitCode :: Int
  , candidate :: String -- the tree of the worktree, as Git names it
  , score :: Int
  , blocking :: Int
  , major :: Int
  , minor :: Int
  , unmet :: Int
  , findings :: Array String
  , state :: String
  , rule :: String
  , why :: String
  -- Kept since #739: the limit of tokens in flight a job is asked again at (an `extended` event); 0 in every
  -- other event and in a journal written before.
  , limit :: Int
  }

type Loop =
  { round :: Int
  , phase :: Phase
  , scores :: Array Int -- the score of every round that was reviewed, in order
  , verifyFails :: Int -- the checks that failed in a row
  , built :: Int -- the round whose build ended well (-1: none): a round with a build command opens only after it
  , buildFails :: Int -- the builds that failed in a row
  , candidate :: String -- the candidate the round pinned
  , builtOn :: String -- the tree the last build left, as Git names it ("" when none was built)
  , reopened :: Int -- the times a blocked loop was opened again in this run
  -- The request of the phase, asked again (#739): how many times its limit of tokens in flight ended it, and
  -- the limit the last asking is bounded at (0: the rule of every job). Both start again with the phase.
  , again :: Int
  , limit :: Int
  , coach :: Maybe CoachAsked -- the coach asked last
  , seqOf :: Int
  }

emptyLoop :: Loop
emptyLoop = { round: 0, phase: OpenRound 1, scores: [], verifyFails: 0, built: -1, buildFails: 0, candidate: "", builtOn: "", reopened: 0, again: 0, limit: 0, coach: Nothing, seqOf: -1 }

blankEvent :: Event
blankEvent =
  { seq: 0
  , at: 0.0
  , kind: ""
  , round: 0
  , request: ""
  , exitCode: 0
  , candidate: ""
  , score: 0
  , blocking: 0
  , major: 0
  , minor: 0
  , unmet: 0
  , findings: []
  , state: ""
  , rule: ""
  , why: ""
  , limit: 0
  }

-- The id of the request the phase waits for, as the ledger of the run knows it ("" when
-- the phase waits for none: an opening, or the end). The final checks of a round are asked
-- under the id of THAT round, as its check and its review are (SPEC-560, round 2): a loop that
-- is opened again accepts a candidate in a new round, and the final check of the round before
-- must never be read as the check of that tree.
--
-- A CORRECTION is named by what it FOLLOWS (#882, 2026-12-24): `correct.<round>` is the correction
-- that follows a review or a coach of that round — the id every journal has always held for it —
-- and the correction that opens a round after the final checks of the round before failed
-- (#797) is `correct.<round>.after-final`. Before this the two had one name. In the pilot run
-- 698e9b04 the reopening of round 5 wrote `correct.5` (seq 23); the check of round 5 failed; the
-- correction it needed was `correct.5` too — an id the ledger held as settled — so the loop read
-- the old receipt, wrote `corrected` again (seq 27) and launched nothing; the next round opened on
-- the same candidate and the loop was BLOCKED `candidate-unchanged`. The reason is in the phase.
baseId :: Loop -> String
baseId l = case l.phase of
  VerifyRound -> "verify." <> show l.round
  ReviewRound -> "review." <> show l.round
  CoachRound _ -> "coach." <> show l.round
  CorrectRound why -> "correct." <> show l.round <> (if why == afterFinalChecks then ".after-final" else "")
  FinalChecks -> "final." <> show l.round
  _ -> ""

-- The id of the nth asking of a request: the first is the base id (`coach.4`); each asking again, after the
-- limit of tokens in flight ended the one before, is numbered after it (`coach.4.2`, `coach.4.3`): the ledger
-- knows a request by its id and never launches one it knows twice.
askId :: String -> Int -> String
askId base again = if again <= 0 then base else base <> "." <> show (again + 1)

requestId :: Loop -> String
requestId l = askId (baseId l) l.again

encodeEvent :: Event -> String
encodeEvent e = compact
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "seq", v: jInt e.seq }
      , { k: "at", v: jNum e.at }
      , { k: "kind", v: jStr e.kind }
      , { k: "round", v: jInt e.round }
      , { k: "request", v: jStr e.request }
      , { k: "exitCode", v: jInt e.exitCode }
      , { k: "candidate", v: jStr e.candidate }
      , { k: "score", v: jInt e.score }
      , { k: "blocking", v: jInt e.blocking }
      , { k: "major", v: jInt e.major }
      , { k: "minor", v: jInt e.minor }
      , { k: "unmet", v: jInt e.unmet }
      , { k: "findings", v: jArr (map jStr e.findings) }
      , { k: "state", v: jStr e.state }
      , { k: "rule", v: jStr e.rule }
      , { k: "why", v: jStr e.why }
      , { k: "limit", v: jInt e.limit }
      ]
  ) <> "\n"

decodeEvent :: String -> Either String Event
decodeEvent text = do
  o <- parse text >>= decObj "not an event of the loop"
  v <- decInt "v" o
  _ <- if v == 1 then Right unit else Left ("an event of the loop of version " <> show v <> ": this runner reads version 1")
  seq <- decInt "seq" o
  at <- decNum "at" o
  kind <- decStr "kind" o
  _ <-
    if elem kind [ "round", "build", "verify", "verdict", "coach", "corrected", "final", "over", "reopened", "extended", "rejudged" ] then Right unit
      else Left ("unknown kind `" <> kind <> "`")
  round <- decInt "round" o
  request <- decStr "request" o
  exitCode <- decInt "exitCode" o
  candidate <- decStr "candidate" o
  score <- decInt "score" o
  blocking <- decInt "blocking" o
  major <- decInt "major" o
  minor <- decInt "minor" o
  unmet <- decInt "unmet" o
  findings <- decArrStr "findings" o
  state <- decStr "state" o
  rule <- decStr "rule" o
  why <- decStr "why" o
  -- Kept since #739: a journal written before has no limit in its events.
  limit <- if member "limit" o then decInt "limit" o else Right 0
  pure { seq, at, kind, round, request, exitCode, candidate, score, blocking, major, minor, unmet, findings, state, rule, why, limit }

-- One event more. The numbers follow each other, and an event that the phase does not
-- wait for refuses the journal: a loop is never guessed on.
step :: Loop -> Event -> Either String Loop
step l e = do
  _ <- if e.seq == l.seqOf + 1 then Right unit else Left ("event " <> show e.seq <> " does not follow " <> show l.seqOf)
  -- What is asked again belongs to a phase: a phase that changes starts from its first asking.
  next (l { seqOf = e.seq }) >>= \l' -> pure (if l'.phase == l.phase then l' else l' { again = 0, limit = 0 })
  where
  unexpected wanted = Left ("event " <> show e.seq <> " (" <> e.kind <> ") where the loop waited for " <> wanted)

  -- A JOB of the loop whose limit of tokens in flight ended it is asked again (#739): the event `extended`
  -- is the record. The phase does not change; the next asking has its own id (`askId`) and the limit the
  -- event names. Nothing else is asked again by it: a check, an opening and the end refuse the event.
  extendedAgain l' limit = Right l' { again = l'.again + 1, limit = limit }

  next l' = case l'.phase, e.kind of
    ReviewRound, "extended" -> extendedAgain l' e.limit
    CoachRound _, "extended" -> extendedAgain l' e.limit
    CorrectRound _, "extended" -> extendedAgain l' e.limit
    OpenRound r, "round" ->
      if e.round /= r then unexpected (phaseName l'.phase)
      else if e.candidate == "" then Left ("event " <> show e.seq <> ": a round pins a candidate")
      -- An unchanged candidate does not enter another round: nothing was corrected.
      else if l'.round > 0 && e.candidate == l'.candidate then Right l' { round = r, candidate = e.candidate, phase = Over "blocked" "candidate-unchanged" }
      else Right l' { round = r, candidate = e.candidate, phase = VerifyRound }
    -- The BUILD of a round (the user, 2026-12-17: "A build step in the engine"): a command of the
    -- operator, run in the worktree after the fix or the correction and before the round pins its
    -- candidate — a file that is built and committed is rebuilt by it, so what is checked and
    -- reviewed is the built tree. Once by round. It ends well: the round opens as it would have.
    -- It fails: the round goes to a correction told by what it printed; the second time in a row
    -- the coach reads what it printed and a correction follows its plan (#560); the third time
    -- the loop is over. No check and no review ran on a round whose build failed.
    OpenRound r, "build" ->
      if e.round /= r then unexpected (phaseName l'.phase)
      else if l'.built == r then Left ("event " <> show e.seq <> ": a second build for round " <> show r)
      -- The event carries the tree the build left: the fold keeps it (`builtOn`). A loop blocked
      -- at the build of a round pinned no candidate, and the reopening is refused on that tree
      -- (SPEC-560, round 4).
      else case l' { builtOn = e.candidate } of
        l2
          | e.exitCode == 0 -> Right l2 { built = r, buildFails = 0 }
          | l2.buildFails + 1 >= 3 -> Right l2 { round = r, phase = Over "blocked" "build-failed-thrice", buildFails = l2.buildFails + 1 }
          | l2.buildFails + 1 >= 2 -> Right l2 { round = r, phase = CoachRound "build-failed", buildFails = l2.buildFails + 1 }
          | otherwise -> Right l2 { round = r, phase = CorrectRound "build-failed", buildFails = l2.buildFails + 1 }
    -- A check that fails: the first time, one correction told by what the check printed; the
    -- second time in a row, the COACH reads what the checks printed and one correction follows
    -- its plan (#560); the third time the loop is over.
    VerifyRound, "verify" ->
      if e.exitCode == 0 then Right l' { phase = ReviewRound, verifyFails = 0 }
      else if l'.verifyFails + 1 >= 3 then Right l' { phase = Over "blocked" "verify-failed-thrice", verifyFails = l'.verifyFails + 1 }
      else if l'.verifyFails + 1 >= 2 then Right l' { phase = CoachRound "verify-failed", verifyFails = l'.verifyFails + 1 }
      else Right l' { phase = CorrectRound "verify-failed", verifyFails = l'.verifyFails + 1 }
    ReviewRound, "verdict" -> do
      _ <- if e.score >= 0 && e.score <= 10 then Right unit else Left ("event " <> show e.seq <> ": a score out of scale")
      let
        scores = l'.scores <> [ e.score ]

        -- The same score three rounds in a row, below the bar: the grade is stalled.
        stalled = length scores >= 3 && all (\s -> s == e.score) (drop (length scores - 3) scores)
      if e.score >= bar then Right l' { phase = FinalChecks, scores = scores }
      else if stalled then Right l' { phase = Over "blocked" "grade-stalled", scores = scores }
      -- The cap of rounds is raised by one by each reopening of the loop: a reopening opens ONE
      -- round more (#519).
      else if l'.round >= maxRounds + l'.reopened then Right l' { phase = Over "blocked" "rounds-exhausted", scores = scores }
      else Right l' { phase = CoachRound "below-the-bar", scores = scores }
    -- The event of the coach names the reason it was asked.
    -- A journal written under the rule before SPEC-560 says no reason (`why` is ""): the coach
    -- was asked then for a review below the bar alone, a loop being blocked at the second failure
    -- of a check or of a build. Such an event is read as that coach; an event that names another
    -- reason refuses the journal.
    CoachRound why, "coach"
      | e.why == why || (e.why == "" && why == "below-the-bar") ->
          Right l' { phase = CorrectRound why, coach = Just { round: e.round, why } }
      | otherwise ->
          Left ("event " <> show e.seq <> ": the coach was asked for " <> why <> ", and its event says " <> e.why)
    -- The correction after final checks that failed (#797) is the first request of ITS round: the
    -- round opens, not the one after it. Every other correction ends the round it was made in.
    CorrectRound why, "corrected"
      | why == afterFinalChecks -> Right l' { phase = OpenRound l'.round }
      | otherwise -> Right l' { phase = OpenRound (l'.round + 1) }
    FinalChecks, "final" ->
      if e.exitCode == 0 then Right l' { phase = Over "verified" "verified" }
      else Right l' { phase = Over "failed" afterFinalChecks }
    -- A loop that FAILED its final checks is RE-JUDGED before `--retry` opens a correction (the word of the user of
    -- 2026-12-22 on question 11, #829): every failure the baseline of main has not is run ALONE in the worktree of the run,
    -- and the event `rejudged` is the record of it. Its exit code says whether one stayed red. None did (0): the
    -- failures were rows of chance, the candidate was accepted and stands VERIFIED — no correction is asked, no
    -- reopening is spent, and the round is the one that failed. One did (1): the loop stays FAILED where it stood,
    -- and the way of #797 follows it. The event names the final checks of THAT round, and comes once.
    Over "failed" rule, "rejudged"
      | rule /= afterFinalChecks -> Left ("event " <> show e.seq <> ": the loop failed by " <> rule <> ", not by its final checks: nothing is re-judged")
      | e.request /= "final." <> show l'.round || e.round /= l'.round ->
          Left ("event " <> show e.seq <> ": the re-judgement names `" <> e.request <> "` of round " <> show e.round <> ", not the final checks of round " <> show l'.round <> " (`final." <> show l'.round <> "`)")
      | e.exitCode == 0 -> Right l' { phase = Over "verified" "rejudged" }
      | otherwise -> Right l'
    -- A BLOCKED loop is opened again, in place (#519, #559): one round more on the candidate
    -- that is in the worktree. What settled stays settled. Bounded by `reopenCap`; a loop
    -- that was verified is not opened again: that is over.
    _, "reopened" -> case l'.phase of
      Over "blocked" _
        | l'.reopened >= reopenCap -> Left ("event " <> show e.seq <> ": the loop was opened again " <> show reopenCap <> " times in this run already")
        | otherwise -> Right (l' { phase = OpenRound (l'.round + 1), reopened = l'.reopened + 1, verifyFails = 0, buildFails = 0 })
      -- A loop that FAILED its final checks is opened again at ONE CORRECTION (#797): the candidate
      -- was accepted by its review and failed on a failure that main has not, so what the round
      -- before lacked is a correction, not a round on the same candidate. The correction stands in
      -- the round AFTER the one that failed, under an id of its own (`correct.<round + 1>.after-final`:
      -- #882 — `correct.<round + 1>` is the correction that round needs when ITS check fails, and
      -- the two were one id before), and that round opens from it, as every round does: its build,
      -- its candidate, its check, its review and its final checks under the ids of that round.
      -- Counted with the reopenings of a blocked loop.
      Over "failed" rule
        | rule == afterFinalChecks && l'.reopened >= reopenCap -> Left ("event " <> show e.seq <> ": the loop was opened again " <> show reopenCap <> " times in this run already")
        | rule == afterFinalChecks -> Right (l' { round = l'.round + 1, phase = CorrectRound afterFinalChecks, reopened = l'.reopened + 1, verifyFails = 0, buildFails = 0 })
      Over state _ -> Left ("event " <> show e.seq <> ": the loop is over as " <> state <> ": it is not opened again")
      -- A reopening the engine BEFORE #739 wrote after it blocked the loop on a job its limit of tokens ended
      -- (an end this rule reads as no end): it opened one round more then, and does so here. No other phase
      -- takes a reopening.
      ReviewRound -> openedAgain l'
      CoachRound _ -> openedAgain l'
      CorrectRound _ -> openedAgain l'
      _ -> unexpected (phaseName l'.phase)
    _, "over" ->
      -- What the driver found and could not write as any other event: an answer that is
      -- not a verdict, a candidate that changed, a job that failed.
      if isOver l'.phase then Left ("event " <> show e.seq <> ": the loop is over already")
      else if elem e.state [ "verified", "failed", "blocked" ] && e.rule /= "" then
        -- An end the engine BEFORE #739 wrote on a JOB of the loop whose limit of tokens in flight ended it
        -- (its rule is the failure of a review, a coach or a correction, and the event says exit code 125):
        -- under this rule that job is asked again, and the loop stands where it stood, at that job. The
        -- journal of run 2 of #499 holds two such ends (2026-12-21, at 03:44 and at 04:05).
        if e.state == "blocked" && jobFailed e.rule && endedAtLimit e.why then Right l' else Right l' { phase = Over e.state e.rule }
      else Left ("event " <> show e.seq <> ": an end names its state and its rule")
    _, k -> unexpected (phaseName l'.phase <> " (got " <> k <> ")")

  isOver (Over _ _) = true
  isOver _ = false

  openedAgain l' = Right (l' { phase = OpenRound (l'.round + 1), reopened = l'.reopened + 1, verifyFails = 0, buildFails = 0 })

-- Whether a rule that ended the loop is the failure of a JOB of it: a review, a coach or a correction.
jobFailed :: String -> Boolean
jobFailed rule = rule == "review-failed" || rule == "coach-failed" || rule == "correct-failed"

-- Whether what an end says of its request is that the limit of tokens in flight ended it (exit code 125).
endedAtLimit :: String -> Boolean
endedAtLimit why = Str.contains (Pattern "ended with exit code 125") why

-- The coach the loop asked last: in which round, and for what reason.
type CoachAsked =
  { round :: Int
  , why :: String -- below-the-bar | verify-failed | build-failed
  }

-- The journal, folded.
foldEvents :: Array Event -> Either String Loop
foldEvents events = foldl (\acc e -> acc >>= \l -> step l e) (Right emptyLoop) events

-- What a rule that ended the loop says, for a reader.
ruleSaid :: String -> String
ruleSaid rule = case rule of
  "verified" -> "the candidate was accepted and the final checks passed on it"
  "final-checks-failed" -> "the final checks failed on the candidate that was accepted"
  "rejudged" -> "the final checks failed on failures that pass alone in the worktree of the run (rows of chance): the candidate was accepted and stands verified"
  "verify-failed-thrice" -> "the check failed three times in a row: a correction told by the check did not make it pass, nor one after the coach read what the checks printed"
  "build-failed-thrice" -> "the build failed three times in a row: a correction told by the build did not make it pass, nor one after the coach read what the builds printed"
  "grade-stalled" -> "the same score three rounds in a row, below the bar"
  "rounds-exhausted" -> "the cap of rounds without acceptance was reached: ten rounds, and one more by each time the loop was opened again"
  "verdict-invalid" -> "the answer of the review is not a verdict that stands"
  "coach-invalid" -> "the answer of the coach is not a plan that covers the findings"
  "candidate-unchanged" -> "the correction changed nothing: the candidate of this round is the candidate of the round before"
  "candidate-changed" -> "the worktree changed under the loop: what was verified or accepted is not what is there"
  _ -> "a request of the loop did not end well"
