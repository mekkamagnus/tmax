-- ADW.Flow.Research — the structured part of the answer of the research (#561, #563). Pure.
--
-- The research answered in prose only. A fact it named and did not measure was buried in that
-- prose, and the fix stood on it (the second run of #499); the size of the piece was nobody's
-- number (a bug of one primitive was sized at fourteen files); and a defect outside the issue that
-- blocked it was written down and written past.
--
-- The research ends its answer now with ONE JSON object under `research`, read strictly as a
-- verdict is:
--   { "research": { "facts": [ { "named", "how", "measured", "found" } ],
--                    "size": { "files", "lines", "pieces": [ { "name", "files" } ] },
--                    "blockers": [ { "what", "where", "issue" } ] } }
-- A fact not measured is carried to the step that writes, with how to measure it. A piece over
-- the bound is split: the run does the first piece. A blocker outside the issue stops the run
-- before anything is written.
module ADW.Flow.Research
  ( Fact
  , Piece
  , Blocker
  , Research
  , sizeFiles
  , sizeLines
  , researchFormat
  , parseResearch
  , toMeasure
  , oversized
  , firstPiece
  , researchText
  , blockerText
  ) where

import Prelude

import Data.Argonaut.Core (Json, toArray)
import Data.Array ((:), concatMap, drop, filter, foldl, length, uncons)
import Data.Either (Either(..), either, note)
import Data.Maybe (Maybe(..))
import Data.String (drop, indexOf, lastIndexOf, take) as Str
import Data.String.Common (joinWith, split, trim)
import Data.String.Pattern (Pattern(..))
import Data.Traversable (traverse)
import Foreign.Object (Object, lookup)

import ADW.Json (compact, decArrStr, decBool, decInt, decObj, decStr, parse)

type Fact =
  { named :: String -- a fact the change stands on
  , how :: String -- the command, or the read, that measures it
  , measured :: Boolean
  , found :: String -- what the measure gave; nothing when it is not measured
  }

type Piece =
  { name :: String
  , files :: Array String
  }

type Blocker =
  { what :: String
  , at :: String -- where it is: a file and a line
  , issue :: String -- the text of the issue to file
  }

type Research =
  { facts :: Array Fact
  , size :: { files :: Int, lines :: Int, pieces :: Array Piece }
  , blockers :: Array Blocker
  }

-- The bound of what one fix holds. Above it the research must split the piece.
sizeFiles :: Int
sizeFiles = 5

sizeLines :: Int
sizeLines = 200

oversized :: Research -> Boolean
oversized r = r.size.files > sizeFiles || r.size.lines > sizeLines

-- The facts the research named and did not measure: what the step that writes is told to measure first.
toMeasure :: Research -> Array Fact
toMeasure r = filter (not <<< _.measured) r.facts

firstPiece :: Research -> Maybe Piece
firstPiece r = case uncons r.size.pieces of
  Just { head: p } -> Just p
  Nothing -> Nothing

-- What the research is asked to end its answer with: the shape, so that nothing is guessed.
researchFormat :: String
researchFormat = joinWith "\n"
  [ "End your final answer with ONE JSON object, and nothing after it (printed on one line or on several lines, in a fence or without one): it is read as it is written, strictly."
  , "{\"research\":{\"facts\":[{\"named\":\"<a fact the change stands on>\",\"how\":\"<the command, or the read, that measures it>\",\"measured\":<true or false>,\"found\":\"<what the measure gave; nothing when it is not measured>\"}],"
      <> "\"size\":{\"files\":<n>,\"lines\":<n>,\"pieces\":[{\"name\":\"<a piece>\",\"files\":[\"<path>\"]}]},"
      <> "\"blockers\":[{\"what\":\"<a defect outside this issue>\",\"where\":\"<file:line>\",\"issue\":\"<the text of the issue to file>\"}]}}"
  , "- `facts`: every fact your answer names that the change stands on: a signature, an arity, a caller, a test that pins what is there. You have no shell: a fact is measured when you read the line that holds it and say it in `found`; one you could not read is `measured: false`, and `how` says what would measure it. The step that writes is told each fact not measured, with its `how`."
  , "- `size`: the files and the lines the change needs, counted on what you read. Above "
      <> show sizeFiles
      <> " files or "
      <> show sizeLines
      <> " lines, give `pieces`, each with its files: the run does the FIRST, and the others are left for runs of their own."
  , "- `blockers`: a defect OUTSIDE this issue without which the fix is impossible or wrong, as a caller that gives an argument a primitive refuses, or a test of another piece that pins the stub. The run STOPS before anything is written, and writes the issue for the operator. Name none but what you read. None: `[].`"
  ]

-- The object at the end of an answer: the ONE object that closes the last of it, found by its
-- balance and not by a line that begins with `{`. An object printed on several lines has such a
-- line for every fact, piece and blocker (SPEC-560, round 1): the last of them is not where the
-- object opens. Of every `{` of the answer the LAST one from which the rest is one object is
-- taken: a brace inside a value is no brace of the object, and nothing follows the object but a
-- closing fence. The answer may hold prose and code before it.
objectAtEnd :: String -> Either String (Object Json)
objectAtEnd text = case opened of
  [] -> Left "the answer does not end with a JSON object: no line of it begins with `{`"
  _ -> case foldl one Nothing opened of
    Just o -> Right o
    Nothing -> Left "the answer does not end with a JSON object: what follows its last `{` is not one object to the end"
  where
  whole = joinWith "\n" (filter (\l -> trim l /= "") (split (Pattern "\n") text))

  -- Every rest of the answer that begins with a brace, the first of the answer first.
  opened = rests whole

  rests t = case Str.indexOf (Pattern "{") t of
    Nothing -> []
    Just i ->
      let
        rest = Str.drop i t
      in
        rest : rests (Str.drop 1 rest)

  -- A rest up to its closing fence, when it has one after the brace; and nothing stands after that
  -- fence but whitespace.
  unfenced rest = case Str.lastIndexOf (Pattern "```") rest of
    Just at ->
      let
        after = trim (Str.drop (at + 3) rest)
      in
        if after == "" then Just (Str.take at rest) else Nothing
    Nothing -> Just rest

  -- The last rest that is one object to its end.
  one found rest = case unfenced rest >>= \body -> either (const Nothing) Just (parse body >>= decObj "the object at the end of the answer is not one that can be read") of
    Just o -> Just o
    Nothing -> found

-- The structured part of the research, read strictly: a field that is missing or of another kind
-- refuses the answer; a fact that is measured says what it found, one that is not says how to
-- measure it; a piece over the bound has pieces (the run does the first); a blocker says what,
-- where, and the text of its issue.
parseResearch :: String -> Either String Research
parseResearch text = do
  o <- objectAtEnd text
  r <- note "no `research` in the object at the end of the answer" (lookup "research" o)
    >>= \j -> parse (compact j) >>= decObj "`research` is not an object"
  factsJs <- note "field `facts`: missing, or not an array" (lookup "facts" r >>= toArray)
  facts <- traverse oneFact factsJs
  size <- note "no `size` in `research`" (lookup "size" r)
    >>= \j -> parse (compact j) >>= decObj "`size` is not an object"
  files <- decInt "files" size
  lineCount <- decInt "lines" size
  _ <-
    if files >= 0 && lineCount >= 0 then Right unit
    else Left ("`size` is negative: " <> show files <> " file(s), " <> show lineCount <> " line(s)")
  piecesJs <- note "field `pieces` of `size`: missing, or not an array" (lookup "pieces" size >>= toArray)
  pieces <- traverse onePiece piecesJs
  blockersJs <- note "field `blockers`: missing, or not an array" (lookup "blockers" r >>= toArray)
  blockers <- traverse oneBlocker blockersJs
  let
    research = { facts, size: { files, lines: lineCount, pieces }, blockers }
  _ <-
    if oversized research && length pieces == 0 then
      Left
        ( "the piece is sized at " <> show files <> " file(s) and " <> show lineCount <> " line(s), over the bound of " <> show sizeFiles
            <> " files or "
            <> show sizeLines
            <> " lines, and gives no piece: split it (`size.pieces`), each piece with its files"
        )
    else
      Right unit
  pure research
  where
  oneFact j = do
    f <- parse (compact j) >>= decObj "a fact"
    named <- nonEmpty "named" f
    how <- decStr "how" f
    measured <- decBool "measured" f
    found <- decStr "found" f
    _ <-
      if measured && trim found /= "" then Right unit
      else if measured then Left ("the fact `" <> named <> "` is measured and says nothing it found (`found`)")
      else if trim how /= "" then Right unit
      else Left ("the fact `" <> named <> "` is not measured and says not how to measure it (`how`)")
    pure { named, how, measured, found }

  onePiece j = do
    p <- parse (compact j) >>= decObj "a piece"
    name <- nonEmpty "name" p
    files <- decArrStr "files" p
    _ <-
      if length files > 0 then Right unit
      else Left ("the piece `" <> name <> "` names no file")
    pure { name, files }

  oneBlocker j = do
    b <- parse (compact j) >>= decObj "a blocker"
    what <- nonEmpty "what" b
    at <- nonEmpty "where" b
    issue <- nonEmpty "issue" b
    pure { what, at, issue }

  nonEmpty k o = do
    s <- decStr k o
    _ <- if trim s /= "" then Right unit else Left ("field `" <> k <> "` is empty")
    pure s

-- What the step that writes is told of the research (#561, #563): the facts to measure before it
-- changes what stands on them, and the size of the piece: the piece this run does, with its
-- files, and the ones it leaves.
researchText :: Research -> String
researchText r = joinWith "\n"
  ( [ ""
    , "## Things to measure before you fix"
    , ""
    ]
      <> ( case toMeasure r of
            [] -> [ "The research measured every fact it named. Read the lines again where your change stands on one." ]
            fs ->
              [ "The research named these facts and did not measure them. You have no shell: read each one where it says, before you change what stands on it." ]
                <> map (\f -> "- " <> f.named <> ". To measure it: " <> f.how) fs
        )
      <> [ ""
         , "## The size of the piece"
         , ""
         ]
      <> pieceText
      <> [ "" ]
  )
  where
  pieces = r.size.pieces

  count = show r.size.files <> " file(s) and " <> show r.size.lines <> " line(s)"

  pieceText = case oversized r, firstPiece r of
    false, _ ->
      [ "The research sized this change at " <> count <> ": one piece. A change that outgrows that is split before it grows." ]
    true, Just p ->
      [ "The research sized this change at " <> count <> ", in " <> show (length pieces) <> " piece(s). THIS RUN DOES PIECE 1 OF "
          <> show (length pieces)
          <> ": `"
          <> p.name
          <> "`, and its files alone:"
      ]
        <> map (\file -> "- `" <> file <> "`") p.files
        <> ( case drop 1 pieces of
              [] -> []
              others ->
                [ "Out of this run, for runs of their own: "
                    <> joinWith "; " (map (\x -> "`" <> x.name <> "` (" <> joinWith ", " x.files <> ")") others)
                ]
          )
    true, Nothing -> []

-- The report of a blocker outside the issue: the text of each issue to file (#563). The engine
-- writes it to `blocker.md` in the folder of the run.
blockerText :: { workspace :: String, run :: String, worktree :: String, base :: String } -> Research -> String
blockerText fr r = joinWith "\n"
  ( [ "# A blocker outside the issue: run " <> fr.run <> " of the workspace " <> fr.workspace <> " stopped before anything was written"
    , ""
    , "The research of this run names, in the checkout `" <> fr.worktree <> "` (from the commit " <> Str.take 12 fr.base
        <> "), a defect outside the issue that blocks it. The research, the candidate and what passed are kept in the run."
    , ""
    ]
      <> concatMap one r.blockers
      <> [ "---"
         , "Written by the engine (SPEC-560, #563). `--file-blocker \"<command>\"`, when one was given, received this file for its last argument."
         ]
  )
  where
  one b =
    [ "## " <> b.what
    , ""
    , "- Where: `" <> b.at <> "`"
    , "- The issue to file:"
    , ""
    , b.issue
    , ""
    ]
