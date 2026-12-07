# `src/domain/`

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **`src/domain/`** - framework-agnostic chess logic.
  - `ChessEngine.ts` - a facade over chess.js: `attemptMove`, legal moves
    (one piece's, or `getLegalTargets` - every move of the side to move, by
    the square it starts from), turn/check/game-over status, why a game
    ended on the board (`getEndReason`), the moves played (`getUciMoves`,
    and `getHistory` - each with the position it left) and `undo`. Returns a `MoveResult` discriminated union
    (`"illegal"` | `"needs-promotion-choice"` | `"ok"`) rather than throwing,
    so callers don't need try/catch to handle illegal moves or pending
    promotions.
  - `types.ts` - `DomainPiece`, `DomainMove`, `AppliedMove`, `MoveResult`,
    etc. `AppliedMove` carries everything the UI needs to animate a move
    (capture square, castling rook from/to, en passant/promotion flags)
    without re-deriving it from the engine.
  - `engineGame.ts` - a game against Stockfish on the device: the eight
    levels (Skill Level, a search depth - what sets the strength, the same
    on any device - and level 1's chance of a random move; each with the
    Elo it was measured at, `features.md`'s Play Stockfish), the setup and
    `newEngineGame` from it, `rematchOf` (the colors swapped), results and
    `resultOutcome` (in the board's terms), the clock after a move - a
    saved game keeps a reading after every move, so a takeback puts the
    clock back too - how many moves a takeback removes, and
    `randomLegalMove`.
  - `castlingSquares.ts` - castling rook from/to squares.
  - `kingInDanger.ts` - `kingInDanger(fen, defeated)`: the king a board
    marks in danger - the side that lost the game, however it lost,
    fallen (a game's own screens pass it: `LiveGame`, `DailyGame`,
    `GameViewer`); or else the side to move's king in check, fallen only on
    mate - all the review and analysis boards ever show - for the boards to
    make it glow red and tip over (the board's `check`).
    `players.ts`' `defeatedColor(result)` gives the side that lost.
  - `material.ts` - `capturedMaterial(fen, moves)`: every piece each side
    has captured, from the moves, least valuable first, and the score - how far ahead in
    material, counted on the board so promotions count - for the side
    ahead, as shown under the players' names (`materialImbalance(fen)`
    is that board count).
  - `players.ts` - a game's sides: `otherColor` (a worklet too, for the
    drag), and `playerOf`, `ratingDiffOf` and `colorPlayedBy` (the side a
    user played, or null), for anything shaped like a game - a snapshot,
    or the live game's own fields.
  - `premoveTargets.ts` - `premoveTargets(fen, color)`: where each of a
    side's pieces might be queued to go while the opponent thinks - every
    square it could reach on an empty board, a pawn's captures and
    castling (while the FEN allows) included, as lichess's board offers;
    whether it's a move is only known once the opponent's is in. And
    `isPromotionPremove`, a pawn queued to its last rank (made a queen).
  - `moveSound.ts` - `moveSound(san)`: the sound a move makes - checkmate,
    check, castle, capture or a plain move, the first that applies - read
    off its SAN (`AppliedMove` carries it); `stepSound`, that of stepping
    through a game - forward, the move landed on, back, a plain move, or a
    check when the position landed on is one; and
    `gameOverSound(reason)`, a game's end - none for mate, which sounded
    with its move. `GameSound` also has `brilliant`, a game review's
    brilliant move (a rising chime, in `generate-sounds.js`). `stepSoundTo(fromPly, toPly, landedSan)` is the same
    step for an analysis, whose moves branch.
  - Analysis:
    - `analysisTree.ts` - an analysis's moves as an immutable tree:
      each `AnalysisNode` is a position (its move, FEN and ply, counted
      as the FEN does so a set-up position numbers on), its first child
      the line it continues, any others variations, and its `notes` what
      a PGN brought in said of its move. `addMove` goes to a move already
      there rather than adding it twice; plus `treeFromMoves`,
      `treeFromImport` (a PGN's moves, variations and notes), `clocksAt`
      (each side's time at a position, from a PGN's clock times), `pathTo`,
      `lineThrough`, `promoteVariation`, `deleteFrom`, and
      `toMoveListTokens` - the move list as it reads, variations in
      brackets after the move they replace, a PGN's mark with its move
      and its comment straight after.
    - `uci.ts` - `parseUciLine`: the UCI lines analysis uses (`info` with
      a score and a line of moves, `bestmove`, the handshake).
    - `evalScore.ts` - `EngineScore`, always from white's side
      (`toWhitePov`), `formatScore` ("+0.34", "-#2", "1-0" once mated),
      `evalBarFraction` (lichess's winning-chances curve), `finalScore`
      (a position with no moves left: mate or level), `pvToSan`, and
      `numberMoves` (a line's moves numbered from where it starts - "4..."
      for one beginning with black's).
    - `threat.ts` - `nullMoveFen`: the move passed to the other side, for
      what it threatens; null in check.
    - `pgnImport.ts` - `parseImport(text)`: a pasted FEN or PGN (from its
      `[FEN]` tag if it has one) as a start and UCI moves - the main line -
      and for a PGN, read by `@mliebelt/pgn-parser` and each move played
      by chess.js: its `moves` (`ImportedMove`s, each with its variations
      and notes; a variation that goes wrong is cut short there, a main
      line that does can't be read), its `game` (`ImportedGame`): the
      players' names and Elo and the result, from its tags, and its
      `clock` (`pgnClock`): a `ReviewClock` from its moves' clock times and
      its TimeControl tag's first period - from the first times, with no
      increment, when the tag can't be read.
    - `moveNotes.ts` - `MoveNotes`, what a PGN says of a move: its mark
      (`glyphOf` its NAGs), a comment, the clock after it and an eval,
      from lichess's `[%clk]` and `[%eval]` (`parseClock`, `parseEval`,
      and back: `notesComment`); `ImportedMove`, a PGN's move with its
      notes and variations; and `GLYPH_CLASSES`, the review's class of
      move each mark takes its colors from.
    - `pgnExport.ts` - `analysisToPgn(tree)`: an analysis as a PGN, to
      share - the Seven Tag Roster left unknown, `SetUp`/`FEN` for a
      set-up start, and its variations in brackets (`toMoveListTokens`'
      numbering), with a PGN's marks, and its comments, clock times and
      evals in a comment after each move (`notesComment`) - so a pasted
      game shared again keeps them.
    - `positionSetup.ts` - a position set up by hand: `setupToFen`/
      `setupFromFen`, `availableCastling` (king and rook on their
      squares), and `validateSetup` (one king a side, no pawns on the back
      ranks, at most 16 a side, the side not to move not in check).
    - `openings.ts` - `openingAt(fens)`: the opening a line is in, the
      deepest named position along it, keyed by EPD so transpositions
      match (`bookOpeningAt(fen)`, a single position's) - from `openings.json`, lichess's CC0 opening list built by
      `node scripts/build-openings.js` (pinned to a commit; kept out of
      Prettier).
  - Game review (`review/`): a finished game's moves judged from the
    engine's word on each position (`PositionEval` - its score, best line
    and next best score; all a review keeps, and what the server stores, so
    the rest is worked out afresh):
    - `winChances.ts` - lichess's winning-chances curve (`evalBarFraction`
      shares it), a mate counted as ten pawns; `accuracy.ts` - lichess's
      move and game accuracy (volatility-weighted and harmonic means).
    - `thresholds.ts` - every value a review judges by, in one place to
      tune: the classes' bars, how far the engine's lines are followed,
      what's worth saying, where a game's phases begin.
      `types.ts`' `SLIP_CLASSES`/`isSlip` are the classes that are slips.
    - `classifyMove.ts` - brilliant, great, best, excellent, good, book,
      forced, inaccuracy, mistake, miss, blunder: forced for the only
      legal move (never a find or a slip, marked with an arrow), otherwise by the winning chances the move
      gave away (2/5/10/20 points), the book (`bookOpeningAt`, every move
      before it in it too), and where a side stands - losing, level or
      winning (under 35, from 65). Great is the only good move, changing
      where the side stands (level where the next best loses, winning
      where it's level), not a recapture. Brilliant is what "!!" means in
      an annotated game, about one move in 1,500: a great move that's also
      a sound sacrifice, at the gap for strong players whatever the
      rating, not leaving the mover in a bad position. The sacrifice is `motifs.ts`' `sacrificeOf`: a
      piece the move leaves where it's taken for less, never counting a
      king, which can't take a defended one (the moved one, one it no
      longer covers, or one already attacked another move would have
      kept), taken along the engine's answer without the material coming
      straight back, or turned down when taking it was there and wouldn't
      only have traded (a capture winning material back counted net of the
      piece taking). Miss is the winning position the opponent's slip left
      let go, to level. Great is more generous below a rating of 2000
      (fully from 1000; an unrated player taken as 1500); a slip is the same at every rating. Winning chances barely move
      once a game's lost, so a move giving away a piece over best play
      (`materialGivenUp`) and enough of the score is a mistake whatever
      the chances, unless the mover is still completely winning.
    - `motifs.ts` - what a move did, with chess.js along the engine's
      lines: material over the line, mates allowed or missed, a piece left
      hanging, a fork, pin or skewer, a piece trapped; for a good one,
      taking a free piece, saving one, castling, developing, the centre, a passed pawn, trading when ahead. `phrases.ts` - everything a review
      says, none of it stored (made afresh from the evals): several
      wordings for each fact and each class of slip, picked by a seed so a
      review always reads the same - never naming the better move, which
      Retry is for, only hinting at the piece that had it, and never
      talking about "the engine";
      the intro (`introLine`, fitting the game - won, lost, drawn or
      watched, clean, short or long, its opening); the chess facts shown
      while it's analysed; Retry's lines; and the closing themes' advice.
      Ideas marked `*like this*` (underlined in the bubble, unmarked aloud);
      `spokenText.ts` - SAN as said ("knight takes e5, check").
    - `buildReview.ts` - `buildReview(start, moves, evals, seed)`: every move's class, facts and comment, each side's accuracy, counts and
      game rating (`gameRating.ts` - the rating it played at: the
      player's rating going into the game
      - `buildReview`'s `ratings` - moved halfway toward what their
        accuracy alone reads as on our own curve, so over many games it
        averages out near their rating; the curve alone for a guest);
        `bestMoveOf` - the best move where another was played, and what it'd
        have done. `keyMoments.ts` - where Next stops: the side's
        standouts and slips, after the book's last move; `themes.ts` - the
        closing cards (opening, tactics, strategy, endgame).
    - The cchess style's own (presentation over the same review, nothing
      stored): `marks.ts` - chess's symbols (!!, !, ?!, ?, ??) only on the
      classes that matter, a miss as a mistake, and every class in plain
      words; `story.ts` - the decisive moment (the largest turning point:
      a move giving away 10 points of winning chances), the game in
      chapters (the opening, one ending on each of up to three turning
      points, kept apart, then the finish - or by phase with none), and
      where Next stops and asks for a guess (`storyStops`: the side's own
      turns and standouts); `time.ts` - each move's time from the clock
      (`moveTimes`, increment added back, a first move none) and
      `timeReport`: the longest think, a slip in under 10s, accuracy with
      under a quarter of the time left against more (said to the side
      reviewed, or of it by name for a game only watched; a move that took
      no time - a side's first - shows none). Their words are in
      `phrases.ts`, their limits in `thresholds.ts`. Also the cchess
      style's: `difficulty.ts` - how hard a good move was to find, from the
      gap to the next best (`ReviewedMove`'s `secondScore`): an only move,
      hard to find, or nothing said (forced, a recapture), and
      `hardestFind`, the side's hardest; `domain/badges.ts` (outside `review/`) -
      the badges, as the server awards them (see cchess-be's
      `docs/features.md`, "Badges"): the 25 game badges' names,
      descriptions and `BADGE_GROUPS`, the milestones (games played, a
      rating line first crossed), the `Badge` an award comes as - with the
      game that earned it - and the tiles the shelf and grid show
      (`earnedTiles`, `allTiles`). The device decides none of them: a
      review sends each move's class and what it did (`moveClassesOf` in
      `useGameReview`), and the server's rules read those.
    - Across games: `digest.ts` - `reviewDigests`, each side's review in a
      few hundred bytes (accuracy, result, opening, each slip's mark, facts,
      phase and clock, accuracy on the clock and by phase, the marks
      counted, the highest and lowest winning chances after the book),
      saved with the review; `patterns.ts` - `patternsOf`, a player's
      digests over a period read for what keeps happening (accuracy, game
      by game and by phase; marks a game; winning positions won and losing
      ones saved; slips and pieces left hanging by phase; tactics missed
      and `weakThemes`; the clock; results and openings by color); `missedTactics.ts` - `missedTactics(review, side)`, the
      wins and mates a side let go, as puzzles (the position, the engine's
      line cut to 5 plies and ending on the side's move, the themes).
  - `puzzles/` - `themes.ts`: lichess's puzzle themes the app offers, their
    labels, and `themeOfFact` (a review's fact as a theme); `puzzle.ts`:
    `SolvablePuzzle`, from the pool (`fromPool` - lichess's start before
    the opponent's move, `setup`) or your own (`fromMine`), and `isRight`
    (the solution's move, or any mate where it mates).
