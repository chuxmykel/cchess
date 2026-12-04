import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

import EngineGame from '.';
import { useAuthSession } from '../../context/AuthSessionContext';
import { EngineContext } from '../../context/EngineContext';
import { SavedEngineGame } from '../../domain/engineGame';
import { makeAuthSession } from '../../testUtils/authSession';
import { makeFakeEngine } from '../../testUtils/fakeEngine';
import { withSafeArea } from '../../testUtils/safeArea';

jest.mock('../../context/AuthSessionContext', () => ({
  useAuthSession: jest.fn(),
}));

function newGame(
  settings: Partial<SavedEngineGame['settings']> = {},
): SavedEngineGame {
  return {
    settings: {
      level: 3,
      color: 'w',
      clock: null,
      takebacks: true,
      hints: true,
      ...settings,
    },
    moves: [],
    clockMs: null,
    result: null,
  };
}

describe('EngineGame', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.mocked(useAuthSession).mockReturnValue(makeAuthSession());
  });

  async function renderGame(game: SavedEngineGame) {
    const engine = makeFakeEngine();
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    const context = {
      status: {
        kind: 'ready' as const,
        engines: { main: engine, threat: makeFakeEngine() },
      },
      acquire: () => () => {},
      retry: jest.fn(),
    };
    const screen = await render(
      withSafeArea(
        <EngineContext.Provider value={context}>
          <EngineGame
            navigation={navigation as never}
            route={{ key: 'engine-game', name: 'EngineGame', params: { game } }}
          />
        </EngineContext.Provider>,
      ),
    );
    return { screen, engine, navigation };
  }

  it('names its level and clock in the header', async () => {
    const { screen } = await renderGame(
      newGame({
        level: 6,
        clock: { initialSeconds: 300, incrementSeconds: 0 },
      }),
    );

    expect(screen.getByTestId('game-header-title')).toHaveTextContent(
      'Stockfish · Level 6',
    );
    expect(screen.getByTestId('game-header-subtitle')).toHaveTextContent('5+0');
  });

  it('offers takebacks and hints only when the game allows them', async () => {
    const allowed = await renderGame(newGame());
    expect(allowed.screen.getByTestId('takeback-button')).toBeTruthy();
    expect(allowed.screen.getByTestId('hint-button')).toBeTruthy();

    const strict = await renderGame(
      newGame({ takebacks: false, hints: false }),
    );
    expect(strict.screen.queryByTestId('takeback-button')).toBeNull();
    expect(strict.screen.queryByTestId('hint-button')).toBeNull();
  });

  it('opens the finished game in the analysis board', async () => {
    jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_title, _message, buttons) =>
        buttons?.find((button) => button.text === 'Resign')?.onPress?.(),
      );
    const game = newGame();
    game.moves = ['e2e4', 'e7e5'];
    const { screen, navigation } = await renderGame(game);

    await fireEvent.press(screen.getByTestId('toolbar-resign-button'));
    expect(screen.getByTestId('game-over-card')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('analyse-button'));

    expect(navigation.navigate).toHaveBeenCalledWith('AnalysisBoard', {
      source: expect.objectContaining({
        kind: 'import',
        uciMoves: ['e2e4', 'e7e5'],
      }),
    });
  });

  it('plays a rematch with the colors swapped', async () => {
    jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_title, _message, buttons) =>
        buttons?.find((button) => button.text === 'Resign')?.onPress?.(),
      );
    const { screen, engine } = await renderGame(newGame());
    await fireEvent.press(screen.getByTestId('toolbar-resign-button'));
    expect(engine.analyse).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('rematch-button'));
    await act(async () => {});

    // Stockfish has white now, so it moves first.
    expect(engine.analyse).toHaveBeenCalled();
    expect(screen.queryByTestId('game-over-card')).toBeNull();
  });
});
