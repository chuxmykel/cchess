import { Chess, Color } from 'chess.js';

import { otherColor } from './players';
import { BoardEndReason } from './types';

// A game against Stockfish on the device: its levels, settings, result and
// clock - no server, no rating.

export type EngineLevel = {
  level: number;
  // Stockfish's Skill Level, 0-20.
  skillLevel: number;
  // How deep it searches - what sets its strength, the same on any device.
  depth: number;
  // A limit only a slow device reaches before the depth.
  movetimeMs: number;
  // How often it plays a random legal move instead, 0-1: weaker than
  // Stockfish's lowest Skill Level goes.
  randomMoveChance: number;
  // About how strong it plays, measured against Stockfish's own UCI_Elo
  // (see docs/architecture/features.md, "Play Stockfish").
  elo: number;
};

const MOVETIME_MS = 1000;

export const ENGINE_LEVELS: readonly EngineLevel[] = [
  { level: 1, skillLevel: 0, depth: 1, randomMoveChance: 0.05, elo: 1050 },
  { level: 2, skillLevel: 3, depth: 1, randomMoveChance: 0, elo: 1250 },
  { level: 3, skillLevel: 5, depth: 2, randomMoveChance: 0, elo: 1450 },
  { level: 4, skillLevel: 8, depth: 3, randomMoveChance: 0, elo: 1650 },
  { level: 5, skillLevel: 11, depth: 4, randomMoveChance: 0, elo: 1750 },
  { level: 6, skillLevel: 13, depth: 5, randomMoveChance: 0, elo: 1900 },
  { level: 7, skillLevel: 15, depth: 6, randomMoveChance: 0, elo: 2050 },
  { level: 8, skillLevel: 17, depth: 7, randomMoveChance: 0, elo: 2200 },
].map((level) => ({ ...level, movetimeMs: MOVETIME_MS }));

export const DEFAULT_ENGINE_LEVEL = 3;

export function engineLevel(level: number): EngineLevel {
  return (
    ENGINE_LEVELS.find((candidate) => candidate.level === level) ??
    ENGINE_LEVELS[DEFAULT_ENGINE_LEVEL - 1]
  );
}

export type EngineClock = { initialSeconds: number; incrementSeconds: number };

export type EngineGameSettings = {
  level: number;
  // The player's side.
  color: Color;
  // Untimed when null.
  clock: EngineClock | null;
  takebacks: boolean;
  hints: boolean;
};

// What a game is set up with before it starts: the color can be left to
// chance, and is settled as it starts.
export type EngineColorChoice = 'white' | 'black' | 'random';
export type EngineGameSetup = Omit<EngineGameSettings, 'color'> & {
  colorChoice: EngineColorChoice;
};

export const DEFAULT_ENGINE_GAME_SETUP: EngineGameSetup = {
  level: DEFAULT_ENGINE_LEVEL,
  colorChoice: 'white',
  clock: null,
  takebacks: true,
  hints: true,
};

// The clocks a game can be played on, besides none.
export const ENGINE_CLOCKS: readonly EngineClock[] = [
  { initialSeconds: 180, incrementSeconds: 2 },
  { initialSeconds: 300, incrementSeconds: 0 },
  { initialSeconds: 600, incrementSeconds: 0 },
  { initialSeconds: 900, incrementSeconds: 10 },
  { initialSeconds: 1800, incrementSeconds: 0 },
];

// A new game from its setup, the color settled - `random` gives 0 to 1.
export function newEngineGame(
  setup: EngineGameSetup,
  random: () => number = Math.random,
): SavedEngineGame {
  const { colorChoice, ...rest } = setup;
  const color: Color =
    colorChoice === 'white'
      ? 'w'
      : colorChoice === 'black'
        ? 'b'
        : random() < 0.5
          ? 'w'
          : 'b';
  return {
    settings: { ...rest, color },
    moves: [],
    clocks: setup.clock ? [startingClock(setup.clock)] : null,
    result: null,
  };
}

// The next game with the same settings, the colors swapped.
export function rematchOf(game: SavedEngineGame): SavedEngineGame {
  const { color, ...settings } = game.settings;
  return newEngineGame({
    ...settings,
    colorChoice: color === 'w' ? 'black' : 'white',
  });
}

export type EngineGameEndReason = BoardEndReason | 'resignation' | 'timeout';

export type EngineGameResult = {
  // Null for a draw.
  winner: Color | null;
  reason: EngineGameEndReason;
};

// A game kept on the device, to carry on after leaving it.
export type SavedEngineGame = {
  settings: EngineGameSettings;
  // From the starting position, in UCI.
  moves: string[];
  // Each side's time left, for a timed game: as it started, then after each
  // move - one more than there are moves, so a takeback can restore it.
  clocks: Record<Color, number>[] | null;
  result: EngineGameResult | null;
};

// A game the board ended: checkmate goes to the side that gave it - not
// `turn`, the side to move, which is mated - and the rest are draws.
export function boardResult(
  reason: BoardEndReason,
  turn: Color,
): EngineGameResult {
  return {
    winner: reason === 'checkmate' ? otherColor(turn) : null,
    reason,
  };
}

// The result in the terms the board and the game-over card use.
export function resultOutcome(
  result: EngineGameResult | null,
): 'white' | 'black' | 'draw' | null {
  if (!result) return null;
  if (result.winner === null) return 'draw';
  return result.winner === 'w' ? 'white' : 'black';
}

export function startingClock(clock: EngineClock): Record<Color, number> {
  const ms = clock.initialSeconds * 1000;
  return { w: ms, b: ms };
}

// The clock once `mover` has moved, having taken `elapsedMs` over it.
export function clockAfterMove(
  clockMs: Record<Color, number>,
  mover: Color,
  elapsedMs: number,
  clock: EngineClock,
): Record<Color, number> {
  const left = Math.max(0, clockMs[mover] - elapsedMs);
  return { ...clockMs, [mover]: left + clock.incrementSeconds * 1000 };
}

// How many moves a takeback removes: back to the player's turn before their
// last move - theirs and the engine's reply, or theirs alone while the
// engine is still thinking. None when the player hasn't moved.
export function takebackPlies(
  movesPlayed: number,
  playerColor: Color,
  turn: Color,
): number {
  const playersMoves =
    playerColor === 'w'
      ? Math.ceil(movesPlayed / 2)
      : Math.floor(movesPlayed / 2);
  if (playersMoves === 0) return 0;
  return turn === playerColor ? 2 : 1;
}

// One of the position's legal moves, in UCI, picked by `random` (0 to 1) -
// a weak level's slip. Null when there's none.
export function randomLegalMove(
  fen: string,
  random: () => number = Math.random,
): string | null {
  const moves = new Chess(fen).moves({ verbose: true });
  if (moves.length === 0) return null;
  const move = moves[Math.floor(random() * moves.length)];
  return move.from + move.to + (move.promotion ?? '');
}
