import { View, Text } from 'react-native';

import Button from '../Button';
import { makeStyles } from '../../theme';

interface ConnectionErrorProps {
  onRetry: () => void;
}

/** The session couldn't start as the app launched - no connection, or a
 * server that refused or never answered - with a way to try again. */
const ConnectionError: React.FC<ConnectionErrorProps> = ({ onRetry }) => {
  const styles = useStyles();
  return (
    <View style={styles.card} testID="connection-error">
      <View accessible accessibilityRole="alert" style={styles.message}>
        <Text style={styles.title}>{"Couldn't connect"}</Text>
        <Text style={styles.body}>
          Check your internet connection and try again.
        </Text>
      </View>
      <Button
        label="Try again"
        onPress={onRetry}
        style={styles.action}
        testID="connection-retry"
      />
    </View>
  );
};

export default ConnectionError;

const useStyles = makeStyles((t) => ({
  card: {
    marginTop: t.spacing.lg,
    marginHorizontal: t.spacing.lg,
    padding: t.spacing.lg,
    gap: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
  },
  message: {
    gap: t.spacing.sm,
  },
  title: {
    color: t.colors.text,
    fontSize: t.fontSize.xl,
    fontWeight: t.fontWeight.semibold,
  },
  body: {
    fontSize: t.fontSize.base,
    color: t.colors.textSecondary,
  },
  action: {
    alignSelf: 'stretch',
  },
}));
