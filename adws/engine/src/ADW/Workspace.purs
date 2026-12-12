-- ADW.Workspace — the identity of a workspace and of a run, and where their files are
-- (RFC-056, checkpoint 4).
--
--   agents/<workspace>/workspace.json         the workspace: its id, when it was made, why
--   agents/<workspace>/relationships.json     its artifacts (documents) and the workspaces
--                                             linked to it: parents, children, related
--   agents/<workspace>/runs/<run>/run.json    a run: its id, when it was made
--   agents/<workspace>/runs/<run>/p2-task/    the ledger, the receipts, the usage files
--   agents/<workspace>/runs/<run>/stages/<stage>/attempt-001/   one attempt of one stage
--
-- An id is eight lowercase hex characters: four cryptographically random bytes, no slug.
-- It is taken by making its folder (an exclusive create: the name is free, or it is not),
-- with a bounded number of tries. A run starts fresh; to resume is to work again in the
-- same run, whose ledger, reservations, identity and usage are kept. An attempt is never
-- overwritten: the next attempt of a stage takes the next number.
-- The workspaces of the old layout (ten characters, files at the root of their folder) are
-- read as they always were. A run is never looked up by the sort of its random id: the
-- runs are ordered by the time recorded in their files.
module ADW.Workspace
  ( Workspace
  , Artifact
  , Relationships
  , Run
  , Attempt
  , Layout(..)
  , newIdLength
  , legacyIdLength
  , isHexOf
  , isLegacyId
  , safeName
  , checkStage
  , checkRepoPath
  , kindOfPath
  , workspaceFile
  , relationshipsFile
  , runsDir
  , runDir
  , runFile
  , stagesDir
  , stageDir
  , attemptName
  , attemptDir
  , attemptFile
  , encodeWorkspace
  , decodeWorkspace
  , encodeArtifact
  , encodeRelationships
  , decodeRelationships
  , emptyRelationships
  , encodeRun
  , decodeRun
  , decodeAttempt
  , readWorkspace
  , readRelationships
  , writeRelationships
  , readRun
  , layoutOf
  , workspaceExists
  , linkParent
  , linkRelated
  , createWorkspace
  , createRun
  , runsOf
  , resolveRun
  , allocateAttempt
  , releaseAttempt
  , releaseAttemptIn
  , attemptsOf
  , recordArtifact
  ) where

import Prelude

import Data.Argonaut.Core (Json, toArray)
import Data.Bifunctor (lmap)
import Data.Array (all, elem, filter, head, last, length, mapMaybe, nub, sortBy)
import Data.Either (Either(..), note)
import Data.Foldable (maximum)
import Data.Int (fromString)
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (contains, drop, endsWith, length, startsWith) as Str
import Data.String.Common (split)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (sequence, traverse)
import Effect (Effect)
import Foreign.Object (lookup)

import ADW.Host (listDir, makeDirExclusive, makeDirs, nowMs, pathExists, randomHex, readText, removeDirWithOnly, writeAtomic)
import ADW.Json (compact, decArrStr, decBool, decInt, decNum, decObj, decStr, enc, jArr, jBool, jInt, jNum, jStr, parse, stringify)
import ADW.Route (utcStamp)

-- -- -- ids and names

-- Eight characters: four random bytes.
newIdLength :: Int
newIdLength = 8

-- Ten characters: the workspaces of the old layout.
legacyIdLength :: Int
legacyIdLength = 10

-- The id of a workspace of the old layout, as adws/adws-modules/workspace.ts knows one:
-- ten characters of Crockford's base 32, uppercase (`^[0-9A-HJKMNP-TV-Z]{10}$`, as
-- `01JZX8DRT2`). No I, L, O or U.
isLegacyId :: String -> Boolean
isLegacyId text = Str.length text == legacyIdLength && all (\c -> elem c crockford) (split (Pattern "") text)
  where
  crockford = split (Pattern "") "0123456789ABCDEFGHJKMNPQRSTVWXYZ"

-- A text of `n` lowercase hex characters. A run id is a workspace id of the new layout.
isHexOf :: Int -> String -> Boolean
isHexOf n text = Str.length text == n && all (\c -> elem c hexDigits) (split (Pattern "") text)
  where
  hexDigits = [ "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "b", "c", "d", "e", "f" ]

-- The name of a workspace of the old layout (any name), and of any id given: no slash, no
-- `..`, never empty. A path cannot be made of it.
safeName :: String -> Boolean
safeName text =
  text /= "" && text /= "." && text /= ".." && not (Str.contains (Pattern "/") text) && not (Str.contains (Pattern "\\") text)
    && not (Str.contains (Pattern "\x0000") text)

-- The name of a stage: lowercase letters, digits and dashes, one to thirty-two, not a
-- dash first.
checkStage :: String -> Either String Unit
checkStage text =
  if ok then Right unit
  else Left ("--stage is one to thirty-two lowercase letters, digits and dashes, and does not start with a dash (not `" <> text <> "`)")
  where
  ok =
    Str.length text >= 1 && Str.length text <= 32 && not (Str.startsWith (Pattern "-") text)
      && all (\c -> elem c letters) (split (Pattern "") text)

  letters = split (Pattern "") "abcdefghijklmnopqrstuvwxyz0123456789-"

-- A path of a document in a repository: relative, no `..` and no `.` in it, no backslash,
-- no empty part, and a Markdown file. A path that is not safe is refused with the reason.
checkRepoPath :: String -> Either String Unit
checkRepoPath path =
  if Str.startsWith (Pattern "/") path then Left ("`" <> path <> "` is an absolute path: give the path of the document in the repository")
  else if Str.contains (Pattern "\\") path || Str.contains (Pattern "\n") path || Str.contains (Pattern "\t") path then
    Left ("`" <> path <> "` has a backslash or a line break in it")
  else if elem ".." parts || elem "." parts || elem "" parts then Left ("`" <> path <> "` has an empty part, a `.` or a `..` in it")
  else if not (Str.endsWith (Pattern ".md") path) then Left ("`" <> path <> "` is not a Markdown file")
  else Right unit
  where
  parts = split (Pattern "/") path

-- The kind of a document, from the first word of its name: RFC, ADR, SPEC, BUG, CHORE.
kindOfPath :: String -> String
kindOfPath path = fromMaybe "document" (head (mapMaybe kindOf kinds))
  where
  name = fromMaybe path (last (split (Pattern "/") path))

  word = fromMaybe "" (head (split (Pattern "-") name))

  kinds = [ { word: "RFC", kind: "rfc" }, { word: "ADR", kind: "adr" }, { word: "SPEC", kind: "spec" }, { word: "BUG", kind: "bug" }, { word: "CHORE", kind: "chore" } ]

  kindOf k = if k.word == word then Just k.kind else Nothing

-- -- -- where the files are

workspaceFile :: String -> String -> String
workspaceFile agents id = agents <> "/" <> id <> "/workspace.json"

relationshipsFile :: String -> String -> String
relationshipsFile agents id = agents <> "/" <> id <> "/relationships.json"

runsDir :: String -> String -> String
runsDir agents id = agents <> "/" <> id <> "/runs"

runDir :: String -> String -> String -> String
runDir agents id run = runsDir agents id <> "/" <> run

runFile :: String -> String -> String -> String
runFile agents id run = runDir agents id run <> "/run.json"

stagesDir :: String -> String -> String -> String
stagesDir agents id run = runDir agents id run <> "/stages"

stageDir :: String -> String -> String -> String -> String
stageDir agents id run stage = stagesDir agents id run <> "/" <> stage

attemptName :: Int -> String
attemptName n = "attempt-" <> pad (show n)
  where
  pad text = if Str.length text >= 3 then text else pad ("0" <> text)

attemptDir :: String -> Int -> String
attemptDir stage n = stage <> "/" <> attemptName n

attemptFile :: String -> String
attemptFile dir = dir <> "/attempt.json"

-- -- -- the files, to and from text

type Workspace =
  { id :: String
  , createdAt :: String -- UTC
  , createdAtMs :: Number
  , description :: String
  , repository :: String
  , issues :: Array String
  }

encodeWorkspace :: Workspace -> String
encodeWorkspace w = stringify (enc
  [ { k: "schema", v: jInt 1 }
  , { k: "id", v: jStr w.id }
  , { k: "createdAt", v: jStr w.createdAt }
  , { k: "createdAtMs", v: jNum w.createdAtMs }
  , { k: "description", v: jStr w.description }
  , { k: "repository", v: jStr w.repository }
  , { k: "issues", v: jArr (map jStr w.issues) }
  ])

decodeWorkspace :: String -> Either String Workspace
decodeWorkspace text = do
  o <- lmap ("workspace.json: " <> _) (parse text) >>= decObj "workspace.json"
  schema <- decInt "schema" o
  _ <- note "workspace.json: the schema is not 1" (if schema == 1 then Just unit else Nothing)
  id <- decStr "id" o
  createdAt <- decStr "createdAt" o
  createdAtMs <- decNum "createdAtMs" o
  description <- decStr "description" o
  repository <- decStr "repository" o
  issues <- decArrStr "issues" o
  pure { id, createdAt, createdAtMs, description, repository, issues }

-- A document of the repository, as a workspace holds it.
type Artifact =
  { path :: String -- repository-relative
  , kind :: String -- rfc | adr | spec | bug | chore | document
  , origin :: Boolean -- true when the document says this workspace made it (adw_id)
  , registeredAt :: String
  }

type Relationships =
  { parents :: Array String
  , children :: Array String
  , related :: Array String
  , artifacts :: Array Artifact
  }

emptyRelationships :: Relationships
emptyRelationships = { parents: [], children: [], related: [], artifacts: [] }

encodeArtifact :: Artifact -> Json
encodeArtifact a = enc
  [ { k: "path", v: jStr a.path }
  , { k: "kind", v: jStr a.kind }
  , { k: "origin", v: jBool a.origin }
  , { k: "registeredAt", v: jStr a.registeredAt }
  ]

encodeRelationships :: Relationships -> String
encodeRelationships r = stringify (enc
  [ { k: "schema", v: jInt 1 }
  , { k: "parents", v: jArr (map jStr r.parents) }
  , { k: "children", v: jArr (map jStr r.children) }
  , { k: "related", v: jArr (map jStr r.related) }
  , { k: "artifacts", v: jArr (map encodeArtifact r.artifacts) }
  ])

decodeRelationships :: String -> Either String Relationships
decodeRelationships text = do
  o <- lmap ("relationships.json: " <> _) (parse text) >>= decObj "relationships.json"
  parents <- decArrStr "parents" o
  children <- decArrStr "children" o
  related <- decArrStr "related" o
  items <- note "relationships.json: `artifacts` is missing, or is not an array" (lookup "artifacts" o >>= toArray)
  artifacts <- traverse decodeArtifact items
  pure { parents, children, related, artifacts }

decodeArtifact :: Json -> Either String Artifact
decodeArtifact j = do
  a <- parse (compact j) >>= decObj "an artifact"
  path <- decStr "path" a
  kind <- decStr "kind" a
  origin <- decBool "origin" a
  registeredAt <- decStr "registeredAt" a
  pure { path, kind, origin, registeredAt }

type Run =
  { id :: String
  , workspace :: String
  , createdAt :: String
  , createdAtMs :: Number
  , sequence :: Int -- the nth run of its workspace at its creation
  , description :: String
  }

encodeRun :: Run -> String
encodeRun r = stringify (enc
  [ { k: "schema", v: jInt 1 }
  , { k: "id", v: jStr r.id }
  , { k: "workspace", v: jStr r.workspace }
  , { k: "createdAt", v: jStr r.createdAt }
  , { k: "createdAtMs", v: jNum r.createdAtMs }
  , { k: "sequence", v: jInt r.sequence }
  , { k: "description", v: jStr r.description }
  ])

decodeRun :: String -> Either String Run
decodeRun text = do
  o <- lmap ("run.json: " <> _) (parse text) >>= decObj "run.json"
  schema <- decInt "schema" o
  _ <- note "run.json: the schema is not 1" (if schema == 1 then Just unit else Nothing)
  id <- decStr "id" o
  workspace <- decStr "workspace" o
  createdAt <- decStr "createdAt" o
  createdAtMs <- decNum "createdAtMs" o
  sequence <- decInt "sequence" o
  description <- decStr "description" o
  pure { id, workspace, createdAt, createdAtMs, sequence, description }

-- The identity file of an attempt: what it is and when it was taken. All that the attempt
-- did is in the ledger of its run and is read from there: nothing is counted twice.
type Attempt =
  { attempt :: Int
  , label :: String -- the request it was taken for
  , createdAt :: String
  }

decodeAttempt :: String -> Either String Attempt
decodeAttempt text = do
  o <- lmap ("attempt.json: " <> _) (parse text) >>= decObj "attempt.json"
  attempt <- decInt "attempt" o
  label <- decStr "label" o
  createdAt <- decStr "createdAt" o
  pure { attempt, label, createdAt }

-- -- -- reading

-- Keeps a document of the repository as an artifact of a workspace: once by its path.
-- `origin` says whether the document names this workspace as the one that made it; a
-- registration that does not know keeps what was said before.
recordArtifact :: String -> String -> String -> String -> Boolean -> Effect (Either String Unit)
recordArtifact agents id path kind keepOrigin = case checkRepoPath path of
  Left why -> pure (Left why)
  Right _ -> do
    rE <- readRelationships agents id
    case rE of
      Left why -> pure (Left why)
      Right r -> do
        now <- nowMs
        let
          saidBefore = case filter (\a -> a.path == path) r.artifacts of
            [ a ] -> Just a
            _ -> Nothing

          entry =
            { path
            , kind: if kind /= "" then kind else kindOfPath path
            , origin: case saidBefore of
                Just a
                  | not keepOrigin -> a.origin
                _ -> keepOrigin
            , registeredAt: case saidBefore of
                Just a -> a.registeredAt
                Nothing -> utcStamp now
            }
        writeRelationships agents id r { artifacts = filter (\a -> a.path /= path) r.artifacts <> [ entry ] }
        pure (Right unit)

readWorkspace :: String -> String -> Effect (Either String Workspace)
readWorkspace agents id
  | not (safeName id) = pure (Left ("`" <> id <> "` is not a name a workspace can have: no slash, no `..`, never empty"))
  | otherwise = readWorkspace' agents id

readWorkspace' :: String -> String -> Effect (Either String Workspace)
readWorkspace' agents id = do
  there <- pathExists (workspaceFile agents id)
  if not there then pure (Left ("`" <> id <> "` is not a workspace of the new layout: " <> workspaceFile agents id <> " is not there"))
  else do
    text <- readText (workspaceFile agents id)
    pure do
      w <- lmap (_ <> " (" <> workspaceFile agents id <> ")") (decodeWorkspace text)
      _ <- note ("workspace.json names the workspace `" <> w.id <> "`, in the folder of `" <> id <> "`: ambiguous") (if w.id == id then Just unit else Nothing)
      pure w

-- No file yet is an empty set of relationships; a file that cannot be read is refused.
readRelationships :: String -> String -> Effect (Either String Relationships)
readRelationships agents id = do
  there <- pathExists (relationshipsFile agents id)
  if not there then pure (Right emptyRelationships)
  else do
    text <- readText (relationshipsFile agents id)
    pure (lmap (_ <> " (" <> relationshipsFile agents id <> ")") (decodeRelationships text))

writeRelationships :: String -> String -> Relationships -> Effect Unit
writeRelationships agents id r = writeAtomic (relationshipsFile agents id) (encodeRelationships r)

readRun :: String -> String -> String -> Effect (Either String Run)
readRun agents id run
  | not (isHexOf newIdLength run) = pure (Left ("`" <> run <> "` is not the id of a run: eight lowercase hex characters"))
  | otherwise = readRun' agents id run

readRun' :: String -> String -> String -> Effect (Either String Run)
readRun' agents id run = do
  there <- pathExists (runFile agents id run)
  if not there then pure (Left ("the workspace `" <> id <> "` has no run `" <> run <> "`"))
  else do
    text <- readText (runFile agents id run)
    pure do
      r <- lmap (_ <> " (" <> runFile agents id run <> ")") (decodeRun text)
      _ <-
        note ("run.json of the run `" <> run <> "` names another workspace (`" <> r.workspace <> "`) or another run (`" <> r.id <> "`): ambiguous")
          (if r.workspace == id && r.id == run then Just unit else Nothing)
      pure r

-- How a workspace keeps its files.
data Layout
  = LegacyLayout -- the files of the task at the root of the folder of the workspace
  | RunLayout Workspace -- the files of a task under a run of the workspace

-- Which layout an id names. A folder shaped like a workspace of the new layout with no
-- workspace.json is refused: it is not clear what it is.
layoutOf :: String -> String -> Effect (Either String Layout)
layoutOf agents id
  | not (safeName id) = pure (Left ("`" <> id <> "` is not a name a workspace can have: no slash, no `..`, never empty"))
  | otherwise = do
      hasWorkspace <- pathExists (workspaceFile agents id)
      if hasWorkspace then map (map RunLayout) (readWorkspace agents id)
      else if isHexOf newIdLength id then
        pure
          ( Left
              ( "`" <> id <> "` is shaped like a workspace of the new layout but has no workspace.json: ambiguous. "
                  <> "Make it (`ws new`), or give a name that is not eight lowercase hex characters."
              )
          )
      else pure (Right LegacyLayout)

-- Whether an id names a workspace that is there; `true` when it is of the new layout.
workspaceExists :: String -> String -> Effect (Either String Boolean)
workspaceExists agents id
  | not (safeName id) = pure (Left ("`" <> id <> "` is not a name a workspace can have"))
  | isHexOf newIdLength id = do
      r <- readWorkspace agents id
      pure (const true <$> r)
  | isLegacyId id = do
      there <- pathExists (agents <> "/" <> id)
      pure (if there then Right false else Left ("`" <> id <> "` is not a workspace that is there"))
  | otherwise =
      pure
        ( Left
            ( "`" <> id <> "` is not the id of a workspace: eight lowercase hex characters, or ten of the old layout "
                <> "(Crockford's alphabet, uppercase: 0-9 A-H J K M N P-T V-Z)"
            )
        )

-- An id from the source, checked BEFORE any path is made of it. The source is random; a
-- test may replace it (ADW_TEST_HOOKS, and only then). Whatever it hands out, only an id
-- of the new layout is ever used: a path cannot be made of anything else.
checkedId :: String -> Effect (Either String String)
checkedId what = do
  id <- randomHex 4
  pure
    ( if isHexOf newIdLength id then Right id
      else
        Left
          ( "the source of ids handed out `" <> id <> "` for a " <> what
              <> "`: not eight lowercase hex characters. Nothing is made."
          )
    )

-- -- -- making

-- `parent` drives `child`: said on both, once (on the parent only when it is of the new
-- layout: nothing is written into a workspace of the old layout). No cycle is made.
linkParent :: String -> String -> String -> Effect (Either String Unit)
linkParent agents child parent
  | child == parent = pure (Left "a workspace is not its own parent")
  | otherwise = do
      pE <- workspaceExists agents parent
      case pE of
        Left why -> pure (Left why)
        Right newLayout -> do
          cE <- readRelationships agents child
          pE' <- if newLayout then readRelationships agents parent else pure (Right emptyRelationships)
          case cE, pE' of
            Right c, Right p
              | elem child p.parents -> pure (Left ("`" <> parent <> "` is a child of `" <> child <> "` already: the link would make a cycle"))
              | otherwise -> do
                  writeRelationships agents child c { parents = nub (c.parents <> [ parent ]) }
                  _ <- if newLayout then writeRelationships agents parent p { children = nub (p.children <> [ child ]) } else pure unit
                  pure (Right unit)
            Left why, _ -> pure (Left why)
            _, Left why -> pure (Left why)

-- Two workspaces that work on one thing: said on both, once. Both are of the new layout.
linkRelated :: String -> String -> String -> Effect (Either String Unit)
linkRelated agents one other
  | one == other = pure (Left "a workspace is not related to itself")
  | otherwise = do
      oE <- workspaceExists agents other
      case oE of
        Left why -> pure (Left why)
        Right false -> pure (Left ("`" <> other <> "` is a workspace of the old layout: a link of related workspaces needs workspace.json on both sides (give it as a parent instead)"))
        Right true -> do
          aE <- readRelationships agents one
          bE <- readRelationships agents other
          case aE, bE of
            Right a, Right b -> do
              writeRelationships agents one a { related = nub (a.related <> [ other ]) }
              writeRelationships agents other b { related = nub (b.related <> [ one ]) }
              pure (Right unit)
            Left why, _ -> pure (Left why)
            _, Left why -> pure (Left why)

-- A new workspace: its id is taken by making its folder. A name that is taken, for any
-- reason (a folder, a file, a workspace of the old layout), is a collision: another is
-- tried, a bounded number of times.
createWorkspace :: String -> { description :: String, repository :: String, issues :: Array String, parent :: Maybe String } -> Effect (Either String Workspace)
createWorkspace agents ask = case ask.parent of
  Just parent -> do
    okE <- workspaceExists agents parent
    case okE of
      Left why -> pure (Left ("--parent: " <> why))
      Right _ -> make
  Nothing -> make
  where
  make = do
    taken <- takeId 16
    case taken of
      Left why -> pure (Left why)
      Right Nothing -> pure (Left "no free id for a workspace was found in 16 tries: nothing was made")
      Right (Just id) -> do
        now <- nowMs
        let
          w =
            { id
            , createdAt: utcStamp now
            , createdAtMs: now
            , description: ask.description
            , repository: ask.repository
            , issues: nub ask.issues
            }
        writeAtomic (workspaceFile agents id) (encodeWorkspace w)
        writeRelationships agents id emptyRelationships
        linked <- case ask.parent of
          Just parent -> linkParent agents id parent
          Nothing -> pure (Right unit)
        pure (const w <$> linked)

  -- Nothing: every try met a name that was taken. Left: the source is not to be trusted.
  takeId :: Int -> Effect (Either String (Maybe String))
  takeId tries
    | tries <= 0 = pure (Right Nothing)
    | otherwise = do
        checked <- checkedId "workspace"
        case checked of
          Left why -> pure (Left why)
          Right id -> do
            makeDirs agents
            made <- makeDirExclusive (agents <> "/" <> id)
            if made then pure (Right (Just id)) else takeId (tries - 1)

-- A new run of a workspace of the new layout. It starts fresh: nothing of another run is
-- in it. Its id is taken as a workspace's is.
createRun :: String -> String -> String -> Effect (Either String Run)
createRun agents id description = do
  lE <- layoutOf agents id
  case lE of
    Left why -> pure (Left why)
    Right LegacyLayout -> pure (Left ("`" <> id <> "` is a workspace of the old layout: its files are at the root of its folder, and it has no runs"))
    Right (RunLayout _) -> do
      runsE <- runsOf agents id
      case runsE of
        Left why -> pure (Left why)
        Right runs -> takeId 16 (length runs + 1)
  where
  takeId :: Int -> Int -> Effect (Either String Run)
  takeId tries sequence
    | tries <= 0 = pure (Left "no free id for a run was found in 16 tries: nothing was made")
    | otherwise = do
        checked <- checkedId "run"
        case checked of
          Left why -> pure (Left why)
          Right run -> do
            makeDirs (runsDir agents id)
            made <- makeDirExclusive (runDir agents id run)
            if not made then takeId (tries - 1) sequence
            else do
              now <- nowMs
              let
                r =
                  { id: run
                  , workspace: id
                  , createdAt: utcStamp now
                  , createdAtMs: now
                  , sequence
                  , description
                  }
              writeAtomic (runFile agents id run) (encodeRun r)
              pure (Right r)

-- The runs of a workspace, by the time recorded in their files (the oldest first), never
-- by the sort of their ids. A run that cannot be read refuses the list.
runsOf :: String -> String -> Effect (Either String (Array Run))
runsOf agents id = do
  there <- pathExists (runsDir agents id)
  if not there then pure (Right [])
  else do
    names <- listDir (runsDir agents id)
    let
      candidates = filter (\n -> safeName n && isHexOf newIdLength n) names
    read <- traverse (readRun agents id) candidates
    pure do
      runs <- sequence read
      pure (sortBy (\a b -> compare a.createdAtMs b.createdAtMs <> compare a.sequence b.sequence) runs)

-- The run a command works on: the one given (it must be a run of this workspace), or the
-- latest by its recorded time.
resolveRun :: String -> String -> Maybe String -> Effect (Either String Run)
resolveRun agents id given = case given of
  Just run
    | not (isHexOf newIdLength run) -> pure (Left ("--run is eight lowercase hex characters (not `" <> run <> "`)"))
    | otherwise -> readRun agents id run
  Nothing -> do
    runsE <- runsOf agents id
    pure do
      runs <- runsE
      note ("the workspace `" <> id <> "` has no run: make one (`run new --id " <> id <> "`)") (last runs)

-- -- -- attempts

-- The numbers of the attempts a stage has, by its folders.
attemptsOf :: String -> Effect (Array Int)
attemptsOf stage = do
  names <- listDir stage
  pure (mapMaybe numberOf (filter (\n -> Str.startsWith (Pattern "attempt-") n) names))
  where
  numberOf name = fromString (Str.drop 8 name)

-- Takes the next number of a stage for a new attempt, by making its folder (exclusive).
-- The folder holds its identity file at once; all that the attempt does is written to the
-- ledger of its run. A number another worker took first is skipped, a bounded number of times.
allocateAttempt :: String -> String -> String -> Effect (Either String { attempt :: Int, dir :: String })
allocateAttempt stages stage label = do
  makeDirs (stages <> "/" <> stage)
  numbers <- attemptsOf (stages <> "/" <> stage)
  go (fromMaybe 0 (maximum numbers) + 1) 8
  where
  go n tries
    | tries <= 0 = pure (Left ("the next number of the stage `" <> stage <> "` was taken by another worker eight times: ask once more"))
    | otherwise = do
        made <- makeDirExclusive (attemptDir (stages <> "/" <> stage) n)
        if not made then go (n + 1) (tries - 1)
        else do
          now <- nowMs
          writeAtomic (attemptFile (attemptDir (stages <> "/" <> stage) n)) (attemptJson n label (utcStamp now))
          pure (Right { attempt: n, dir: attemptDir (stages <> "/" <> stage) n })

attemptJson :: Int -> String -> String -> String
attemptJson n label createdAt = compact (enc
  [ { k: "schema", v: jInt 1 }
  , { k: "attempt", v: jInt n }
  , { k: "label", v: jStr label }
  , { k: "createdAt", v: jStr createdAt }
  ])

-- Gives back an attempt that was taken and not used (its reservation was refused): its
-- folder is removed only when it holds nothing but its identity file.
releaseAttempt :: String -> Effect Boolean
releaseAttempt dir = removeDirWithOnly dir [ "attempt.json" ]

-- The same, under the folder of a stage: when that is left empty it is removed too, so a
-- request that was refused leaves nothing behind in the run.
releaseAttemptIn :: String -> String -> String -> Effect Boolean
releaseAttemptIn stages stage dir = do
  givenBack <- releaseAttempt dir
  _ <- removeDirWithOnly (stages <> "/" <> stage) []
  pure givenBack
