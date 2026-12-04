# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A chess app for iOS and Android, built with React Native (0.88) +
Expo SDK 58 + React 19 + TypeScript. Pieces move by tap-to-move or
drag-and-drop; all chess rules enforcement (legality, check/checkmate/
stalemate, castling, en passant, promotion) is delegated to
[chess.js](https://github.com/jhlywa/chess.js) via `src/domain/ChessEngine.ts`.

## Commands

```bash
nvm use                  # Node 22.16.0 is pinned in .nvmrc - always run this first
npm install

npm start                # start Metro; press i (iOS Simulator) or a (Android emulator), or scan the QR code with Expo Go
emulator -avd cchess-e2e # the Android emulator, in a window to click through (see .maestro/README.md)

npm test                 # full Jest suite, run as iOS and again as Android
npm test -- --selectProjects android      # one platform's run
npm test -- --watch      # watch mode
npm test -- path/to/file.test.ts          # a single file (both platforms)
npm test -- -t "name of test or describe" # filter by test name

npm run test:e2e:ios     # Maestro e2e suite on the iOS Simulator, against a seeded backend (see .maestro/README.md)
npm run test:e2e:android # ...and on the Android emulator
scripts/e2e/run.sh --platform android .maestro/tap-to-move.yaml  # a single flow, while iterating
scripts/demo/record.sh   # the README's demo GIFs and screenshots, recorded afresh (iOS Simulator)

npm run lint             # eslint . (flat config: eslint-config-expo + prettier)
npm run lint:fix
npm run lint:shell       # shellcheck every script (in Docker)
npm run format           # prettier --write .
npm run format:check
```

There's no typecheck npm script - run `npx tsc --noEmit` directly
(`strict: false`). The pre-commit hook runs lint-staged (`eslint --fix` +
`prettier --write`) and then a full `tsc --noEmit`. The e2e suite
(`scripts/e2e/run.sh`) brings up its own seeded backend (3100), Metro
(8091) and bot server (4100), clear of a dev backend (3000) and Metro
(8081); to drive the app on this machine, use the `run-app-on-device`
skill. Details: `docs/development.md`.

## Architecture

The codebase is layered strictly bottom-up, and each layer is deliberately
blind to the ones above it:

```
domain/        pure chess logic, zero React/RN imports, plain Jest-testable
network/       pure networking infra (REST/socket clients, event types), same style
engine/        the analysis engine's infra (UCI over a transport, its files), same style
theme/         the style guide: scales, light/dark colors, makeStyles
  -> hooks/     React state, animation, and online-play orchestration layer
    -> context/   thin Providers wrapping a same-purpose hook, for prop-drilling
      -> components/   presentational only, consumes hooks/context above
        -> screens/     wires components + navigation together

lib/chessboard/  the board, written as a package of its own: outside the
                 layering, it uses nothing in src/ - only components/Board/
                 uses it (ESLint's import/no-restricted-paths holds both ends)
```

## Where the details are

Read the file for an area before working in it:

- `docs/architecture/domain.md` - `src/domain/`: ChessEngine, analysis,
  game review, puzzles, badges
- `docs/architecture/network-and-engine.md` - `src/network/`, `src/engine/`
- `docs/architecture/hooks.md` - `src/hooks/`
- `docs/architecture/context.md` - `src/context/`
- `docs/architecture/board.md` - `src/lib/chessboard/` and
  `src/components/Board/`
- `docs/architecture/components.md` - the analysis components and the rest
  of `src/components/`
- `docs/architecture/features.md` - Puzzles, Game review, Daily games
- `docs/architecture/navigation-and-accounts.md` - navigators, routes,
  accounts and safety
- `docs/architecture/theme-and-support.md` - `src/theme/`, `constants/`,
  `utils/`, `testUtils/`, the board color themes
- `docs/development.md` - the e2e suite, the pre-commit hook, CI, EAS store
  builds
- `docs/testing.md` - how each layer is tested, in detail

## Testing

Two deliberately separate layers - don't let one re-do the other's job:

|                    | Unit/component (Jest)                                                       | End-to-end (Maestro)                                                                  |
| ------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Run with           | `npm test`                                                                  | `npm run test:e2e:ios` / `test:e2e:android`                                           |
| Covers             | Chess rules, game state machine, gesture -> callback translation, rendering | Real native gestures driving the actual running app, against a real, seeded cchess-be |
| Platforms          | Both: every test runs as iOS and as Android (`jest.config.js`' projects)    | Both: every flow runs on the iOS Simulator and the Android emulator                   |
| Needs a simulator? | No                                                                          | Yes, or the emulator - and Docker, or Postgres for `--backend native`                 |

Chess rules are tested directly against `ChessEngine`; the board's
gestures by firing Gesture Handler's gestures from Jest; "does this work on
a real device" belongs in a Maestro flow under `.maestro/`, not a Jest
test. Details: `docs/testing.md`.

## Conventions

- Business/chess logic never lives in a component or screen - it belongs in
  `src/domain/` (rules) or `src/hooks/` (state machines, both the local
  `useChessGame.ts` and the online-play hooks). Raw server communication
  belongs in `src/network/`, not inlined into a hook.
- The board library (`src/lib/chessboard/`) stays a package: it knows no
  chess rules and imports nothing from the app - what it needs comes in as
  props - and the app reaches it only through `src/components/Board/`, by
  its `index.ts`. ESLint refuses anything else (tests and `testUtils` may
  reach in). A board feature the app needs is a new prop there, mapped from
  the app in the adapter.
- Animated-value and shared-value bookkeeping is kept in its own hooks
  (the library's `usePieceTracker`/`usePieceGesture`/`useDragGuide`/
  `useValidMoveIndicators`), separate from game-state logic. Shared values
  are read and written with `.get()`/`.set()`, not `.value`, which the
  React-Compiler-readiness lint (`react-hooks/immutability`) refuses on a
  hook's arguments.
- Styles come from `src/theme/`: no raw colors anywhere else (ESLint's
  `no-restricted-syntax` refuses hex and `rgb()` literals outside it,
  tests aside), and spacing, corners, type and shadows from its scales
  rather than numbers of their own - a layout's own measurements (a
  board's size, an avatar's) aside. A new color is a new role in
  `ThemeColors`, given a value in both themes. Every text style sets a
  color, since React Native's default black disappears in dark mode.
- Apostrophes are plain ASCII `'`, never the curly right quote (U+2019), which
  editors flag as confusable with a backtick: a string holding one is
  double-quoted (`"it's"`), and JSX text writes `&apos;` - which
  `react/no-unescaped-entities` asks for in place of a bare `'`.
- `eslint-plugin-react-hooks`'s React-Compiler-readiness rules
  (`react-hooks/refs`, `react-hooks/set-state-in-effect`) are kept at their
  default `error` severity project-wide - this project doesn't have
  `babel-plugin-react-compiler` installed, so they're purely predictive.
  Where an existing pattern is intentionally safe under React's current,
  non-compiled runtime (a lazy-inited `useRef(...).current`, an
  always-latest ref written via `useLayoutEffect` instead of inline during
  render), silence it with a short, scoped `eslint-disable` /
  `eslint-disable-next-line` comment explaining why - not a blanket `warn`
  override, and not a rewrite of working code. Revisit only if the React
  Compiler is ever actually enabled.
