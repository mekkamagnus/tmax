-- ADW.Host — the typed side of the host primitives (ADW/Host.js). This is the
-- only foreign code of the project: the clock, the process table, the file
-- system and Bun's spawn. Nothing here decides anything (RFC-056 §2: no
-- prompts, routing, retries, policy or persistent state in foreign code).
module ADW.Host
  ( nowMs
  , thisPid
  , thisScript
  , thisExec
  , thisCwd
  , putEnv
  , getEnv
  , makePrivate
  , runPrivate
  , listDir
  , pidAlive
  , sleepMs
  , pathExists
  , readText
  , appendLine
  , writeAtomic
  , createExclusive
  , spawnDetached
  , runLogged
  ) where

import Prelude

import Data.Maybe (Maybe)
import Effect (Effect)

foreign import nowMs :: Effect Number
foreign import thisPid :: Effect Int
foreign import thisScript :: Effect String
foreign import thisExec :: Effect String
foreign import thisCwd :: Effect String
foreign import putEnv :: String -> String -> Effect Unit
foreign import getEnv :: String -> Effect (Maybe String)
foreign import makePrivate :: String -> Effect Unit
-- Runs a command to its end with its output PRIVATE FROM ITS CREATION: each file
-- is opened fresh and exclusive, for the owner alone (0600), before the command
-- starts (a folder this has to make is 0700; one that is there already is not
-- changed: the stage refuses that before calling this), so nothing of the raw
-- output is readable by another user while the command runs or after it ends.
foreign import runPrivate :: String -> String -> String -> String -> Array String -> String -> Int -> Effect Int
foreign import listDir :: String -> Effect (Array String)
foreign import pidAlive :: Int -> Effect Boolean
foreign import sleepMs :: Int -> Effect Unit
foreign import pathExists :: String -> Effect Boolean
foreign import readText :: String -> Effect String
foreign import appendLine :: String -> String -> Effect Unit
foreign import writeAtomic :: String -> String -> Effect Unit
foreign import createExclusive :: String -> String -> Effect Boolean
foreign import spawnDetached :: String -> Array String -> String -> Effect Int
foreign import runLogged :: String -> String -> Array String -> Effect Int
