import {
  boardResult,
  DEFAULT_ENGINE_GAME_SETUP,
  newEngineGame,
  randomLegalMove,
  rematchOf,
  resultOutcome,
  clockAfterMove,
  ENGINE_LEVELS,
  engineLevel,
  startingClock,
  takebackPlies,
} from '../engineGame';

describe('engineGame', () => {
  describe('levels', () => {
    it('has eight, each searching deeper and stronger than the last', () => {
      expect(ENGINE_LEVELS.map((level) => level.level)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8,
      ]);
      for (let i = 1; i < ENGINE_LEVELS.length; i++) {
        const [weaker, stronger] = [ENGINE_LEVELS[i - 1], ENGINE_LEVELS[i]];
        expect(stronger.skillLevel).toBeGreaterThan(weaker.skillLevel);
        expect(stronger.depth).toBeGreaterThanOrEqual(weaker.depth);
        expect(stronger.randomMoveChance).toBeLessThanOrEqual(
          weaker.randomMoveChance,
        );
        expect(stronger.elo).toBeGreaterThanOrEqual(weaker.elo);
      }
    });

    it('falls back to the default level for one it does not have', () => {
      expect(engineLevel(5).level).toBe(5);
      expect(engineLevel(42).level).toBe(3);
    });
  });

  describe('a result on the board', () => {
    it('gives checkmate to the side that gave it', () => {
      expect(boardResult('checkmate', 'b')).toEqual({
        winner: 'w',
        reason: 'checkmate',
      });
    });

    it('makes every other ending a draw', () => {
      expect(boardResult('stalemate', 'w').winner).toBeNull();
      expect(boardResult('threefold-repetition', 'b').winner).toBeNull();
    });
  });

  describe('the clock', () => {
    const blitz = { initialSeconds: 180, incrementSeconds: 2 };

    it('starts both sides with the same time', () => {
      expect(startingClock(blitz)).toEqual({ w: 180_000, b: 180_000 });
    });

    it('takes the time a move took, then adds the increment', () => {
      expect(
        clockAfterMove({ w: 180_000, b: 180_000 }, 'w', 5_000, blitz),
      ).toEqual({
        w: 177_000,
        b: 180_000,
      });
    });

    it('never goes below nothing before the increment', () => {
      expect(clockAfterMove({ w: 1_000, b: 9_000 }, 'w', 5_000, blitz).w).toBe(
        2_000,
      );
    });
  });

  describe('taking back', () => {
    it("takes back the reply and the move before it on the player's turn", () => {
      expect(takebackPlies(4, 'w', 'w')).toBe(2);
    });

    it("takes back the player's move alone while the engine thinks", () => {
      expect(takebackPlies(3, 'w', 'b')).toBe(1);
    });

    it('takes nothing back before the player has moved', () => {
      expect(takebackPlies(0, 'w', 'w')).toBe(0);
      expect(takebackPlies(1, 'b', 'b')).toBe(0);
    });

    it("counts black's moves after white's", () => {
      expect(takebackPlies(3, 'b', 'b')).toBe(2);
      expect(takebackPlies(2, 'b', 'w')).toBe(1);
    });
  });

  describe('a new game from its setup', () => {
    it("plays the color chosen, from the start, with the setup's rules", () => {
      const game = newEngineGame({
        ...DEFAULT_ENGINE_GAME_SETUP,
        level: 6,
        colorChoice: 'black',
        hints: false,
      });

      expect(game).toEqual({
        settings: {
          level: 6,
          color: 'b',
          clock: null,
          takebacks: true,
          hints: false,
        },
        moves: [],
        clocks: null,
        result: null,
      });
    });

    it('leaves a random color to chance', () => {
      const setup = {
        ...DEFAULT_ENGINE_GAME_SETUP,
        colorChoice: 'random' as const,
      };
      expect(newEngineGame(setup, () => 0.2).settings.color).toBe('w');
      expect(newEngineGame(setup, () => 0.7).settings.color).toBe('b');
    });

    it('starts a timed game with both clocks full', () => {
      const game = newEngineGame({
        ...DEFAULT_ENGINE_GAME_SETUP,
        clock: { initialSeconds: 300, incrementSeconds: 0 },
      });
      expect(game.clocks).toEqual([{ w: 300_000, b: 300_000 }]);
    });
  });

  describe('a rematch', () => {
    it('swaps the colors and starts again with the same settings', () => {
      const clock = { initialSeconds: 300, incrementSeconds: 3 };
      const game = newEngineGame({
        ...DEFAULT_ENGINE_GAME_SETUP,
        level: 7,
        colorChoice: 'white',
        clock,
      });
      game.moves = ['e2e4'];
      game.clocks = [startingClock(clock), { w: 290_000, b: 300_000 }];

      expect(rematchOf(game)).toEqual({
        settings: { ...game.settings, color: 'b' },
        moves: [],
        clocks: [startingClock(clock)],
        result: null,
      });
    });
  });

  describe("a result in the board's terms", () => {
    it('names the winning side, or a draw', () => {
      expect(resultOutcome(null)).toBeNull();
      expect(resultOutcome({ winner: 'w', reason: 'checkmate' })).toBe('white');
      expect(resultOutcome({ winner: 'b', reason: 'timeout' })).toBe('black');
      expect(resultOutcome({ winner: null, reason: 'stalemate' })).toBe('draw');
    });
  });

  describe('a random legal move', () => {
    it('picks among the legal moves', () => {
      const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      expect(randomLegalMove(start, () => 0)).toBe('a2a3');
      expect(randomLegalMove(start, () => 0.999)).toBe('g1h3');
    });

    it('writes a promotion piece into its move', () => {
      expect(randomLegalMove('8/P6k/8/8/8/8/8/K7 w - - 0 1', () => 0)).toMatch(
        /^(a7a8[qrbn]|a1[ab][12])$/,
      );
    });

    it('has none when the game is over', () => {
      expect(randomLegalMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toBeNull();
    });
  });
});
