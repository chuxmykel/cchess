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
  clocks: null,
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

  it('clears a game it can read but not carry on with', async () => {
    const timed = {
      ...GAME,
      settings: {
        ...GAME.settings,
        clock: { initialSeconds: 300, incrementSeconds: 0 },
      },
    };
    const broken: unknown[] = [
      { ...GAME, moves: undefined },
      { ...GAME, settings: undefined },
      // A clock reading short of one per move.
      { ...timed, clocks: [{ w: 300_000, b: 300_000 }] },
    ];
    for (const game of broken) {
      await AsyncStorage.setItem('cchess.engineGame', JSON.stringify(game));
      expect(await loadEngineGame()).toBeNull();
      expect(await AsyncStorage.getItem('cchess.engineGame')).toBeNull();
    }
  });

  it('keeps a timed game with its clock readings', async () => {
    const timed: SavedEngineGame = {
      ...GAME,
      settings: {
        ...GAME.settings,
        clock: { initialSeconds: 300, incrementSeconds: 0 },
      },
      clocks: [
        { w: 300_000, b: 300_000 },
        { w: 295_000, b: 300_000 },
        { w: 295_000, b: 290_000 },
      ],
    };
    await saveEngineGame(timed);
    expect(await loadEngineGame()).toEqual(timed);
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
