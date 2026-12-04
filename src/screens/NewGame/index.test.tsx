import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render } from '@testing-library/react-native';

import NewGame from '.';
import { saveEngineGame } from '../../network/engineGameStorage';
import { useAuthSession } from '../../context/AuthSessionContext';
import { DEFAULT_RATING_RANGE } from '../../constants/seek';
import { DEFAULT_TIME_CONTROL } from '../../constants/timeControls';
import { withSafeArea } from '../../testUtils/safeArea';
import { modalPropsOf, waitForSheetToClose } from '../../testUtils/modal';
import { makeAuthSession } from '../../testUtils/authSession';
import { isSwitchOn } from '../../testUtils/switch';

jest.mock('../../context/AuthSessionContext', () => ({
  useAuthSession: jest.fn(),
}));
const mockSeekDailyGame = jest.fn();
jest.mock('../../hooks/useSeekDailyGame', () => ({
  useSeekDailyGame: () => mockSeekDailyGame,
}));

describe('NewGame', () => {
  beforeEach(() => AsyncStorage.clear());

  function renderScreen({ isGuest }: { isGuest: boolean }) {
    (useAuthSession as jest.Mock).mockReturnValue(
      makeAuthSession({ user: { isGuest } }),
    );
    const navigation = { navigate: jest.fn() };
    return {
      screenPromise: render(withSafeArea(<NewGame navigation={navigation} />)),
      navigation,
    };
  }

  describe('a daily game', () => {
    afterEach(() => {
      jest.clearAllMocks();
    });

    async function chooseThreeDays(
      screen: Awaited<ReturnType<typeof renderScreen>['screenPromise']>,
    ) {
      await fireEvent.press(screen.getByTestId('time-control-trigger'));
      await fireEvent.press(
        screen.getByTestId('time-control-option-daily-3 days'),
      );
      await waitForSheetToClose();
    }

    it('posts a seek and returns home to wait for an opponent there', async () => {
      mockSeekDailyGame.mockResolvedValue({ status: 'queued' });
      const { screenPromise, navigation } = renderScreen({
        isGuest: false,
      });
      const screen = await screenPromise;

      await chooseThreeDays(screen);
      expect(screen.getByText('Daily · 3 days')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('start-new-game-button'));

      expect(mockSeekDailyGame).toHaveBeenCalledWith({
        days: 3,
        rated: true,
        ratingRange: DEFAULT_RATING_RANGE,
        color: 'random',
      });
      expect(navigation.navigate).toHaveBeenCalledWith('Home');
    });

    it('opens the game when a seek was already waiting for it', async () => {
      mockSeekDailyGame.mockResolvedValue({
        status: 'matched',
        gameId: 'game-5',
      });
      const { screenPromise, navigation } = renderScreen({
        isGuest: false,
      });
      const screen = await screenPromise;

      await chooseThreeDays(screen);
      await fireEvent.press(screen.getByTestId('start-new-game-button'));

      expect(navigation.navigate).toHaveBeenCalledWith('DailyGame', {
        gameId: 'game-5',
      });
    });

    it("says why when the seek couldn't be posted", async () => {
      mockSeekDailyGame.mockRejectedValue(
        new Error('You can have at most 10 daily seeks waiting'),
      );
      const { screenPromise, navigation } = renderScreen({
        isGuest: false,
      });
      const screen = await screenPromise;

      await chooseThreeDays(screen);
      await fireEvent.press(screen.getByTestId('start-new-game-button'));

      expect(navigation.navigate).not.toHaveBeenCalled();
      expect(
        screen.getByText('You can have at most 10 daily seeks waiting'),
      ).toBeTruthy();
    });
  });

  it('seeks a rated game with the default range when signed in', async () => {
    const { screenPromise, navigation } = renderScreen({ isGuest: false });
    const screen = await screenPromise;

    await fireEvent.press(screen.getByTestId('start-new-game-button'));

    expect(navigation.navigate).toHaveBeenCalledWith('LiveGame', {
      seek: {
        timeControl: DEFAULT_TIME_CONTROL,
        rated: true,
        ratingRange: DEFAULT_RATING_RANGE,
        color: 'random',
      },
    });
  });

  it('seeks with the chosen mode, range and color', async () => {
    const { screenPromise, navigation } = renderScreen({ isGuest: false });
    const screen = await screenPromise;

    await fireEvent.press(screen.getByTestId('game-settings-trigger'));
    expect(isSwitchOn(screen.getByTestId('rated-switch'))).toBe(true);
    await fireEvent(screen.getByTestId('rated-switch'), 'valueChange', false);
    await fireEvent(
      screen.getByTestId('rating-range-below-slider'),
      'valueChange',
      400,
    );
    await fireEvent.press(screen.getByTestId('color-black'));
    await fireEvent.press(screen.getByTestId('game-settings-done'));
    await waitForSheetToClose();

    await fireEvent.press(screen.getByTestId('start-new-game-button'));

    expect(navigation.navigate).toHaveBeenCalledWith('LiveGame', {
      seek: {
        timeControl: DEFAULT_TIME_CONTROL,
        rated: false,
        ratingRange: { ...DEFAULT_RATING_RANGE, below: 400 },
        color: 'black',
      },
    });
  });

  it('lets guests play casual games only, without a rating range', async () => {
    const { screenPromise, navigation } = renderScreen({ isGuest: true });
    const screen = await screenPromise;

    await fireEvent.press(screen.getByTestId('game-settings-trigger'));
    expect(isSwitchOn(screen.getByTestId('rated-switch'))).toBe(false);
    expect(screen.getByText('Sign in to play rated games.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-settings-done'));
    await waitForSheetToClose();

    await fireEvent.press(screen.getByTestId('start-new-game-button'));

    expect(navigation.navigate).toHaveBeenCalledWith(
      'LiveGame',
      expect.objectContaining({
        seek: expect.objectContaining({ rated: false }),
      }),
    );
  });

  it('opens Friends from Challenge a Friend', async () => {
    const { screenPromise, navigation } = renderScreen({ isGuest: false });
    const screen = await screenPromise;

    await fireEvent.press(screen.getByTestId('challenge-friend-button'));

    expect(navigation.navigate).toHaveBeenCalledWith('Friends');
  });

  it('asks a guest to sign in before challenging friends', async () => {
    const { screenPromise, navigation } = renderScreen({ isGuest: true });
    const screen = await screenPromise;

    await fireEvent.press(screen.getByTestId('challenge-friend-button'));

    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(screen.getByText('Sign in to challenge friends.')).toBeTruthy();
  });

  it('plays a rated game as a random color, keeping the casual choice', async () => {
    const { screenPromise, navigation } = renderScreen({ isGuest: false });
    const screen = await screenPromise;

    await fireEvent.press(screen.getByTestId('game-settings-trigger'));
    await fireEvent(screen.getByTestId('rated-switch'), 'valueChange', false);
    await fireEvent.press(screen.getByTestId('color-black'));
    await fireEvent(screen.getByTestId('rated-switch'), 'valueChange', true);

    expect(screen.getByTestId('color-black')).toBeDisabled();
    expect(screen.getByTestId('color-white')).toBeDisabled();
    expect(screen.getByTestId('color-random')).toBeSelected();
    expect(
      screen.getByText('Rated games are played as a random color.'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId('game-settings-done'));
    await waitForSheetToClose();
    await fireEvent.press(screen.getByTestId('start-new-game-button'));
    expect(navigation.navigate).toHaveBeenLastCalledWith(
      'LiveGame',
      expect.objectContaining({
        seek: expect.objectContaining({ rated: true, color: 'random' }),
      }),
    );

    await fireEvent.press(screen.getByTestId('game-settings-trigger'));
    await fireEvent(screen.getByTestId('rated-switch'), 'valueChange', false);
    expect(screen.getByTestId('color-black')).toBeSelected();
  });

  it('starts on the time control chosen last time', async () => {
    await AsyncStorage.setItem(
      'cchess.lastTimeControl',
      JSON.stringify({ initialSeconds: 3 * 24 * 60 * 60, incrementSeconds: 0 }),
    );
    mockSeekDailyGame.mockResolvedValue({ status: 'queued' });
    const { screenPromise } = renderScreen({ isGuest: false });
    const screen = await screenPromise;

    expect(await screen.findByText('Daily · 3 days')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('start-new-game-button'));
    expect(mockSeekDailyGame).toHaveBeenCalledWith(
      expect.objectContaining({ days: 3 }),
    );
  });

  describe('playing Stockfish', () => {
    // Once the sheet has gone - on iOS; Android doesn't wait for it.
    async function sheetGone(
      screen: Awaited<ReturnType<typeof renderScreen>['screenPromise']>,
    ) {
      await act(async () => {
        (modalPropsOf(screen).onDismiss as (() => void) | undefined)?.();
      });
    }

    it('sets up a game and opens it', async () => {
      const { screenPromise, navigation } = renderScreen({ isGuest: true });
      const screen = await screenPromise;

      await fireEvent.press(screen.getByTestId('play-stockfish-button'));
      await fireEvent.press(screen.getByTestId('engine-level-5'));
      await fireEvent.press(screen.getByTestId('color-black'));
      await fireEvent.press(screen.getByTestId('engine-game-play'));
      await sheetGone(screen);

      expect(navigation.navigate).toHaveBeenCalledWith('EngineGame', {
        game: expect.objectContaining({
          settings: expect.objectContaining({ level: 5, color: 'b' }),
          moves: [],
        }),
      });
    });

    it('offers to carry on the game being played', async () => {
      const saved = {
        settings: {
          level: 2,
          color: 'w' as const,
          clock: null,
          takebacks: true,
          hints: true,
        },
        moves: ['e2e4', 'e7e5'],
        clockMs: null,
        result: null,
      };
      await saveEngineGame(saved);
      const { screenPromise, navigation } = renderScreen({ isGuest: true });
      const screen = await screenPromise;

      await fireEvent.press(screen.getByTestId('play-stockfish-button'));
      await fireEvent.press(await screen.findByTestId('engine-game-resume'));
      await sheetGone(screen);

      expect(navigation.navigate).toHaveBeenCalledWith('EngineGame', {
        game: saved,
      });
    });
  });
});
