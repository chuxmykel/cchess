# `src/network/` and `src/engine/`

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- **`src/network/`** - a second framework-agnostic layer, mirroring
  `domain/`'s pure-infra style but for talking to `cchess-be` (the
  NestJS/Socket.IO backend): `env.ts` (`SERVER_URL`, defaulting to
  `http://localhost:3000`), `restClient.ts` (every REST call, on one
  axios instance, which gives up on an unanswered request after 60s (an
  `ApiError` of status 0, as with no connection) and whose response
  interceptor turns failures into `ApiError`s carrying the server's own
  message - auth: guest, sign in,
  register, refresh, logout; plus `/users/me`, game history (yours or a
  player's, a page at a time), a single game, PGN, bookmarks, player
  search, profiles, a player's friends, activity and rating stats, friends and friend requests, challenges, and direct messages - the inbox (`getConversations`), when they last read yours (`getTheirLastReadAt`), and a game or position sent along (`MessageAttachment`); and account and safety - email links (verify, change, password reset), deleting the account, blocks, reports, the chat setting, the terms, and `getAppConfig`, read on launch),
  `accessToken.ts` (reads a JWT access token's expiry),
  `socketClient.ts` (the one `AppSocket` singleton - `connectSocket`/
  `disconnectSocket`/`getSocket`, plus `updateSocketToken` so later
  reconnects use a refreshed token without dropping the connection),
  `socketEvents.ts` (every client<->server event's payload types,
  confirmed against a live backend instance rather than just inferred -
  see that file's own header comment), and `tokenStorage.ts`
  (`expo-secure-store` wrapper for the refresh token - access tokens
  last 15 minutes, so every launch trades the stored refresh token for a
  fresh pair instead of keeping one), `analysisSettingsStorage.ts`
  (the analysis board's settings in AsyncStorage, over their defaults),
  `appearanceSettingsStorage.ts` (Appearance's, the same way - a
  value no longer offered falls back to its default), and
  `explorerSettingsStorage.ts` (the opening explorer's database and
  filters, the same way), `reviewSettingsStorage.ts` (the game
  review's, the same way), and `newGameSettingsStorage.ts` (the time
  control New Game last started with - `useLastTimeControl` - the default
  if it's no longer offered), and `engineGameStorage.ts` (the game
  against Stockfish being played, to carry on with - one that isn't a
  whole game is cleared - and the last game's setup). `restClient.ts`'s `getGameReview` (null when
  there's none) and `saveGameReview` keep reviews on the server; game
  summaries carry each side's `accuracy` once reviewed.

- **`src/engine/`** - the analysis engine: Stockfish 19, the lite
  single-threaded WASM build of stockfish.js (GPL-3.0), **downloaded on
  first use rather than shipped**, so the app binary holds no GPL code -
  and run in a hidden `react-native-webview`, so it works in Expo Go.
  - `types.ts` - `AnalysisEngine` (`analyse(request, onUpdate)`, returning
    a stop), `EngineUpdate`, and `UciTransport`, so another engine (native,
    or on a server) could stand in.
  - `UciEngine.ts` - analysis over UCI: a new position stops the search
    running and waits for its `bestmove` before starting, so a line from
    the old position is never shown for the new; of several asked for
    meanwhile, only the latest runs. A limit with a depth and a time
    stops at whichever comes first. A request can ask for a weaker
    `skillLevel` (0-20), for a game against it; the option is sent only
    when it changes, and a request without one - all of analysis - puts
    full strength back. The last update carries the `bestMove` chosen.
  - `reviewRunner.ts` - a game review's analysis: `analyseOnce` (one
    search to its end, as a Promise), and `runReview`, each engine taking
    the next position waiting as it finishes the last - both slots at
    once - positions with no moves left needing none, those already known
    skipped, so a run cut short (the WebView restarted, the app in the
    background) carries on.
  - `engineFiles.ts` - `ensureEngineFiles(store, files, onProgress)`:
    each file kept only if its SHA-256 matches the pin, from its sources
    in turn (the author's GitHub release, then unpkg - jsDelivr refuses
    the package, it's over 150 MB), and nothing downloaded once they're
    there, so analysis works offline after the first time.
    `engineStore.ts` is the device's store: the documents folder (cleared
    by neither iOS nor Android short of uninstalling, kept through
    updates), one folder per version.
    `constants/engine.ts` pins the version, URLs, hashes and sizes;
    `node scripts/pin-stockfish.js <version>` prints them, checking every
    source serves the same bytes.
  - `stockfishPage.ts` - the WebView page: booted with the glue script
    and the WASM (base64), it starts one Worker per search slot (the
    position's own, and the threat), giving each its WASM as a blob URL
    in the Worker URL's `#fragment`, where the glue looks for it. Only the
    lines analysis reads cross to the app - every message is work for the
    JS thread that also runs the board. `webViewTransport.ts` is each slot's `UciTransport` over
    `postMessage`.
