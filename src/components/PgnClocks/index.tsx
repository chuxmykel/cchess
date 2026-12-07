import { Color } from 'chess.js';
import { Text, View } from 'react-native';

import { makeStyles } from '../../theme';
import { formatClockReading } from '../../utils/clockReading';

interface PgnClocksProps {
  // Each side's time left; null for a side with no time to show.
  clocks: Record<Color, number | null>;
  names: Record<Color, string>;
}

// A pasted game's clocks at the position on the board, as its PGN recorded
// them: white's on the left, black's on the right.
const PgnClocks: React.FC<PgnClocksProps> = ({ clocks, names }) => {
  const styles = useStyles();
  return (
    <View style={styles.row} testID="pgn-clocks">
      {(['w', 'b'] as const).map((color) => (
        <Text
          key={color}
          style={styles.clock}
          numberOfLines={1}
          testID={`pgn-clock-${color}`}
        >
          <Text style={styles.name}>{`${names[color]} `}</Text>
          {clocks[color] === null ? '-' : formatClockReading(clocks[color])}
        </Text>
      ))}
    </View>
  );
};

export default PgnClocks;

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
  },
  clock: {
    flexShrink: 1,
    fontSize: t.fontSize.md,
    fontVariant: ['tabular-nums'],
    fontWeight: t.fontWeight.semibold,
    color: t.colors.text,
  },
  name: {
    fontWeight: t.fontWeight.regular,
    color: t.colors.textMuted,
  },
}));
