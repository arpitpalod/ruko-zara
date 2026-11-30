import { useMemo, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useT } from '../lib/i18n';
import { E, M, R, T } from '../lib/theme';

/**
 * One card of the quick-vote deck (1 Dec, Arpit's call): drag right for Buy it ("Le le"), left for Skip it
 * ("Rehne de"). Past a third of the screen (or a quick flick) it flies off and `onSwipe` says which way;
 * otherwise it springs back. Built on React Native's own PanResponder + Animated, so no extra library and
 * it works the same on the website (mouse or finger) and on Android. `swipeRef` lets the buttons under the
 * deck send the card off the same way.
 */
export type SwipeSide = 'right' | 'left';

export function SwipeCard({
  children,
  onSwipe,
  swipeRef,
  labels = true,
  testID,
}: {
  children: ReactNode;
  onSwipe: (side: SwipeSide) => void;
  swipeRef?: React.MutableRefObject<((side: SwipeSide) => void) | null>;
  /** The "BUY IT" / "SKIP IT" stamps while dragging (off for the "your turn" card). */
  labels?: boolean;
  testID?: string;
}) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 520);
  const pos = useRef(new Animated.ValueXY()).current;
  const gone = useRef(false);
  const latest = useRef(onSwipe);
  latest.current = onSwipe;

  const fly = (side: SwipeSide, dy = 0) => {
    if (gone.current) return;
    gone.current = true;
    Animated.timing(pos, {
      toValue: { x: (side === 'right' ? 1 : -1) * w * 1.4, y: dy },
      duration: 220,
      useNativeDriver: false,
    }).start(() => latest.current(side));
  };
  if (swipeRef) swipeRef.current = (side) => fly(side);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy * 0.3 }),
        onPanResponderRelease: (_, g) => {
          const far = w / 3;
          if (g.dx > far || g.vx > 0.8) fly('right', g.dy);
          else if (g.dx < -far || g.vx < -0.8) fly('left', g.dy);
          else Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
        },
        onPanResponderTerminate: () =>
          Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [w],
  );

  const rotate = pos.x.interpolate({ inputRange: [-w, 0, w], outputRange: ['-10deg', '0deg', '10deg'] });
  const yes = pos.x.interpolate({ inputRange: [0, w / 4], outputRange: [0, 1], extrapolate: 'clamp' });
  const no = pos.x.interpolate({ inputRange: [-w / 4, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Animated.View
      {...responder.panHandlers}
      testID={testID}
      style={[s.card, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
    >
      {children}
      {labels ? (
        <>
          <Animated.View pointerEvents="none" style={[s.stamp, s.stampYes, { opacity: yes }]}>
            <Text style={[s.stampT, { color: M.yes }]}>{t('card.yes')}</Text>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[s.stamp, s.stampNo, { opacity: no }]}>
            <Text style={[s.stampT, { color: M.no }]}>{t('card.no')}</Text>
          </Animated.View>
        </>
      ) : null}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: M.surfaceContainerLowest,
    borderRadius: R.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: M.outlineVariant,
    padding: 20,
    minHeight: 380,
    ...E[2],
    // On the website: dragging shouldn't select text or drag the photo.
    ...(Platform.OS === 'web' ? ({ userSelect: 'none', cursor: 'grab', touchAction: 'pan-y' } as object) : null),
  },
  stamp: { position: 'absolute', bottom: 28, borderWidth: 3, borderRadius: R.sm, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: M.surfaceContainerLowest },
  stampYes: { left: 20, borderColor: M.yes, transform: [{ rotate: '-12deg' }] },
  stampNo: { right: 20, borderColor: M.no, transform: [{ rotate: '12deg' }] },
  stampT: { ...T.titleLarge, fontWeight: '800' },
});
