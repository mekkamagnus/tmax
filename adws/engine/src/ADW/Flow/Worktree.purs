-- ADW.Flow.Worktree — the checkout a run works in (RFC-056 §3: an isolated worktree;
-- the user's decision of 2026-12-13: Git worktrees only).
--
-- A run never works in the folder of whoever started it. It gets a worktree of its own,
-- made from a pinned commit of the source checkout, on a branch of its own, at a path
-- that is decided here and never given: a sibling of the source, `<source>.adw-<run>`.
-- What is recorded of it (worktree.json of the run) is checked again on every resume:
-- the source is where it was, the worktree is where it was recorded and is not a link
-- that took its place, Git registers it in that source on that branch, and it stands on
-- the base it started from. Anything else refuses the run: nothing is dispatched.
--
-- What a worktree SHARES with its source, said as it is: the object database, the
-- references, and the configuration, hooks and remotes included. The boundary around a
-- job of a model is the one of its provider (a build of Codex in its sandbox, a review of
-- Codex read-only): this runner adds none, here.
module ADW.Flow.Worktree
  ( Worktree
  , Standing
  , destination
  , branchName
  , encodeWorktree
  , decodeWorktree
  , resolveBase
  , make
  , verify
  ) where

import Prelude

import Data.Array (elem, filter, find)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..))
import Data.String (startsWith, take) as Str
import Data.String.Common (split, trim)
import Data.String.Pattern (Pattern(..))
import Effect (Effect)

import ADW.Host (gitIn, pathExists, realPath)
import ADW.Json (decInt, decObj, decStr, enc, jInt, jStr, parse, stringify)
import ADW.Workspace (isHexOf)

type Worktree =
  { source :: String -- the real path of the checkout the worktree was made from
  , base :: String -- the full id of the commit it starts from
  , path :: String -- the real path of the worktree
  , branch :: String -- the branch of its own, `adw/<workspace>-<run>`
  }

-- What the worktree is now, once it is verified.
type Standing =
  { head :: String -- the commit it is on (the base, or a commit made in the run)
  , changed :: Boolean -- whether it holds changes nobody committed
  }

-- Where the worktree of a run is: a sibling of the source, named by the run.
destination :: String -> String -> String
destination source run = source <> ".adw-" <> run

branchName :: String -> String -> String
branchName workspace run = "adw/" <> workspace <> "-" <> run

encodeWorktree :: Worktree -> String
encodeWorktree w = stringify
  ( enc
      [ { k: "v", v: jInt 1 }
      , { k: "source", v: jStr w.source }
      , { k: "base", v: jStr w.base }
      , { k: "path", v: jStr w.path }
      , { k: "branch", v: jStr w.branch }
      ]
  ) <> "\n"

decodeWorktree :: String -> Either String Worktree
decodeWorktree text = do
  o <- parse text >>= decObj "the record of the worktree"
  v <- decInt "v" o
  _ <- if v == 1 then Right unit else Left ("the record of the worktree is of version " <> show v <> ": this runner reads version 1")
  source <- decStr "source" o
  base <- decStr "base" o
  path <- decStr "path" o
  branch <- decStr "branch" o
  _ <- if isHexOf 40 base then Right unit else Left "field `base`: not the full id of a commit"
  _ <-
    if Str.startsWith (Pattern "/") source && Str.startsWith (Pattern "/") path then Right unit
    else Left "the source and the worktree are recorded by absolute paths, and these are not"
  pure { source, base, path, branch }

-- The full id of the commit a base names, in the source checkout (`--base <rev>`: a
-- full id, a short one, a branch, `HEAD`). The source is read, never written.
resolveBase :: String -> String -> Effect (Either String String)
resolveBase source given = do
  r <- gitIn source [ "rev-parse", "--verify", "--quiet", given <> "^{commit}" ]
  pure
    ( if r.code /= 0 then Left ("`" <> given <> "` is not a commit in " <> source)
      else
        let
          sha = trim r.out
        in
          if isHexOf 40 sha then Right sha else Left ("`" <> given <> "` does not resolve to one commit")
    )

-- Makes the worktree of a run: a branch of its own at the base, in a folder that is not
-- there yet. A folder that is there is never used: nothing is overwritten.
make :: Worktree -> Effect (Either String Worktree)
make w = do
  there <- pathExists w.path
  if there then
    pure (Left ("the worktree of this run is there already: " <> w.path <> " (a run works in a worktree of its own; nothing is overwritten)"))
  else do
    r <- gitIn w.source [ "worktree", "add", "-q", "-b", w.branch, w.path, w.base ]
    if r.code /= 0 then
      pure
        ( Left
            ( "git could not add the worktree " <> w.path <> " on the branch " <> w.branch <> " at " <> w.base
                <> " (exit code " <> show r.code <> "; the branch may be taken already)"
            )
        )
    else do
      real <- realPath w.path
      pure (Right w { path = real })

-- The blocks of `git worktree list --porcelain`, each as its lines.
blocksOf :: String -> Array (Array String)
blocksOf text = map (split (Pattern "\n")) (filter (\b -> b /= "") (split (Pattern "\n\n") text))

-- Reads the worktree of a run again and checks it against what was recorded. The run is
-- refused when anything differs. The host is read first, once; the checks follow in
-- order, and the first that fails is the one said.
verify :: String -> Worktree -> Effect (Either String Standing)
verify run w = do
  sourceThere <- pathExists w.source
  pathThere <- pathExists w.path
  sourceReal <- if sourceThere then realPath w.source else pure ""
  pathReal <- if pathThere then realPath w.path else pure ""
  common <- gitIn w.path [ "rev-parse", "--path-format=absolute", "--git-common-dir" ]
  listed <- gitIn w.source [ "worktree", "list", "--porcelain" ]
  onBranch <- gitIn w.path [ "rev-parse", "--abbrev-ref", "HEAD" ]
  headOf <- gitIn w.path [ "rev-parse", "--verify", "--quiet", "HEAD" ]
  onBase <- gitIn w.path [ "merge-base", "--is-ancestor", w.base, "HEAD" ]
  status <- gitIn w.path [ "status", "--porcelain" ]
  let
    head = trim headOf.out

    registered = case find (\b -> elem ("worktree " <> w.path) b) (blocksOf listed.out) of
      Nothing -> false
      Just b -> elem ("branch refs/heads/" <> w.branch) b

    gitDir = trim common.out
  pure
    do
      _ <- if sourceThere then Right unit else Left ("the source checkout " <> w.source <> " is not there any more")
      _ <- if sourceReal == w.source then Right unit else moved "the source checkout" w.source sourceReal
      _ <- if pathThere then Right unit else Left ("the worktree of this run is not there: " <> w.path)
      _ <-
        if w.path == destination w.source run then Right unit
        else Left ("the worktree of this run is not where a run's worktree goes (" <> destination w.source run <> "): " <> w.path)
      _ <- if pathReal == w.path then Right unit else moved "the worktree" w.path pathReal
      _ <- if common.code == 0 then Right unit else Left ("`" <> w.path <> "` is not a Git worktree any more")
      _ <-
        if gitDir == w.source <> "/.git" then Right unit
        else Left ("`" <> w.path <> "` belongs to another repository (" <> gitDir <> "), not to the source " <> w.source)
      _ <-
        if registered then Right unit
        else
          Left
            ( "the worktree " <> w.path <> " is not registered in " <> w.source <> " on the branch " <> w.branch
                <> ": it was removed, pruned or made by hand. Nothing is dispatched in it."
            )
      _ <-
        if trim onBranch.out == w.branch then Right unit
        else Left ("the worktree " <> w.path <> " is on `" <> trim onBranch.out <> "`, not on its branch " <> w.branch)
      _ <- if headOf.code == 0 && isHexOf 40 head then Right unit else Left ("the commit the worktree " <> w.path <> " is on cannot be read")
      _ <-
        if onBase.code == 0 then Right unit
        else
          Left
            ( "the worktree " <> w.path <> " is not on the commit it started from (" <> Str.take 12 w.base
                <> "): it was rebased or reset"
            )
      Right { head, changed: trim status.out /= "" }
  where
  moved what recorded now = Left ("the path of " <> what <> " is not what was recorded (" <> recorded <> "): it is " <> now <> ". A link took its place, or it was moved.")
