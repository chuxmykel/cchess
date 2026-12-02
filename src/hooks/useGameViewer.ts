import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuthSession } from '../context/AuthSessionContext';
import { getGame } from '../network/restClient';
import { GameMovePushPayload, GameSnapshot } from '../network/socketEvents';

/** Each side's clock as it stood after `ply` half-moves. */
export function clocksAtPly(
  snapshot: GameSnapshot,
  ply: number,
): { whiteMs: number; blackMs: number } {
  if (ply >= snapshot.moves.length) {
    return {
      whiteMs: snapshot.whiteTimeRemainingMs,
      blackMs: snapshot.blackTimeRemainingMs,
    };
  }
  const startingMs = snapshot.initialSeconds * 1000;
  const clocks = { whiteMs: startingMs, blackMs: startingMs };
  for (const move of snapshot.moves.slice(0, ply)) {
    if (move.color === 'w') clocks.whiteMs = move.clockAfterMs;
    else clocks.blackMs = move.clockAfterMs;
  }
  return clocks;
}

export type GameViewerState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; snapshot: GameSnapshot };

function withMove(
  snapshot: GameSnapshot,
  push: GameMovePushPayload,
): GameSnapshot {
  if (snapshot.moves.some((move) => move.ply === push.move.ply)) {
    return snapshot;
  }
  return {
    ...snapshot,
    moves: [...snapshot.moves, push.move],
    fen: push.fen,
    turn: push.turn,
    whiteTimeRemainingMs: push.whiteTimeRemainingMs,
    blackTimeRemainingMs: push.blackTimeRemainingMs,
    firstMoveDeadline: push.firstMoveDeadline,
  };
}

/** Whether `next` is the game as it was before `shown`. */
function isOlder(next: GameSnapshot, shown: GameSnapshot): boolean {
  if (next.status !== 'active') return false;
  return shown.status !== 'active' || next.moves.length < shown.moves.length;
}

// One game to look through: fetched once, and for a game still being
// played, watched so its moves and result arrive as they happen.
export function useGameViewer(gameId: string): {
  state: GameViewerState;
  reload: () => void;
} {
  const session = useAuthSession();
  const { authorized } = session;
  const socket = session.isReady ? session.socket : null;
  const [state, setState] = useState<GameViewerState>({ status: 'loading' });
  const latestRequest = useRef(0);
  // What's shown, up to date even between renders.
  const shown = useRef<GameSnapshot | null>(null);

  const show = useCallback((snapshot: GameSnapshot) => {
    shown.current = snapshot;
    setState({ status: 'ready', snapshot });
  }, []);

  // A state can come after a move that it's without.
  const showUnlessOlder = useCallback(
    (snapshot: GameSnapshot) => {
      if (
        shown.current?.id === snapshot.id &&
        isOlder(snapshot, shown.current)
      ) {
        return;
      }
      show(snapshot);
    },
    [show],
  );

  const reload = useCallback(() => {
    latestRequest.current += 1;
    const requestId = latestRequest.current;
    authorized((token) => getGame(gameId, token))
      .then((snapshot) => {
        if (requestId === latestRequest.current) {
          showUnlessOlder(snapshot);
        }
      })
      .catch(() => {
        if (requestId === latestRequest.current) {
          // A game already shown stays, but not the one before it.
          setState((previous) =>
            previous.status === 'ready' && previous.snapshot.id === gameId
              ? previous
              : { status: 'error' },
          );
        }
      });
  }, [authorized, gameId, showUnlessOlder]);

  useEffect(() => {
    reload();
  }, [reload]);

  const isActive =
    state.status === 'ready' && state.snapshot.status === 'active';

  useEffect(() => {
    if (!socket || !isActive) {
      return;
    }
    function watch() {
      socket.emit('game:watch', { gameId });
    }
    function replaceSnapshot(snapshot: GameSnapshot) {
      if (snapshot.id === gameId) {
        showUnlessOlder(snapshot);
      }
    }
    function handleMove(push: GameMovePushPayload) {
      const current = shown.current;
      if (push.gameId !== gameId || current?.id !== gameId) {
        return;
      }
      // A move before it was missed: watching again brings the game's state.
      if (push.move.ply > current.moves.length + 1) {
        watch();
        return;
      }
      show(withMove(current, push));
    }

    socket.on('game:state', replaceSnapshot);
    socket.on('game:move', handleMove);
    socket.on('game:over', replaceSnapshot);
    socket.on('connect', watch);
    watch();
    return () => {
      socket.off('game:state', replaceSnapshot);
      socket.off('game:move', handleMove);
      socket.off('game:over', replaceSnapshot);
      socket.off('connect', watch);
      socket.emit('game:unwatch', { gameId });
    };
  }, [socket, gameId, isActive, show, showUnlessOlder]);

  return { state, reload };
}
