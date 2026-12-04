import { fireEvent, render } from '@testing-library/react-native';

import EngineGameSheet from '.';
import {
  DEFAULT_ENGINE_GAME_SETUP,
  ENGINE_LEVELS,
} from '../../domain/engineGame';
import { withSafeArea } from '../../testUtils/safeArea';

describe('EngineGameSheet', () => {
  function renderSheet(
    overrides: Partial<Parameters<typeof EngineGameSheet>[0]> = {},
  ) {
    const props = {
      visible: true,
      setup: DEFAULT_ENGINE_GAME_SETUP,
      onChangeSetup: jest.fn(),
      inProgress: null,
      onResume: jest.fn(),
      onPlay: jest.fn(),
      onClose: jest.fn(),
      ...overrides,
    };
    return {
      props,
      screenPromise: render(withSafeArea(<EngineGameSheet {...props} />)),
    };
  }

  it('shows each level with about how strong it plays', async () => {
    const screen = await renderSheet().screenPromise;

    for (const level of ENGINE_LEVELS) {
      expect(
        screen.getByTestId(`engine-level-${level.level}`),
      ).toHaveTextContent(`${level.level}~${level.elo}`);
    }
  });

  it('changes the setup as levels, clocks and switches are picked', async () => {
    const { props, screenPromise } = renderSheet();
    const screen = await screenPromise;

    await fireEvent.press(screen.getByTestId('engine-level-6'));
    expect(props.onChangeSetup).toHaveBeenLastCalledWith(
      expect.objectContaining({ level: 6 }),
    );
    await fireEvent.press(screen.getByTestId('engine-clock-300-0'));
    expect(props.onChangeSetup).toHaveBeenLastCalledWith(
      expect.objectContaining({
        clock: { initialSeconds: 300, incrementSeconds: 0 },
      }),
    );
    await fireEvent(
      screen.getByTestId('engine-hints-switch'),
      'valueChange',
      false,
    );
    expect(props.onChangeSetup).toHaveBeenLastCalledWith(
      expect.objectContaining({ hints: false }),
    );
  });

  it('offers to carry on a game in progress, or start anew', async () => {
    const { props, screenPromise } = renderSheet({
      inProgress: { level: 4, moveCount: 12 },
    });
    const screen = await screenPromise;

    expect(screen.getByTestId('engine-game-in-progress')).toHaveTextContent(
      /Your game against Level 4, 12 moves in/,
    );
    await fireEvent.press(screen.getByTestId('engine-game-resume'));
    expect(props.onResume).toHaveBeenCalled();
    expect(screen.getByTestId('engine-game-play')).toHaveTextContent(
      'New game',
    );
  });

  it('just plays when there is no game to carry on', async () => {
    const { props, screenPromise } = renderSheet();
    const screen = await screenPromise;

    expect(screen.queryByTestId('engine-game-in-progress')).toBeNull();
    await fireEvent.press(screen.getByTestId('engine-game-play'));
    expect(props.onPlay).toHaveBeenCalled();
  });
});
