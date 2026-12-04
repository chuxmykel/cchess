import { fireEvent, render } from '@testing-library/react-native';

import EngineStatusNote from '.';
import { makeFakeEngine } from '../../testUtils/fakeEngine';

const READY = {
  kind: 'ready' as const,
  engines: { main: makeFakeEngine(), threat: makeFakeEngine() },
};

describe('EngineStatusNote', () => {
  it('shows the download as it goes', async () => {
    const screen = await render(
      <EngineStatusNote
        status={{ kind: 'downloading', progress: 0.42 }}
        isThinking={false}
        onRetry={jest.fn()}
      />,
    );
    expect(screen.getByText('Downloading Stockfish… 42%')).toBeTruthy();
  });

  it('says when the engine is thinking, and nothing while it waits', async () => {
    const thinking = await render(
      <EngineStatusNote status={READY} isThinking onRetry={jest.fn()} />,
    );
    expect(thinking.getByText('Stockfish is thinking…')).toBeTruthy();

    const waiting = await render(
      <EngineStatusNote
        status={READY}
        isThinking={false}
        onRetry={jest.fn()}
      />,
    );
    expect(waiting.getByTestId('engine-status')).toHaveTextContent('');
  });

  it('offers to try again when the engine fails', async () => {
    const onRetry = jest.fn();
    const screen = await render(
      <EngineStatusNote
        status={{ kind: 'error' }}
        isThinking={false}
        onRetry={onRetry}
      />,
    );

    await fireEvent.press(screen.getByTestId('engine-retry'));
    expect(onRetry).toHaveBeenCalled();
  });
});
