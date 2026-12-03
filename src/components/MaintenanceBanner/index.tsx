import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';

import Icon from '../Icon';
import { useServerMaintenanceStartsAt } from '../../context/ServerMaintenanceContext';
import { useNow } from '../../hooks/useNow';
import { makeStyles, useTheme } from '../../theme';

interface MaintenanceBannerProps {
  /** When the server's maintenance is set to begin, or null for no
   * banner. */
  startsAt: Date | null;
}

/** How long the banner stays away once dismissed: it nags, so a player
 * doesn't forget no new live game can start until maintenance is over. */
export const MAINTENANCE_BANNER_SNOOZE_MS = 60_000;

/** What's shown - one line - and what's read aloud: when it begins, until
 * it has. New live games are refused from the announcement either way. */
export function maintenanceMessage(
  startsAt: Date,
  now: number,
): { text: string; label: string } {
  const label =
    'The server restarts once the live games in progress finish. New live games are paused until then.';
  if (now < startsAt.getTime()) {
    const time = format(startsAt, 'p');
    return {
      text: `Maintenance at ${time} · new live games paused`,
      label: `Server maintenance at ${time}. ${label}`,
    };
  }
  return {
    text: 'Maintenance under way · new live games paused',
    label: `Server maintenance under way. ${label}`,
  };
}

/**
 * The server's maintenance, as a red card. Its ✕ puts it away for a
 * minute: then it's back, until maintenance is over.
 */
const MaintenanceBanner: React.FC<MaintenanceBannerProps> = ({ startsAt }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  // Often enough to change its words as maintenance begins.
  const now = useNow(15_000);
  const [snoozed, setSnoozed] = useState(false);

  useEffect(() => {
    if (!snoozed) return;
    const timer = setTimeout(
      () => setSnoozed(false),
      MAINTENANCE_BANNER_SNOOZE_MS,
    );
    return () => clearTimeout(timer);
  }, [snoozed]);

  if (!startsAt || snoozed) return null;
  const { text, label } = maintenanceMessage(startsAt, now);
  return (
    <View style={styles.banner} testID="maintenance-banner">
      <View
        style={styles.message}
        accessible
        accessibilityRole="alert"
        accessibilityLabel={label}
      >
        <Icon name="wrench-clock" size={18} color={colors.onDanger} />
        <Text
          style={styles.text}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {text}
        </Text>
      </View>
      <Pressable
        onPress={() => setSnoozed(true)}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        testID="maintenance-banner-dismiss"
      >
        <Icon name="close" size={20} color={colors.onDanger} />
      </Pressable>
    </View>
  );
};

export default MaintenanceBanner;

/** How far above the screen's bottom edge (past its safe area) the card
 * floats: just clear of a game's toolbar - 60pt, 44pt buttons with
 * captions or not - and so of the shorter tab bar. A game screen keeps
 * most of its room to spare under the lower player bar, where it then sits
 * without covering it. */
export const MAINTENANCE_NOTICE_BOTTOM = 68;

/**
 * The maintenance card on every screen, for every player - mounted once,
 * beside the screens, so it stays as they change, a game ending included,
 * and its ✕ holds wherever the player goes. It floats over the bottom of
 * the screen, clear of the tab bar or toolbar; what's under it still takes
 * touches around it.
 */
export const MaintenanceNotice: React.FC = () => {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const startsAt = useServerMaintenanceStartsAt();
  return (
    <View
      pointerEvents="box-none"
      testID="maintenance-notice"
      style={[
        styles.notice,
        { bottom: insets.bottom + MAINTENANCE_NOTICE_BOTTOM },
      ]}
    >
      <MaintenanceBanner startsAt={startsAt} />
    </View>
  );
};

const useStyles = makeStyles((t) => ({
  notice: {
    position: 'absolute',
    left: t.spacing.lg,
    right: t.spacing.lg,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.danger,
    ...t.elevation.md,
    shadowColor: t.colors.shadow,
  },
  message: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
  },
  text: {
    flexShrink: 1,
    color: t.colors.onDanger,
    fontSize: t.fontSize.sm,
    fontWeight: t.fontWeight.semibold,
  },
}));
