import AsyncStorage from '@react-native-async-storage/async-storage';
import { Color } from 'chess.js';

import {
  DEFAULT_ENGINE_GAME_SETUP,
  EngineGameSetup,
  SavedEngineGame,
} from '../domain/engineGame';

const GAME_KEY = 'cchess.engineGame';
const SETUP_KEY = 'cchess.engineGameSetup';

async function read<T>(key: string): Promise<T | null> {
  try {
    const saved = await AsyncStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null;
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isClock = (value: unknown): value is Record<Color, number> =>
  isObject(value) && typeof value.w === 'number' && typeof value.b === 'number';

// Enough of a game to carry on with: its settings, its moves, and a clock
// reading for each move when it's timed.
function isSavedEngineGame(value: unknown): value is SavedEngineGame {
  if (!isObject(value) || !isObject(value.settings)) return false;
  const { settings, moves, clocks } = value;
  if (
    typeof settings.level !== 'number' ||
    (settings.color !== 'w' && settings.color !== 'b') ||
    !Array.isArray(moves) ||
    !moves.every((move) => typeof move === 'string')
  ) {
    return false;
  }
  if (settings.clock === null) return clocks === null;
  return (
    isObject(settings.clock) &&
    Array.isArray(clocks) &&
    clocks.length === moves.length + 1 &&
    clocks.every(isClock)
  );
}

// The game against Stockfish being played, to carry on with - null when
// there's none, or it can't be read. One that can't is cleared.
export async function loadEngineGame(): Promise<SavedEngineGame | null> {
  const saved = await read<unknown>(GAME_KEY);
  if (isSavedEngineGame(saved)) return saved;
  if (saved !== null) await clearEngineGame();
  return null;
}

export async function saveEngineGame(game: SavedEngineGame): Promise<void> {
  await AsyncStorage.setItem(GAME_KEY, JSON.stringify(game));
}

export async function clearEngineGame(): Promise<void> {
  await AsyncStorage.removeItem(GAME_KEY);
}

// What the last game against Stockfish was set up with, for the next.
export async function loadEngineGameSetup(): Promise<EngineGameSetup> {
  const saved = await read<Partial<EngineGameSetup>>(SETUP_KEY);
  return { ...DEFAULT_ENGINE_GAME_SETUP, ...saved };
}

export async function saveEngineGameSetup(
  setup: EngineGameSetup,
): Promise<void> {
  await AsyncStorage.setItem(SETUP_KEY, JSON.stringify(setup));
}
