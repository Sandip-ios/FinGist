import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, useWindowDimensions } from 'react-native';

/**
 * Swipe right to go back (like the iPhone back gesture). The screen follows the finger;
 * letting go past a third of the width, or with a quick flick, closes it. Vertical scrolling
 * inside is not affected: only clearly sideways drags are taken.
 */
export function SwipeToClose({ onClose, visible, children }: { onClose: () => void; visible: boolean; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const close = useRef(onClose);
  close.current = onClose;

  // Back to the normal position each time the screen opens again.
  useEffect(() => { if (visible) x.setValue(0); }, [visible, x]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => g.dx > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderMove: (_, g) => x.setValue(Math.max(0, g.dx)),
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, g) => {
          if (g.dx > width / 3 || (g.vx > 0.6 && g.dx > 40)) {
            Animated.timing(x, { toValue: width, duration: 180, useNativeDriver: false }).start(() => close.current());
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 0 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 0 }).start(),
      }),
    [width, x],
  );

  const shade = x.interpolate({ inputRange: [0, width], outputRange: [0, 0.25], extrapolate: 'clamp' });
  return (
    <Animated.View style={s.fill} {...pan.panHandlers}>
      <Animated.View style={[s.fill, { transform: [{ translateX: x }], shadowOpacity: shade }, s.shadow]}>{children}</Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shadow: { shadowColor: '#000', shadowOffset: { width: -4, height: 0 }, shadowRadius: 12 },
});
