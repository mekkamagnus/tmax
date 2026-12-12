-- ADW.Command — what the policy proposes for one observation.
--   Allow   a full check may start (one allowance)
--   Deny    a full check is refused before any spawn; the reason names what is missing
--   Hold    the step waits for something on record (a decision, a disposition, a reconciliation)
--   Require work the next step must carry (a coach over a class, a regression test)
--   Pause   the run stops here until a recorded user decision resumes it
--   Note    something the reader must see; nothing is asked
-- In phase 1 a command is printed and never executed.
module ADW.Command (Action(..), Command, actionName, command) where

import Prelude

data Action = Allow | Deny | Hold | Require | Pause | Note

derive instance eqAction :: Eq Action

type Command =
  { action :: Action
  , rule :: String
  , subject :: String
  , reason :: String
  , detail :: Array String
  }

instance showAction :: Show Action where
  show = actionName

actionName :: Action -> String
actionName Allow = "ALLOW"
actionName Deny = "DENY"
actionName Hold = "HOLD"
actionName Require = "REQUIRE"
actionName Pause = "PAUSE"
actionName Note = "NOTE"

command :: Action -> String -> String -> String -> Command
command action rule subject reason = { action, rule, subject, reason, detail: [] }
