-- Test.ADW.Workspace — the identity of a workspace and of a run, on texts written here
-- (RFC-056, checkpoint 4): what an id may be, what a path may be, and the files to and
-- from their text. The commands themselves, with their folders, are
-- test/unit/adw-workspace.test.ts.
module Test.ADW.Workspace (cases) where

import Prelude

import Data.Either (Either(..))

import ADW.Workspace (checkRepoPath, checkStage, decodeRelationships, decodeRun, decodeWorkspace, emptyRelationships, encodeRelationships, encodeRun, encodeWorkspace, isHexOf, isLegacyId, kindOfPath, legacyIdLength, newIdLength, safeName)
import Test.Support (Case, describe, expectEq, expectTrue, failWith, it)

isLeft :: forall a. Either String a -> Boolean
isLeft (Left _) = true
isLeft (Right _) = false

workspaceText :: String
workspaceText =
  "{\"schema\":1,\"id\":\"0f0e0d0c\",\"createdAt\":\"2026-12-12T15:21:31.001Z\",\"createdAtMs\":1797211291001.0"
    <> ",\"description\":\"the quota fallback\",\"repository\":\"tmax\",\"issues\":[\"412\",\"#413\"]}"

relationshipsText :: String
relationshipsText =
  "{\"schema\":1,\"parents\":[\"0123456789\"],\"children\":[\"11111111\"],\"related\":[],"
    <> "\"artifacts\":[{\"path\":\"docs/specs/SPEC-777-quota.md\",\"kind\":\"spec\",\"origin\":true,\"registeredAt\":\"2026-12-12T15:21:31.546Z\"}]}"

runText :: String
runText =
  "{\"schema\":1,\"id\":\"a1b2c3d4\",\"workspace\":\"0f0e0d0c\",\"createdAt\":\"2026-12-12T15:21:31.742Z\",\"createdAtMs\":1797211291742.0"
    <> ",\"sequence\":2,\"description\":\"second run\"}"

cases :: Array Case
cases =
  describe "the workspace: ids and names"
    [ it "an id is eight lowercase hex characters; a workspace of the old layout is ten" do
        expectTrue "eight" (isHexOf newIdLength "0f0e0d0c")
        expectTrue "seven is not" (not (isHexOf newIdLength "0f0e0d0"))
        expectTrue "uppercase is not" (not (isHexOf newIdLength "0F0E0D0C"))
        expectTrue "a slug is not" (not (isHexOf newIdLength "quota-fb"))
        expectTrue "empty is not" (not (isHexOf newIdLength ""))
        expectEq "ten" 10 legacyIdLength
        expectTrue "a ten-character id is not a new one" (not (isHexOf newIdLength "0123456789"))
    , it "the id of a workspace of the old layout: ten of Crockford's alphabet, uppercase, as adws/adws-modules/workspace.ts knows it" do
        expectTrue "the shape on this machine" (isLegacyId "01JZX8DRT2")
        expectTrue "digits only" (isLegacyId "0123456789")
        expectTrue "no I" (not (isLegacyId "01IZX8DRT2"))
        expectTrue "no L" (not (isLegacyId "01LZX8DRT2"))
        expectTrue "no O" (not (isLegacyId "01OZX8DRT2"))
        expectTrue "no U" (not (isLegacyId "01UZX8DRT2"))
        expectTrue "not lowercase" (not (isLegacyId "01jzx8drt2"))
        expectTrue "nine" (not (isLegacyId "01JZX8DRT"))
        expectTrue "eleven" (not (isLegacyId "01JZX8DRT23"))
        expectTrue "a dash" (not (isLegacyId "01JZX8DRT-"))
    , it "a name a workspace can have: no slash, no `..`, never empty" do
        expectTrue "a plain name" (safeName "t1")
        expectTrue "a name with a dash" (safeName "issue-412")
        expectTrue "../../etc" (not (safeName "../../etc"))
        expectTrue "a slash" (not (safeName "a/b"))
        expectTrue "a backslash" (not (safeName "a\\b"))
        expectTrue "a dot" (not (safeName "."))
        expectTrue "two dots" (not (safeName ".."))
        expectTrue "empty" (not (safeName ""))
    , it "the name of a stage" do
        expectEq "build" (Right unit) (checkStage "build")
        expectEq "spec-review" (Right unit) (checkStage "spec-review")
        expectTrue "a dash first" (isLeft (checkStage "-build"))
        expectTrue "a space" (isLeft (checkStage "spec review"))
        expectTrue "uppercase" (isLeft (checkStage "Build"))
        expectTrue "a slash" (isLeft (checkStage "a/b"))
        expectTrue "empty" (isLeft (checkStage ""))
        expectTrue "thirty-three" (isLeft (checkStage "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"))
    , it "a path of a document is relative, clean and Markdown" do
        expectEq "a document" (Right unit) (checkRepoPath "docs/specs/SPEC-777-quota.md")
        expectTrue "absolute" (isLeft (checkRepoPath "/etc/passwd.md"))
        expectTrue "up" (isLeft (checkRepoPath "docs/../etc/passwd.md"))
        expectTrue "a dot" (isLeft (checkRepoPath "docs/./x.md"))
        expectTrue "a double slash" (isLeft (checkRepoPath "docs//x.md"))
        expectTrue "not Markdown" (isLeft (checkRepoPath "docs/specs/spec.json"))
        expectTrue "empty" (isLeft (checkRepoPath ""))
        expectEq "the kind from the name" [ "rfc", "adr", "spec", "bug", "chore", "document" ]
          [ kindOfPath "docs/rfcs/RFC-056-purescript-adw.md", kindOfPath "docs/adrs/ADR-0094-adw.md", kindOfPath "docs/specs/SPEC-452-the-chain.md", kindOfPath "docs/bugs/BUG-20-worktree.md", kindOfPath "docs/CHORE-3-x.md", kindOfPath "README.md" ]
    ]
  <> describe "the workspace: the files to and from their text"
    [ it "workspace.json: what was written is what is read" do
        case decodeWorkspace workspaceText of
          Right w -> do
            expectEq "the id" "0f0e0d0c" w.id
            expectEq "the moment" 1797211291001.0 w.createdAtMs
            expectEq "the issues" [ "412", "#413" ] w.issues
            expectEq "and back" (Right unit) (decodeWorkspace (encodeWorkspace w) >>= \w' -> if w' == w then Right unit else Left "not the same")
          Left why -> failWith ("not read: " <> why)
    , it "a workspace.json that cannot stand is refused: its schema, a field that is not there" do
        expectTrue "another schema" (isLeft (decodeWorkspace "{\"schema\":2,\"id\":\"0f0e0d0c\",\"createdAt\":\"x\",\"createdAtMs\":1.0,\"description\":\"\",\"repository\":\"\",\"issues\":[]}"))
        expectTrue "no moment" (isLeft (decodeWorkspace "{\"schema\":1,\"id\":\"0f0e0d0c\",\"createdAt\":\"x\",\"description\":\"\",\"repository\":\"\",\"issues\":[]}"))
        expectTrue "not JSON" (isLeft (decodeWorkspace "{"))
    , it "relationships.json: parents, children, related, artifacts; and back" do
        case decodeRelationships relationshipsText of
          Right r -> do
            expectEq "the parents" [ "0123456789" ] r.parents
            expectEq "the children" [ "11111111" ] r.children
            expectEq "an artifact" [ "docs/specs/SPEC-777-quota.md" ] (map (\a -> a.path) r.artifacts)
            expectEq "and back" (Right unit) (decodeRelationships (encodeRelationships r) >>= \r' -> if r' == r then Right unit else Left "not the same")
          Left why -> failWith ("not read: " <> why)
        expectEq "no relationships" (Right emptyRelationships) (decodeRelationships (encodeRelationships emptyRelationships))
        expectTrue "a file that is not JSON" (isLeft (decodeRelationships "nope"))
        expectTrue "artifacts that are not an array" (isLeft (decodeRelationships "{\"schema\":1,\"parents\":[],\"children\":[],\"related\":[],\"artifacts\":7}"))
    , it "run.json: what was written is what is read; another schema is refused" do
        case decodeRun runText of
          Right r -> do
            expectEq "the run" "a1b2c3d4" r.id
            expectEq "its workspace" "0f0e0d0c" r.workspace
            expectEq "its number" 2 r.sequence
            expectEq "and back" (Right unit) (decodeRun (encodeRun r) >>= \r' -> if r' == r then Right unit else Left "not the same")
          Left why -> failWith ("not read: " <> why)
        expectTrue "another schema" (isLeft (decodeRun "{\"schema\":9,\"id\":\"a1b2c3d4\",\"workspace\":\"0f0e0d0c\",\"createdAt\":\"x\",\"createdAtMs\":1.0,\"sequence\":1,\"description\":\"\"}"))
    ]
