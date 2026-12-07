# Features: Puzzles, Game review, Daily games, Play Stockfish

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **Puzzles** - the Puzzles tab (`PuzzlesStack`): `Puzzles`, its home -
  "From your games" (the tactics you missed in your reviewed games: due,
  learning and learnt, on a 1/3/7/14/30-day schedule kept by the server)
  and "Practice" (lichess's CC0 pool at your puzzle rating, the themes
  your patterns suggest first, then every theme). A run from either deck
  (`{ deck: 'mine' }` or `{ deck: 'pool', theme? }`) is `Puzzle`, over the
  tabs in `HomeStack` so its `PuzzleToolbar` is the only one at the
  bottom: a `ReviewBoard` turned to the side solving, the prompt, the
  rating change for a pool puzzle, Next puzzle once it's done, and the
  toolbar's Hint (the next move as an arrow - the puzzle then counts as
  missed), Solution, Retry and ‹ › through the moves played (moves are
  played only at the latest). A practice puzzle left unfinished comes back
  on the next Start of that theme (`network/puzzleProgressStorage.ts`, by
  account and theme, until it's tried); your own come back by themselves,
  still due. See cchess-be's `docs/features.md`, "Puzzles". A profile has
  a Badges shelf - a grid of the badges earned, the most first, then
  milestones, the newest first, eight at most (on your own with none, how
  to earn them) - whose View All opens `Badges`: every badge as a grid in
  its group, faded until earned, with the next games milestone to reach. A
  tap opens its `BadgeCard`, a card over the screen: what it's for, when
  and how often it was earned, and each game that earned it (opening it).
  A game's own show in a card of their own (`EarnedBadgesCard`, with See
  all badges) once you've left its screen - not on the result card, nor
  while you play on: `EarnedBadgesContext`, in `HomeStack`, is held back
  by `LiveGame` and `DailyGame` (`useHoldEarnedBadges`) while open, their
  games reporting what they earned (`useReportEarnedBadges`). Nothing to
  claim; ✕ or a tap outside puts it away. On your own, Patterns (`PatternsSummary`: the month's
  accuracy, the theme you keep missing with Practise, the clock) whose View
  All opens `Patterns`: those stats over a period (1W-All).

- **Game review** - the `GameReview` screen (from a finished game's
  result card - `GameOverCard`'s `onReview`, "Game review" - or ☰
  `reviewAction`, in `LiveGame`, `DailyGame` and `GameViewer`; not for an
  aborted game - or a pasted PGN's, from its analysis board's toolbar,
  where `GameToolbar`'s `onReview` lightbulb takes Flip board's place and
  Flip goes in ☰; route params `{ gameId }` or `{ imported }`): while it's analysed, the game played through on the
  board as far into it as the progress bar is (half way at 50%), a chess
  fact changing every 6s, and
  `ReviewProgress` (the engine's download, then the game); then, told
  in one of two styles (Review settings' Review style - cchess, the
  default, or Classic): Classic's `ReviewSummary` (a column under each player's avatar - accuracy, each
  class's count with its mark between the two, and the game rating -
  under `EvalGraph` -
  white's winning chances drawn in SVG, dots at the standouts and slips,
  touched to go to a move - and the opening's name); or cchess's
  `CchessReviewSummary` - the decisive moment's card (tapped, its move),
  the game in chapters (each a small board; tapped, the review starts
  there), how many turning points were found, and each side's accuracy
  and marks, with no game rating - under the eval graph and, for a live
  game, `TimeGraph` (a bar a move, the side's in the accent, the longest
  think and a hasty slip called out) and what the clock says; then the
  moves:
  `EvalBar`, `ReviewBubble` (a lightbulb, not a face - the class's
  `MoveClassIcon`, the headline, the score, the words and the line),
  `ReviewBoard`, `MoveList` with its `moveClasses` marked - the theme
  cards after its last move as icons (`endItems`), and scrolled by hand it
  goes through them (`onScrub`: the list scrolls natively under the
  finger, and the move at the spot the current one's kept at is the one
  shown, the voice quiet until it comes to rest) - and `ReviewToolbar`
  (Retry, Show, Best, Next), held a little up from the bottom: Show and
  Best offered only where they say something (`domain/review/
reviewActions.ts`: Best where another move was better, not for a book, forced or brilliant move;
  Show after a slip, a great or brilliant move, or a tactic - not a quiet
  move); and to close, the theme cards over the game's last position,
  then Analyse. In the cchess style Next stops at the chapters' turns
  and ends (a strip above the move list naming the chapter), asking first
  at the side's own turning points and standouts - Reveal shows the move
  played; the move list stops short of the next move still to be asked,
  so it never gives one away - marks only what matters (`MoveClassIcon`'s `markStyle`), and
  closes with a Time card and the turning points found. The eval bar's along the top, then room kept for two lines
  of the bubble: a longer one grows up over the eval bar, then down over
  the board, which never moves. A brilliant move
  stopped on has its own sound (`useBrilliantSound`). The summary and the moves
  are a native stack of their own (`GameReview` hides the outer header;
  `ReviewSummary`, then `ReviewMoves` pushed by Start review, a chapter
  or the decisive card): Back - the header's, the swipe or Android's -
  pops the moves to the summary, the review put back to its start, and
  from the summary leaves the review (to the analysis board, for a pasted
  PGN's). What they share is in `context/GameReview/GameReviewContext.tsx`:
  the review as it loads, and once ready `useReviewSession` - the stepper,
  the view, the voice and sounds, the story and the clock, and in the
  cchess style the hardest find and the badges. The cchess summary adds
  `MomentumRope` (the game as a tug of war, Replay - Stop while it plays -
  pulling it through at up to 0.6s a move, held a moment at each turning
  point, the eval graph's cursor following it and a caption naming each
  move and who's ahead after it; at rest, what the rope shows),
  the game's badges (`BadgeIcon`) and its hardest find, and Share
  (`review-share`): `ReviewShareCard` - the decisive moment, the side's
  accuracy and a badge, in Paper & Vermilion whatever the theme - drawn
  off screen and shared as an image. Its moves add, at the side's slip,
  the reply that punished it as a red dashed arrow ("Their idea: Nxe5"),
  and a "Hard to find"/"Only move" tag on the bubble. Its header's
  analysis button (the app's `head-cog-outline`, beside the ⚙ in one
  header item, so they sit close) opens `AnalysisBoard` at the move shown (the game's end from the
  summary), and its ⚙ `ReviewSettings`
  (`ReviewSettingsForm`: the review style, the voice and which one, each with a button to
  hear it, best-move arrows, the eval bar, whose moves to review - yours,
  white's or black's - and the strength: fast, standard or deep,
  `constants/review.ts`), also in Settings. Accuracy shows in Recent Games
  and game history (`GameRow`) once a game's been reviewed. See
  cchess-be's `docs/features.md`, "Game review", for why the engine runs on the
  device.

- **Daily games** - 1, 2, 3, 5, 7 or 14 days a move, a game
  type and rating category of their own (`daily`), played alongside live
  games and each other (see cchess-be's `docs/features.md`, "Daily games"). A daily
  time control is its days in `initialSeconds`, no increment
  (`constants/timeControls.ts`' `DAILY_DAYS`, `isDailyTimeControl`,
  `daysPerMove`) - New Game's panel and the challenge sheet offer them,
  their row wrapped into threes (`TimeControlSelector/optionRows.ts`).
  - Starting one: New Game's Start posts a daily seek
    (`useSeekDailyGame`) - the game opens if one was waiting for it,
    otherwise it's back to Home to wait. A daily challenge you accept
    opens its game; one you sent, once accepted, doesn't pull you away
    (`useSocial`'s `onGameStarted` has the game type). `useResumeActiveGame`
    resumes live games only (`kind=live`), and a daily game reaching
    `LiveGame` or `GameViewer` (yours, still on) is sent to `DailyGame`.
  - Home's `DailyGamesList` (`components/`; "Daily games"), between
    Friends and Recent Games, shown only
    with a game in progress or a seek waiting: `useDailyGames` (the
    server's order - your move first, then by time left - reloaded on
    focus and on any push touching one) and `useMyDailySeeks`, each game a
    `DailyGameCard` - its board without coordinates (the board's
    `coordinates` prop), faded while it's the opponent's move, the
    opponent and the time left (`useNow` ticking a
    minute, in red under 10 hours - `DAILY_LOW_TIME_MS`, the clock's too)
    - and each seek a `WaitingSeekCard` with ✕ to withdraw it. A skeleton
      of cards shaped as a game's holds its place while the games load
      (Friends and Recent Games load as cards and rows shaped as theirs,
      too); See All opens the `DailyGamesList` screen: every game and seek, two to a
      row across the screen (a row of one on the left), a grey pawn on
      those on your move, filtered to your move and sorted by your move
      first, time left, last move or opponent (`utils/dailyGameSort.ts` -
      the last move's time is the deadline less the days a move gives) -
      on the device, from the games fetched; laid out as one wrapping row
      of memoised cards keyed by game, not a two-column `FlatList`, whose
      rows - keyed by the games in them - remounted every board on a new
      order. The filter hides the cards it leaves out (`display: 'none'`)
      rather than removing them, so switching it off shows boards already
      drawn.
  - `DailyGame`: `useOnlineChessGame` with no pre-moves, its clocks the
    time left on the move (`GameClock`'s `daily`, `utils/timeLeft.ts`'
    `formatTimeLeft`: whole hours rounded up from an hour, minutes under
    one, seconds in the last - the challenge card's countdown uses it
    too), ticking once a second (`useGameClock`'s `tickMs`); Back always
    works. Its toolbar: ☰, chat, Analysis (`GameToolbar`'s `onAnalyse`),
    ‹ ›; ☰: Next game (`nextDailyGame`, through `useDailyGames`' order),
    Offer/Accept draw, Resign or Abort, Conditional moves (N) while the
    opponent's to move, Settings, Flip board. Its
    finished game's Rematch is a daily challenge of the same days,
    colors swapped (`useDailyRematch`, over `useSocial`'s challenges), so
    it reaches the opponent's notifications; one either has sent the
    other at those days shows on the result card as the rematch.
    It keeps the game as it stands in `DailyGamePositionsContext`
    (`useDailyGamePositions`, in `HomeStack`), for the analysis over it.
  - Move confirmation: `DailyGameSettings` (`constants/dailyGame.ts`,
    `network/dailyGameSettingsStorage.ts`, `useDailyGameSettings`,
    `DailyGameSettingsContext` in `HomeStack`) - on by default,
    `useOnlineChessGame`'s
    `confirmMoves` option holds a move on the board, unsent
    (`hasPendingMove`, against the last position the server confirmed,
    taken from its moves), until `confirmMove` sends it or `cancelMove`
    puts it back; `ConfirmMoveBar` is drawn over the toolbar, which keeps
    its place hidden so the screen doesn't move.
  - `DailyAnalysis`: an analysis with no engine (`useAnalysisWorkspace`,
    which `AnalysisBoardContent` builds its engine onto too), laid out
    as the game is - `MoveList` along the top, `PlayerBarsFrame` with no
    clocks (`PlayerBar`'s `clock` left out), no opening name - and one
    line of moves (the tree's `singleLine`: a different move replaces
    those that followed). It starts from the game in
    `DailyGamePositionsContext` - fetched, `useAnalysisSource`'s, only
    when its screen isn't open - and Reset starts it afresh in place on
    the game as it now stands (the tree's `reset`; nothing when it's
    there already, `isLineTo`), the board turned as it was. Its toolbar:
    the opening
    explorer, notes (the `GameNotes` screen: `useGameNotes`, your own,
    saved once typing pauses and on leaving), flip, reset and ‹ ›.
    `useAnalysisSource` refuses your own daily game in play
    (`'in-play'`) unless `allowDailyInPlay`, which only this screen asks.
  - The opening explorer, from either analysis board's toolbar - or the
    Menu, on its own from the starting position, with no `returnKey` and
    so no analysis to hand its line back to: the
    `OpeningExplorer` screen, a board of its own on the line to the
    position shown (`useExplorerLine`'s `lineTo`), the moves played along
    the top, and `ExplorerMoveList`. It reads, top to bottom:
    - the opening heading it;
    - the database's moves, numbered, the most played first - each with
      a count, its share of the position's games and a bar - named from
      the book where they're in it;
    - the book's unplayed moves (`useExplorerMoves`: `domain/openings.ts`'
      `bookMovesFrom`, with `useOpeningExplorer`'s answer);
    - a Σ row, the position's own games;
    - a note when lichess was out of reach and the games here answered
      instead (the answer's `source`).

    The database is lichess's Masters or Lichess, kept and rate-limited by
    the server, or a player's games here (see cchess-be's `docs/features.md`,
    "Opening explorer"). It's chosen in `ExplorerSettingsSheet`, from the toolbar's
    database button, captioned with it (`ToolbarButton`'s `caption`):
    - Lichess's time controls and rating bands, as chips;
    - the player, you or anyone searched for (`useUserSearch`), and the
      side they played.

    The choice is saved on the device (`useExplorerSettings`,
    `network/explorerSettingsStorage.ts`, `constants/explorer.ts`) and
    turned into the request by `explorerQuery`. A position is asked about
    once it's been shown 300ms (`EXPLORER_FETCH_DELAY_MS`), each answer
    kept by database and position; until it's come, the last position's
    moves stay, greyed and not tappable (`useExplorerMoves`' `outdated`). A tap plays a move there. As the line
    changes it's set on the analysis's route (`explorerLine`, by
    `returnKey` - not on leaving: an action dispatched from
    `beforeRemove` brought the removal round again, overflowing the
    stack), and the analysis, once focused again, goes along it
    (`useTakeExplorerLine`, the tree's `playLine`) and clears it.

  - Conditional moves: the `ConditionalMoves` screen, from the game's ☰
    while the opponent's to move - lines written on a board from the
    game's position (`domain/conditionalMoves.ts`' editor: `playMove`,
    `addLine`, `deleteMove`, `deleteLine`, at most 10 lines), listed by
    `ConditionalLinesList`; Confirm saves them all in place of those
    saved (`useConditionalMoves`' `save`, a PUT; refetched with each move
    of the game, and as the game's screen is focused again).
- **Play Stockfish** - a game against Stockfish on the device, offline
  once the engine's been downloaded, for guests too: unrated, no badges,
  and no history - nothing goes to the server. New Game's Play Stockfish
  opens `EngineGameSheet`: a level, the color (or Random), Untimed or a
  clock (3+2, 5+0, 10+0, 15+10, 30+0), and whether takebacks and hints
  are allowed - remembered for next time. `EngineGame` plays it
  (`useEngineGame`): Stockfish's reply at the level's settings, after at
  least a moment's pause; a hint is the full-strength engine's move, as
  an arrow; a takeback returns to the player's turn before their last
  move. The game is kept on the device after every move, so it carries on
  after leaving it or closing the app (the sheet offers Continue), and is
  forgotten once it ends; the clock doesn't run while it's put away. The
  result card's Analyse opens the moves in the analysis board, and
  Rematch plays again with the colors swapped.

  The eight levels (`ENGINE_LEVELS`, `domain/engineGame.ts`) set
  Stockfish's Skill Level and how deep it searches - a depth rather than a
  time, so a level plays alike on any device; a one-second cap only
  matters on one too slow to reach the depth. Level 1 plays a random move
  5% of the time, below Stockfish's lowest Skill Level. Each shows the
  Elo it was measured at, rounded to 50:

  | Level | Skill | Depth | Elo  |
  | ----- | ----- | ----- | ---- |
  | 1     | 0     | 1     | 1050 |
  | 2     | 3     | 1     | 1250 |
  | 3     | 5     | 2     | 1450 |
  | 4     | 8     | 3     | 1650 |
  | 5     | 11    | 4     | 1750 |
  | 6     | 13    | 5     | 1900 |
  | 7     | 15    | 6     | 2050 |
  | 8     | 17    | 7     | 2200 |

  Measured on 2026-12-04 with the same build (Stockfish 19, lite,
  single-threaded WASM, under Node): 660 games, 30 a pairing from 20
  openings with the colors alternated - each level against the next, and
  against Stockfish limited to UCI_Elo 1320, 1700, 2100 and 2500 at a
  second a move - and every side's rating fitted to all of them
  (Bradley-Terry), UCI_Elo 1320 held at 1320. The other three came out
  at about 1620, 1800 and 1950: at a second a move Stockfish's scale is
  squeezed against its labels, so these are ratings relative to its
  1320, not its labels. 95% intervals, from resampling the games, are
  about +/-100 to +/-150. They're engine-scale estimates against
  Stockfish, not a human rating; re-measure when a level's settings
  change.
