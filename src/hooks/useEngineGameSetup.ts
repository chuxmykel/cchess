import { useCallback, useEffect, useState } from 'react';

import {
  DEFAULT_ENGINE_GAME_SETUP,
  EngineGameSetup,
  SavedEngineGame,
} from '../domain/engineGame';
import {
  loadEngineGame,
  loadEngineGameSetup,
  saveEngineGameSetup,
} from '../network/engineGameStorage';

// Setting up a game against Stockfish: the setup the last one was played
// with, kept as it's changed, and the game being played, if any, to carry
// on with. `reload` reads the game again - one may have ended since.
export function useEngineGameSetup() {
  const [setup, setSetup] = useState<EngineGameSetup>(
    DEFAULT_ENGINE_GAME_SETUP,
  );
  const [savedGame, setSavedGame] = useState<SavedEngineGame | null>(null);

  const reload = useCallback(async () => {
    const [loadedSetup, loadedGame] = await Promise.all([
      loadEngineGameSetup(),
      loadEngineGame(),
    ]);
    setSetup(loadedSetup);
    setSavedGame(loadedGame);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadEngineGameSetup(), loadEngineGame()]).then(
      ([loadedSetup, loadedGame]) => {
        if (cancelled) return;
        setSetup(loadedSetup);
        setSavedGame(loadedGame);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const changeSetup = useCallback((next: EngineGameSetup) => {
    setSetup(next);
    saveEngineGameSetup(next);
  }, []);

  return { setup, changeSetup, savedGame, reload };
}
