-- ADW.Json — small, strict readers and writers of JSON: a field that is missing
-- or of another kind is an error that names the field.
module ADW.Json
  ( jStr
  , jInt
  , jNum
  , jArr
  , jBool
  , jNull
  , enc
  , parse
  , decObj
  , decStr
  , decInt
  , decNum
  , decArrStr
  , decBool
  , stringify
  , compact
  ) where

import Prelude

import Data.Argonaut.Core (Json, fromArray, fromBoolean, fromObject, fromString, jsonNull, stringifyWithIndent, toArray, toObject, toString, toBoolean)
import Data.Argonaut.Core (fromNumber, toNumber) as J
import Data.Argonaut.Core (stringify) as C
import Data.Argonaut.Parser (jsonParser)
import Data.Array (foldl)
import Data.Either (Either, note)
import Data.Int (fromNumber, toNumber)
import Data.Traversable (traverse)
import Foreign.Object (Object, empty, insert, lookup)

jStr :: String -> Json
jStr = fromString

jInt :: Int -> Json
jInt = J.fromNumber <<< toNumber

jNum :: Number -> Json
jNum = J.fromNumber

jArr :: Array Json -> Json
jArr = fromArray

jBool :: Boolean -> Json
jBool = fromBoolean

jNull :: Json
jNull = jsonNull

-- An object from its fields, in the order given.
enc :: Array { k :: String, v :: Json } -> Json
enc = fromObject <<< foldl (\o f -> insert f.k f.v o) empty

parse :: String -> Either String Json
parse = jsonParser

stringify :: Json -> String
stringify = stringifyWithIndent 2

decObj :: String -> Json -> Either String (Object Json)
decObj what j = note (what <> ": not an object") (toObject j)

decStr :: String -> Object Json -> Either String String
decStr k o = note ("field `" <> k <> "`: missing, or not a string") (lookup k o >>= toString)

decNum :: String -> Object Json -> Either String Number
decNum k o = note ("field `" <> k <> "`: missing, or not a number") (lookup k o >>= J.toNumber)

decInt :: String -> Object Json -> Either String Int
decInt k o = do
  n <- decNum k o
  note ("field `" <> k <> "`: " <> show n <> " is not a whole number") (fromNumber n)

decArrStr :: String -> Object Json -> Either String (Array String)
decArrStr k o = do
  js <- note ("field `" <> k <> "`: missing, or not an array") (lookup k o >>= toArray)
  traverse (\x -> note ("field `" <> k <> "`: an element is not a string") (toString x)) js

-- JSON on one line: the shape of a journal event, a receipt or a lease.
compact :: Json -> String
compact = C.stringify
decBool :: String -> Object Json -> Either String Boolean
decBool k o = note ("field `" <> k <> "`: missing, or not a boolean") (lookup k o >>= toBoolean)
