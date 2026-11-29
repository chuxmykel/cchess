import { Animated, StyleSheet } from 'react-native';

import { Point } from '../../../types';

const RING_WIDTH = 2;

interface ValidMoveIndicatorProps {
  position: Point;
  squareWidth: number;
  opacity: Animated.Value;
  color: string;
  ringColor?: string;
  testID?: string;
}

const ValidMoveIndicator: React.FC<ValidMoveIndicatorProps> = ({
  position,
  squareWidth,
  opacity,
  color,
  ringColor,
  testID,
}) => {
  // The ring goes around the dot, rather than into it.
  const ringWidth = ringColor ? RING_WIDTH : 0;
  const indicatorDiameter = squareWidth / 3 + ringWidth * 2;
  const offsetToCenter = (squareWidth - indicatorDiameter) / 2;
  return (
    <Animated.View
      pointerEvents="none"
      testID={testID}
      style={{
        ...styles.container,
        backgroundColor: color,
        borderColor: ringColor,
        borderWidth: ringWidth,
        borderRadius: indicatorDiameter / 2,
        top: offsetToCenter,
        left: offsetToCenter,
        height: indicatorDiameter,
        width: indicatorDiameter,
        opacity,
        transform: [{ translateX: position.x }, { translateY: position.y }],
      }}
    />
  );
};

export default ValidMoveIndicator;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
  },
});
