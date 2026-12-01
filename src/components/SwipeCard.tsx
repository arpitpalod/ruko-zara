import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, useWindowDimensions, Vibration } from 'react-native';
import { useT } from '../lib/i18n';
import { E, M, R, T } from '../lib/theme';

/**
 * One card of the deck (1 Dec, Arpit's call): drag right for Buy it ("Le le"), left for Skip it
 * ("Rehne de"). While dragging, the card tints green or red and the stamp lands, more the further it goes;
 * past a third of the screen (or a quick flick) it counts, otherwise it springs back. Android phones give a
 * short buzz at that point (iPhone browsers can't vibrate).
 *
 * `hold` (an arzi): once it counts, the card settles back, still tinted, and waits for the reason sheet
 * (`sheet`); `ctl.fly` then sends it off. Without `hold` (Your turn, Did you buy it) it flies off at once.
 * `dragX` mirrors the drag for the buttons below and the card behind.
 * Built on React Native's own PanResponder + Animated, so it works the same on the website and Android.
 */
export type SwipeSide = 'right' | 'left';
/** Inside a card: true right after a drag, so letting go of a short drag isn't taken as a tap. */
const JustDragged = createContext<() => boolean>(() => false);
export const useJustDragged = () => useContext(JustDragged);

export type SwipeControl = { swipe: (side: SwipeSide) => void; fly: (side: SwipeSide) => void; back: () => void };

export function SwipeCard({
  children,
  onSwipe,
  onGone,
  ctl,
  hold = false,
  held = null,
  dragX,
  labels = true,
  sheet,
  height,
  testID,
}: {
  children: ReactNode;
  /** It counts: which way. With `hold` the card waits; without, this comes once it has flown off. */
  onSwipe: (side: SwipeSide) => void;
  /** A held card has flown off after `ctl.fly`. */
  onGone?: (side: SwipeSide) => void;
  ctl?: React.MutableRefObject<SwipeControl | null>;
  hold?: boolean;
  /** The reason sheet is open for this side: tint stays, dragging is off. */
  held?: SwipeSide | null;
  dragX?: Animated.Value;
  labels?: boolean;
  sheet?: ReactNode;
  height: number;
  testID?: string;
}) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 520);
  const far = w / 3;
  const pos = useRef(new Animated.ValueXY()).current;
  const gone = useRef(false);
  const buzzed = useRef(false);
  const movedAt = useRef(0);
  const justDragged = useRef(() => Date.now() - movedAt.current < 500).current;
  const cb = useRef({ onSwipe, onGone, hold, held });
  cb.current = { onSwipe, onGone, hold, held };

  useEffect(() => {
    dragX?.setValue(0);
    const id = pos.x.addListener(({ value }) => dragX?.setValue(value));
    return () => pos.x.removeListener(id);
  }, [pos, dragX]);

  const buzz = () => {
    if (Platform.OS === 'ios') return; // the iPhone app's Vibration ignores the length
    try {
      Vibration.vibrate(12);
    } catch {
      /* not allowed here: no buzz */
    }
  };
  const spring = (x: number) =>
    Animated.spring(pos, { toValue: { x, y: 0 }, friction: 7, tension: 60, useNativeDriver: false }).start();
  const fly = (side: SwipeSide, dy = 0) => {
    if (gone.current) return;
    gone.current = true;
    Animated.timing(pos, {
      toValue: { x: (side === 'right' ? 1 : -1) * w * 1.5, y: dy + 40 },
      duration: 260,
      useNativeDriver: false,
    }).start(() => (cb.current.hold ? cb.current.onGone?.(side) : cb.current.onSwipe(side)));
  };
  const decide = (side: SwipeSide, dy = 0) => {
    if (!cb.current.hold) return fly(side, dy);
    spring(side === 'right' ? 14 : -14); // leans the way they chose while they pick the reason
    cb.current.onSwipe(side);
  };
  if (ctl)
    ctl.current = {
      swipe: (side) => {
        buzz();
        decide(side);
      },
      fly: (side) => fly(side),
      back: () => spring(0),
    };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        // Sideways wins over the card's own up-down scrolling; once dragging, the card keeps the finger.
        onMoveShouldSetPanResponderCapture: (_, g) =>
          !cb.current.held && !gone.current && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          buzzed.current = false;
        },
        onPanResponderMove: (_, g) => {
          pos.setValue({ x: g.dx, y: g.dy * 0.3 });
          movedAt.current = Date.now();
          const past = Math.abs(g.dx) > far;
          if (past && !buzzed.current) buzz();
          buzzed.current = past;
        },
        onPanResponderRelease: (_, g) => {
          movedAt.current = Date.now();
          if (g.dx > far || g.vx > 0.8) decide('right', g.dy);
          else if (g.dx < -far || g.vx < -0.8) decide('left', g.dy);
          else spring(0);
        },
        onPanResponderTerminate: () => spring(0),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [far],
  );

  const rotate = pos.x.interpolate({ inputRange: [-w, 0, w], outputRange: ['-12deg', '0deg', '12deg'] });
  const clamp = 'clamp' as const;
  const tintYes = held === 'right' ? 0.08 : pos.x.interpolate({ inputRange: [0, far], outputRange: [0, 0.22], extrapolate: clamp });
  const tintNo = held === 'left' ? 0.08 : pos.x.interpolate({ inputRange: [-far, 0], outputRange: [0.22, 0], extrapolate: clamp });
  const stampYes = pos.x.interpolate({ inputRange: [far * 0.15, far * 0.7], outputRange: [0, 1], extrapolate: clamp });
  const stampNo = pos.x.interpolate({ inputRange: [-far * 0.7, -far * 0.15], outputRange: [1, 0], extrapolate: clamp });
  const landYes = pos.x.interpolate({ inputRange: [0, far], outputRange: [1.6, 1], extrapolate: clamp });
  const landNo = pos.x.interpolate({ inputRange: [-far, 0], outputRange: [1, 1.6], extrapolate: clamp });

  return (
    <Animated.View
      {...responder.panHandlers}
      testID={testID}
      style={[s.card, { height, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
    >
      <JustDragged.Provider value={justDragged}>{children}</JustDragged.Provider>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: M.yes, opacity: tintYes }]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: M.no, opacity: tintNo }]} />
      {labels && !held ? (
        <>
          <Animated.View pointerEvents="none" style={[s.stamp, s.stampYes, { opacity: stampYes, transform: [{ rotate: '-14deg' }, { scale: landYes }] }]}>
            <Text style={[s.stampT, { color: M.yes }]}>{t('card.yes')}</Text>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[s.stamp, s.stampNo, { opacity: stampNo, transform: [{ rotate: '14deg' }, { scale: landNo }] }]}>
            <Text style={[s.stampT, { color: M.no }]}>{t('card.no')}</Text>
          </Animated.View>
        </>
      ) : null}
      {sheet}
    </Animated.View>
  );
}

/** The card's look, also used for the card waiting behind it. */
export const cardStyle = {
  backgroundColor: M.surfaceContainerLowest,
  borderRadius: R.xl,
  overflow: 'hidden' as const,
  ...E[3],
};

const s = StyleSheet.create({
  card: {
    ...cardStyle,
    // On the website: dragging shouldn't select text or drag the photo; up-down still scrolls the page.
    ...(Platform.OS === 'web' ? ({ userSelect: 'none', cursor: 'grab', touchAction: 'pan-y' } as object) : null),
  },
  stamp: { position: 'absolute', top: 26, borderWidth: 4, borderRadius: R.sm, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.92)' },
  stampYes: { left: 20, borderColor: M.yes },
  stampNo: { right: 20, borderColor: M.no },
  stampT: { ...T.headline, fontWeight: '900', letterSpacing: 0.5 },
});

