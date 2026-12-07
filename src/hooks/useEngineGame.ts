import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Color, PieceSymbol, Square } from 'chess.js';

import { useEngine } from '../context/EngineContext';
import {
  boardResult,
  randomLegalMove,
  clockAfterMove,
  engineLevel,
  EngineGameResult,
  SavedEngineGame,
  takebackPlies,
} from '../domain/engineGame';
import { otherColor } from '../domain/players';
import { clearEngineGame, saveEngineGame } from '../network/engineGameStorage';
import { useChessGame } from './useChessGame';
import { useGameClock } from './useGameClock';
import { useMoveSounds } from './useGameSounds';

// Even the quickest level waits this long before it moves, so its reply
// doesn't land the instant the player lets go of their piece.
export const MIN_REPLY_MS = 600;
// A hint is the full-strength engine's move, after a short think.
const HINT_LIMIT = { depth: 18, movetimeMs: 1000 };

export type Hint = { from: Square; to: Square };
// A hint holds for the position it was found in, and no other.
type FoundHint = Hint & { fen: string };

function splitUci(uci: string) {
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: uci[4] as PieceSymbol | undefined,
  };
}

// A game against Stockfish on the device (see domain/engineGame): the
// player's moves from the board, the engine's at its level, the clock when
// there is one, takebacks and hints as the game allows them - and the game
// kept on the device after every change, to carry on with later.
export function useEngineGame(saved: SavedEngineGame) {
  const { settings } = saved;
  const level = engineLevel(settings.level);
  const playerColor = settings.color;
  const engineColor = otherColor(playerColor);
  const { status: engineStatus, retry: retryEngine } = useEngine();
  const engine =
    engineStatus.kind === 'ready' ? engineStatus.engines.main : null;

  // A resignation; the board's endings and a fallen flag are worked out
  // from the game as it stands.
  const [resignation, setResignation] = useState<EngineGameResult | null>(
    saved.result,
  );
  const [clocks, setClocks] = useState(saved.clocks);
  const clockMs = clocks?.at(-1) ?? null;
  const [foundHint, setFoundHint] = useState<FoundHint | null>(null);
  // The clock counts from when this turn began - here, or when the game was
  // opened again: time away from it isn't charged.
  const turnStartedAt = useRef(0);
  useEffect(() => {
    turnStartedAt.current = Date.now();
  }, []);

  const onMoveApplied = useCallback(
    (_move: unknown, fen: string) => {
      const mover = otherColor(fen.split(' ')[1] as Color);
      const now = Date.now();
      const timeControl = settings.clock;
      if (timeControl) {
        const elapsed = now - turnStartedAt.current;
        setClocks((readings) =>
          readings
            ? [
                ...readings,
                clockAfterMove(readings.at(-1), mover, elapsed, timeControl),
              ]
            : readings,
        );
      }
      turnStartedAt.current = now;
    },
    [settings.clock],
  );
  const game = useChessGame(undefined, {
    initialMoves: saved.moves,
    onMoveApplied,
  });
  useMoveSounds(game.lastMove);

  // Mate, stalemate and the draws by rule, or a resignation - the clock
  // runs until one of them, or until it falls.
  const endedOnBoard =
    resignation ??
    (game.endReason ? boardResult(game.endReason, game.turn) : null);
  const clock = useGameClock(
    clockMs?.w ?? 0,
    clockMs?.b ?? 0,
    game.turn,
    clockMs !== null && !endedOnBoard,
  );
  const timeLeft = game.turn === 'w' ? clock.whiteMs : clock.blackMs;
  const result: EngineGameResult | null =
    endedOnBoard ??
    (clockMs && timeLeft <= 0
      ? { winner: otherColor(game.turn), reason: 'timeout' }
      : null);

  const isOver = result !== null;
  const enginesTurn = !isOver && game.turn === engineColor;

  // Whether the engine slips in a position is settled once: a retried
  // engine plays the same kind of move.
  const slipDecision = useRef<{ fen: string; slip: string | null } | null>(
    null,
  );

  // The engine's reply, on its turn.
  const { attemptMove } = game;
  useEffect(() => {
    if (!enginesTurn || !engine) return;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (slipDecision.current?.fen !== game.fen) {
      slipDecision.current = {
        fen: game.fen,
        slip:
          Math.random() < level.randomMoveChance
            ? randomLegalMove(game.fen)
            : null,
      };
    }
    const { slip } = slipDecision.current;
    if (slip) {
      const { from, to, promotion } = splitUci(slip);
      timer = setTimeout(() => attemptMove(from, to, promotion), MIN_REPLY_MS);
      return () => clearTimeout(timer);
    }
    const stop = engine.analyse(
      {
        fen: game.fen,
        multiPv: 1,
        limit: { depth: level.depth, movetimeMs: level.movetimeMs },
        skillLevel: level.skillLevel,
      },
      (update) => {
        if (!update.done || !update.bestMove) return;
        const { from, to, promotion } = splitUci(update.bestMove);
        const wait = Math.max(0, MIN_REPLY_MS - (Date.now() - startedAt));
        timer = setTimeout(() => attemptMove(from, to, promotion), wait);
      },
    );
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [enginesTurn, engine, game.fen, level, attemptMove]);

  // Kept after every change; a finished game is gone - there's no history.
  const { uciMoves } = game;
  useEffect(() => {
    if (isOver) {
      clearEngineGame();
    } else {
      saveEngineGame({ settings, moves: uciMoves, clocks, result: null });
    }
  }, [settings, uciMoves, clocks, isOver]);

  const canTakeBack =
    settings.takebacks &&
    !isOver &&
    takebackPlies(uciMoves.length, playerColor, game.turn) > 0;
  const { takeBack: takeBackMoves } = game;
  // The clock goes back with the moves, to how it stood before them.
  const takeBack = useCallback(() => {
    if (!canTakeBack) return;
    const plies = takebackPlies(uciMoves.length, playerColor, game.turn);
    takeBackMoves(plies);
    setClocks((readings) => readings?.slice(0, -plies) ?? readings);
    turnStartedAt.current = Date.now();
  }, [canTakeBack, takeBackMoves, uciMoves.length, playerColor, game.turn]);

  const canHint =
    settings.hints && !isOver && game.turn === playerColor && engine !== null;
  const stopHintSearch = useRef<(() => void) | null>(null);
  useEffect(() => () => stopHintSearch.current?.(), []);
  const showHint = useCallback(() => {
    if (!canHint || !engine) return;
    const fen = game.fen;
    stopHintSearch.current?.();
    stopHintSearch.current = engine.analyse(
      { fen, multiPv: 1, limit: HINT_LIMIT },
      (update) => {
        if (update.done && update.bestMove && update.fen === fen) {
          const { from, to } = splitUci(update.bestMove);
          setFoundHint({ fen, from, to });
        }
      },
    );
  }, [canHint, engine, game.fen]);
  const hint: Hint | null =
    foundHint && !isOver && foundHint.fen === game.fen
      ? { from: foundHint.from, to: foundHint.to }
      : null;

  const resign = useCallback(() => {
    if (!isOver) setResignation({ winner: engineColor, reason: 'resignation' });
  }, [isOver, engineColor]);

  // The board: the player's pieces, on their turn, while the game goes on.
  const board = useMemo(
    () => ({
      ...game,
      movableColor: !isOver && game.turn === playerColor ? playerColor : null,
    }),
    [game, isOver, playerColor],
  );

  return {
    board,
    settings,
    level,
    result,
    // Each side's time as it ticks; null for an untimed game.
    clock: clockMs ? clock : null,
    isThinking: enginesTurn,
    engineStatus,
    retryEngine,
    hint,
    canHint,
    showHint,
    canTakeBack,
    takeBack,
    resign,
  };
}

export type UseEngineGameResult = ReturnType<typeof useEngineGame>;
