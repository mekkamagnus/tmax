-- ADW.Args — the arguments of the `ws` and `run` commands: flags with a value, and
-- `--json`, which has none (RFC-056, checkpoint 4). Pure, except `refuseWith`.
module ADW.Args
  ( Flags
  , givenOrNothing
  , on
  , parse
  , refuseWith
  , valueOf
  , valuesOf
  ) where

import Prelude

import Data.Array (elem, filter, last, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), fromMaybe)
import Effect (Effect)
import Effect.Class.Console (error)
import Node.Process (setExitCode)

-- Every flag given, with its value ("" for `--json`), in the order given.
type Flags = Array { k :: String, v :: String }

-- The words after a command, as flags. The flags that take a value are given. A word that
-- is not a flag, or a flag without its value, refuses the command.
parse :: Array String -> Array String -> Either String Flags
parse valueFlags = go []
  where
  go acc rest = case uncons rest of
    Nothing -> Right acc
    Just { head, tail } -> case uncons tail of
      Just { head: v, tail: more }
        | elem head valueFlags -> go (acc <> [ { k: head, v } ]) more
      _ ->
        if head == "--json" then go (acc <> [ { k: "--json", v: "" } ]) tail
        else if elem head valueFlags then Left (head <> " needs a value")
        else Left ("unknown argument `" <> head <> "`")

-- A flag given without a value (`--json`).
on :: String -> Flags -> Boolean
on name flags = elem name (map (_.k) flags)

-- The last value of a flag, or its default (a flag given twice keeps its last value).
valueOf :: String -> String -> Flags -> String
valueOf key fallback flags = fromMaybe fallback (last (map (_.v) (filter (\f -> f.k == key) flags)))

-- Every value of a flag, in the order given.
valuesOf :: String -> Flags -> Array String
valuesOf key flags = map (_.v) (filter (\f -> f.k == key) flags)

-- A value given, or nothing when the flag was not given.
givenOrNothing :: String -> Maybe String
givenOrNothing "" = Nothing
givenOrNothing text = Just text

-- Says why a command is refused, and exits 2.
refuseWith :: String -> String -> Effect Unit
refuseWith tool why = do
  error (tool <> ": " <> why)
  setExitCode 2
