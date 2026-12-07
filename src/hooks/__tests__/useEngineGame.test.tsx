import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';

import { EngineContext } from '../../context/EngineContext';
import { SavedEngineGame } from '../../domain/engineGame';
import { loadEngineGame } from '../../network/engineGameStorage';
import { makeFakeEngine } from '../../testUtils/fakeEngine';
import { MIN_REPLY_MS, useEngineGame } from '../useEngineGame';

function newGame(overrides: Partial<SavedEngineGame> = {}): SavedEngineGame {
  return {
    settings: {
      level: 4,
      color: 'w',
      clock: null,
      takebacks: true,
      hints: true,
    },
    moves: [],
    clocks: null,
    result: null,
    ...overrides,
  };
}

function engineContext(engine: ReturnType<typeof makeFakeEngine>) {
  return {
    status: {
      kind: 'ready' as const,
      engines: { main: engine, threat: makeFakeEngine() },
    },
    acquire: () => () => {},
    retry: jest.fn(),
  };
}

async function renderGame(saved: SavedEngineGame) {
  const engine = makeFakeEngine();
  let context = engineContext(engine);
  const hook = await renderHook(() => useEngineGame(saved), {
    wrapper: ({ children }) => (
      <EngineContext.Provider value={context}>
        {children}
      </EngineContext.Provider>
    ),
  });
  // The engine started again, as a retry does.
  async function restartEngine() {
    const restarted = makeFakeEngine();
    context = engineContext(restarted);
    await hook.rerender(undefined);
    return restarted;
  }
  return { ...hook, engine, restartEngine };
}

const FIFTEEN_TEN = { initialSeconds: 900, incrementSeconds: 10 };

function timedGame(clocks: SavedEngineGame['clocks'], moves: string[] = []) {
  const saved = newGame({ moves, clocks });
  saved.settings = { ...saved.settings, clock: FIFTEEN_TEN };
  return saved;
}

// The engine's search ends with this move, and the pause before it passes.
async function engineReplies(
  engine: ReturnType<typeof makeFakeEngine>,
  bestMove: string,
) {
  await act(() => engine.report({ done: true, bestMove }));
  await act(() => jest.advanceTimersByTime(MIN_REPLY_MS));
}

describe('useEngineGame', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await AsyncStorage.clear();
  });
  afterEach(() => jest.useRealTimers());

  it("lets the player move, then plays the engine's reply at its level", async () => {
    const { result, engine } = await renderGame(newGame());

    expect(result.current.board.movableColor).toBe('w');
    await act(() => {
      result.current.board.attemptMove('e2', 'e4');
    });

    expect(result.current.isThinking).toBe(true);
    expect(result.current.board.movableColor).toBeNull();
    expect(engine.requests.at(-1)).toMatchObject({
      skillLevel: 8,
      limit: { depth: 3, movetimeMs: 1000 },
    });

    await engineReplies(engine, 'e7e5');
    expect(result.current.board.uciMoves).toEqual(['e2e4', 'e7e5']);
    expect(result.current.board.movableColor).toBe('w');
  });

  it('waits a moment before even the quickest reply', async () => {
    const { result, engine } = await renderGame(newGame());
    await act(() => {
      result.current.board.attemptMove('e2', 'e4');
    });

    await act(() => engine.report({ done: true, bestMove: 'e7e5' }));
    await act(() => jest.advanceTimersByTime(MIN_REPLY_MS - 100));
    expect(result.current.board.uciMoves).toEqual(['e2e4']);
  });

  it("opens with the engine's move when the player has black", async () => {
    const saved = newGame();
    saved.settings = { ...saved.settings, color: 'b' };
    const { result, engine } = await renderGame(saved);

    expect(result.current.isThinking).toBe(true);
    await engineReplies(engine, 'd2d4');
    expect(result.current.board.movableColor).toBe('b');
  });

  it('carries on a saved game from its moves', async () => {
    const { result } = await renderGame(newGame({ moves: ['e2e4', 'e7e5'] }));

    expect(result.current.board.uciMoves).toEqual(['e2e4', 'e7e5']);
    expect(result.current.board.movableColor).toBe('w');
  });

  it('counts a repetition from before the game was carried on', async () => {
    const saved = newGame({
      moves: ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1'],
    });
    saved.settings = { ...saved.settings, color: 'b' };
    const { result } = await renderGame(saved);

    await act(() => {
      result.current.board.attemptMove('f6', 'g8');
    });
    expect(result.current.result).toEqual({
      winner: null,
      reason: 'threefold-repetition',
    });
  });

  it('keeps the game after every move', async () => {
    const { result, engine } = await renderGame(newGame());
    await act(() => {
      result.current.board.attemptMove('e2', 'e4');
    });
    await engineReplies(engine, 'c7c5');

    expect((await loadEngineGame())?.moves).toEqual(['e2e4', 'c7c5']);
  });

  describe('takebacks', () => {
    it('takes back the reply and the move before it', async () => {
      const { result, engine } = await renderGame(newGame());
      await act(() => {
        result.current.board.attemptMove('e2', 'e4');
      });
      await engineReplies(engine, 'e7e5');

      expect(result.current.canTakeBack).toBe(true);
      await act(() => result.current.takeBack());
      expect(result.current.board.uciMoves).toEqual([]);
    });

    it('takes back the move alone while the engine thinks, and drops its reply', async () => {
      const { result, engine } = await renderGame(newGame());
      await act(() => {
        result.current.board.attemptMove('e2', 'e4');
      });
      expect(result.current.isThinking).toBe(true);

      await act(() => result.current.takeBack());
      expect(result.current.board.uciMoves).toEqual([]);
      expect(engine.stopped).toBeGreaterThan(0);

      await engineReplies(engine, 'e7e5');
      expect(result.current.board.uciMoves).toEqual([]);
    });

    it('puts the clock back as it stood before the moves taken back', async () => {
      const start = { w: 900_000, b: 900_000 };
      const { result, engine } = await renderGame(timedGame([start]));
      await act(() => jest.advanceTimersByTime(3_000));
      await act(() => {
        result.current.board.attemptMove('e2', 'e4');
      });
      await engineReplies(engine, 'e7e5');
      // Each side's time spent, and its increment.
      expect(result.current.clock).toEqual({
        whiteMs: 907_000,
        blackMs: 909_400,
      });

      await act(() => result.current.takeBack());
      expect(result.current.clock).toEqual({
        whiteMs: 900_000,
        blackMs: 900_000,
      });
      expect((await loadEngineGame())?.clocks).toEqual([start]);
    });

    it('allows none when the game was set up without them', async () => {
      const saved = newGame({ moves: ['e2e4', 'e7e5'] });
      saved.settings = { ...saved.settings, takebacks: false };
      const { result } = await renderGame(saved);

      expect(result.current.canTakeBack).toBe(false);
      await act(() => result.current.takeBack());
      expect(result.current.board.uciMoves).toEqual(['e2e4', 'e7e5']);
    });
  });

  describe('hints', () => {
    it("shows the full-strength engine's move", async () => {
      const { result, engine } = await renderGame(newGame());

      await act(() => result.current.showHint());
      expect(engine.requests.at(-1)?.skillLevel).toBeUndefined();
      await act(() => engine.report({ done: true, bestMove: 'g1f3' }));

      expect(result.current.hint).toEqual({ from: 'g1', to: 'f3' });
    });

    it('drops the hint once the position or the game moves on', async () => {
      const { result, engine } = await renderGame(newGame());
      await act(() => result.current.showHint());
      await act(() => engine.report({ done: true, bestMove: 'g1f3' }));

      await act(() => {
        result.current.board.attemptMove('e2', 'e4');
      });
      expect(result.current.hint).toBeNull();

      await engineReplies(engine, 'e7e5');
      await act(() => result.current.showHint());
      await act(() => engine.report({ done: true, bestMove: 'g1f3' }));
      expect(result.current.hint).not.toBeNull();
      await act(() => result.current.resign());
      expect(result.current.hint).toBeNull();
    });

    it('stops looking for one when the game is left', async () => {
      const { result, engine, unmount } = await renderGame(newGame());
      await act(() => result.current.showHint());

      await unmount();
      expect(engine.stopped).toBe(1);
    });

    it('offers none when the game was set up without them', async () => {
      const saved = newGame();
      saved.settings = { ...saved.settings, hints: false };
      const { result } = await renderGame(saved);

      expect(result.current.canHint).toBe(false);
    });
  });

  describe('the clock', () => {
    it('carries on a timed game from its last reading, time away not charged', async () => {
      const readings = [
        { w: 60_000, b: 60_000 },
        { w: 55_000, b: 60_000 },
        { w: 55_000, b: 52_000 },
      ];
      const { result } = await renderGame(
        timedGame(readings, ['e2e4', 'e7e5']),
      );
      expect(result.current.clock).toEqual({
        whiteMs: 55_000,
        blackMs: 52_000,
      });

      await act(() => jest.advanceTimersByTime(2_000));
      await act(() => {
        result.current.board.attemptMove('g1', 'f3');
      });
      expect((await loadEngineGame())?.clocks).toEqual([
        ...readings,
        { w: 63_000, b: 52_000 },
      ]);
    });
  });

  describe('the end', () => {
    it('ends in checkmate, and forgets the game', async () => {
      const saved = newGame({ moves: ['f2f3', 'e7e5'] });
      saved.settings = { ...saved.settings, color: 'b' };
      const { result, engine } = await renderGame(saved);
      await engineReplies(engine, 'g2g4');

      await act(() => {
        result.current.board.attemptMove('d8', 'h4');
      });

      expect(result.current.result).toEqual({
        winner: 'b',
        reason: 'checkmate',
      });
      expect(await loadEngineGame()).toBeNull();
    });

    it('ends when the player resigns', async () => {
      const { result } = await renderGame(newGame());

      await act(() => result.current.resign());
      expect(result.current.result).toEqual({
        winner: 'b',
        reason: 'resignation',
      });
      expect(result.current.board.movableColor).toBeNull();
    });

    it('ends when the player runs out of time', async () => {
      const { result } = await renderGame(timedGame([{ w: 1_000, b: 60_000 }]));

      await act(() => jest.advanceTimersByTime(1_200));
      expect(result.current.result).toEqual({ winner: 'b', reason: 'timeout' });
    });
  });

  it('now and then plays a random move at the weakest level', async () => {
    const random = jest.spyOn(Math, 'random').mockReturnValue(0);
    const saved = newGame();
    saved.settings = { ...saved.settings, level: 1 };
    const { result, engine } = await renderGame(saved);
    await act(() => {
      result.current.board.attemptMove('e2', 'e4');
    });
    await act(() => jest.advanceTimersByTime(MIN_REPLY_MS));

    expect(engine.analyse).not.toHaveBeenCalled();
    expect(result.current.board.uciMoves).toHaveLength(2);
    random.mockRestore();
  });

  it('keeps to its choice of a random move or not when the engine restarts', async () => {
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.99);
    const saved = newGame();
    saved.settings = { ...saved.settings, level: 1 };
    const { result, engine, restartEngine } = await renderGame(saved);
    await act(() => {
      result.current.board.attemptMove('e2', 'e4');
    });
    expect(engine.analyse).toHaveBeenCalled();

    random.mockReturnValue(0);
    const restarted = await restartEngine();
    expect(restarted.analyse).toHaveBeenCalled();
    random.mockRestore();
  });
});
