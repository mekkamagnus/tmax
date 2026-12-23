-- Test.ADW.Private — the private pair of a request and what a worker sees (RFC-056 §3; step 9 of the
-- order of the engine, 2026-12-23). The pure readers: the record of a pair, the shape of the temp
-- folder, and the names a worker may see. The commands, with the stand-ins, are
-- test/unit/adw-private-folders.test.ts and test/unit/adw-worker-isolation.test.ts.
module Test.ADW.Private (cases) where

import Prelude

import Data.Array (all, nub)
import Data.Either (Either(..))
import Data.String (take) as Str

import ADW.Private (Pair, PairRecord, decodeRecord, encodeRecord, isHalfOf, isWorkerName, recordPath, socketOf, workerNames)
import Test.Support (Case, describe, expectEq, expectTrue, it)

base :: String
base = "/var/folders/k7/9pkqzxmj2j9cfzv5nclrn_l80000gn/T"

pair :: Pair
pair = { tmp: base <> "/a-f010f6", home: base <> "/a-f010f6.h" }

whole :: PairRecord
whole = { v: 1, tmp: pair.tmp, home: pair.home, pid: 4242 }

noHome :: PairRecord
noHome = { v: 1, tmp: pair.tmp, home: "", pid: 7 }

isLeft :: forall a. Either String a -> Boolean
isLeft (Left _) = true
isLeft (Right _) = false

cases :: Array Case
cases =
  describe "the private pair of a request"
    [ it "the record is beside the receipt: `x.json` gives `x.private`; a name that is not a receipt gets the suffix"
        do
          expectEq "a receipt" "/a/receipts/b1.private" (recordPath "/a/receipts/b1.json")
          expectEq "a name that is not a receipt" "/a/receipts/b1.private" (recordPath "/a/receipts/b1")
    , it "the socket of the batch is a path INSIDE the temp folder"
        do
          expectEq "socket" (pair.tmp <> "/tmax.sock") (socketOf pair.tmp)
    , it "a record reads back as it was written, with the pid of its wrapper; one with no home (a job of a model keeps the HOME of the account) reads back with an empty home"
        do
          expectEq "the record" (Right whole) (decodeRecord (encodeRecord pair 4242))
          expectEq "no home" (Right noHome) (decodeRecord (encodeRecord { tmp: pair.tmp, home: "" } 7))
    , it "a record that cannot stand is refused: another version, a relative path, a home that is not the twin of the temp folder, a missing field, a text that is not JSON"
        do
          expectTrue "version" (isLeft (decodeRecord "{\"v\":2,\"tmp\":\"/a\",\"home\":\"\",\"pid\":1}"))
          expectTrue "relative" (isLeft (decodeRecord "{\"v\":1,\"tmp\":\"a/x\",\"home\":\"\",\"pid\":1}"))
          expectTrue "not the twin" (isLeft (decodeRecord ("{\"v\":1,\"tmp\":\"" <> pair.tmp <> "\",\"home\":\"/elsewhere\",\"pid\":1}")))
          expectTrue "no pid" (isLeft (decodeRecord ("{\"v\":1,\"tmp\":\"" <> pair.tmp <> "\",\"home\":\"\"}")))
          expectTrue "not json" (isLeft (decodeRecord "{ not json"))
    , it "the temp folder of a pair is directly under the folder of the account, named `a-` and six hexadecimal characters; its home and nothing else is one"
        do
          expectTrue "the temp folder" (isHalfOf base pair.tmp)
          expectTrue "not under another folder" (not (isHalfOf base "/elsewhere/a-f010f6"))
          expectTrue "not nested" (not (isHalfOf base (base <> "/x/a-f010f6")))
          expectTrue "not another letter" (not (isHalfOf base (base <> "/b-f010f6")))
          expectTrue "not longer" (not (isHalfOf base (base <> "/a-f010f60")))
          expectTrue "not the home" (not (isHalfOf base pair.home))
          expectTrue "not hexadecimal" (not (isHalfOf base (base <> "/a-zzzzzz")))
    , it "a worker may see the HOME of the account, a PATH, the private pair and what a CLI needs to run, and the route to the network"
        do
          expectTrue "HOME" (isWorkerName "HOME")
          expectTrue "PATH" (isWorkerName "PATH")
          expectTrue "SHELL" (isWorkerName "SHELL")
          expectTrue "LANG" (isWorkerName "LANG")
          expectTrue "the temp folder" (isWorkerName "TMPDIR")
          expectTrue "the socket" (isWorkerName "TMAX_SOCKET")
          expectTrue "a proxy" (isWorkerName "HTTPS_PROXY")
          expectTrue "a proxy, lowercase" (isWorkerName "no_proxy")
    , it "a worker sees nothing of a tab of an agent: a token, a route, a model default, a session, a pane, an unlocked session, a variable of its own"
        do
          expectTrue "the token" (not (isWorkerName "ANTHROPIC_AUTH_TOKEN"))
          expectTrue "the route" (not (isWorkerName "ANTHROPIC_BASE_URL"))
          expectTrue "the model default" (not (isWorkerName "ANTHROPIC_MODEL"))
          expectTrue "the session" (not (isWorkerName "CLAUDE_CODE_SESSION_ID"))
          expectTrue "the pane" (not (isWorkerName "HERDR_PANE_ID"))
          expectTrue "unlocked" (not (isWorkerName "BW_SESSION"))
          expectTrue "a token of another kind" (not (isWorkerName "OPENAI_API_KEY"))
          expectTrue "the working folder" (not (isWorkerName "PWD"))
          expectTrue "the usage file of the wrapper" (not (isWorkerName "ADW_TASK_USAGE"))
    , it "a name of a stand-in of the tests passes by its PREFIX — no hook needed — and one that merely contains it does not"
        do
          expectTrue "FAKE_CLAUDE_REPORTS" (isWorkerName "FAKE_CLAUDE_REPORTS")
          expectTrue "FAKE_CODEX_JOB" (isWorkerName "FAKE_CODEX_JOB")
          expectTrue "not in the middle" (not (isWorkerName "MY_FAKE_X"))
          expectTrue "not lowercase" (not (isWorkerName "fake_x"))
    , it "the list names each of its names once, and none of them begins with the prefix of the stand-ins"
        do
          expectEq "no duplicate" workerNames (nub workerNames)
          expectTrue "no FAKE_ in the list" (all (\n -> Str.take 6 n /= "FAKE_") workerNames)
    ]
