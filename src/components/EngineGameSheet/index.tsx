import { Pressable, Switch, Text, View } from 'react-native';

import { findTimeControl } from '../../constants/timeControls';
import {
  ENGINE_CLOCKS,
  ENGINE_LEVELS,
  EngineClock,
  EngineGameSetup,
} from '../../domain/engineGame';
import { makeStyles, useTheme } from '../../theme';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import ColorChoicePicker from '../ColorChoicePicker';

export type EngineGameInProgress = { level: number; moveCount: number };

interface EngineGameSheetProps {
  visible: boolean;
  setup: EngineGameSetup;
  onChangeSetup: (setup: EngineGameSetup) => void;
  // The game being played, to carry on with - null when there's none.
  inProgress: EngineGameInProgress | null;
  onResume: () => void;
  onPlay: () => void;
  onClose: () => void;
  // Once it's gone from the screen.
  onDismiss?: () => void;
}

function clockLabel(clock: EngineClock | null): string {
  if (!clock) return 'Untimed';
  return findTimeControl(clock.initialSeconds, clock.incrementSeconds, 'rapid')
    .label;
}

function sameClock(a: EngineClock | null, b: EngineClock | null): boolean {
  return (
    a?.initialSeconds === b?.initialSeconds &&
    a?.incrementSeconds === b?.incrementSeconds
  );
}

// Setting up a game against Stockfish: its level - each with about how
// strong it plays - the player's color, a clock or none, and whether
// takebacks and hints are allowed. A game already being played can be
// carried on instead; a new one replaces it.
const EngineGameSheet: React.FC<EngineGameSheetProps> = ({
  visible,
  setup,
  onChangeSetup,
  inProgress,
  onResume,
  onPlay,
  onClose,
  onDismiss,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const change = (changes: Partial<EngineGameSetup>) =>
    onChangeSetup({ ...setup, ...changes });

  return (
    <BottomSheet visible={visible} onClose={onClose} onDismiss={onDismiss}>
      <View testID="engine-game-sheet">
        <Text style={styles.title}>Play Stockfish</Text>

        {inProgress && (
          <View style={styles.inProgress} testID="engine-game-in-progress">
            <Text style={styles.inProgressText}>
              {`Your game against Level ${inProgress.level}, ${inProgress.moveCount} ${
                inProgress.moveCount === 1 ? 'move' : 'moves'
              } in`}
            </Text>
            <Button
              label="Continue"
              onPress={onResume}
              variant="outline"
              testID="engine-game-resume"
            />
          </View>
        )}

        <Text style={styles.sectionLabel}>Level</Text>
        <View style={styles.levels}>
          {ENGINE_LEVELS.map((level) => {
            const selected = level.level === setup.level;
            return (
              <Pressable
                key={level.level}
                onPress={() => change({ level: level.level })}
                style={[styles.level, selected && styles.selected]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Level ${level.level}, about ${level.elo}`}
                testID={`engine-level-${level.level}`}
              >
                <Text style={styles.levelNumber}>{level.level}</Text>
                <Text style={styles.levelElo}>{`~${level.elo}`}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>Play as</Text>
        <ColorChoicePicker
          selected={setup.colorChoice}
          onSelect={(colorChoice) => change({ colorChoice })}
        />

        <Text style={styles.sectionLabel}>Clock</Text>
        <View style={styles.clocks}>
          {[null, ...ENGINE_CLOCKS].map((clock) => {
            const selected = sameClock(clock, setup.clock);
            const label = clockLabel(clock);
            return (
              <Pressable
                key={label}
                onPress={() => change({ clock })}
                style={[styles.clock, selected && styles.selected]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                testID={`engine-clock-${
                  clock
                    ? `${clock.initialSeconds}-${clock.incrementSeconds}`
                    : 'untimed'
                }`}
              >
                <Text style={styles.clockLabel}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Takebacks</Text>
          <Switch
            value={setup.takebacks}
            onValueChange={(takebacks) => change({ takebacks })}
            trackColor={{ true: colors.accent }}
            thumbColor={colors.switchThumb}
            accessibilityLabel="Takebacks"
            testID="engine-takebacks-switch"
          />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Hints</Text>
          <Switch
            value={setup.hints}
            onValueChange={(hints) => change({ hints })}
            trackColor={{ true: colors.accent }}
            thumbColor={colors.switchThumb}
            accessibilityLabel="Hints"
            testID="engine-hints-switch"
          />
        </View>

        <Button
          label={inProgress ? 'New game' : 'Play'}
          onPress={onPlay}
          style={styles.play}
          testID="engine-game-play"
        />
      </View>
    </BottomSheet>
  );
};

export default EngineGameSheet;

const useStyles = makeStyles((t) => ({
  title: {
    color: t.colors.text,
    fontSize: t.fontSize.xxl,
    fontWeight: t.fontWeight.bold,
    marginTop: t.spacing.xs,
    marginBottom: t.spacing.md,
  },
  inProgress: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceStrong,
  },
  inProgressText: {
    fontSize: t.fontSize.md,
    color: t.colors.text,
  },
  sectionLabel: {
    fontSize: t.fontSize.md,
    fontWeight: t.fontWeight.semibold,
    color: t.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: t.spacing.lg,
    marginBottom: t.spacing.sm,
  },
  levels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  // Four to a row.
  level: {
    width: '22%',
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  selected: {
    borderColor: t.colors.accent,
    backgroundColor: t.colors.accentSubtle,
  },
  levelNumber: {
    fontSize: t.fontSize.xl,
    fontWeight: t.fontWeight.bold,
    color: t.colors.text,
  },
  levelElo: {
    fontSize: t.fontSize.sm,
    fontVariant: ['tabular-nums'],
    color: t.colors.textMuted,
  },
  clocks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  clock: {
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  clockLabel: {
    fontSize: t.fontSize.md,
    fontWeight: t.fontWeight.medium,
    color: t.colors.text,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: t.spacing.md,
  },
  switchLabel: {
    fontSize: t.fontSize.xl,
    fontWeight: t.fontWeight.medium,
    color: t.colors.text,
  },
  play: {
    marginTop: t.spacing.xl,
  },
}));
