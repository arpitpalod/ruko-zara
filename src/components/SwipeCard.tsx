import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, useWindowDimensions, Vibration, View } from 'react-native';
import { useT } from '../lib/i18n';
import { E, M, R, T } from '../lib/theme';
import { ChevronDown, ChevronUp } from './Icon';

/**
 * One card of the deck (1 Dec): drag right for Buy it ("Le le"), left for Skip it ("Rehne de"). While
 * dragging, the card tints green or red and the stamp lands, more the further it goes; past a third of the
 * screen (or a quick flick) it counts and flies off, otherwise it springs back. Android phones buzz at that
 * point (iPhone browsers can't vibrate).
 *
 * The reason is picked during the same drag (Arpit, 1 Dec: stopping the swipe to ask felt bad). Once the
 * card is a little way out, that side's reasons appear, and letting go votes with the one lit up. A fast
 * flick lets go before they appear: a vote without a reason. Three ways to show them, tried on dev:
 * - `rail`: down the edge the card is moving to; the finger's height picks one.
 * - `fan`: an arc around the thumb; the angle of the drag picks one.
 * - `dial`: on the stamp itself; moving the thumb up or down changes it.
 * `dragX` mirrors the drag for the buttons and the card behind.
 * Built on React Native's own PanResponder + Animated, so it works the same on the website and Android.
 */
export type SwipeSide = 'right' | 'left';
export type ReasonMode = 'rail' | 'fan' | 'dial';
/** Which way to show reasons, from the link it was opened with (?reasons=fan|dial; rail otherwise). Read
 *  once when the app starts, since moving between screens drops the query from the address. */
export const reasonModeFromLink: ReasonMode = (() => {
  try {
    const q = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search).get('reasons') : null;
    return q === 'fan' || q === 'dial' ? q : 'rail';
  } catch {
    return 'rail';
  }
})();
/** Inside a card: true right after a drag, so letting go of a short drag isn't taken as a tap. */
const JustDragged = createContext<() => boolean>(() => false);
export const useJustDragged = () => useContext(JustDragged);

export type SwipeControl = { swipe: (side: SwipeSide) => void };
type Pick = { side: SwipeSide; idx: number };

export function SwipeCard({
  children,
  onSwipe,
  onGone,
  ctl,
  dragX,
  labels = true,
  reasons,
  blocked,
  onBlocked,
  height,
  testID,
}: {
  children: ReactNode;
  /** It counts: which way, and which reason was lit up (index into that side's list) or null. */
  onSwipe: (side: SwipeSide, reason: number | null) => void;
  /** The card has flown off. */
  onGone?: (side: SwipeSide) => void;
  ctl?: React.MutableRefObject<SwipeControl | null>;
  dragX?: Animated.Value;
  labels?: boolean;
  /** That side's reason labels and how to show them. Leave out for cards without reasons. */
  reasons?: { mode: ReasonMode; right: string[]; left: string[] };
  /** A swipe that counts springs back instead (a guest out of free votes). */
  blocked?: boolean;
  onBlocked?: () => void;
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
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const frame = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const [pick, setPick] = useState<(Pick & { sx: number; sy: number }) | null>(null);
  const picked = useRef<Pick | null>(null);
  const revealDy = useRef(0);
  const cb = useRef({ onSwipe, onGone, reasons, blocked, onBlocked });
  cb.current = { onSwipe, onGone, reasons, blocked, onBlocked };

  useEffect(() => {
    dragX?.setValue(0);
    const id = pos.x.addListener(({ value }) => dragX?.setValue(value));
    return () => pos.x.removeListener(id);
  }, [pos, dragX]);

  const buzz = () => {
    if (Platform.OS === 'ios') return; // the iPhone app's Vibration ignores the length
    try {
      Vibration.vibrate(10);
    } catch {
      /* not allowed here: no buzz */
    }
  };
  const clear = () => {
    picked.current = null;
    setPick(null);
  };
  const spring = () => {
    clear();
    Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 7, tension: 60, useNativeDriver: false }).start();
  };
  const decide = (side: SwipeSide, dy = 0) => {
    if (gone.current) return;
    if (cb.current.blocked) {
      spring();
      return cb.current.onBlocked?.();
    }
    const reason = picked.current?.side === side ? picked.current.idx : null;
    gone.current = true;
    clear();
    cb.current.onSwipe(side, reason);
    Animated.timing(pos, {
      toValue: { x: (side === 'right' ? 1 : -1) * w * 1.5, y: dy + 40 },
      duration: 260,
      useNativeDriver: false,
    }).start(() => cb.current.onGone?.(side));
  };
  if (ctl)
    ctl.current = {
      swipe: (side) => {
        buzz();
        decide(side);
      },
    };

  // Which reason the finger is on, for each way of showing them.
  const which = (g: { dx: number; dy: number; moveY: number }, n: number) => {
    const f = frame.current;
    if (cb.current.reasons?.mode === 'fan') {
      const angle = Math.max(-49, Math.min(49, (Math.atan2(g.dy, Math.abs(g.dx)) * 180) / Math.PI));
      return Math.min(n - 1, Math.floor(((angle + 50) / 100) * n));
    }
    if (cb.current.reasons?.mode === 'dial') {
      return Math.max(0, Math.min(n - 1, Math.round((g.dy - revealDy.current) / 38)));
    }
    const y = g.moveY - f.y; // rail: the slot nearest the finger's height
    let best = 0;
    for (let i = 0; i < n; i++) if (Math.abs(railY(i, n, f.h) - y) < Math.abs(railY(best, n, f.h) - y)) best = i;
    return best;
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        // Sideways wins over the card's own up-down scrolling; once dragging, the card keeps the finger.
        onMoveShouldSetPanResponderCapture: (_, g) => !gone.current && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          buzzed.current = false;
          box.current?.measureInWindow((x: number, y: number, bw: number, bh: number) => (frame.current = { x, y, w: bw, h: bh }));
        },
        onPanResponderMove: (_, g) => {
          pos.setValue({ x: g.dx, y: g.dy * 0.3 });
          movedAt.current = Date.now();
          const past = Math.abs(g.dx) > far;
          if (past && !buzzed.current) buzz();
          buzzed.current = past;
          const rs = cb.current.reasons;
          if (!rs) return;
          const side: SwipeSide = g.dx > 0 ? 'right' : 'left';
          if (Math.abs(g.dx) < far * 0.4) {
            if (picked.current) clear();
            return;
          }
          const n = rs[side].length;
          if (!picked.current || picked.current.side !== side) revealDy.current = g.dy;
          const f = frame.current;
          const idx = which(g, n);
          if (picked.current?.side !== side || picked.current.idx !== idx) {
            if (picked.current) buzz();
            picked.current = { side, idx };
            setPick({ side, idx, sx: g.x0 - f.x, sy: g.y0 - f.y });
          }
        },
        onPanResponderRelease: (_, g) => {
          movedAt.current = Date.now();
          // A flick counts only if it's still out that way (dragging back to the middle and letting go doesn't).
          if (g.dx > far || (g.vx > 0.8 && g.dx > far * 0.25)) decide('right', g.dy);
          else if (g.dx < -far || (g.vx < -0.8 && g.dx < -far * 0.25)) decide('left', g.dy);
          else spring();
        },
        onPanResponderTerminate: () => spring(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [far],
  );

  const rotate = pos.x.interpolate({ inputRange: [-w, 0, w], outputRange: ['-12deg', '0deg', '12deg'] });
  const clamp = 'clamp' as const;
  const tintYes = pos.x.interpolate({ inputRange: [0, far], outputRange: [0, 0.22], extrapolate: clamp });
  const tintNo = pos.x.interpolate({ inputRange: [-far, 0], outputRange: [0.22, 0], extrapolate: clamp });
  const stampYes = pos.x.interpolate({ inputRange: [far * 0.15, far * 0.7], outputRange: [0, 1], extrapolate: clamp });
  const stampNo = pos.x.interpolate({ inputRange: [-far * 0.7, -far * 0.15], outputRange: [1, 0], extrapolate: clamp });
  const landYes = pos.x.interpolate({ inputRange: [0, far], outputRange: [1.6, 1], extrapolate: clamp });
  const landNo = pos.x.interpolate({ inputRange: [-far, 0], outputRange: [1, 1.6], extrapolate: clamp });
  const mode = reasons?.mode;
  const dialOn = (side: SwipeSide) => mode === 'dial' && pick?.side === side;

  const stamp = (side: SwipeSide) => {
    const yes = side === 'right';
    const color = yes ? M.yes : M.no;
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          s.stamp,
          yes ? s.stampYes : s.stampNo,
          { opacity: yes ? stampYes : stampNo, transform: [{ rotate: yes ? '-14deg' : '14deg' }, { scale: yes ? landYes : landNo }] },
        ]}
      >
        {dialOn(side) && pick!.idx > 0 ? <ChevronUp size={18} color={color} strokeWidth={3} /> : null}
        <Text style={[s.stampT, { color }]}>{t(yes ? 'card.yes' : 'card.no')}</Text>
        {dialOn(side) ? (
          <Text style={[s.dialT, { color }]} testID="reason-picked">
            {reasons![side][pick!.idx]}
          </Text>
        ) : null}
        {dialOn(side) && pick!.idx < reasons![side].length - 1 ? <ChevronDown size={18} color={color} strokeWidth={3} /> : null}
      </Animated.View>
    );
  };

  return (
    <>
      <Animated.View
        {...responder.panHandlers}
        testID={testID}
        style={[s.card, { height, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
      >
        <JustDragged.Provider value={justDragged}>{children}</JustDragged.Provider>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: M.yes, opacity: tintYes }]} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: M.no, opacity: tintNo }]} />
        {labels ? (
          <>
            {stamp('right')}
            {stamp('left')}
          </>
        ) : null}
      </Animated.View>
      {/* The rail and the fan sit still while the card moves under them. */}
      <View ref={box} pointerEvents="none" style={[s.over, { height }]}>
        {pick && reasons && mode !== 'dial' ? <Reasons mode={mode!} pick={pick} labels={reasons[pick.side]} f={frame.current} h={height} /> : null}
      </View>
    </>
  );
}

/** Rail slots run from under the stamp to just above the buttons. */
const railY = (i: number, n: number, h: number) => h * (0.32 + (0.52 * i) / Math.max(1, n - 1));

function Reasons({ mode, pick, labels, f, h }: { mode: ReasonMode; pick: Pick & { sx: number; sy: number }; labels: string[]; f: { w: number }; h: number }) {
  const yes = pick.side === 'right';
  const n = labels.length;
  const W = 150;
  return (
    <>
      {labels.map((label, i) => {
        let left: number;
        let top: number;
        if (mode === 'fan') {
          const a = ((-50 + ((i + 0.5) * 100) / n) * Math.PI) / 180;
          const r = 120;
          const cx = pick.sx + (yes ? 1 : -1) * r * Math.cos(a);
          const cy = pick.sy + r * Math.sin(a);
          left = Math.max(4, Math.min(f.w - W - 4, cx - W / 2));
          top = Math.max(8, Math.min(h - 52, cy - 22));
        } else {
          left = yes ? f.w - W - 6 : 6;
          top = railY(i, n, h) - 22;
        }
        const on = i === pick.idx;
        return (
          <View
            key={label}
            testID={on ? 'reason-picked' : undefined}
            style={[
              s.pill,
              { left, top, width: W, borderColor: yes ? M.yes : M.no },
              on ? { backgroundColor: yes ? M.yes : M.no, transform: [{ scale: 1.08 }] } : null,
            ]}
          >
            <Text style={[s.pillT, { color: on ? '#FFFFFF' : yes ? M.onYesContainer : M.onNoContainer }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        );
      })}
    </>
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
  over: { position: 'absolute', top: 0, left: 0, right: 0 },
  stamp: { position: 'absolute', top: 26, alignItems: 'center', borderWidth: 4, borderRadius: R.sm, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.94)' },
  stampYes: { left: 20, borderColor: M.yes },
  stampNo: { right: 20, borderColor: M.no },
  stampT: { ...T.headline, fontWeight: '900', letterSpacing: 0.5 },
  dialT: { ...T.titleMedium, fontWeight: '800' },
  pill: { position: 'absolute', height: 44, borderRadius: R.full, borderWidth: 2, backgroundColor: M.surfaceContainerLowest, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, ...E[2] },
  pillT: { ...T.labelLarge, fontWeight: '700' },
});
