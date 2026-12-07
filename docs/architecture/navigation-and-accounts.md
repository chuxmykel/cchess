# Navigation, accounts and safety

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **Navigation** (React Navigation, nested stacks/tabs):
  `App.tsx` (root native-stack, inside a `GestureHandlerRootView` for
  the chart's gestures - the board brings its own, so it works wherever
  it's rendered, tests included) -> `HomeStack` (`HomeTabs`, `LiveGame`,
  `EngineGame`, `DailyGame`, `DailyAnalysis`, `OpeningExplorer`, `GameNotes`, `Puzzle`,
  `ConditionalMoves`, `DailyGamesList`, `DailyGameSettings`,
  `GameViewer`, `GameReview`, `ReviewSettings`, `AnalysisBoard`, `AnalysisSettings`, `UserProfile`, `Conversation`, `GamesList`,
  `RatingStats`, `UserFriends`, `FindFriends`, `SignIn`, `CreateAccount`,
  `Settings`, `Appearance`, `Licenses`) ->
  `HomeTabs` (bottom tabs, each with a testID: `HomeTabStack` -
  `home-tab` - `PuzzlesStack` - `puzzles-tab` - `MessagesStack` -
  `messages-tab`, its badge every unread message (`unreadBadge`) - and
  `MenuStack` - `menu-tab`, labelled "More", its screen headed "Menu") -> `HomeTabStack` (native-stack: `Home`,
  `NewGame`, `Friends`), `PuzzlesStack` (`Puzzles`), `MessagesStack`
  (`Messages`, the inbox) and `MenuStack` (native-stack: `Menu` - your
  profile (`UserProfile`, the same screen as anyone's), New analysis, the
  opening explorer (`OpeningExplorer`, on its own), Set up position, From
  your games (`PickGame`), Paste PGN or FEN (`PasteGame`), Players
  (`FindFriends`, its search focused; signed in only), Settings, and
  Sign out). Each other analysis item opens
  `AnalysisBoard`, which takes an `AnalysisSource`, over the tabs - so its
  own toolbar is the only one at the bottom (the position editor has its
  own too: a menu - starting position, clear - flip, Analyse, and a sheet
  of whose move and castling) - as does Analyse from a game, which returns
  there on Back. It holds a session - what it's analysing - so New
  analysis and Edit position (the editor in a modal over the analysis,
  which Cancel keeps) change it in place, without navigating. Every screen with a shown
  header uses `screens/plainHeaderOptions.tsx`: no line under it, and a
  plain chevron (`HeaderBackButton`) in place of the native back button,
  whose glass circle iOS 26+ draws - header buttons go in through
  `plainHeaderRight`: an iOS header item with that circle turned off
  (`hidesSharedBackground`), and on Android, which draws no header items,
  the header's `headerRight`; Android keeps its own back arrow. A
  player's profile leaves its header title empty until the avatar block
  scrolls out of view, then fades the username in there. Its Friends
  section's View All opens `UserFriends`, every friend - or only those
  online - sorted online first, by name or most recently added; your own
  profile's Add friends opens `FindFriends` - the `Friends` screen again, over
  the tabs so Back returns there - with its search focused; a friend there or in the carousel is
  pushed as another `UserProfile`. Route params are typed in
  each navigator's `types.ts`; a tab-stack screen's
  `HomeTabStackScreenProps` can also open the screens over the tabs.
  Profiles, conversations, game lists and rating stats sit over the tabs
  so any screen - a tab, or a game - can open them, and Back returns
  there. Home's friend cards open a friend's
  `UserProfile`; Message opens their `Conversation`; Challenge sends one
  from a sheet, and the friend accepts it from Home, which opens `LiveGame`
  for both. A recent game opens `GameViewer` (any finished game, or a
  friend's game in progress - your own game in progress opens `LiveGame`
  instead), and "See All" opens `Friends` or `GamesList`. Watch opens it
  with `watchedUserId`, that player at the bottom (unless flipped) and
  followed: when their next game starts, the viewer switches to it. A fresh launch lands on the `Home` tab
  (not the board) - the path to a game is Home -> New Game -> Start New
  Game -> LiveGame. New Game picks the time control, Casual or Rated
  (guests can only play casual) and, when signed in, a rating range; the
  server pairs two seeks only when all of them agree. `LiveGame` covers the whole online game in one screen:
  it opens seeking an opponent (a waiting card over an empty board), then
  plays the matched game in place, with no navigation in between - and
  "New opponent" puts it back to seeking. `LiveGame` is named for what
  it is today - a server-driven online game - not a generic "any game"
  screen; a game against Stockfish on the device has its own,
  `EngineGame` (over the tabs, from New Game's Play Stockfish sheet - New
  game and Back return there; a rematch plays in place, the colors
  swapped). Guests reach `SignIn`/`CreateAccount`
  from the prompt on Home, the Menu or Messages; both pop back on success. They're
  pushed over the tabs, so nobody can sign in or out mid-game -
  `LiveGame` covers the tabs and locks swipe-back - and Android's back -
  while playing.

- **Accounts and safety** (what both stores require - see cchess-be's
  `docs/features.md`, "Accounts and safety"):
  - Settings > `Account` (signed in only): the email, verified or not
    (`resendVerificationEmail`), `ChangeEmail`, the chat-with-strangers
    switch (`useChatWithStrangers` - off by default; game chat with a
    stranger needs both on), `BlockedPlayers` (`useBlockedPlayers`) and
    `DeleteAccount` (the password, then a new guest).
  - `Report` (a reason and details, then an offer to block) from a
    profile, a conversation's menu, or holding someone else's message -
    in `MessageList` and the game `ChatSheet` (after the sheet closes,
    `useRunAfterDismiss`); `useBlocking` asks before blocking. Where the
    players can't chat (`useGameChat`'s `isEnabled` false), a game's chat
    button shows only once a draw's been offered (`isShown`), its sheet the
    draws' notes alone and no way to send ("Chat is off for this game").
  - Signing up needs `TermsCheckbox`; `TermsPrompt` (in `HomeStack`) asks
    an account whose `termsAccepted` is false. `constants/legal.ts` has
    the server's terms, privacy and deletion pages, linked in Settings.
  - `ForgotPassword` from Sign in; `VerifyEmail` and `ResetPassword` open
    from the emails' links (`screens/linking.ts`: `cchess://` and the
    server's `/app/` paths, Home beneath).
  - `useUpdateRequired` reads `GET /app/config` on launch: an app older
    than its `minimumVersion` shows `UpdateRequired` in place of
    everything (`constants/stores.ts` - set `APP_STORE_ID` once the App
    Store record exists).
  - `src/analytics/` - PostHog (EU), only with `EXPO_PUBLIC_POSTHOG_KEY`,
    loaded lazily: screens (from the navigation container), a few events
    (`AnalyticsEvent`, `useGameFinishedEvent`), uncaught errors; accounts
    identified by ID only (`useAnalyticsIdentity`); Settings' switch
    (`useAnalyticsConsent`) opts out.
  - `constants/features.ts` hides what isn't built yet (Play Stockfish):
    the stores refuse placeholders.
