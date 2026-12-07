# `src/hooks/`

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **`src/hooks/`** - two families, both consumed by `components/`/`screens/`
  above them:
  - The local chess state machine: `useChessGame.ts` (a reducer owning
    one `ChessEngine` instance plus turn/promotion state - a move, tapped or
    dragged, comes from the board through `attemptMove`, and a move already
    decided - the opponent's, from the server - passes its promotion piece
    to `attemptMove` rather than asking; it also keeps `legalTargets`, every
    legal move of the side to move, and `movableColor`, whose pieces can be
    picked up - the board's `movable`; `initialMoves` replays a game's
    moves from its start, so its history counts - a threefold repetition,
    the moves `takeBack` removes - and it returns the moves played
    (`uciMoves`, `history`) and why the game ended (`endReason`); what it returns is
    the same object until the game changes, so a screen re-rendering for
    something else - the engine's lines - doesn't re-render the board).
    Selecting a piece by tap, and everything that animates the pieces, is
    the board library's (`src/lib/chessboard/`, below).
  - A game against Stockfish on the device: `useEngineGame` (on top of
    `useChessGame`, from a `SavedEngineGame`: the player's pieces on their
    turn only, the engine's reply at the level's settings - at least
    `MIN_REPLY_MS` after its turn began, so it never lands instantly - or,
    at level 1, now and then a random move, settled once a position; the
    clock, counting each turn from when it began here, so time away isn't
    charged, and put back with the moves a takeback removes; a timeout,
    checkmate and the draws by rule worked out from the game as it stands,
    a resignation kept; takebacks and full-strength hints as the game's
    settings allow, a hint shown only in the position it was found for;
    the game saved after every change and forgotten once it ends - there's
    no history) and `useEngineGameSetup` (New Game's sheet: the last
    setup, kept as it changes, and the game to carry on).
  - Online-play orchestration, each wrapping the `network/` layer:
    `useAuthSessionLifecycle` (backs `AuthSessionContext`: on launch
    resumes the stored account via `/auth/refresh`, falling back to a new
    guest only when the server rejects it - any other failure is `ERROR`,
    which Home shows, and `retryLaunch` tries again; then sign in, create account
    and sign out, each swapping the tokens and reconnecting the socket -
    the newest session to succeed wins, and replaced ones are revoked;
    access tokens last 15 minutes, so REST calls go through `authorized`,
    which refreshes a token about to expire or rejected with a 401 and
    retries once, one refresh at a time since refresh tokens rotate, and a
    socket kicked by the server for a stale token is refreshed and
    reconnected once),
    `useRecentGames` (the player's finished games, from `GET /games`,
    and how many they've finished in all - their profile's
    `gamesPlayed`, shown without if it fails),
    `useResumeActiveGame` (once per account the app signs in as, asks for
    a game still in progress and reopens it - after the app restarts
    mid-game, say; `HomeStack` opens it in `LiveGame`),
    `useUsernameAvailability` (whether a sign-up username is free, asked
    of `GET /users/:username` once typing pauses and the name fits the
    server's rules),
    `useMatchmaking` (seek/cancel with the time control, rated choice and
    rating range, reporting `game:created` or an error back to its
    caller), `useGameSession` (a game screen's two phases - seeking an
    opponent, then playing the matched game - keeping the seek so "New
    opponent" reuses its rated choice and range), `useLobbyStats`
    (players online and games in play, pushed while seeking),
    `useGameSnapshot` (the `game:join` fetch that seeds a game once
    matched, joining again after a reconnect so the server stops counting
    the player as gone), `useOnlineChessGame` (drives an
    in-progress game on top of `useChessGame` - only your own pieces, on
    your turn, can be picked up or show their moves - delegating server-push
    handling to `useGameServerEvents` - status/result/clocks/draw offers
    and the first-move deadline, and replaying the opponent's moves
    idempotently via a fen comparison against the echo of our own, and
    taking a move of ours the server refuses (its `game:error` names
    `game:move`) back to the last position it confirmed, and taking the
    whole game from the `game:state` a rejoin after a reconnect brings -
    moves missed while away, the board put straight there - and
    owning the opponent's presence (`useOpponentPresence`) and the game's
    chat (`useGameChat`: history, new messages, and the unread count -
    from how far the server says you've read, every draw note counting
    until seen, yours too - marking it read there with `game:chatRead`
    while open; `useGameChatSheet` adds the sheet it's read in, open or
    not, for `ChatSheet` - the game viewer's own games use it too) and
    rematches (`useRematch`: offering one, answering the opponent's, and
    handing over the new game when the server starts it, which `LiveGame`
    then plays in place), the game sounds (`useGameSounds.ts`,
    with `expo-audio` - one player per sound, shared app-wide; muted by
    iOS's silent switch or Android's silent/vibrate mode, mixing with
    other apps' audio: `useMoveSounds`, each
    move's as it's applied, either side's - and a game review's Show
    line's; `useMoveNavigationSounds`,
    stepping through a game's moves, in `LiveGame` and `GameViewer`, plus a
    watched game's moves as they arrive; `useGameStartSound`, a new game
    opening; and `useGameOverSound`, a game ending while it's shown),
    `usePremove` (a move queued on the opponent's turn - by drag or tap,
    marked on the board - sent with `game:premove` for the server to hold
    and play the moment their move lands, charged a fixed 0.1s rather than
    a round trip, or drop if no longer legal; one at a time, gone here once
    their move arrives, cancelled with `game:premoveCancel` - by a tap
    anywhere else, or on rejoining after a reconnect. The move the server
    plays comes back as a push like the opponent's, so
    `useOnlineChessGame` sends no move that reaches the position the server
    last confirmed),
    `useGameClock` (client-side ticking
    between authoritative server clock updates; paused until both sides
    have moved, and stopped once the side to move has run out), `useFirstMoveCountdown` (seconds left to play the first
    move), and
    `useConnectionLatency`/`useConnectionStrengthIndicator` (the ack-ping
    round-trip sample and its bars/label derivation), `useMoveNavigation`
    (stepping back/forward through a game's moves to view earlier
    positions, snapping back to live on a new move, and the move that led
    to the position shown, for the board to mark), `useGameShare`
    (fetches a game's PGN and opens the native share sheet), and
    `useGameBookmark` (whether you've bookmarked the game, toggled
    optimistically), and `useGameViewer` (one game to look through, fetched
    once and - while it's still being played - watched with `game:watch`,
    and watched again for its state when a move before the one pushed was
    missed;
    `clocksAtPly` gives each side's clock at any position), and
    `useFollowPlayer` (a player's next game as it starts, from
    `user:follow` - so the viewer, opened from a Watch button, moves on with
    that player), and `useServerMaintenance` (when the server's announced
    maintenance begins - it starts no new live game from the announcement
    until it ends, and restarts once it's begun and the live games in
    progress are over: `GET /maintenance` on launch and on every
    reconnect, since a restart forgets it, then its `server:maintenance`
    pushes).
  - Analysis: `useAnalysisTree` (the tree and the position looked at in
    it - Forward follows the line you came along, so back and forward
    again returns through a variation, not the main line; promote and
    delete), `useAnalysisBoard` (a `useChessGame` kept on the tree's
    position: its `onMoveApplied` - every move, tapped, dragged or
    promoted - goes into the tree, and a step forward is played as a move,
    anything else a reset that slides; its steps move the board in the same
    render as the tree, using the tree's `peek` at where a step goes - a
    render for the tree and then another for the board made every step lag), `useAnalysisSource` (what an
    analysis starts from - new, set up, a game fetched by id at a ply,
    from your side, or moves brought in - at a ply, and with a pasted
    PGN's `importedMoves`, variations and notes and all, and its `game`), `useEngineAnalysis` (an engine's
    best lines for a position, as SAN with formatted scores: waits 150ms on
    a position before searching, shows progress four times a second, and
    keeps the last position's lines, marked `stale`, until this one's
    come - shown greyed, never drawn or played; each update's lines are
    written as SAN once, 20 moves at most, through a cache of moves
    already written, since chess.js playing them out is costly; the lines'
    room stays the same once the game's over), `useAnalysisSettings`
    (saved as they change), `useAppearanceSettings` (light or dark mode
    and the board's colors, saved the same way - behind `ThemeProvider`), `usePositionEditor` (a piece, the eraser, or
    the hand, which drags pieces), `useAnalysisShare` (☰'s Share FEN - the
    position shown - and Share PGN, through the native share sheet),
    `useAnalysisSounds` (in
    `useGameSounds.ts`) and `useAppIsActive` (searches pause in the
    background; iOS can say 'unknown' at first, counted as active).
  - Game review: `useGameReview(gameId, strength)` - the review the
    server keeps, shown at once, or else the game analysed here
    (`runReview`, the engine claimed only then, through `EngineContext`'s
    `useEngineWhen`), its progress, and the review sent to the server;
    paused in the background, picking up where it left off.
    `useImportedGameReview(imported, strength)` - the same for a game
    brought in (a pasted PGN), from its own start, analysed each time and
    kept nowhere, its players made from the PGN's tags; both give a
    `ReviewedGame` (seed, players, result, and its `clock` - a live
    game's, or a pasted PGN's from its clock times; none for a daily game)
    rather than a snapshot. `useReviewStepper` - the summary, then Next playing every move on the
    board, a move every 0.17s, stopping at each key moment (tapped as they
    play, Skip, straight there) and then through the closing cards, which
    come after the last move; wherever ‹ ›, the move list or a scroll along
    it go is where the review is - Next plays on from
    there, as if it had come that way, ‹ ›, Show (the line from the move -
    answering it, or following Best - played out on the board a move every
    0.65s, 8 at most; Hide puts the board back), Best (the best move in its place) and Retry (the position before
    a slip, to find a better move: the best one taken at once, another
    judged by `useRetryJudge`, a quick search); given `stops` (the cchess
    style's) it stops there instead, and at its `guesses` first asks for
    the move (`mode` `guess`, judged as Retry is, a move played that
    wasn't a slip counting too) until `reveal`, keeping each guess's first
    verdict (`guessResults`). `reviewView.ts` - what the
    board and the bubble show at each of those, and what's said - in the
    cchess style only marked classes badged, headlines in plain words
    ("Ba6?? · Blunder"), the time a move took by its score.
    `useReviewVoice` - each comment read aloud with `expo-speech` (the
    device's own voices - iOS's, in the app's audio session, or Android's
    text-to-speech engine - stopped in the background and on leaving), the
    best English voice there is unless one's chosen (`utils/voices.ts`:
    Apple's Premium and Enhanced first; on Android, voices read on the
    device before those read online, named by their short name, "Voice
    TPF"); `useSpeechVoices`, the voices to choose from.
    `useReviewSettings`. `useMomentumReplay` - the summary's rope played
    through the game (about 8s, each move 120-600ms, `thresholds.ts`'
    `MOMENTUM`), a move's sound at each turning point, held there a moment;
    `useShareCard` - the summary's card captured (`react-native-view-shot`)
    and shared as a PNG (`expo-sharing`). `useGameReview` also sends the
    review's digests (and fills them for a review kept without) and posts
    the viewer's missed tactics as their own puzzles.
  - Puzzles: `usePuzzleSolver(puzzle, onResult)` - the opponent's setting
    move played a moment after it's shown, each of yours judged and
    answered with the solution's reply until it's solved, or missed on the
    first wrong move; then Retry, or the solution played out;
    `usePuzzleHome` (your own deck's counts, your puzzle rating and the
    themes your patterns suggest, reloaded each time the tab's shown) and
    `usePuzzleRun(deck)` (the pool's next puzzle, or your due ones in turn,
    and each result sent - the rating change back for a pool puzzle);
    `usePatterns(username, period)` - your patterns (the server sends no
    one else's); `useBadges(username)` - a player's badges;
    `useGameBadges(gameId, isOver)` - those a finished game earned you:
    fetched once it's over, and those the server pushes as it ends
    (`badge:awarded`), handed to `EarnedBadgesContext`.
  - Friends and everything around them: `useSocial` (backs
    `SocialContext`: friends with their live status, friend requests,
    challenges and unread message counts, kept current from the
    `friend:*`/`challenge:*`/`dm:message` pushes, plus the actions on them;
    accepting a challenge, or hearing one you sent was accepted, starts the
    game), `useFriendActions` (what a friend card or profile offers: their
    profile, a message, a challenge through `ChallengeSheet`, watching
    their game), `useUserProfile` (a player's profile and activity),
    `useUserFriends` (anyone's friends, for their profile and its list),
    `usePagedGames` (game history a page at a time, yours or a player's),
    `usePullToRefresh` (a list's `RefreshControl`: every screen that
    fetches from the server - Home, the game and daily game lists,
    Friends, profiles, a player's friends, rating stats - fetches again
    when pulled down, refreshing until its reloads, each returning its
    request, have all finished),
    `useDirectMessages` (one conversation: paged history, new messages,
    marked read while open, whether they've read yours (`dm:read`), and
    sending - shown at once as `sending`, then `sent` or `failed` to
    `retry`, a game or position attached if wanted - and clearing),
    `useConversations` (the Messages tab's inbox: newest message first, a
    page at a time, moved along by `dm:message` and `dm:read`; unread
    counts are `SocialContext`'s, which the tab's badge shows too),
    `useTyping` (`useTypingFriends`, who's typing to you from
    `dm:typing`, each for 5s after they last said so; `useSendTyping`,
    telling a friend at most every 3s), `useGameSummary` (a shared game's
    card, each game fetched once), `useSendToFriend` (a game or position
    sent to a friend picked in `FriendPickerSheet` - from a game's ⋯ and
    the analysis board's ☰; nobody to send to outside a `SocialProvider`,
    through `useOptionalSocialContext`), and `useUserSearch`
    (players matching what's typed in Friends' search, asked of
    `GET /users?search=` once typing pauses and at least two letters are
    in, then 20 more at a time as the list nears its end), and `useRatingStats` (a player's rating history and results in one
    category over a period, keeping the last period's shown while the next
    loads).
  - Small reusable UI-state hooks with no game-domain knowledge at all:
    `usePopoverMenu`, `useToast`/`useToastBubbleAnimation`,
    `useBottomSheet`, `useKeyboardHeight` (how much of the screen the
    keyboard covers, as an `Animated.Value` moving in step with it rather
    than state - a re-render can reset a natively driven animation on the
    same view, like a sheet's slide; and a `KeyboardAvoidingView` can't
    move an absolutely positioned sheet; it follows iOS's
    `keyboardWill*` events, and Android's `keyboardDid*`, the only ones it
    sends),
    `useCaretRotation`, `useGameScreenGestureLock` (a live game's swipe-back
    locked, and Android's back button and gesture refused, until it's
    over),
    `usePressAndHoldRepeat` (a button's handlers for an action that
    repeats while held - once as the finger goes down, not as it lifts, then every 100ms after a 400ms hold,
    until let go or disabled - as the toolbar's ‹ › step through moves),
    `useSwipeBackUntilGameLoads` (keeps a game screen's swipe-back gesture
    available until its game has loaded), `useRunAfterDismiss` (holds a
    menu/sheet action until its modal has finished closing - on iOS,
    presenting the share sheet or an Alert while a modal is still
    animating away silently does nothing; Android has no such wait, and
    runs it at once; an `ActionSheet` action marked
    `immediate`, like Flip board, presents nothing and runs at once), and
    `useAsyncAction` (runs a
    server request for a form or button: in-flight state, no double
    submits, and the server's message or a fallback on failure).
