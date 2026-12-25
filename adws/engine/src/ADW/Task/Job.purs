-- ADW.Task.Job — a job of a model that actually goes: the opt-in Codex-first command
-- (RFC-056, checkpoint 3b: when the quota of Codex is used up, the job goes to GLM).
--
--   task job --id <id> --request <id> --route codex-first|glm-auto --role build|review
--            --prompt <file> --out <new folder> --cwd <folder>  (and the five flags of a delegation)
--            [--max-tokens <n>]
--
-- The order never changes:
--   1. a request the ledger KNOWS is never selected again: its job and its budget are
--      what they were reserved as, whatever the quota or the clock says now. In the shadow
--      it is only reported: nothing settles, nothing is written, nothing is launched. Out
--      of the shadow, dispatch reports it, waits for it, or reconciles it: never a second
--      launch.
--   2. a new job: where it goes is decided BEFORE the reservation (ADW.Route), at a
--      moment sampled AFTER the quota was read, so that the ledger names the real provider
--      and model and keeps the reason in the note of the reservation.
--   3. the reservation, the launch, the receipt and the settlement are those of `dispatch`.
-- A role the job does not support, or a quota that cannot be read, refuses the job under
-- NO provider: it fails closed. In the shadow of a new job the route is decided (a
-- codex-first shadow reads the quota), and nothing is written and nothing is started.
--
-- The limit of tokens IN FLIGHT (RFC-056): ON BY DEFAULT since 2026-12-17 (the decision of the user,
-- "On after the live stop": the stop was seen on the real CLI that day). A job of GLM is asked for its
-- stream with the raw events of its API, and the usage of each of its calls comes as the call ends (its
-- `message_delta`: measured 2026-12-16 with the CLI 2.1.329 on glm-5.4; asked without them, on
-- 2026-12-15, the stream said 0 in every message). What ends the job: --max-tokens <n>, capped at what
-- remains of the allowance; without it, what remains of the allowance of a task that has one (at least
-- 1); nothing for a task without an allowance (the usage is only said). --no-token-limit asks for no
-- stream: the provider answers once, at its end, as before 2026-12-14.
-- The job is told to end when what its calls reported passes the limit; the call in flight is not in
-- it, so the limit is a bound, not a hard cap. A job ended at its limit settles with the usage reported
-- up to then (a lower bound): nothing more is launched in the task when no allowance is left — the gate
-- holds the next request (`limit-tokens`), as it always did. A job of Codex is not metered while it runs:
-- its usage is known at its end, and what it reports then is charged. A job that ended by itself above
-- its limit says which of two things happened (`limitNotHeld`).
module ADW.Task.Job
  ( Args
  , job
  , withRoom
  ) where

import Prelude

import Data.Array ((:), concat, elem, filter, nub)
import Data.Either (Either(..), either)
import Data.Maybe (Maybe(..), fromMaybe, maybe)
import Data.String (drop, take) as Str
import Data.String.Common (joinWith, split)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Effect (Effect)
import Effect.Class.Console (error, log)
import Node.Process (setExitCode)

import ADW.Document (documentsIn, stampFile)
import ADW.Host (askServer, getEnv, listTracked, listUntracked, nowMs, pathExists, readText, readQuota)
import ADW.Json (decInt, decObj, parse)
import ADW.Route (Role(..), Route(..), Selection, choose, hello, replyIds, rest, roleOf, routeOf, sandboxOf, utcStamp)
import ADW.Task.Decide (Request, used)
import ADW.Task.Ledger (Line, blank, findAttempt, unknownTokens)
import ADW.Task.Live (howLong)
import ADW.Task.Run (Ctx, dispatch, readLedger, record, refused, stamp, takeAttempt)
import ADW.Workspace (readRelationships, recordArtifact, releaseAttemptIn)

type Args =
  { route :: String
  , role :: String
  , prompt :: String
  , out :: String -- a folder that is not there yet; empty: under the attempt of the job, in a run
  , cwd :: String
  , deadlineMs :: Int
  , quotaDeadlineMs :: Int
  , nowMs :: Number -- the moment of the decision, in milliseconds (a number: an Int could not hold it); below 0: the clock of this machine
  , codex :: String -- the executable that is Codex (`codex`, or one file: the tests)
  , glm :: String -- the executable that is the Claude CLI for GLM (`claude`, or one file)
  , stamp :: Boolean -- stamp the RFC, ADR, spec, BUG and CHORE documents the job made (not with --no-stamp)
  , maxTokens :: Int -- the limit of tokens in flight at the most; 0, the default: what remains of the allowance of the task; below 0: none (--no-token-limit)
  , quotaUrl :: String -- where the quota of the GLM plan is read (docs/glm-usage.md, section 10.2); empty: the address of the plan
  , quotaSettings :: String -- the settings of the CLI whose `env.ANTHROPIC_AUTH_TOKEN` is the key of the plan; empty: `~/.claude/settings.json`
  , quotaLimit :: Int -- the launch of a job of GLM is held when the window of five hours is this per cent used or more (90)
  , noQuota :: Boolean -- read nothing of the plan (--no-quota)
  }

-- The arguments are checked before anything is read or written.
check :: Args -> Either String { route :: Route, role :: Role }
check a = do
  route <- routeOf a.route
  role <- roleOf a.role
  if a.prompt == "" || a.cwd == "" then Left "no --prompt <file> and --cwd <folder>" else Right { route, role }

-- `after` runs when the command is over, whatever came of it: a job that waits for the
-- quota of Codex continues in the answer's callback, so what must come after it (the
-- record of the run in agents/ledger) is given to it, not left to the caller.
job :: Ctx -> Request -> Args -> Boolean -> Effect Unit -> Effect Unit
job ctx request a shadow after = jobOf ctx (if ctx.run == "" then request { stage = "" } else request) a shadow after

-- A task of the old layout has no stages: its records name none, as they always did.
jobOf :: Ctx -> Request -> Args -> Boolean -> Effect Unit -> Effect Unit
jobOf ctx request a shadow after = case check a of
  Left why -> do
    error ("adw-task: " <> why)
    setExitCode 2
  Right ok
    | request.id == "" -> do
        error "adw-task: no --request <id>"
        setExitCode 2
    | otherwise -> do
        tE <- readLedger ctx
        case tE of
          Left why -> finish ((refused 2 why) { said = [ "adw-task: the ledger cannot be read: " <> why ] })
          Right t -> case findAttempt t request.id of
            -- The ledger knows this request (and did not merely deny it): no new selection.
            Just known
              | known.state /= "denied" ->
                  let
                    saidLine =
                      "the request `" <> request.id <> "` is in the ledger already (" <> known.state <> ", " <> known.provider <> "/"
                        <> known.model <> "): where a job goes is decided for a NEW job only; nothing is selected again"
                  in
                    if shadow then
                      finish
                        { code: 0
                        , launches: 0
                        , kind: "shadow"
                        , said: [ saidLine, "nothing was written and nothing was started" ]
                        }
                    else do
                      out <- dispatch ctx request { provider = known.provider, model = known.model } false []
                      finish out { said = saidLine : out.said }
            _ -> start ok
  where
  finish r = do
    log (joinWith "\n" r.said)
    setExitCode r.code
    after

  needOut = "no --out <new folder>: a job in a task of the old layout needs one (in a run it is kept under the attempt of the job)"

  -- The moment of the decision. Given (`--now-ms`, for the tests), or the clock of this
  -- machine, read WHEN the decision is made: after the quota, never before it.
  clock = if a.nowMs >= 0.0 then pure a.nowMs else nowMs

  -- Read the quota when the route needs it (it is given to the continuation), then decide.
  start ok = case ok.route of
    GlmAuto -> do
      now <- clock
      decided ok (choose GlmAuto now Nothing)
    CodexFirst ->
      askServer a.codex [ "app-server" ] hello rest replyIds a.quotaDeadlineMs \probe -> do
        now <- clock
        decided ok (choose CodexFirst now (Just probe))

  -- The window of the plan is read BEFORE anything is reserved (for either provider: a job of Codex
  -- ends a hold of the window, since the window is not its own, and reads nothing).
  decided ok selectionE = quotaBefore ctx request a shadow (either (const "") (_.provider) selectionE)
    ( \lines -> case lines of
        Left held -> finish { code: 6, launches: 0, kind: "held", said: held }
        Right said -> decidedWith said ok selectionE
    )

  decidedWith said ok selectionE = case selectionE of
    Left why -> finish ((refused 2 why) { said = said <> [ why, "nothing was written and nothing was launched" ] })
    Right selection -> do
      let
        r =
          request
            { kind = "delegate"
            , role = roleName ok.role
            , provider = selection.provider
            , model = selection.model
            , note = selection.why
            }

      -- What the job may use, in tokens, while it runs (said before the reservation: the
      -- estimate of the request is not yet among what is used).
      limit <- inFlightLimit ctx a.maxTokens
      let
        limitSaid = case limit, selection.provider of
          Just l, "glm"
            | l.n > 0 ->
                "the job is bounded in flight: it ends when its provider reports " <> show l.n <> " tokens ("
                  <> ( if a.maxTokens > 0 then
                        "--max-tokens" <> (if l.n < a.maxTokens then ", the smaller of it and what remains of the allowance of the task" else "")
                      else
                        "what remains of the allowance of tokens of the task, at least 1 — the default; --max-tokens says another limit, --no-token-limit says none"
                    )
                  <> ") — the usage of a call is known when the call ends (the raw events of its API), and the call in flight is not in it: a bound, not a hard cap; the job is bounded by its deadline too"
            | otherwise ->
                "no limit of tokens in flight: the task has no allowance of tokens, and none was asked (--max-tokens not given); the stream is asked and its events are named as they come, but no usage is counted in flight — the job is bounded by its deadline, and what the provider reports at its end is charged"
          _, "glm" ->
            "no limit of tokens in flight: none was asked (--no-token-limit); the provider answers once, at its end, and what it reports then is charged"
          _, _ -> "no limit of tokens in flight for codex: its usage is known at its end only (the job is bounded by its deadline), and what it reports then is charged"
      if shadow then do
        out <- dispatch ctx r true (stageCommand ctx a ok.role selection limit)
        finish out { said = said <> [ selection.why, limitSaid ] <> out.said }
      else do
        -- The attempt of the stage is taken before the reservation (the job keeps its
        -- private folder under it when no folder is given), and is given back when nothing
        -- was reserved.
        takenE <- takeAttempt ctx r
        case takenE of
          Left why -> finish ((refused 2 why) { said = [ why, "nothing was written and nothing was launched" ] })
          Right { request: r', dir } -> do
            let
              folder = case a.out of
                "" -> case dir of
                  Just d -> d <> "/private"
                  Nothing -> ""
                given -> given

            if folder == "" then
              finish ((refused 2 needOut) { said = [ needOut, "nothing was written and nothing was launched" ] })
            else do
              -- What is under `docs/` of the job's folder BEFORE the job runs: only what is
              -- there after and was not there before is the job's. A build in a run stamps
              -- what it made; a review never does, and neither does a shadow.
              beforeE <-
                if ctx.run /= "" && a.stamp && ok.role == Build then documentsNow a.cwd
                else pure (Right [])
              out <- dispatch ctx r' false (stageCommand ctx a { out = folder } ok.role selection limit)
              _ <-
                if out.launches == 0 then case dir of
                  Just d -> releaseAttemptIn ctx.stages r'.stage d
                  Nothing -> pure false
                else pure false
              marked <-
                if out.launches == 1 && out.code == 0 && ctx.run /= "" && a.stamp && ok.role == Build then stampMade ctx a.cwd beforeE
                else pure []
              -- A job that had a limit, was not stopped at it, and used more than it: said so.
              unheld <- limitNotHeld ctx r' limit selection.provider folder
              finish out { said = said <> [ selection.why, limitSaid ] <> out.said <> marked <> unheld }

-- Where the quota of the GLM plan is read (docs/glm-usage.md, section 10.2: the address is in no page
-- of Z.ai; the meters of the community use it, and it can change with no notice).
quotaAddress :: String
quotaAddress = "https://api.z.ai/api/monitor/usage/quota/limit"

-- The request of the quota is given ten seconds: a launch waits for it, or goes on without it.
quotaTimeoutMs :: Int
quotaTimeoutMs = 10000

-- A moment in the clock of UTC, as HH:MM:SS.
clockUtc :: Number -> String
clockUtc at = Str.take 8 (Str.drop 11 (utcStamp at)) <> " UTC"

-- The window of five hours of the plan, read before a job of GLM is launched (docs/glm-usage.md,
-- sections 10.2 and 10.7; the decision of the user of 2026-12-15, "Add it"). One request that calls
-- no model. Where the window stands is said before the launch. At --quota-limit per cent used or
-- more the launch is HELD (`quota-window`, a record of the ledger): nothing is reserved, nothing is
-- launched, and the flow is taken up again by a resume. A hold of the window that is open ends when
-- a launch finds room (a record `resumed`: the launch reads the window at that very moment, and
-- holds the task anew when it still has none). When the window cannot be read that is said, and the
-- launch is not held by it. In the shadow nothing is written: the launch that WOULD be held is said.
-- For a job that does not go to GLM nothing is read, and a hold of the window ends (the window is
-- not that of the other provider).
quotaBefore :: Ctx -> Request -> Args -> Boolean -> String -> (Either (Array String) (Array String) -> Effect Unit) -> Effect Unit
quotaBefore ctx request a shadow provider next
  | a.noQuota = next (Right [])
  | otherwise = do
      heldByQuota <- isHeldByQuota ctx
      if provider /= "glm" then do
        when heldByQuota (releaseQuotaHold ctx request.id)
        next (Right [])
      else do
        settings <- quotaSettingsPath a
        -- The file of settings of the CLI is not there, and none was given: the plan is not set up
        -- for this user (the CLI of GLM could not run for it either). Nothing is read, nothing is said.
        there <- pathExists settings
        if not there && a.quotaSettings == "" then
          next (Right [])
        else
          readQuota (if a.quotaUrl == "" then quotaAddress else a.quotaUrl) settings quotaTimeoutMs \q -> do
          now <- nowMs
          let
            room = q.ok && q.percent < a.quotaLimit

            stands =
              "the plan's window of five hours is at " <> show q.percent <> " % used; it resets at " <> clockUtc q.resetAt
                <> (if q.resetAt > now then " (in " <> howLong (q.resetAt - now) <> ")" else "")
          if not q.ok then next (Right [ "the plan's window of five hours was NOT read (" <> q.why <> "): the launch is not held by it" ])
          else if room then do
            when heldByQuota (releaseQuotaHold ctx request.id)
            next (Right [ stands ])
          else if shadow then
            next (Right [ stands <> ": the launch WOULD be held (quota-window: --quota-limit " <> show a.quotaLimit <> ")" ])
          else if request.id == "" then next (Left [ stands ]) -- a flow reading the window again: no launch, no new hold
          else do
            unless heldByQuota (holdForQuota ctx request stands a.quotaLimit)
            next
              ( Left
                  [ "quota-window: " <> stands <> ": the launch of `" <> request.id <> "` is held (--quota-limit " <> show a.quotaLimit
                      <> ") — resume the flow when the window has room"
                  , "the hold is a record of the ledger; nothing was launched"
                  ]
              )

-- For a FLOW that finds its task held for the window of the plan: the window is read again (the
-- flags of the flow say where). With room — or when nothing is read, or the window cannot be read,
-- as at a launch — the hold ends and the run may go on; without room it stands. SAID is what the
-- reading said (where the window stands, or why it was not read).
withRoom :: Ctx -> Args -> (Array String -> Boolean -> Effect Unit) -> Effect Unit
withRoom ctx a next =
  quotaBefore ctx { id: "", kind: "", question: "", target: "", whyBroad: "", after: "", reason: "", scope: "", expect: "", stop: "", checked: ""
                  , newTool: false, estimateMs: 0, estimateTokens: 0, role: "", provider: "", model: "", note: "", why: "", stage: "", attempt: 0
                  , findings: "", remaining: "", proposal: "", deadlineMs: 0
                  } a false "glm" (\r -> next (either identity identity r) (either (const false) (const true) r))

-- Whether the task is held for the window of the plan.
isHeldByQuota :: Ctx -> Effect Boolean
isHeldByQuota ctx = do
  tE <- readLedger ctx
  pure (either (const false) (\t -> maybe false (\h -> h.rule == "quota-window") t.held) tE)

-- The record that ends a hold of the window: the launch reads the window again at this very moment.
releaseQuotaHold :: Ctx -> String -> Effect Unit
releaseQuotaHold ctx requestId = do
  _ <-
    record ctx 16
      ( \t ->
          pure
            ( Right
                ( stampRun ctx
                    ( blank
                        { seq = t.seqOf + 1
                        , kind = "resumed"
                        , request = requestId
                        , by = "adw-task"
                        , note = "the plan's window of five hours has room again: the hold `quota-window` ends"
                        }
                    )
                )
            )
      )
  pure unit

-- The record that holds the task for the window of the plan.
holdForQuota :: Ctx -> Request -> String -> Int -> Effect Unit
holdForQuota ctx request stands limit = do
  _ <-
    record ctx 16
      ( \t ->
          pure
            ( Right
                ( stamp ctx request
                    ( blank
                        { seq = t.seqOf + 1
                        , kind = "held"
                        , request = request.id
                        , rule = "quota-window"
                        , reason = stands <> ": the launch is held at --quota-limit " <> show limit
                        , question = "resume the flow when the window has room"
                        , by = "adw-task"
                        }
                    )
                )
            )
      )
  pure unit

-- A record of the run alone: it is not the record of an attempt, and names no stage.
stampRun :: Ctx -> Line -> Line
stampRun ctx l = l { workspace = ctx.workspace, run = ctx.run }

-- The file of the settings of the CLI: the one given, or that of the home of the user.
quotaSettingsPath :: Args -> Effect String
quotaSettingsPath a =
  if a.quotaSettings /= "" then pure a.quotaSettings
  else do
    home <- getEnv "HOME"
    pure (fromMaybe "" home <> "/.claude/settings.json")

-- FOLDER is the folder of the job: its report says whether its provider reported a usage WHILE it ran.
-- Two things can happen to a job that ends by itself above its limit, and they are not one:
-- the usage that passed the limit came as the job ended, with its answer (then nothing was
-- there to stop); or the provider reported no usage while the job ran at all (the CLI asked
-- without its raw events: the recording of 2026-12-15), and then the limit held nothing.
limitNotHeld :: Ctx -> Request -> Maybe { n :: Int, fromFlag :: Boolean } -> String -> String -> Effect (Array String)
limitNotHeld ctx r limit provider folder = case limit, provider of
  Just l, "glm" | l.n > 0 -> do
    tE <- readLedger ctx
    reported <- inFlightOf folder
    pure $ case tE of
     Right t -> case findAttempt t r.id of
      Just a
        | a.state == "settled" && a.reported && a.exitCode /= 125 && a.tokens > l.n ->
            [ case reported of
                Just n
                  | n > 0 ->
                      "the job passed its limit of " <> show l.n <> " tokens by " <> show (a.tokens - l.n)
                        <> " and was not stopped: the usage that passed it (" <> show n <> " tokens reported while it ran) came as the job ended, with its answer"
                _ ->
                  "the limit of tokens in flight did NOT hold: the job reported " <> show a.tokens <> " tokens at its end, " <> show (a.tokens - l.n)
                    <> " more than the limit of " <> show l.n
                    <> " — the provider reported no usage while it ran, so nothing stopped it; it was bounded by its deadline only"
            ]
      _ -> []
     _ -> []
  _, _ -> pure []
  where
  -- What the report of the job says was reported of its usage while it ran (nothing when it cannot be read).
  inFlightOf dir = do
    there <- pathExists (dir <> "/report.json")
    if not there then
      pure Nothing
    else do
      text <- readText (dir <> "/report.json")
      pure
        ( either (const Nothing) Just
            (parse text >>= decObj "usage" >>= \u -> decInt "tokens" u)
        )

-- The limit of tokens in flight of a new job. ON BY DEFAULT (the decision of the user of
-- 2026-12-17, "On after the live stop"; it was opt-in from 2026-12-15, "Opt-in for now").
-- Nothing: `--no-token-limit` (below 0) — no stream is asked. `Just` with a number above 0:
-- the stream, and the job ends at that number — from --max-tokens, capped at what remains of
-- the allowance; without the flag (0), what remains of the allowance of a task that has one
-- (at least 1: nothing remains — the job is not launched at all, the gate holds it,
-- `limit-tokens`, and the limit is said only in the shadow). `Just` with 0: the stream is
-- asked (its events are named as they come), nothing is counted in flight and no limit ends
-- the job — a task without an allowance of tokens, or one whose ledger cannot be read.
inFlightLimit :: Ctx -> Int -> Effect (Maybe { n :: Int, fromFlag :: Boolean })
inFlightLimit ctx given
  | given < 0 = pure Nothing
  | otherwise = do
  tE <- readLedger ctx
  pure
    ( case tE of
        Left _ -> unbounded
        Right t ->
          let
            remaining = t.tokens - (used t).tokens
          in
            if t.tokens == unknownTokens then unbounded
            else if given == 0 then Just { n: max 1 remaining, fromFlag: false }
            else Just { n: min given (max 1 remaining), fromFlag: true }
    )
  where
  -- No allowance of tokens caps it: the limit asked, or none.
  unbounded = if given == 0 then Just { n: 0, fromFlag: false } else Just { n: given, fromFlag: true }

-- The command of the request: the stage of the provider selected, with the model reserved
-- and, for GLM, how it is bounded in flight: its limit (`--max-tokens`), or the stream with
-- no limit (`--stream-usage`); nothing: no stream.
stageCommand :: Ctx -> Args -> Role -> Selection -> Maybe { n :: Int, fromFlag :: Boolean } -> Array String
stageCommand ctx a role selection limit =
  [ ctx.exec, ctx.script, selection.provider, "--prompt", a.prompt, "--out", a.out, "--cwd", a.cwd, "--model", selection.model ]
    <> [ "--deadline-ms", show a.deadlineMs ]
    <> (if selection.provider == "glm" then [ "--provider", a.glm ] <> (if role == Review then [ "--review" ] else []) <> maybe [] (\l -> if l.n > 0 then [ "--max-tokens", show l.n ] else [ "--stream-usage" ]) limit else [ "--sandbox", sandboxOf role, "--provider", a.codex ])

roleName :: Role -> String
roleName Build = "build"
roleName Review = "review"

-- The documents a BUILD of the workflow made: under `docs/` of its folder, an RFC, an ADR,
-- a spec, a BUG or a CHORE that was not there before the job ran. Not there: neither
-- tracked nor untracked. A file that was there before is never claimed, changed or not; a
-- document the job made and staged is found like one it left untracked. Each is stamped
-- with the workspace and kept as its artifact.
stampMade :: Ctx -> String -> Either String (Array String) -> Effect (Array String)
stampMade ctx repo before = do
  after <- documentsNow repo
  case before, after of
    Right was, Right now -> do
      rE <- readRelationships ctx.agents ctx.workspace
      case rE of
        Left why -> pure [ "the documents the job made were not stamped: " <> why ]
        Right r -> do
          let
            paths = documentsIn (filter (\p -> not (elem p was)) now)

          marked <- traverse (one r.parents) paths
          pure (concat (map (either (\why -> [ why ]) (\said -> [ said ])) marked))
    _, _ -> pure [ "the documents the job made were not looked for: " <> repo <> " is not a repository git reads (nothing was stamped)" ]
  where
  one parents path = do
    sE <- stampFile { repo, path, id: ctx.workspace, related: parents }
    case sE of
      Left why -> pure (Left ("NOT stamped " <> why))
      Right s -> do
        kept <- recordArtifact ctx.agents ctx.workspace path s.kind s.origin
        pure
          ( case kept of
              Left why -> Left ("NOT kept as an artifact: " <> why)
              Right _ ->
                Right
                  ( (if s.changed then "stamped " else "already marked, nothing to add: ") <> path <> " (" <> s.kind <> ")"
                      <> (if s.origin then "" else ": another workspace is its origin, this one is among its related ones")
                  )
          )

-- Every path under `docs/` that git knows (in the index, staged or committed) or sees and
-- does not track yet. A folder git cannot read is refused.
documentsNow :: String -> Effect (Either String (Array String))
documentsNow repo = do
  untracked <- listUntracked repo "docs"
  tracked <- listTracked repo "docs"
  pure
    ( if untracked.code /= 0 || tracked.code /= 0 then Left "not a repository"
      else Right (nub (paths untracked.out <> paths tracked.out))
    )
  where
  paths out = filter (\l -> l /= "") (split (Pattern "\n") out)
