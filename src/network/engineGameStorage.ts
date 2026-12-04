import AsyncStorage from '@react-native-async-storage/async-storage';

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

// The game against Stockfish being played, to carry on with - null when
// there's none, or it can't be read.
export function loadEngineGame(): Promise<SavedEngineGame | null> {
  return read<SavedEngineGame>(GAME_KEY);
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
