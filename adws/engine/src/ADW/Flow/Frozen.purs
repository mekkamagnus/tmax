-- ADW.Flow.Frozen — the frozen checkout a review reads (RFC-056 §3: "Reviewers see a frozen
-- checkout"; step 9 of the order of the engine, 2026-12-23, the word of the user of 2026-12-17,
-- "Safety ones first").
--
-- The review and the coach of a graded loop do not read the worktree of the run. They read a
-- FROZEN CHECKOUT of a tree the loop pinned: a worktree of its own, detached, on a commit
-- whose tree is that tree and whose parent is the commit the run started from. The change
-- is also written beside the prompt, as a diff, for a reader without a shell. WHICH tree is
-- decided by the caller (ADW.Flow.CLI): the candidate of the round for a review; for a coach,
-- that candidate, or the tree the build ran on when no round pinned one.
--
-- The checkout is made fresh for each job of a round and REMOVED when the job has settled — by
-- Git (`git worktree remove`, which refuses a checkout that holds something; nothing is ever
-- forced) — and the record of it goes with it. One left by a controller that died is removed by
-- the next command of the run (the sweep, at the head of the loop): a record whose checkout is
-- registered is removed with it, and one that names a folder Git did not register for the run is
-- never followed — the folder is not the engine's to remove.
--
-- Before this piece the review ran IN the live worktree, and the candidate was compared with the
-- tree pinned only before a launch: a hand that edited the worktree under a review changed what
-- was read, and the review — which has no shell — was told to read `git diff` it could not run.
module ADW.Flow.Frozen
  ( Frozen
  , make
  , release
  , sweep
  ) where

import Prelude

import Data.Array (concat, filter, find, head)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (split, trim) as Str
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Effect (Effect)

import ADW.Host (gitCommitTree, gitIn, listDir, pathExists, readText, removeFile, writePrivateExclusive)
import ADW.Json (compact, decInt, decObj, decStr, enc, jInt, jStr, parse)
import ADW.Ledger (withLock)
import ADW.Flow.Worktree (Worktree, commonDir)

-- A frozen checkout of one REQUEST of the loop: the checkout (a detached worktree), the diff of the
-- change as it is on disk, and the record that names the checkout while the job runs.
--
-- The checkout and its record are named by the REQUEST (`coach.2`, and `coach.2.2` when the coach is
-- asked again after its limit ended it), never by the round alone: a coach of one round may be asked
-- more than once, and the checkout of an asking that its limit ended is never released (the job did
-- not settle) — a second asking under the same name found the path taken and was refused. The diff
-- is named by the round: it is the change of the round, the same at each asking.
type Frozen =
  { path :: String -- the checkout: `<worktree>.<request>`, a sibling of the worktree
  , diff :: String -- the file the diff of the round was written to, beside the prompt
  , record :: String -- `<run>/frozen/<request>`: names the checkout while the job runs
  }

-- The blocks of `git worktree list --porcelain`, each as its lines.
blocksOf :: String -> Array (Array String)
blocksOf text = map (Str.split (Pattern "\n")) (filter (\b -> b /= "") (Str.split (Pattern "\n\n") text))

registeredIn :: String -> String -> Effect Boolean
registeredIn source path = do
  listed <- gitIn source [ "worktree", "list", "--porcelain" ]
  pure
    ( case find (\b -> find (\line -> line == "worktree " <> path) b /= Nothing) (blocksOf listed.out) of
        Just _ -> true
        Nothing -> false
    )

-- Removes a frozen checkout by Git, when it is registered: nothing is ever forced. True when it
-- was removed; false when it was not there, was not registered, or Git refused (it holds
-- something).
removeCheckout :: Worktree -> String -> Effect Boolean
removeCheckout wt path = do
  reg <- registeredIn wt.source path
  if not reg then pure false
  else do
    r <- gitIn wt.source [ "worktree", "remove", path ]
    pure (r.code == 0)

-- Makes the frozen checkout of one REQUEST, at the tree pinned (a tree id) over the commit the run
-- started from, and the diff of the round beside the prompt. The checkout and its record take the
-- name of the request. Nothing is overwritten: a path that is taken, or a diff name that is taken,
-- refuses the make.
make :: Worktree -> String -> Int -> String -> String -> Effect (Either String Frozen)
make wt request round candidate runDir = do
  let
    path = wt.path <> "." <> request

    record = runDir <> "/frozen/" <> request
  there <- pathExists path
  if there then pure (Left ("the frozen checkout is there already: " <> path <> " (nothing is overwritten)"))
  else do
    commit <- gitCommitTree wt.path candidate wt.base
    if commit.code /= 0 then pure (Left ("the commit of the pinned tree cannot be made: " <> Str.trim commit.out))
    else do
      commonE <- commonDir wt.source
      addedE <- case commonE of
        Right common ->
          withLock (common <> "/adw-worktree-add.lock")
            ((gitIn wt.source [ "worktree", "add", "-q", "--detach", path, Str.trim commit.out ]) >>= \r -> pure (Right r))
        Left _ -> (gitIn wt.source [ "worktree", "add", "-q", "--detach", path, Str.trim commit.out ]) >>= \r -> pure (Right r)
      case addedE of
        Left why -> pure (Left ("another command is adding a worktree to the repository: " <> why))
        Right r
          | r.code /= 0 -> pure (Left ("git could not add the frozen checkout " <> path <> " at the pinned tree (exit code " <> show r.code <> "; " <> r.out <> ")"))
          | otherwise -> do
              d <- gitIn path [ "diff", "HEAD~1", "HEAD" ]
              if d.code /= 0 then do
                _ <- removeCheckout wt path
                pure (Left ("the diff of the round cannot be read (" <> d.out <> ")"))
              else writeDiff 1 d.out \diff -> do
                made <- writePrivateExclusive record (encodeRecord path)
                if made then pure (Right { path, diff, record })
                else pure (Left ("the record of the frozen checkout is taken: " <> record))
  where
  -- The stage of the request: what stands before the first dot of its id (`coach.2.2` gives `coach`).
  stage = fromMaybe request (head (Str.split (Pattern ".") request))

  -- The diff beside the prompt: `<run>/flow/<stage>.<round>.diff`, or `-2`, `-3`… when the name is
  -- taken (a prompt of a try is named the same way; a coach asked again reads the diff of its round).
  writeDiff try diffText k
    | try > 50 = pure (Left "no free name was found for the diff of the round")
    | otherwise = do
        let
          diff = runDir <> "/flow/" <> stage <> "." <> show round <> (if try <= 1 then "" else "-" <> show try) <> ".diff"
        made <- writePrivateExclusive diff diffText
        if made then k diff
        else writeDiff (try + 1) diffText k

encodeRecord :: String -> String
encodeRecord path = compact
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "path", v: jStr path }
      ]
  )

decodeRecord :: String -> Either String String
decodeRecord text = do
  o <- parse text >>= decObj "the record of a frozen checkout"
  v <- decInt "v" o
  _ <- if v == 1 then Right unit else Left ("the record is of version " <> show v <> ": this runner reads version 1")
  decStr "path" o

-- Releases the frozen checkout of a settled job: Git removes it (never forced), and the record
-- goes with it. The lines are what a reader must know.
release :: Worktree -> Frozen -> Effect (Array String)
release wt f = do
  gone <- removeCheckout wt f.path
  if gone then do
    removeFile f.record
    pure []
  else do
    there <- pathExists f.path
    pure
      ( if there then
          [ f.record <> " stays: git would not remove the frozen checkout " <> f.path <> " (it holds something; nothing is forced)" ]
        else
          [ f.record <> " stays: the frozen checkout " <> f.path <> " is not registered in " <> wt.source <> " (made by hand?): nothing of it is removed" ]
      )

-- Removes what a controller that died left behind: every record of the folder of the frozen
-- checkouts whose checkout is registered is removed with it (Git removes a clean one; nothing is
-- forced), and a record whose checkout is gone goes too. A record that names a folder which is
-- not a checkout of this run is never followed. The lines are what was done.
sweep :: Worktree -> String -> Effect (Array String)
sweep wt runDir = do
  names <- listDir (runDir <> "/frozen")
  said <- traverse one names
  pure (concat said)
  where
  one name = do
    let
      record = runDir <> "/frozen/" <> name
    text <- readText record
    case decodeRecord (Str.trim text) of
      Left _ -> pure [] -- a record that cannot be read is left as it is
      Right path -> do
        there <- pathExists path
        if not there then do
          removeFile record
          pure [ record <> ": the frozen checkout it named is gone; the record went with it" ]
        else do
          reg <- registeredIn wt.source path
          if not reg then pure [] -- a folder that is not a checkout of this run: not the engine's to remove
          else do
            gone <- removeCheckout wt path
            if gone then do
              removeFile record
              pure [ record <> ": the frozen checkout of a controller that died was removed" ]
            else pure [ record <> " stays: git would not remove " <> path <> " (it holds something; nothing is forced)" ]
