import { fireEvent, render, within } from '@testing-library/react-native';
import { Keyboard } from 'react-native';
import { DEFAULT_POSITION } from 'chess.js';

import PasteGame from '.';
import { withSafeArea } from '../../testUtils/safeArea';

describe('PasteGame', () => {
  async function renderPaste() {
    const navigation = { navigate: jest.fn() };
    const screen = await render(
      withSafeArea(<PasteGame navigation={navigation} />),
    );
    return { screen, navigation };
  }

  it('keeps Analyse out of what scrolls, always in view', async () => {
    const { screen } = await renderPaste();

    const scrolled = screen.getByTestId('paste-game');
    expect(within(scrolled).queryByTestId('paste-game-analyse')).toBeNull();
    expect(screen.getByTestId('paste-game-analyse')).toBeTruthy();
  });

  it('analyses a pasted PGN, with its variations and notes', async () => {
    const { screen, navigation } = await renderPaste();

    await fireEvent.changeText(
      screen.getByTestId('paste-game-input'),
      '1. e4 e5?! {Risky.} (1... c5) 2. Nf3',
    );
    await fireEvent.press(screen.getByTestId('paste-game-analyse'));

    expect(navigation.navigate).toHaveBeenCalledWith('AnalysisBoard', {
      source: {
        kind: 'import',
        startFen: DEFAULT_POSITION,
        uciMoves: ['e2e4', 'e7e5', 'g1f3'],
        importedMoves: [
          { uci: 'e2e4' },
          {
            uci: 'e7e5',
            notes: { glyph: '?!', comment: 'Risky.' },
            variations: [[{ uci: 'c7c5' }]],
          },
          { uci: 'g1f3' },
        ],
        game: {
          white: { name: null, rating: null },
          black: { name: null, rating: null },
          result: null,
        },
      },
    });
  });

  it("brings the players and result a PGN's tags name along", async () => {
    const { screen, navigation } = await renderPaste();

    await fireEvent.changeText(
      screen.getByTestId('paste-game-input'),
      '[White "Ann"]\n[Black "Bo"]\n[BlackElo "1800"]\n\n1. e4 e5 0-1',
    );
    await fireEvent.press(screen.getByTestId('paste-game-analyse'));

    expect(navigation.navigate).toHaveBeenCalledWith('AnalysisBoard', {
      source: expect.objectContaining({
        game: {
          white: { name: 'Ann', rating: null },
          black: { name: 'Bo', rating: 1800 },
          result: 'black',
        },
      }),
    });
  });

  it('brings no game along with a FEN', async () => {
    const { screen, navigation } = await renderPaste();

    await fireEvent.changeText(
      screen.getByTestId('paste-game-input'),
      '4k3/8/8/8/4P3/8/8/4K3 w - - 0 1',
    );
    await fireEvent.press(screen.getByTestId('paste-game-analyse'));

    expect(navigation.navigate.mock.calls[0][1].source).not.toHaveProperty(
      'game',
    );
  });

  it("says what's wrong with text it can't read, until it's changed", async () => {
    const { screen, navigation } = await renderPaste();
    const input = screen.getByTestId('paste-game-input');

    await fireEvent.changeText(input, 'not chess');
    await fireEvent.press(screen.getByTestId('paste-game-analyse'));
    expect(screen.getByTestId('paste-game-error')).toBeTruthy();
    expect(navigation.navigate).not.toHaveBeenCalled();

    await fireEvent.changeText(input, 'not chess at all');
    expect(screen.queryByTestId('paste-game-error')).toBeNull();
  });

  it('puts the keyboard away after a paste, but not while typing', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    const { screen } = await renderPaste();
    const input = screen.getByTestId('paste-game-input');

    await fireEvent.changeText(input, '1');
    await fireEvent.changeText(input, '1.');
    expect(dismiss).not.toHaveBeenCalled();

    await fireEvent.changeText(input, '1. e4 e5 2. Nf3 Nc6 3. Bb5');
    expect(dismiss).toHaveBeenCalledTimes(1);
    dismiss.mockRestore();
  });
});
