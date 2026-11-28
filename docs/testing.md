# Testing, in detail

Part of the project's guide for Claude Code, moved out of `CLAUDE.md`, which points here.

- Chess rules (legality, check/checkmate, castling, en passant, promotion)
  are unit-tested directly against `ChessEngine`, no rendering involved -
  see `src/domain/__tests__/`. `src/network/`'s pure infra (REST client,
  socket client, token storage) is tested the same no-rendering way, in
  `src/network/__tests__/`.
- The gesture layer (tap/drag -> the right move being attempted) is tested
  by firing Gesture Handler's gestures from Jest - `jest.config.js` loads
  its `jestSetup` - see `src/lib/chessboard/` for the board on its own,
  props in and callbacks out, `src/components/Board/GameBoard.spec.tsx`
  for it playing a real `useChessGame`, and `testUtils/pieceGestures.ts`. Those tests use fake timers: the gestures'
  worklets reach JS through `scheduleOnRN`, and pieces move by timed
  animations.
- Platform differences are tested in Jest by `Platform.OS`: the same test
  runs as both, each expecting what its platform does (`testUtils/
keyboard.ts` sends each platform's keyboard events; `isSwitchOn` reads
  either platform's `Switch`, which RNTL's `toBeChecked` reads only on
  iOS).
- "Does this actually work on a real device" questions belong in a Maestro
  flow under `.maestro/`, not a Jest test. Every flow reaching the server
  plays against the e2e backend's seeded accounts (`e2e_main`,
  `e2e_friend`) and scripted opponents it starts itself; flows check a move
  in the move list (`move-<ply>`), not by a piece's testID, which Android
  reports where the piece is laid out (a8), not where it's drawn.
