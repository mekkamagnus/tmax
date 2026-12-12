-- ADW.Document — the mark of a workflow on the documents it makes (RFC-056, checkpoint 4).
--
-- A document of the repository (an RFC, an ADR, a spec, a BUG, a CHORE) carries, in the
-- YAML at its head, the workspace that made it:
--
--   ---
--   adw_id: 0f0e0d0c
--   related_adws:
--     - 01JZX8DRT2
--   ---
--
-- `adw_id` is the ORIGIN of the document, and it is never reassigned: a document made by
-- one workspace stays that workspace's document when another works on it. `related_adws`
-- holds the other workspaces that have to do with it (the parents of the one that made
-- it; a workspace that registers a document another one made). Both are idempotent: to
-- stamp again is to change nothing.
-- Nothing else of the document is touched: not its number, its name, any other line of
-- its YAML (quoted or numeric values stay as they are written), its goal or its text.
-- Metadata that cannot be read is refused, and the file is left as it was.
-- The stamping itself is pure (a text goes in, a text comes out). Reading and writing a
-- file is `stampFile`; telling the documents a job of the workflow made is `documentsIn`.
module ADW.Document
  ( Stamped
  , documentsIn
  , stamp
  , stampFile
  ) where

import Prelude

import Data.Array (all, drop, elem, elemIndex, filter, index, length, nub, sort, take, takeWhile, uncons)
import Data.Either (Either(..))
import Data.Maybe (Maybe(..), fromMaybe)
import Data.String (contains, drop, endsWith, length, singleton, take, takeWhile) as Str
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..))
import Effect (Effect)

import ADW.Host (pathExists, readText, realPath, writeAtomic)
import ADW.Workspace (checkRepoPath, isHexOf, isLegacyId, kindOfPath, newIdLength)

-- -- -- small helpers on lines

at :: Array String -> Int -> String
at xs i = fromMaybe "" (index xs i)

-- Replaces the line at a position.
setAt :: Int -> String -> Array String -> Array String
setAt i line xs = take i xs <> [ line ] <> drop (i + 1) xs

-- Puts lines in at a position.
insertMany :: Int -> Array String -> Array String -> Array String
insertMany i lines xs = take i xs <> lines <> drop i xs

-- An id is written as YAML reads a string. One that YAML would read as a NUMBER is
-- quoted: `12345678` (an integer), `01234567` (an octal one), `1234e567` (scientific
-- notation). A quoted id is always a string.
written :: String -> String
written id = if yamlNumber id then "\"" <> id <> "\"" else id

yamlNumber :: String -> Boolean
yamlNumber id = case split (Pattern "e") id of
  [ a, b ] -> allDigits a && allDigits b
  _ -> case split (Pattern "E") id of
    [ a, b ] -> allDigits a && allDigits b
    _ -> allDigits id
  where
  allDigits text =
    Str.length text > 0 && length (filter (\c -> elem c digits) (split (Pattern "") text)) == length (split (Pattern "") text)

  digits = [ "0", "1", "2", "3", "4", "5", "6", "7", "8", "9" ]

-- The value of a scalar as YAML reads it: without its quotes.
unquoted :: String -> String
unquoted text =
  let
    n = Str.length text

    first = Str.take 1 text

    last = Str.take 1 (Str.drop (n - 1) text)
  in
    if n >= 2 && first == last && (first == "\"" || first == "'") then Str.take (n - 2) (Str.drop 1 text)
    else text

isWorkspaceId :: String -> Boolean
isWorkspaceId id = isHexOf newIdLength id || isLegacyId id

-- The key a line of YAML begins with, when it begins with one at its first column.
keyOf :: String -> Maybe String
keyOf line =
  let
    key = Str.takeWhile (\c -> elem (Str.singleton c) keyChars) line
  in
    if key /= "" && Str.take 1 (Str.drop (Str.length key) line) == ":" then Just key
    else Nothing
  where
  keyChars = split (Pattern "") "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"

-- The scalar after `key:` on its line, trimmed.
valueAfter :: String -> String -> String
valueAfter key line = trim (Str.drop (Str.length key + 1) line)

-- -- -- the YAML at the head

type Parts =
  { front :: Array String -- the lines between the two `---`
  , rest :: Array String -- from the closing `---` on
  , had :: Boolean -- there was YAML at the head
  }

-- The YAML at the head of a document: between a first line `---` and the next line that is
-- `---`. No YAML at the head is an empty one.
frontmatter :: Array String -> Either String Parts
frontmatter lines = case uncons lines of
  Just { head, tail }
    | head == "---" -> case elemIndex "---" tail of
        Nothing -> Left "the YAML at the head is opened and never closed: no second line `---`: nothing is stamped and the file is left as it is"
        Just j -> Right { front: take j tail, rest: drop j tail, had: true }
  _ -> Right { front: [], rest: lines, had: false }

-- -- -- the stamp

type Stamped =
  { text :: String
  , origin :: Boolean -- true when the document says this workspace made it
  , changed :: Boolean -- false when there was nothing to add
  }

-- `id` is the workspace; `related` the other workspaces to have in `related_adws` when the
-- document is (or becomes) this workspace's (its parents). A document whose origin is
-- another workspace keeps that origin, and gets this workspace among its related ones.
stamp :: String -> Array String -> String -> Either String Stamped
stamp id related text = do
  _ <-
    if isWorkspaceId id then Right unit
    else Left ("`" <> id <> "` is not the id of a workspace")
  _ <-
    if all isWorkspaceId related then Right unit
    else Left ("among the related workspaces there is one that is not the id of a workspace: nothing is stamped and the file is left as it is")
  -- The ends of the lines of the document are kept: a document with CRLF keeps them.
  let
    nl =
      if Str.contains (Pattern "\r\n") text then "\r\n"
      else "\n"
  parts <- frontmatter (split (Pattern nl) text)
  let
    keys = map keyOf parts.front

    idAt = elemIndex (Just "adw_id") keys

    existing = case idAt of
      Just i -> unquoted (valueAfter "adw_id" (at parts.front i))
      Nothing -> ""
  -- A key said twice says two things: which one is meant is not for the stamp to choose.
  _ <-
    if length (filter (\k -> k == Just "adw_id") keys) <= 1 && length (filter (\k -> k == Just "related_adws") keys) <= 1 then Right unit
    else Left "the YAML at the head says `adw_id` or `related_adws` more than once: nothing is stamped and the file is left as it is"
  _ <- case idAt of
    Just _
      | existing == "" -> Left "the document has an `adw_id` with no value: an origin is named, or there is none (nothing is stamped and the file is left as it is)"
    _ -> Right unit
  _ <-
    if existing == "" || isWorkspaceId existing then Right unit
    else
      Left
        ( "the document says its origin is `" <> existing <> "`, which is not the id of a workspace: "
            <> "nothing is stamped and the file is left as it is"
        )
  let
    origin = existing == "" || existing == id

    wanted = nub (if origin then related else [ id ])

    frontWithId = case idAt of
      Nothing -> [ "adw_id: " <> written id ] <> parts.front
      Just _ -> parts.front
  front' <- withRelated wanted frontWithId
  let
    lines' =
      if parts.had then [ "---" ] <> front' <> parts.rest
      else [ "---" ] <> front' <> [ "---" ] <> parts.rest

    text' = joinWith nl lines'
  pure { text: text', origin, changed: text' /= text }

-- The indentation of a list the stamp writes.
indent :: String
indent = "  "

-- Puts into `related_adws` every id wanted that is not there. The list is read in either
-- form it is written: on one line (`[a, b]`), or as lines of items under the key. What is
-- there is kept as it is written; only what is missing is appended.
withRelated :: Array String -> Array String -> Either String (Array String)
withRelated wanted front = case elemIndex (Just "related_adws") (map keyOf front) of
  Nothing ->
    -- No list yet: one is made under the origin (or at the top of the YAML).
    if length wanted == 0 then Right front
    else case elemIndex (Just "adw_id") (map keyOf front) of
      Just i -> Right (insertMany (i + 1) (block indent wanted) front)
      Nothing -> Right (block indent wanted <> front)
  Just i ->
    let
      value = valueAfter "related_adws" (at front i)
    in
      if Str.take 1 value == "[" then onOneLine i value
      else if value == "" then asItems i
      else
        Left
          ( "the YAML at the head: `related_adws` is not a list (it reads `" <> value <> "` on one line, with no `[`): "
              <> "nothing is stamped and the file is left as it is"
          )
  where
  -- An id in the list that is not the id of a workspace is metadata that cannot be read.
  checkIds there result =
    case filter (\x -> not (isWorkspaceId x)) there of
      [ ] -> result
      bad -> Left ("`related_adws` names `" <> joinWith "`, `" bad <> "`, which is not the id of a workspace: nothing is stamped and the file is left as it is")

  block indentation ids = [ "related_adws:" ] <> map (\x -> indentation <> "- " <> written x) ids

  onOneLine i value =
    let
      closed = trim value

      inner = Str.take (Str.length closed - 2) (Str.drop 1 closed)

      there = map (unquoted <<< trim) (filter (\x -> trim x /= "") (split (Pattern ",") inner))

      missing = filter (\x -> not (elem x there)) wanted
    in
      if not (Str.endsWith (Pattern "]") closed) then
        Left "the YAML at the head: `related_adws` is a list on one line that is never closed (no `]`): nothing is stamped and the file is left as it is"
      else checkIds there
        $ Right
          ( if length missing == 0 then front
            else
              setAt i
                ( "related_adws: ["
                    <> (if trim inner == "" then joinWith ", " missing else inner <> ", " <> joinWith ", " missing)
                    <> "]"
                )
                front
          )

  asItems i =
    let
      isItem line = Str.take 2 (trim line) == "- "

      items = takeWhile isItem (drop (i + 1) front)

      there = map (\line -> unquoted (trim (Str.drop 1 (trim line)))) items

      missing = filter (\x -> not (elem x there)) wanted

      indentation = case uncons items of
        Just { head } -> Str.takeWhile (\c -> Str.singleton c == " ") head
        Nothing -> indent
    in
      checkIds there $ Right
        ( if length missing == 0 then front
          else insertMany (i + 1 + length items) (map (\x -> indentation <> "- " <> written x) missing) front
        )

-- -- -- a file

-- Stamps a document of a repository. `path` is relative to the folder of the repository,
-- and the document must be in it (a link leading out of it is refused). The file is
-- written only when something was added.
stampFile :: { repo :: String, path :: String, id :: String, related :: Array String } -> Effect (Either String { path :: String, kind :: String, origin :: Boolean, changed :: Boolean })
stampFile ask = case checkRepoPath ask.path of
  Left why -> pure (Left why)
  Right _ -> do
    root <- realPath ask.repo
    let
      file = ask.repo <> "/" <> ask.path
    there <- pathExists file
    if not there then pure (Left ("`" <> ask.path <> "` is not a document that is there, in " <> ask.repo))
    else do
      real <- realPath file
      if Str.take (Str.length root + 1) real /= root <> "/" then
        pure (Left ("`" <> ask.path <> "` is not in the repository: it leads out of " <> ask.repo))
      else do
        text <- readText file
        case stamp ask.id ask.related text of
          Left why -> pure (Left (ask.path <> ": " <> why))
          Right s -> do
            _ <- if s.changed then writeAtomic file s.text else pure unit
            pure (Right { path: ask.path, kind: kindOfPath ask.path, origin: s.origin, changed: s.changed })

-- -- -- what a job of the workflow made

-- Among the files a repository does not track yet, the documents a workflow makes: an
-- RFC, an ADR, a spec, a BUG or a CHORE under `docs/`. Anything else is not looked at.
documentsIn :: Array String -> Array String
documentsIn paths = sort (nub (filter isOne paths))
  where
  isOne path = case checkRepoPath path of
    Left _ -> false
    Right _ -> Str.take 5 path == "docs/" && kindOfPath path /= "document"
