-- ADW.Gate.Plan — what the owner of the gate stage does next, from the position
-- of its journal and three facts read from the host. Pure: the controller
-- executes the plan (ADW.Gate.Run) and the shadow path only prints it.
--
-- The rule of an interruption (RFC-056 §5): a crash between the reservation of
-- a command and its receipt is ambiguous. A child that is alive is reattached;
-- a receipt that is there is recovered; anything else is held for a
-- reconciliation, and only an explicit one opens a new attempt. A second launch
-- is never the answer to a doubt.
module ADW.Gate.Plan
  ( Facts
  , Plan(..)
  , planName
  , deadlineMs
  , plan
  , sayPlan
  ) where

import Prelude

import Data.Array (elem)
import Data.Maybe (Maybe(..))

import ADW.Gate.Journal (Position, nextCommand, secondsOf)

type Facts =
  { receipt :: Boolean -- the receipt of the open command is there
  , childAlive :: Boolean -- the child attached to the open command is alive
  , overDeadline :: Boolean -- the child ran longer than the stage deadline
  , now :: Number -- milliseconds, for what the plan says
  }

data Plan
  = Launch -- reserve the next command and start it
  | ReconcileAndLaunch String -- record the reconciliation `abandoned` of the command held, then Launch
  | Reattach -- the child is alive: wait for its receipt
  | RecoverReceipt -- the child ended and wrote its receipt: read it
  | Hold String -- stop here; a reconciliation is needed
  | Conclude -- the child ended and the receipt is on record: write the outcome
  | Finished String -- the stage is over, with this outcome

planName :: Plan -> String
planName Launch = "launch"
planName (ReconcileAndLaunch _) = "reconcile-and-launch"
planName Reattach = "reattach"
planName RecoverReceipt = "recover-receipt"
planName (Hold _) = "hold"
planName Conclude = "conclude"
planName (Finished _) = "finished"

-- The stage deadline of the gate: 20 minutes, as STAGE_RUN_TIMEOUT_MS of the
-- TypeScript runner. It is a limit of this candidate, not a tuned value.
deadlineMs :: Number
deadlineMs = 20.0 * 60.0 * 1000.0

plan :: { reconcile :: Boolean } -> Position -> Facts -> Plan
plan o p facts = case p.pending of
  Nothing -> case p.lastOutcome of
    Just { outcome } -> Finished outcome
    Nothing -> Launch
  Just pend -> case pend.ended of
    Just _ -> Conclude
    -- The receipt of the child is the truth: when it is there it is read, whatever was held.
    Nothing ->
      if facts.receipt then RecoverReceipt
      else case p.held of
        Just h | not (elem h.command p.reconciled) ->
          if o.reconcile then ReconcileAndLaunch h.command
          else Hold ("the stage is held (" <> h.reason <> ") and the hold is not reconciled")
        _ -> if facts.overDeadline then
          Hold ("the child of " <> pend.command <> " ran longer than the stage deadline of " <> secondsOf deadlineMs
            <> " s and is still alive: it is not killed by this controller")
        else case pend.attached of
          Just { pid }
            | facts.childAlive -> Reattach
            | otherwise -> Hold ("the child (pid " <> show pid <> ") of " <> pend.command
                <> " is gone and left no receipt: its outcome is not known")
          Nothing -> Hold ("the command " <> pend.command <> " is reserved and no child is attached to it: the owner"
              <> " that reserved it may have died before or after the spawn, and whether a process was started is not known")

-- What the shadow path prints for a plan.
sayPlan :: Position -> Plan -> Array String
sayPlan p = case _ of
  Launch -> [ "would reserve " <> nextCommand p <> " (attempt " <> show (p.attempts + 1)
                <> ") and start it: nothing is reserved or started now" ]
  ReconcileAndLaunch command -> [ "would record the reconciliation `abandoned` of " <> command <> " (by --reconcile), then "
                                     <> "reserve " <> nextCommand p <> " (attempt " <> show (p.attempts + 1) <> ") and start it" ]
  Reattach -> [ "would wait for the receipt of " <> openCommand p <> ": its child is alive" ]
  RecoverReceipt -> [ "would read the receipt of " <> openCommand p <> " and conclude from it, with no launch" ]
  Hold reason -> [ "would hold: " <> reason ]
  Conclude -> [ "would write the outcome of " <> openCommand p <> " from the journal, with no launch" ]
  Finished outcome -> [ "nothing to run: the stage is over (outcome " <> outcome <> ")" ]

openCommand :: Position -> String
openCommand p = case p.pending of
  Just pend -> pend.command
  Nothing -> "no command"

