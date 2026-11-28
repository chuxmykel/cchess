# The board: `src/lib/chessboard/` and `src/components/Board/`

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **`src/lib/chessboard/`** - the board, written as if it were a
  third-party package so another board library could take its place: it
  imports only React Native and the libraries it draws and moves with
  (Reanimated, Gesture Handler, worklets, SVG) - not chess.js, the theme or
  anything else of the app's - and the app sees only its `index.ts`. Like
  chessground, it knows no chess rules: `<Chessboard>` is given a `fen` (only
  its placement is read - `fen.ts`, which draws any placement, kingless
  setups included), `size`, `orientation`, `colors`, `pieceSet` (each
  piece an SVG document, drawn with `react-native-svg`'s `SvgXml`; its own
  `defaultPieceSet` when left out), `movable` (whose pieces can be picked up - a color, `'both'` or none -
  their `dests`, or `free` to go anywhere, off the board too),
  `premovable` (the side waiting on the other's move, whose pieces can be
  picked up to queue one - its `dests`, and the `current` one, marked in
  `colors.premove`), `lastMove`
  (the squares marked), `promotion` (a pawn held on its promotion square),
  `check` (a king glowing red, tipped over once `fallen`), `arrows`,
  `squareBadges` (a round mark on a square's top-right corner, in a
  color, around what the app draws in it), an arrow `dashed` (a review's
  threat),
  `animation` and `viewOnly`, and calls back `onMove(from, to)` - return
  false to refuse it - `onPremove(from, to)` (the piece stays home),
  `onPremoveCancel` (anything else touched while one's queued), `onDropOff`, `onSquarePress`, `onSettled` and
  `onDragLog`. Its own `types.ts` are the same strings as chess.js's, so
  the app's values pass straight in.
  - `Chessboard.tsx` - tap-to-move selection (a movable piece tapped shows
    its dests, one of them tapped plays it, anything else lets go, and a
    new position drops it), and what a drop does: a move goes to `onMove`,
    one refused is sent home at once. The pieces get callbacks that never
    change, though an app's are new on every render: re-rendering a piece
    makes Gesture Handler set its gestures up again, which cancels a drag
    under way. Nor does a move change their props: which pieces can be
    picked up is one shared value for the whole board (`MovableSquares`),
    read by the gestures on the UI thread - as props, whose turn it is
    flipping them re-rendered all 32 on every move. Everything but the
    arrows sits in a memoised core, so an engine's arrows changing don't
    re-render the pieces; `BoardSurface`'s 64 squares are memoised too.
    `viewOnly` draws the pieces with no gestures and lets touches through.
  - `hooks/usePieceTracker.ts` - each piece's position as Reanimated shared
    values, always from white's side - the board turns the whole pieces
    layer round for black, with each piece's image turned back upright, so
    a flip is drawn in the same frame as the squares - each piece kept the
    same piece from one position to the next (`matchPieces.ts`). A new
    position is a move when `lastMove` is new too and the piece on its
    first square has left it: its pieces slide there in 50ms ease-out tweens
    (`constants.ts`) - or are put there at once with `animation.enabled`
    off, as `animatesMoves(gameType)` in `timeControls.ts` says for anything
    under 3+0 - the piece it takes drawn under the one taking it until that
    lands, the pieces just moved over the rest; so castling, en passant and
    promotion need nothing more than the new position. Any other new
    position - a move refused, taken back - is put straight there, or with
    `animation.slideOnSet` - stepping back through an analysis or a game -
    each piece slides from where it stood. A pawn waiting on a promotion
    stands on its promotion square, and a board drawn at a new size puts
    every piece straight onto its square at that size.
  - `hooks/usePieceGesture.ts` - a piece's Gesture Handler pan and tap, run
    on the UI thread, as on lichess: the piece is lifted at once, twice its
    size, a square above the finger, its own square marked while it's held,
    and a drop counts for the square under the finger - where it last
    moved, not where a quick flick lifts, or, when that's no move, the
    square next to it where it was just before it lifted, as a finger
    slides leaving the glass - landing straight on it when it's one of the
    piece's `dests` - set down at once, the piece it takes disappearing
    with it - or going straight home, before JS hears of it.
    `hooks/useDragGuide.ts` holds the guide's shared values - a circle two
    squares across on the drop's square, and the held piece's own square -
    and the piece a drop has taken, hidden until the position moves on;
    `hooks/useValidMoveIndicators.ts`, the dots' `Animated.Value`
    opacities.
  - `components/` - `BoardSurface`/`Row`/`Square`, `LastMoveHighlight`,
    `PieceDragAndDropGuide`, `ValidMoveIndicators`, `Pieces` (`Piece`, or
    `StaticPiece` on a view-only board), `PieceImage` (the piece's SVG, upright for black, a
    king in check glowing red - an iOS shadow, or on Android, which draws
    no such shadow, a drop-shadow `filter`, either following the piece's
    shape - and tipping over 45° once fallen) and `BoardArrows` (square
    centre to square centre in SVG, over the pieces and out of the way of
    touches); `ChessPiece`, exported, draws one piece off the board from a
    set - or in one color, a silhouette. `defaultPieceSet.ts` is the
    board's own pieces, our drawings, generated by
    `node scripts/generate-pieces.js` (each piece a few shapes, filled and
    outlined; another set is another table of shapes there).
    `coordinates.ts` is square <-> pixel math and `isOnBoard`,
    each a worklet (a `'worklet'` string directive, no import), so a drag
    can work out squares on the UI thread.

- **`src/components/Board/`** - the app's boards, and the only app code
  that uses the library, mapping the app's games, theme
  (`useChessboardColors` - the squares from Appearance's board theme, the
  rest from `colors.board`) and the pieces (`pieceSets.ts`: each set
  Appearance offers, by name, and `usePieceSet()`, the one chosen - so far
  only the library's own) onto it - swapping board libraries
  means changing this alone. `GameBoard` plays the game in
  `ChessGameContext`: `movable` is its `movableColor` and `legalTargets`, a
  move goes to `attemptMove`, `premovable` is the online game's (none
  for a local one), the last move marked is the game's, or the
  last one the server has on record while it has made none (on a game
  resumed or a move refused) - for a castle, the king's and rook's starting
  squares (`domain/lastMoveSquares.ts`) - and `check` is
  `domain/kingInDanger.ts`; memoised, so a screen re-rendering around it -
  a clock ticking - doesn't re-render it. `PositionBoard` is read-only,
  drawn straight from a FEN, for viewing earlier positions: stepping
  through a game moves its pieces - sliding, unless it's bullet - rather
  than drawing new images, which flickered. In `LiveGame` it's drawn over
  the live board while stepping back (`EarlierPositionOverlay`), staying up
  when stepping onto the live position until that last move has slid
  there (`onSettled`). `EmptyBoard` is the squares alone, while a game is
  on its way; `ReviewBoard` is a game review's - the move shown marked in
  its class's color with the class's badge on its square, the engine's
  arrows, or for Retry, the position before a slip with its side's pieces
  movable; `SetupBoard` is the position editor's, tapped with its tool,
  or with the hand its pieces dragged freely, off the board to take them
  away; `BoardPieceIcon` is a piece drawn off the board in the chosen set -
  `PromotionMenu`'s choices, `CapturedPieces` (one grey silhouette),
  `ColorChoicePicker`'s kings and the editor's palette - so every piece in
  the app matches. `utils/analysisArrows.ts` picks the analysis board's arrows (each
  engine line's first move in soft green, the best boldest, and the threat
  in soft red).
