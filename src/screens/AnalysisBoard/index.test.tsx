import { act, fireEvent, render } from '@testing-library/react-native';
import { DEFAULT_POSITION } from 'chess.js';

import AnalysisBoard from '.';
import { boardTester } from '../../components/Board/boardTester';
import { useAuthSession } from '../../context/AuthSessionContext';
import { AnalysisSettingsProvider } from '../../context/AnalysisSettingsContext';
import { EngineContext } from '../../context/EngineContext';
import { AnalysisSource } from '../../hooks/useAnalysisSource';
import { makeAuthSession } from '../../testUtils/authSession';
import { waitForSheetToClose } from '../../testUtils/modal';
import { withSafeArea } from '../../testUtils/safeArea';
import { getGame } from '../../network/restClient';
import { makeGameSnapshot } from '../../testUtils/gameSnapshot';

jest.mock('../../context/AuthSessionContext', () => ({
  useAuthSession: jest.fn(),
}));
jest.mock('../../network/restClient', () => ({
  ...jest.requireActual('../../network/restClient'),
  getGame: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useIsFocused: () => true,
}));

describe('AnalysisBoard', () => {
  beforeEach(() => {
    jest.mocked(useAuthSession).mockReturnValue(makeAuthSession());
  });

  async function renderBoard(source: AnalysisSource) {
    const navigation = {
      setOptions: jest.fn(),
      goBack: jest.fn(),
      navigate: jest.fn(),
      setParams: jest.fn(),
    };
    const engine = {
      status: { kind: 'starting' as const },
      acquire: () => () => {},
      retry: jest.fn(),
    };
    const screen = await render(
      withSafeArea(
        <AnalysisSettingsProvider>
          <EngineContext.Provider value={engine}>
            <AnalysisBoard
              navigation={navigation}
              route={{ key: 'analysis', params: { source } }}
            />
          </EngineContext.Provider>
        </AnalysisSettingsProvider>,
      ),
    );
    await act(async () => {});
    return { screen, navigation };
  }

  it("won't analyse your own daily game still being played", async () => {
    const snapshot = makeGameSnapshot({ gameType: 'daily', status: 'active' });
    jest.mocked(getGame).mockResolvedValue({
      ...snapshot,
      white: { ...snapshot.white, id: 'user-1' },
    });
    const { screen, navigation } = await renderBoard({
      kind: 'game',
      gameId: 'game-1',
    });

    expect(screen.getByTestId('analysis-in-play')).toBeTruthy();
    expect(screen.queryByTestId('analysis-board')).toBeNull();
    await fireEvent.press(screen.getByText('Back'));
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it('reviews a pasted PGN from its toolbar', async () => {
    const game = {
      white: { name: 'Ann', rating: null },
      black: { name: 'Bo', rating: null },
      result: 'white' as const,
    };
    const { screen, navigation } = await renderBoard({
      kind: 'import',
      startFen: DEFAULT_POSITION,
      uciMoves: ['e2e4', 'e7e5'],
      game,
    });

    await fireEvent.press(screen.getByTestId('toolbar-review-button'));
    expect(navigation.navigate).toHaveBeenCalledWith('GameReview', {
      imported: {
        startFen: DEFAULT_POSITION,
        uciMoves: ['e2e4', 'e7e5'],
        game,
      },
    });
  });

  it("shows a pasted game's clocks at the position on the board", async () => {
    const { screen } = await renderBoard({
      kind: 'import',
      startFen: DEFAULT_POSITION,
      uciMoves: ['e2e4', 'e7e5'],
      importedMoves: [
        { uci: 'e2e4', notes: { clockMs: 7_196_000 } },
        { uci: 'e7e5', notes: { clockMs: 1_287_000 } },
      ],
      game: {
        white: { name: 'Ann', rating: null },
        black: { name: null, rating: null },
        result: null,
      },
    });

    expect(screen.getByTestId('pgn-clock-w')).toHaveTextContent('Ann 1:59:56');
    expect(screen.getByTestId('pgn-clock-b')).toHaveTextContent('Black 21:27');
  });

  it("shows a pasted game's eval until the engine has its own", async () => {
    const { screen } = await renderBoard({
      kind: 'import',
      startFen: DEFAULT_POSITION,
      uciMoves: ['e2e4', 'e7e5'],
      importedMoves: [
        { uci: 'e2e4', notes: { eval: { kind: 'cp', cp: 18 } } },
        {
          uci: 'e7e5',
          notes: { eval: { kind: 'mate', moves: 3, winner: 'b' } },
        },
      ],
    });

    expect(screen.getByTestId('eval-bar-score')).toHaveTextContent('-#3');
  });

  it.each<[string, AnalysisSource]>([
    ['a new analysis', { kind: 'new' }],
    [
      'a FEN pasted',
      { kind: 'import', startFen: DEFAULT_POSITION, uciMoves: [] },
    ],
  ])('has nothing to review for %s', async (_, source) => {
    const { screen } = await renderBoard(source);

    expect(screen.queryByTestId('toolbar-review-button')).toBeNull();
    expect(screen.getByTestId('flip-board-button')).toBeTruthy();
  });

  it('sets up a position, then analyses it', async () => {
    const { screen, navigation } = await renderBoard({ kind: 'setup' });
    expect(navigation.setOptions).toHaveBeenLastCalledWith({
      title: 'Set Up Position',
    });

    await fireEvent.press(screen.getByTestId('set-up-menu'));
    await fireEvent.press(screen.getByTestId('editor-clear'));
    expect(screen.getByTestId('set-up-analyse')).toBeDisabled();
    const editorBoard = boardTester(screen, 'setup');
    await fireEvent.press(screen.getByTestId('editor-tool-wk'));
    await editorBoard.tap('e1');
    await fireEvent.press(screen.getByTestId('editor-tool-bk'));
    await editorBoard.tap('e8');
    await fireEvent.press(screen.getByTestId('set-up-analyse'));

    expect(screen.getByTestId('analysis-board')).toBeTruthy();
    expect(boardTester(screen).pieces()).toEqual({ e8: 'bk', e1: 'wk' });
    expect(navigation.setOptions).toHaveBeenLastCalledWith({
      title: 'Analysis',
    });
  });

  it('edits the position shown over the analysis, which stays on cancel', async () => {
    const { screen } = await renderBoard({
      kind: 'import',
      startFen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
      uciMoves: ['e1d2'],
    });

    await fireEvent.press(screen.getByTestId('game-menu-button'));
    await fireEvent.press(screen.getByTestId('edit-position-action'));
    await waitForSheetToClose();
    expect(boardTester(screen, 'setup').pieceOn('d2')).toBe('wk');

    await fireEvent.press(screen.getByTestId('set-up-menu'));
    await fireEvent.press(screen.getByTestId('set-up-cancel'));
    await waitForSheetToClose();

    expect(screen.queryByTestId('set-up-position')).toBeNull();
    expect(screen.getByText('1. Kd2')).toBeTruthy();
  });

  it('starts a new analysis in place', async () => {
    const { screen } = await renderBoard({
      kind: 'import',
      startFen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
      uciMoves: ['e1d2'],
    });

    await fireEvent.press(screen.getByTestId('game-menu-button'));
    await fireEvent.press(screen.getByTestId('new-analysis-action'));

    expect(screen.queryByText('1. Kd2')).toBeNull();
    expect(Object.keys(boardTester(screen).pieces())).toHaveLength(32);
  });

  it("sets whose move it is and castling in the position's settings, and flips the board", async () => {
    const { screen } = await renderBoard({ kind: 'setup' });

    await fireEvent.press(screen.getByTestId('set-up-options'));
    await fireEvent.press(screen.getByTestId('editor-turn-b'));
    await fireEvent.press(screen.getByTestId('editor-castling-K'));
    await fireEvent.press(screen.getByTestId('position-setup-done'));
    expect(screen.getByTestId('editor-turn-b')).toBeChecked();
    expect(screen.getByTestId('editor-castling-K')).not.toBeChecked();

    await fireEvent.press(screen.getByTestId('set-up-flip'));
    // Black at the bottom: a8 drawn bottom right.
    const editorBoard = boardTester(screen, 'setup');
    const square = editorBoard.size() / 8;
    expect(editorBoard.pieceDrawnAt('a8')).toEqual({
      x: 7 * square,
      y: 7 * square,
    });

    await fireEvent.press(screen.getByTestId('set-up-analyse'));
    expect(screen.getByTestId('analysis-board')).toBeTruthy();
  });
});
