-- Test.Support — a test runner small enough to read: a case is a name and an
-- Effect. A failure is an exception with the case's text. `run` prints one line
-- by failure and a count, and throws when one failed (so `spago test` is red).
module Test.Support
  ( Case
  , describe
  , it
  , run
  , expectEq
  , expectTrue
  , expectNothing
  , failWith
  ) where

import Prelude

import Data.Array (length, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Effect (Effect)
import Effect.Class.Console (log)
import Effect.Exception (error, throwException, try)

type Case = { group :: String, name :: String, check :: Effect Unit }

describe :: String -> Array Case -> Array Case
describe group = map (\c -> { group, name: c.name, check: c.check })

it :: String -> Effect Unit -> Case
it name check = { group: "", name, check }

failWith :: String -> Effect Unit
failWith = throwException <<< error

expectTrue :: String -> Boolean -> Effect Unit
expectTrue what ok = if ok then pure unit else failWith ("NOT TRUE: " <> what)

expectEq :: forall a. Eq a => Show a => String -> a -> a -> Effect Unit
expectEq what expected actual =
  if expected == actual then pure unit
  else failWith (what <> ": expected " <> show expected <> ", got " <> show actual)

expectNothing :: forall a. Show a => String -> Maybe a -> Effect Unit
expectNothing what m = case m of
  Nothing -> pure unit
  Just a -> failWith (what <> ": expected nothing, got " <> show a)

run :: Array Case -> Effect Unit
run cases = do
  failed <- go cases [] 1
  let
    n = length cases

    bad = length failed
  log ""
  if bad == 0 then log ("ok: " <> show n <> " of " <> show n <> " cases")
  else do
    log ("FAILED: " <> show bad <> " of " <> show n <> " cases")
    throwException (error (show bad <> " case(s) failed"))
  where
  go cases' acc n = case uncons cases' of
    Nothing -> pure acc
    Just { head: c, tail: rest } -> do
      r <- try c.check
      case r of
        Right _ -> do
          log ("ok   " <> show n <> ". " <> c.group <> " — " <> c.name)
          go rest acc (n + 1)
        Left err -> do
          log ("FAIL " <> show n <> ". " <> c.group <> " — " <> c.name <> ": " <> show err)
          go rest (acc <> [ c.name ]) (n + 1)
