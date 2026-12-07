import { useState } from 'react';
import { View, Text } from 'react-native';

import Button from '../../components/Button';
import EngineGameSheet from '../../components/EngineGameSheet';
import GameSettings from '../../components/GameSettings';
import TimeControlSelector from '../../components/TimeControlSelector';
import Toast from '../../components/Toast';
import { useToast } from '../../hooks/useToast';
import { useAuthSession } from '../../context/AuthSessionContext';
import { DEFAULT_RATING_RANGE, Seek } from '../../constants/seek';
import { DAILY_SEEK_FAILED_MESSAGE } from '../../constants/errorMessages';
import { useSeekDailyGame } from '../../hooks/useSeekDailyGame';
import { useLastTimeControl } from '../../hooks/useLastTimeControl';
import { useEngineGameSetup } from '../../hooks/useEngineGameSetup';
import { useRunAfterDismiss } from '../../hooks/useRunAfterDismiss';
import { newEngineGame, SavedEngineGame } from '../../domain/engineGame';
import { ColorChoice } from '../../network/socketEvents';
import { daysPerMove, isDailyTimeControl } from '../../constants/timeControls';
import { makeStyles } from '../../theme';

interface NewGameProps {
  navigation: {
    navigate: (route: string, params?: object) => any;
  };
}

const NewGame: React.FC<NewGameProps> = ({ navigation }) => {
  const styles = useStyles();

  const [timeControl, setTimeControl] = useLastTimeControl();
  const [chosenRated, setChosenRated] = useState(true);
  const [ratingRange, setRatingRange] = useState(DEFAULT_RATING_RANGE);
  const [chosenColor, setColor] = useState<ColorChoice>('random');
  const toast = useToast();
  const authSession = useAuthSession();
  const isGuest = !authSession.isReady || authSession.user.isGuest;
  const rated = !isGuest && chosenRated;
  // A rated game's colors are left to chance; the color chosen for a
  // casual one is kept for when it's casual again.
  const color: ColorChoice = rated ? 'random' : chosenColor;
  const seekDailyGame = useSeekDailyGame();
  const stockfish = useEngineGameSetup();
  const [isStockfishOpen, setIsStockfishOpen] = useState(false);
  const { runAfterDismiss, handleDismiss } = useRunAfterDismiss();
  const [isSeekingDaily, setIsSeekingDaily] = useState(false);

  function startNewGame() {
    if (isDailyTimeControl(timeControl)) {
      startDailyGame();
      return;
    }
    const seek: Seek = { timeControl, rated, ratingRange, color };
    navigation.navigate('LiveGame', { seek });
  }

  // A daily seek is posted and left: matched at once, the game opens;
  // otherwise it waits on Home, under Daily games, for an opponent.
  async function startDailyGame() {
    if (isSeekingDaily) return;
    setIsSeekingDaily(true);
    try {
      const outcome = await seekDailyGame({
        days: daysPerMove(timeControl),
        rated,
        ratingRange,
        color,
      });
      if (outcome.status === 'matched') {
        navigation.navigate('DailyGame', { gameId: outcome.gameId });
      } else {
        navigation.navigate('Home');
      }
    } catch (error) {
      toast.show((error as Error).message || DAILY_SEEK_FAILED_MESSAGE);
    } finally {
      setIsSeekingDaily(false);
    }
  }

  function challengeFriend() {
    if (isGuest) {
      toast.show('Sign in to challenge friends.');
    } else {
      navigation.navigate('Friends');
    }
  }

  function openStockfish() {
    stockfish.reload();
    setIsStockfishOpen(true);
  }

  // Once the sheet has gone: on iOS a screen pushed while a modal is still
  // going away doesn't show.
  function startStockfishGame(game: SavedEngineGame) {
    setIsStockfishOpen(false);
    runAfterDismiss(() => navigation.navigate('EngineGame', { game }));
  }

  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        <Text style={styles.title}>New Game</Text>

        <Text style={styles.sectionLabel}>Time Control</Text>
        <TimeControlSelector selected={timeControl} onSelect={setTimeControl} />
        <GameSettings
          rated={rated}
          ratingRange={ratingRange}
          color={color}
          onChangeColor={setColor}
          canPlayRated={!isGuest}
          onChangeRated={setChosenRated}
          onChangeRatingRange={setRatingRange}
        />

        <Button
          label="Start New Game"
          onPress={startNewGame}
          disabled={isSeekingDaily}
          variant="primary"
          style={styles.startButton}
          testID="start-new-game-button"
        />

        <View style={styles.secondaryRow}>
          <Button
            label="Challenge a Friend"
            onPress={challengeFriend}
            onDisabledPress={challengeFriend}
            appearsDisabled={isGuest}
            variant="outline"
            icon="sword-cross"
            style={styles.secondaryButtonSpacing}
            testID="challenge-friend-button"
          />
          <Button
            label="Play Stockfish"
            onPress={openStockfish}
            variant="outline"
            icon="robot-outline"
            testID="play-stockfish-button"
          />
        </View>
      </View>
      <EngineGameSheet
        visible={isStockfishOpen}
        setup={stockfish.setup}
        onChangeSetup={stockfish.changeSetup}
        inProgress={
          stockfish.savedGame && {
            level: stockfish.savedGame.settings.level,
            moveCount: Math.ceil(stockfish.savedGame.moves.length / 2),
          }
        }
        onResume={() =>
          stockfish.savedGame && startStockfishGame(stockfish.savedGame)
        }
        onPlay={() => startStockfishGame(newEngineGame(stockfish.setup))}
        onClose={() => setIsStockfishOpen(false)}
        onDismiss={handleDismiss}
      />
      <Toast toasts={toast.toasts} />
    </View>
  );
};

export default NewGame;

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    // Under the header, which keeps clear of the status bar itself.
    paddingTop: t.spacing.sm,
    paddingHorizontal: t.spacing.xl,
  },
  title: {
    color: t.colors.text,
    fontSize: t.fontSize.h1,
    fontWeight: t.fontWeight.bold,
    marginBottom: t.spacing.xxl,
  },
  sectionLabel: {
    fontSize: t.fontSize.md,
    fontWeight: t.fontWeight.semibold,
    color: t.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: t.spacing.md,
  },
  startButton: {
    marginTop: t.spacing.xl,
  },
  secondaryRow: {
    marginTop: t.spacing.md,
  },
  secondaryButtonSpacing: {
    marginBottom: t.spacing.md,
  },
}));
