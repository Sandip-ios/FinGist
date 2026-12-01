import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View, useWindowDimensions } from 'react-native';

/** Width of the touch strip on the left edge that starts the back swipe. */
const EDGE = 22;
/** The strip starts below the header so the back/cancel buttons stay tappable. */
const TOP = 110;

/**
 * Swipe right from the left edge to go back, like the iPhone back gesture. The screen follows the
 * finger; letting go past a third of the width, or with a quick flick, closes it.
 *
 * The gesture starts on a thin invisible strip at the left edge. Lists inside the screen are native
 * scroll views that take over any drag starting on them, so a full-screen gesture would not work.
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
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => x.setValue(Math.max(0, g.dx)),
        onPanResponderRelease: (_, g) => {
          if (g.dx > width / 3 || (g.vx > 0.5 && g.dx > 30)) {
            Animated.timing(x, { toValue: width, duration: 180, useNativeDriver: false }).start(() => close.current());
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 0 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 0 }).start(),
      }),
    [width, x],
  );

  // Shadow only while swiping (a resting full-screen shadow costs drawing time).
  const shade = x.interpolate({ inputRange: [0, 1, width], outputRange: [0, 0.18, 0], extrapolate: 'clamp' });
  return (
    <View style={s.fill}>
      <Animated.View style={[s.fill, s.shadow, { transform: [{ translateX: x }], shadowOpacity: shade }]}>
        {children}
        <View style={s.edge} {...pan.panHandlers} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shadow: { shadowColor: '#000', shadowOffset: { width: -4, height: 0 }, shadowRadius: 12 },
  edge: { position: 'absolute', left: 0, top: TOP, bottom: 0, width: EDGE },
});
