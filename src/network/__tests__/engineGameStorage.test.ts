import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_ENGINE_GAME_SETUP,
  SavedEngineGame,
} from '../../domain/engineGame';
import {
  clearEngineGame,
  loadEngineGame,
  loadEngineGameSetup,
  saveEngineGame,
  saveEngineGameSetup,
} from '../engineGameStorage';

const GAME: SavedEngineGame = {
  settings: {
    level: 5,
    color: 'b',
    clock: null,
    takebacks: true,
    hints: true,
  },
  moves: ['e2e4', 'c7c5'],
  clockMs: null,
  result: null,
};

describe('engineGameStorage', () => {
  beforeEach(() => AsyncStorage.clear());

  it('keeps the game being played, until cleared', async () => {
    expect(await loadEngineGame()).toBeNull();

    await saveEngineGame(GAME);
    expect(await loadEngineGame()).toEqual(GAME);

    await clearEngineGame();
    expect(await loadEngineGame()).toBeNull();
  });

  it('reads a game it cannot parse as none', async () => {
    await AsyncStorage.setItem('cchess.engineGame', '{not json');
    expect(await loadEngineGame()).toBeNull();
  });

  it('remembers the last setup, filling in anything it lacks', async () => {
    expect(await loadEngineGameSetup()).toEqual(DEFAULT_ENGINE_GAME_SETUP);

    await saveEngineGameSetup({ ...DEFAULT_ENGINE_GAME_SETUP, level: 7 });
    expect((await loadEngineGameSetup()).level).toBe(7);

    await AsyncStorage.setItem('cchess.engineGameSetup', '{"level":2}');
    expect(await loadEngineGameSetup()).toEqual({
      ...DEFAULT_ENGINE_GAME_SETUP,
      level: 2,
    });
  });
});
