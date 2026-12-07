# Components: the analysis board's and the rest of `src/components/`

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **Analysis components** - `EvalBar` (white's share, animated, with the
  score and a line half way marking level, in the theme's accent - across the board above or below it, or beside it from white's
  end, as the settings say, the board narrowing for it; it keeps the last
  score while the next position's comes, so stepping through glides from
  one to the next; on the analysis board a pasted PGN's eval stands in
  until the engine has its own), `EngineLines` (0-3 lines, each its score chip -
  to one decimal - and as much of its SAN as fits, numbered, the numbers
  lighter than the moves as in `VariationMoveList`, a tap playing its
  first move; the depth - or the engine's download
  progress, starting, or a retry), `OpeningName`, `VariationMoveList` (the moves wrapping like
  text, variations bracketed in smaller type, a PGN's marks in the colors
  of the review's classes and its comments after their moves, scrolled to
  keep the current move in view; a tap goes there, a long
  press opens Promote variation / Delete from here), `PgnClocks` (a
  pasted game's clocks at the position on the analysis board, each by its
  player's name), `PositionEditor`
  (`SetupBoard` tapped with a piece from the palette or the eraser - or,
  with the hand, its pieces dragged anywhere, off the board to take them
  away - the palette a row of each side's pieces, by its side of the
  board, each row with the hand and the eraser too, on one light grey
  panel (`colors.board.palette`, the same in both modes so black pieces
  show on a dark screen - one panel, not a tile per tool, which looked
  like more squares), and why it can't be analysed yet; the board brings its own
  `GestureHandlerRootView`, so it works in the modal it's also shown in),
  `PositionSetupSheet` (side to move, castling checkboxes offered only
  where possible), `RadioRow` (a few choices as radio buttons in a row),
  `AnalysisSettingsForm` (the eval bar and its side, a 0-3 lines slider,
  a search time slider of 1-20 seconds then Unlimited, the arrows and
  sounds - the `AnalysisSettings` screen), `AppearanceSettingsForm`
  (System/Light/Dark, and the board themes as swatches - the
  `Appearance` screen), and `GameHistoryList` (a
  player's finished games, paged - `GamesList` and the analysis game
  picker share it; `GamesList`, titled "Game history" for yours, filters
  them by result and game type with two `Dropdown`s - the games fetched,
  so a choice shows at once, more pages fetched while fewer than a
  page's worth match - each choice showing how many of all the games it
  matches with the other (`useGameCounts`: the server's counts by result
  and type, `GET /games/counts`, totalled by `utils/gameCounts.ts`)).
  `Dropdown`'s options can carry a count, shown in a `CountPill` in the
  menu and beside the chosen one.

- **`src/components/`** (everything else) - also purely presentational,
  consuming hooks/context the same way: in-game UI (`GameHeader`,
  `MoveList`, `GameToolbar` (with the chat button's unread badge, and -
  for a game against Stockfish - takeback and hint buttons;
  each button held shows what it does in a `ToolbarTooltip` above it,
  kept on screen, with a light haptic tap - all but ‹ ›, which repeat
  while held),
  `BottomBar`, `GameClock`, `GameOverCard` (an Analyse button when
  given one), `EngineGameSheet` (a game against Stockfish set up: the
  eight levels with their measured Elo, the color, a clock or Untimed,
  takebacks and hints - or the game in progress carried on),
  `EngineStatusNote` (under its board: the engine downloading, starting,
  thinking, or failed with Try again), `GameResultIcon`,
  `GameTypeIcon`, `PlayerBar` (a square avatar - the opponent's online
  badge on its corner, and in a rematch series that side's points, "1.5",
  in a band across its bottom, the initials lifted clear of it - then the name, rating, clock, and under
  the name the first-move countdown or `CapturedPieces`, a line that keeps
  its height empty or not, so the bar never changes size; a "BOT" `BotTag` by a house bot's name - also on its profile
  and in player search (`isBot`, from the server); tapping the
  avatar or name opens that player's profile, and Back returns to the
  game; dimmed only while the result card shows),
  `ChatSheet` (the server's notes of draws offered, declined and
  accepted - chat messages of their own `kind` - as faint lines among the
  messages, naming who; 80%
  of the screen above the keyboard, keeping the newest
  messages in view; read-only once a game's chat has closed), `RatingDiff` (a
  green/red/grey "+12"/"−12"/"±0", on the game-over card and in Recent
  Games), `PromotionMenu` (the
  pieces a pawn can become, on light tiles in a card over the faded
  board; a tap around it puts the pawn back), `DrawOfferPrompt` (the opponent's draw offer, to accept or
  decline; offering one waits, like resigning, until both sides have
  moved - the server refuses either before that),
  `SeekCard` (the waiting card: time control, rating range, lobby stats),
  `LiveGameSkeleton`, `GameBoardArea` (the board between its two player
  bars, 24pt from each, with more of the room left over below them than
  above - clear of the toolbar - and laid out the same seeking, loading and playing,
  so the board never jumps), `MaintenanceBanner` (the server's
  maintenance, and when it begins: a red card; its ✕ puts it away for a
  minute. `MaintenanceNotice`, mounted once in `HomeStack` beside the
  screens, shows it on every screen to every player, floating clear of the
  tab bar or a game's toolbar, so it stays as screens change and a game
  ends), `PlayerBarsFrame` (a game's two
  `PlayerBar`s in `GameBoardArea`, with whatever board the screen draws
  between them, the side at the bottom facing it), `GameScreenHeader`
  (`GameHeader` with the menu every game has - share it, bookmark it),
  `ConnectionStrengthIndicator`; `LiveGame` and `GameViewer` both build on
  `PlayerBarsFrame`, `GameScreenHeader` and `ChatSheet`), shared
  primitives used across screens (`Button`, `Avatar`, `BottomSheet` -
  fits its content, or with `heightRatio` takes that share of the screen
  above the keyboard for content that fills it, running on behind the
  keyboard while it's up so its rounded corners show the sheet, not a gap;
  closing it closes the keyboard too, and opening it
  re-reads where the keyboard is -
  `ActionSheet`, `Placeholder`, `Popover`/`PopoverMenu`, `SectionHeader`,
  `Toast`, `TimeControlSelector`, `GameSettings` (New Game's "Game
  Settings" cog, opening a sheet with a Rated switch (a guest pressing
  it gets a toast to sign in, rendered inside the sheet's modal through
  its `overlay` slot), then "Play as" - White, Random or Black, a
  `ColorChoicePicker` the challenge sheet shares (Rated before it there
  too), Random the only choice while the game's rated (`randomOnly`; the
  app's rule, not the server's - a casual choice is kept for when it's
  casual again; the line saying so always laid out, hidden while casual,
  so the sheet keeps its height) - and a
  `RatingRangeSelector` - two sliders, `@react-native-community/slider`
  (every slider in the app is a `NotchedSlider`: notched at its steps,
  with a haptic tick, `expo-haptics`, as the thumb reaches each, and on
  Android its thumb the track's color - as every switch's thumb is the
  theme's `switchThumb` - not Android's own blue),
  for how far below and above your rating an opponent may be, each with
  an "Open" checkbox that leaves that side unlimited, shown as "+∞"),
  `TextField`/`PasswordField`, and
  `Icon` - every icon in the app goes through it, in the theme's text
  color unless given one, a thin wrapper over
  `@react-native-vector-icons/material-design-icons`, its font loaded
  at runtime through `expo-font` so it works in Expo Go, and kept in one
  place so the set can be swapped), account UI
  (`AccountForm`, the layout shared by Sign in and Create account;
  `SignInPrompt`, shown to guests on Home, the Menu and Messages;
  `ConnectionError`, on Home when the session couldn't start, with Try
  again (Play disabled until it has); `RatingsList`;
  `UsernameAvailabilityIndicator`, the ✓/✕ beside the sign-up username),
  friends UI (`FriendsCarousel`/`FriendCard` - status line, unread
  messages, watch while playing, Message/Challenge menu - `FriendRow`,
  `FriendRequestCard` and `ChallengeCard` (answered with ✓/✕
  `CircleIconButton`s), `NotificationsMenu` (the 🔔 in `HomeHeader`'s
  `accessory` slot, with a badge counting incoming challenges and friend
  requests, opening them in a popup), `UserSearchField` (Friends'
  search box; Home's "Find friends" opens Friends with it focused) and
  `UserSearchResults` (its matches, in place of Friends' tabs while
  searching: a list that scrolls clear of the keyboard, closes it on a
  drag and pages in more, each opening that player's profile, where
  they can be added), `ChallengeSheet`, `ActivityList`, `ProfileFriends` (a profile's
  Friends section: the count beside the title, up to ten friends online
  first, then - on your own - an Add friends tile, and
  View All), `FriendListControls`
  (the friends list's "Online" filter and sort dropdown - `ListControls`,
  a filter chip and a sort `Dropdown`, which the daily games list uses
  too),
  messaging UI (`ConversationRow` - presence, last message or "typing…",
  unread, ✓ / ✓✓ seen - `OnlineFriendsStrip`, `PresenceAvatar`,
  `FriendPickerSheet`, `GamePickerSheet`, and `MessageList`: day
  separators, each person's messages moments apart grouped, a message of
  only emoji drawn large, "Seen" under your newest once read, a
  `TypingIndicator`, and `MessageAttachmentCard`s - a shared game or
  position on a mini board, a tap opening `GameViewer` or the analysis
  board; `utils/messageTime.ts` and `utils/messageGrouping.ts` lay them
  out)), rating stats UI (`RatingChart` - the rating as a line
  over the period, one point per day (the server sends each day's closing
  rating), drawn with `victory-native` on
  `@shopify/react-native-skia` (held at victory-native 42: 43 needs a
  newer Skia than Expo SDK 58 bundles), where a tap picks the nearest
  point and a hold scrubs, the point picked staying shown - a light
  green, white-ringed dot on the green line, with a grey guide the chart's full
  height - until another is (victory-native resets its press state whenever `data` changes, so
  the data is memoized, the period rounded to the minute; and its press
  only starts after a 100ms hold, so taps are handled separately); `utils/ratingChart.ts` shapes its data -
  `RatingChange`, a green ▲ or red ▼ with the points gained or lost, in
  italics (skewed, since `fontStyle` can't slant the icon font's arrow),
  `RatingCategoryPicker`, the stats header's title, a dropdown that
  switches category,
  `RatingHighLowCard` and `CategoryStatsCard`, whose best win and worst
  loss open the game), more shared primitives (`ActionList`, `SegmentedTabs`,
  `EmptyState` - what every server-backed list shows when it has
  nothing yet: an SVG illustration from its `illustrations.tsx`, drawn
  with `react-native-svg`, a title, a line on what will show up there,
  and an optional action;
  `SectionHeader`'s action is optional, and it can show a count beside
  the title, in a `CountPill` - a small see-through grey pill, the theme's
  `countPill`, the same in both modes), and `Home`-screen-specific pieces
  (`HomeHeader`, `RecentGamesList`, whose rows open the game viewer; it,
  Friends and Daily games count theirs beside their titles).
  `GameOverCard` names the winner instead of "You won" for a game you
  didn't play - and offers "Play 5+0" (the game's time control) rather
  than "New opponent", as does the viewer's ☰ - and can be dismissed,
  with its ✕ or a tap on the board around it (`GameOverOverlay`) - every
  popup closes on a tap outside it. In
  `LiveGame` it also offers a rematch: Rematch, then "Rematch sent"
  (✕ to cancel), "Rematch offered" with ✕ / ✓ for theirs or "Rematch
  declined". Dismissed there, it comes back from ☰ "Show result" (☰ also
  has "New opponent" once the game is over), or by itself when the rematch
  status changes, so an offer is never hidden. A player's profile offers Watch game
  and Challenge to anyone, friend or not - Watch game is a `disabled`
  `ActionList` row while they aren't in a game - and Message only to
  friends; your own - the same screen, opened from Home's avatar or the
  Menu - offers none of them. Its `RatingsList` rows
  open `RatingStats` for that category - a last row, Puzzles, the puzzle
  rating (the profile's `puzzleRating`), once there is one: the rating with
  what it gained or lost over the period, a 1W/1M/3M/1Y/All
  `SegmentedTabs`, the chart, and the two cards - for puzzles
  (`RatingCategory`, `constants/ratingCategories.ts`; `usePuzzleStats`)
  `PuzzleStatsCard` in place of the games': tried, solved and missed, the
  best solve, the streaks, and the strongest and weakest themes
  (`themeStrengths`, of those tried at least 3 times). Once a game is over,
  the ☰ of `LiveGame` and `GameViewer` offers Analyse, opening
  `AnalysisBoard` at the move shown - the result card offers the game's
  review instead, whose header has its own. `Settings` (from the Menu)
  is every setting in one list: `Appearance`
  (anyone's, guests too: it's kept on the device), `AnalysisSettings`,
  `DailyGameSettings`, and `Licenses`: the Stockfish build the app
  downloads, its GPL-3.0 and where its source is, and credit for
  lichess's opening names and puzzles.
