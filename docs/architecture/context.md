# `src/context/`

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **`src/context/`** - every file that defines a React context lives here,
  one top-level directory, rather than scattered across the layers that
  consume them.
  - `ChessGameContext.tsx` - wraps `useChessGame` in a Context scoped to a
    single game screen instance (not app-wide state) purely to avoid
    prop-drilling into `GameBoard`. Shared by every game-type
    screen, not just one - `LiveGame/OnlineChessGameContext.tsx` also
    provides through it.
  - `LiveGame/OnlineChessGameContext.tsx` - the online counterpart, backed
    by `useOnlineChessGame`; nested under `LiveGame/` since it's specific
    to that one screen.
  - `AuthSessionContext.tsx` - wraps `useAuthSessionLifecycle` the same
    way the two above wrap their own hooks; the one piece of genuinely
    app-wide state here (the signed-in account or guest, its socket, and
    the actions that switch between them), mounted once in `App.tsx`,
    rather than scoped to a single screen.
  - `SocialContext.tsx` - wraps `useSocial`, mounted in `HomeStack` (inside
    navigation, so a game started from a challenge can open `LiveGame`
    from any screen).
  - `ServerMaintenanceContext.tsx` - wraps `useServerMaintenance`,
    mounted in `HomeStack` so it's heard from launch; `useServerMaintenanceStartsAt`
    is null outside it. `MaintenanceNotice` reads it to show the banner
    on every screen.
  - `ThemeContext.tsx` - `ThemeProvider`, mounted at the root of
    `App.tsx`, wrapping `useAppearanceSettings`: the theme in use - dark
    while the device is (`app.json`'s `userInterfaceStyle` is `automatic`),
    unless Appearance says always light or always dark, in the color theme
    Appearance chose - for `useTheme()`,
    the settings for `useAppearance()`, the chosen board's squares for
    `useBoardColors()` and its pieces' set for `usePieceSetName()`. Outside a provider - a component rendered alone in
    a test - `useTheme`, `useBoardColors` and `usePieceSetName` give the
    default color theme's light theme, the default board and the default
    pieces, so tests need no wrapper.
  - `AnalysisSettingsContext.tsx` - wraps `useAnalysisSettings`, mounted
    in `HomeStack`, so the analysis board and the settings screen over it
    share one set. `ReviewSettingsContext.tsx` does the same for
    `useReviewSettings`. `EarnedBadgesContext.tsx` - the card of the
    badges a game earned, mounted in `HomeStack` and shown once the game's
    screen is left.
  - `EngineContext.tsx` - `EngineProvider`, mounted in `App.tsx`, and
    `useEngine()`: the analysis engine for the whole app, started while a
    screen uses it (downloading its files the first time, with progress),
    run in a hidden WebView - given a `containerStyle` too, or its
    container takes half the screen - shut down 30s after the last screen
    lets go, and restarted if the system ends its process (iOS's
    `onContentProcessDidTerminate`, Android's `onRenderProcessGone`). Its status is
    `idle`/`downloading`/`starting`/`ready` (an engine per slot)/`error`,
    with `retry`.
