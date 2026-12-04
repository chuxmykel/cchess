import { Pressable, Text, View } from 'react-native';

import { EngineStatus } from '../../context/EngineContext';
import { makeStyles } from '../../theme';

interface EngineStatusNoteProps {
  status: EngineStatus;
  // The engine is working out its move.
  isThinking: boolean;
  onRetry: () => void;
}

// A line under a game against Stockfish saying what the engine is doing:
// downloading the first time, starting, thinking, or failed - with a way to
// try again. Nothing once it's ready and waiting for the player.
const EngineStatusNote: React.FC<EngineStatusNoteProps> = ({
  status,
  isThinking,
  onRetry,
}) => {
  const styles = useStyles();

  if (status.kind === 'error') {
    return (
      <View style={styles.note} testID="engine-error">
        <Text style={styles.text}>{"Stockfish couldn't start."}</Text>
        <Pressable
          onPress={onRetry}
          hitSlop={8}
          accessibilityRole="button"
          testID="engine-retry"
        >
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      </View>
    );
  }
  const message =
    status.kind === 'downloading'
      ? `Downloading Stockfish… ${Math.round(status.progress * 100)}%`
      : status.kind !== 'ready'
        ? 'Starting Stockfish…'
        : isThinking
          ? 'Stockfish is thinking…'
          : '';
  return (
    <View style={styles.note} testID="engine-status">
      <Text style={styles.text}>{message}</Text>
    </View>
  );
};

export default EngineStatusNote;

const useStyles = makeStyles((t) => ({
  // The same height said or not, so the board doesn't move.
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    height: 24,
  },
  text: {
    fontSize: t.fontSize.sm,
    color: t.colors.textMuted,
  },
  retry: {
    fontSize: t.fontSize.sm,
    fontWeight: t.fontWeight.semibold,
    color: t.colors.link,
  },
}));
