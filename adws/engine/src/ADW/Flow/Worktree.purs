-- ADW.Flow.Worktree — the checkout a run works in (RFC-056 §3: an isolated worktree;
-- the user's decision of 2026-12-13: Git worktrees only).
--
-- A run never works in the folder of whoever started it. It gets a worktree of its own,
-- made from a pinned commit of the source checkout, on a branch of its own, at a path
-- that is decided here and never given: a sibling of the source, `<source>.adw-<run>`.
-- What is recorded of it (worktree.json of the run) is checked again on every resume:
-- the source is where it was and is the root of a checkout, the worktree is where it was
-- recorded and is not a link that took its place, it belongs to the same repository as
-- the source, Git registers it on the branch of the run, and it stands on the base it
-- started from. Anything else refuses the run: nothing is dispatched.
--
-- A source may itself be a worktree (a branch checked out beside its repository): its
-- objects and references are those of the repository, and so are those of the worktree
-- made from it. The two are compared by the directory Git names (`--git-common-dir` of
-- each), never by a path built here.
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
  , commonDir
  , rootOf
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
import ADW.Ledger (withLock)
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

-- The directory the objects and the references of a checkout live in, as Git names it
-- (`--git-common-dir`): `<repo>/.git` for a repository, and THAT directory again for a
-- worktree of it, wherever the worktree is. The path is absolute and real.
commonDir :: String -> Effect (Either String String)
commonDir root = do
  r <- gitIn root [ "rev-parse", "--path-format=absolute", "--git-common-dir" ]
  if r.code /= 0 then pure (Left ("`" <> root <> "` is not a checkout Git reads"))
  else do
    real <- realPath (trim r.out)
    pure (Right real)

-- The root of the checkout a folder belongs to, as a real path: equal to the folder itself
-- only when the folder IS the root (never a folder inside it).
rootOf :: String -> Effect (Either String String)
rootOf root = do
  r <- gitIn root [ "rev-parse", "--show-toplevel" ]
  if r.code /= 0 then pure (Left ("`" <> root <> "` is not a checkout Git reads"))
  else do
    real <- realPath (trim r.out)
    pure (Right real)

-- Makes the worktree of a run: a branch of its own at the base, in a folder that is not
-- there yet. A folder that is there is never used: nothing is overwritten. The source must
-- be the ROOT of a checkout (a repository, or a worktree of one): from a folder inside one,
-- the worktree would be registered where the record does not look.
--
-- Two worktrees are not added to one repository at the same time. Under the load of two
-- runs started at once from one source, the second `git worktree add` was seen to fail
-- with exit code 128 (once in about seventy pairs), and it left behind the branch it had
-- begun to make. The adding is done under a lock of the repository (the primitive of the
-- ledgers, ADW.Ledger.withLock: a live holder is waited for, a dead one is taken over),
-- and when git fails and the branch was not there before, that branch alone is removed.
make :: Worktree -> Effect (Either String Worktree)
make w = do
  there <- pathExists w.path
  rootE <- rootOf w.source
  if there then
    pure (Left ("the worktree of this run is there already: " <> w.path <> " (a run works in a worktree of its own; nothing is overwritten)"))
  else case rootE of
    Left why -> pure (Left ("--repo: " <> why))
    Right root ->
      if root /= w.source then pure (Left ("--repo: the source " <> w.source <> " is not the root of a checkout (its root is " <> root <> ")"))
      else add
  where
  add = do
    beforeE <- gitIn w.source [ "rev-parse", "--verify", "--quiet", "refs/heads/" <> w.branch ]
    commonE <- commonDir w.source
    -- The lock lives in the directory Git keeps for the repository: it is written while
    -- the worktree is added and removed after, like the other files Git writes there.
    rE <- case commonE of
      Right common ->
        withLock (common <> "/adw-worktree-add.lock")
          ((gitIn w.source [ "worktree", "add", "-q", "-b", w.branch, w.path, w.base ]) >>= \r -> pure (Right r))
      Left _ -> (gitIn w.source [ "worktree", "add", "-q", "-b", w.branch, w.path, w.base ]) >>= \r -> pure (Right r)
    case rE of
      Left _ ->
        pure
          ( Left
              ( "another command is adding a worktree to the repository of " <> w.source
                  <> ": nothing was made. Start again in a moment."
              )
          )
      Right r
        | r.code /= 0 -> do
            -- Git failed after it may have made the branch. The branch is this command's
            -- own only if it was not there before: one that was there is never touched.
            afterE <- gitIn w.source [ "rev-parse", "--verify", "--quiet", "refs/heads/" <> w.branch ]
            let
              begun = beforeE.code /= 0 && afterE.code == 0 && trim afterE.out == w.base
            _ <-
              if begun then gitIn w.source [ "update-ref", "-d", "refs/heads/" <> w.branch ]
              else pure { code: 0, out: "" }
            pure
              ( Left
                  ( "git could not add the worktree " <> w.path <> " on the branch " <> w.branch <> " at " <> w.base
                      <> " (exit code " <> show r.code <> (if beforeE.code == 0 then "; a branch of that name is there already" else "")
                      <> ")"
                      <> (if begun then ". The branch it had begun to make was removed: nothing is left in the repository" else "")
                  )
              )
        | otherwise -> do
            real <- realPath w.path
            pure (Right w { path = real })

-- The blocks of `git worktree list --porcelain`, each as its lines.
blocksOf :: String -> Array (Array String)
blocksOf text = map (split (Pattern "\n")) (filter (\b -> b /= "") (split (Pattern "\n\n") text))

-- Reads the worktree of a run again and checks it against what was recorded. The run is
-- refused when anything differs. The host is read first, once; the checks follow in
-- order, and the first that fails is the one said. The branch is the one the run's own
-- ids name (`adw/<workspace>-<run>`): ADW.Flow.CLI refuses a record that names another
-- before this is called.
verify :: String -> Worktree -> Effect (Either String Standing)
verify run w = do
  sourceThere <- pathExists w.source
  pathThere <- pathExists w.path
  sourceReal <- if sourceThere then realPath w.source else pure ""
  pathReal <- if pathThere then realPath w.path else pure ""
  sourceRootE <- rootOf w.source
  commonE <- if pathThere then commonDir w.path else pure (Left "not there")
  sourceCommonE <- commonDir w.source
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
  pure
    do
      _ <- if sourceThere then Right unit else Left ("the source checkout " <> w.source <> " is not there any more")
      _ <- if sourceReal == w.source then Right unit else moved "the source checkout" w.source sourceReal
      -- The source is the root of a checkout, as it was recorded: never a folder inside one.
      sourceRoot <- sourceRootE
      _ <-
        if sourceRoot == w.source then Right unit
        else Left ("the source checkout " <> w.source <> " is not the root of a checkout any more (its root is " <> sourceRoot <> ")")
      _ <- if pathThere then Right unit else Left ("the worktree of this run is not there: " <> w.path)
      _ <-
        if w.path == destination w.source run then Right unit
        else Left ("the worktree of this run is not where a run's worktree goes (" <> destination w.source run <> "): " <> w.path)
      _ <- if pathReal == w.path then Right unit else moved "the worktree" w.path pathReal
      -- Both are read from Git: a source that is itself a worktree keeps its objects in
      -- the repository it belongs to, and so does the worktree made from it.
      common <- commonE
      sourceCommon <- sourceCommonE
      _ <-
        if common == sourceCommon then Right unit
        else
          Left
            ( "`" <> w.path <> "` does not belong to the source " <> w.source <> ": its objects and references are in " <> common
                <> ", and those of the source in " <> sourceCommon
            )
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
