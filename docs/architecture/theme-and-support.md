# `src/theme/`, `src/constants/`, `src/utils/`, `src/testUtils/`

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **`src/theme/`** - the app's style guide, every color, space, corner,
  type size and shadow its styles are drawn from. `tokens.ts`: the scales
  that are the same in both modes - `spacing` (a 4pt grid, `xxs` 2 to
  `xxl` 32), `radius`, `fontSize`, `fontWeight`, `fontFamily` (the system
  font, in one place to swap), `typography` (ready-made text styles) and
  `elevation` (three shadow tiers). `themes.ts`: `COLOR_THEMES`, the color
  themes Appearance offers - Paper & Vermilion (`vermilion`, the default),
  Midnight & Brass (`brass`), Deep Teal (`teal`), Violet Night (`violet`)
  and Classic (`classic`, the green the app started with) - each a light
  and a dark `Theme`: those scales plus `colors`, named for what they're
  for (`background`, `surface`, `text`, `textMuted`, `accent`, `danger`,
  `separator`, the `board`'s overlays, the `gameType`s, `logo`, ...), not
  what they look like, so each mode gives every role its own value.
  Classic's are written out; the others are each worked out from a few
  chosen colors a mode (`Palette`, `themeFrom`), keeping Classic's colors
  that mean something - on the board, in a review, a chart.
  `lightTheme`/`darkTheme` are the default theme's.
  What says how something went (`danger`, `success`, `warning`, `results`,
  the rating changes) reads at 4.5:1 on light mode's page and cards, checked
  by `colorThemes.test.ts`; a palette sets its own `danger` where the shared
  one would read as its accent. Text on a danger fill or a badge is
  `onDanger`, and an online dot is `success`.
  `boardThemes.ts`: the boards' square colors, chosen apart from the mode;
  picking a color theme switches to its own board
  (`constants/appearance.ts`' `COLOR_THEME_OPTIONS`), which can still be
  changed after. Home's header draws the mark in the theme's `logo`
  colors (`AppLogo`); the app icon and the splash, drawn by the system,
  can't follow the theme.
  `colors.moveClass` is a game review's classes' colors, the same in both
  modes (they're drawn on the board).
  `makeStyles((t) => ({...}))` returns a `useStyles()` hook giving the
  component's StyleSheet for the theme in use, made once per theme; a
  sheet with no colors stays a plain `StyleSheet.create` using the scales
  imported directly. A color passed as a prop (an icon's, a slider's, an
  SVG fill) comes from `useTheme().colors`. `navigationTheme(theme)` is
  React Navigation's theme from ours (headers, tab bar).

- **`src/constants/`** - board size, castling squares, time controls, Appearance's
  settings and their defaults (`appearance.ts` - the piece sets offered,
  by name, among them), seeks (`seek.ts`: the `Seek` that New Game
  hands to LiveGame, and the rating range's default, step and limit),
  the game's sounds (`sounds.ts`, `assets/sounds/*.wav` - synthesized by
  `node scripts/generate-sounds.js`; a recording saved under the same
  name replaces one),
  account rules mirrored from
  the server (`account.ts`) and the chat and direct message limits
  (`chat.ts`), the rating stats periods (`ratingPeriods.ts`), user-facing error-message fallbacks (`errorMessages.ts`),
  the analysis board's settings and their defaults (`analysis.ts`), the
  game review's (`review.ts`: its settings, each strength's search, the
  speech rate), the pinned engine download (`engine.ts`), etc.

- **`src/utils/`** - `dragLog.ts` (`logDrag`: with
  `EXPO_PUBLIC_DEBUG_DRAG=1`, a line in the Metro terminal for every drop -
  how the board judged it, through its `onDragLog`, and what the game made
  of it), color math
  (`color.ts`: `tintColor`, a color mixed toward white or another) and
  rating formatting
  (`rating.ts`: `formatRating` - "1520", or "1520?" while provisional -
  `formatRatingRange`, "1320–2020", `highestRating`, `formatScore`,
  "2½ - 3½", and `formatTimePlayed`) and presence (`presence.ts`:
  "Playing right now"/"Online"/"Active 5 minutes ago", and the order
  friends are listed in), the friend list's orders (`friendSort.ts`) and
  the rating chart's data (`ratingChart.ts`:
  the points, the first rating drawn back to the period's start - or,
  with no games in it, the current rating across it - the last held to
  its end, and the point
  nearest a tap - victory-native picks the rating axis and its ticks), independent of the chess domain. Dates are formatted with `date-fns` rather than helpers
  here.

- **`src/testUtils/`** - Jest/RNTL helpers: a board piece's gestures,
  fired through Gesture Handler's jest utils - touch, held drag, drag and
  drop, a flick that lifts past where it was drawn, tap - and `settleAnimations` to let animations and the callbacks
  they schedule finish on fake timers (`pieceGestures.ts`), simulated
  PanResponder gestures for the bottom sheet (`panResponderGesture.ts`),
  `Animated.Value` read helpers and `animatedStyleOf` for a Reanimated
  view's drawn style (`animatedValue.ts`), `piecePositionOnScreen` - where
  a board piece is drawn, the pieces layer (`<board testID>-pieces`) turned
  for black included (`boardPosition.ts`), a text-based
  board visualizer for debugging board state in test failures, a fake
  `AppSocket` for hooks that talk to the server (`fakeSocket.ts`), a
  `GameSnapshot` fixture builder (`gameSnapshot.ts`, with
  `makeFinishedGame(sans)` for a game played out), `makeAuthSession`/
  `makeBootstrappingAuthSession`/`makeFailedAuthSession` for mocking
  `useAuthSession`
  (`authSession.ts`), `makeAccessToken` for a JWT that expires when a test
  needs (`accessToken.ts`), a `GameSummary` builder (`gameSummary.ts`),
  friend/request/challenge/profile/message builders and `makeSocial` for
  mocking `useSocialContext` (`social.ts`), `makeRatingStats`
  (`ratingStats.ts`), `captureKeyboardListeners` to show and hide the
  keyboard (`keyboard.ts`), a safe-area
  wrapper for components that read insets (`safeArea.tsx`),
  `waitForSheetToClose` (`modal.ts`), a UCI channel a test plays the
  engine's side of (`fakeUciTransport.ts`), an `AnalysisEngine` a test
  reports updates through (`fakeEngine.ts` - given to screens by
  `EngineContext.Provider`), and shared mock modules for
  `jest.mock` factories (`ConnectionStrengthIndicatorStub.tsx`,
  `popoverMenuStartingOpen.ts`, and `focusEffectRunsOnMount.ts` for
  screens that use `useFocusEffect`). `jest-setup.js` makes the mocked
  `Modal` report `onDismiss` when it hides on iOS - as iOS does, and
  Android doesn't - so actions that wait on it run in iOS's tests too, and
  renders the icons as plain
  `Text`s keeping their props (icon fonts can't load under Jest) - so
  tests assert which icon shows by its `name` prop, via a `testID`. It
  renders the slider as a plain `View` keeping its props too, so tests
  fire `valueChange` on it directly, and victory-native's
  `CartesianChart` the same way (testID `cartesian-chart`), so tests check
  what a chart was given to plot - Skia can't draw under Jest. It mocks `expo-speech` (a basic voice and an
  enhanced one; what's spoken kept by `speak`). And it mocks
  `expo-audio` with one player per sound, and names the sounds
  (`move.wav`, ...) since jest-expo makes every asset `1` - so tests check
  which sound's player played. The engine's WebView is a plain `View`
  keeping its props (fire its `onMessage`), whatever's posted to it kept
  in the mock's `postedMessages`; AsyncStorage is its own jest mock.

- Board color themes live in `src/theme/boardThemes.ts`
  (`stone`, `slate`, `teal`, `lavender` - the color themes' own - then
  `test`, `green`, `wood`, `powderblue`, `monochrome`; shown as Stone,
  Slate, Teal, Lavender, Blue, Green, Wood, Powder blue and Monochrome),
  chosen in Appearance; `stone`, Paper & Vermilion's, is the default.
