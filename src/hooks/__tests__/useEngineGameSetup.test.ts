import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { DEFAULT_ENGINE_GAME_SETUP } from '../../domain/engineGame';
import {
  loadEngineGameSetup,
  saveEngineGame,
  saveEngineGameSetup,
} from '../../network/engineGameStorage';
import { useEngineGameSetup } from '../useEngineGameSetup';

const GAME = {
  settings: {
    level: 2,
    color: 'w' as const,
    clock: null,
    takebacks: true,
    hints: true,
  },
  moves: ['e2e4'],
  clockMs: null,
  result: null,
};

describe('useEngineGameSetup', () => {
  beforeEach(() => AsyncStorage.clear());

  it('starts from the last setup, and the game being played', async () => {
    await saveEngineGameSetup({ ...DEFAULT_ENGINE_GAME_SETUP, level: 6 });
    await saveEngineGame(GAME);
    const { result } = await renderHook(() => useEngineGameSetup());

    await waitFor(() => expect(result.current.setup.level).toBe(6));
    expect(result.current.savedGame).toEqual(GAME);
  });

  it('keeps the setup as it changes', async () => {
    const { result } = await renderHook(() => useEngineGameSetup());

    await act(() =>
      result.current.changeSetup({ ...DEFAULT_ENGINE_GAME_SETUP, level: 7 }),
    );
    expect(result.current.setup.level).toBe(7);
    expect((await loadEngineGameSetup()).level).toBe(7);
  });

  it('reads the game again on reload - one may have ended', async () => {
    await saveEngineGame(GAME);
    const { result } = await renderHook(() => useEngineGameSetup());
    await waitFor(() => expect(result.current.savedGame).not.toBeNull());

    await AsyncStorage.removeItem('cchess.engineGame');
    await act(() => result.current.reload());
    expect(result.current.savedGame).toBeNull();
  });
});
