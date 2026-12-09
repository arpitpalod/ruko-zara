import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, Text, useWindowDimensions, Vibration, View } from 'react-native';
import { useT } from '../lib/i18n';
import { E, M, R, T } from '../lib/theme';

/**
 * One card of the deck (1 Dec): drag right for Buy it ("Le le"), left for Skip it ("Rehne de"). While
 * dragging, the card tints green or red and the stamp lands, more the further it goes; past a third of the
 * screen (or a quick flick that's still out that way) it counts and flies off, otherwise it springs back.
 * Android phones buzz at that point (iPhone browsers can't vibrate).
 *
 * The reason is picked in the same drag (Arpit, 1 Dec: stopping the swipe to ask felt bad; out of six
 * versions tried on dev he chose this one, "rail, hold to pick"). Once the card is a little way out, that
 * side's reasons appear down the edge it's moving to, none lit. Since 4 Dec (Arpit: "instant") the reason at
 * the finger's height is picked at once (Android buzzes) and the stamp shows it; moving to another reason
 * picks that one instead; it stays picked until then. Letting go votes with the picked reason, or none;
 * letting go while on a reason votes even if the card isn't a third of the way out yet.
 * Moving back towards the middle clears it. `dragX` mirrors the drag for the buttons and the card behind.
 * Built on React Native's own PanResponder + Animated, so it works the same on the website and Android.
 *
 * Inside Reddit's own browser (10 Dec) a right swipe is also Reddit's swipe to close it: Reddit slides the
 * whole page with the finger, so the card, which only sees the page, went left and voted Skip it. The finger's
 * place on the screen (`screenX`) keeps following the finger, so when the card goes one way and the finger the
 * other, it's the page that's moving: the card goes back and nothing counts. Dev site first (Arpit, 10 Dec);
 * on dev, `?dragdebug=1` shows both numbers while dragging.
 */
export type SwipeSide = 'right' | 'left';
/** Inside a card: true right after a drag, so letting go of a short drag isn't taken as a tap. */
const JustDragged = createContext<() => boolean>(() => false);
export const useJustDragged = () => useContext(JustDragged);

export type SwipeKey = 'left' | 'right' | 'up' | 'down' | 'enter' | 'escape';
export type SwipeControl = {
  swipe: (side: SwipeSide) => void;
  /** Keyboard (3 Dec, Arpit): returns true when the key did something. */
  key?: (k: SwipeKey) => boolean;
  /** A small wiggle right then left, to show the card moves (first-timers, 4 Dec). */
  nudge?: () => void;
};
type Pick = { side: SwipeSide; idx: number };
/** Dev site only: `?dragdebug=1` shows how far the finger and the page have moved while dragging. */
const DRAG_DEBUG =
  process.env.EXPO_PUBLIC_APP_ENV === 'dev' && typeof location !== 'undefined' && /[?&]dragdebug=1/.test(location.search);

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
  enterFrom,
  height,
  tall,
  onGrab,
  testID,
}: {
  children: ReactNode;
  /** It counts: which way, and the locked reason (index into that side's list) or null. */
  onSwipe: (side: SwipeSide, reason: number | null) => void;
  /** The card has flown off. */
  onGone?: (side: SwipeSide) => void;
  ctl?: React.MutableRefObject<SwipeControl | null>;
  dragX?: Animated.Value;
  labels?: boolean;
  /** Each side's reason labels. Leave out for cards without reasons. */
  reasons?: { right: string[]; left: string[] };
  /** A swipe that counts springs back instead (a guest out of free votes). */
  blocked?: boolean;
  onBlocked?: () => void;
  /** Brought back with the back button: slides in from the side it left by. */
  enterFrom?: SwipeSide;
  /** Fixed height (deck). Left out: as tall as its content (the arzi page). */
  height?: number;
  /**
   * A card taller than the screen that scrolls with the page (the arzi page, 3 Dec, Arpit: "after enlarging
   * the card, the user can still move it, like the deck"). The stamp and reasons go in the part of the card
   * that's on screen, between the header and the opinion box.
   */
  tall?: boolean;
  /** A finger has started dragging the card (the practice card stops its own demo). */
  onGrab?: () => void;
  testID?: string;
}) {
  const { t } = useT();
  const { width, height: winH } = useWindowDimensions();
  const w = Math.min(width, 520);
  const far = w / 3;
  const pos = useRef(new Animated.ValueXY()).current;
  const gone = useRef(false);
  const buzzed = useRef(false);
  const movedAt = useRef(0);
  const justDragged = useRef(() => Date.now() - movedAt.current < 500).current;
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const frame = useRef({ x: 0, y: 0, w: 0, h: 0 });
  // On screen while dragging: the side, the locked reason (-1: none) and the one being rested on.
  const [pick, setPick] = useState<{ side: SwipeSide; idx: number; hover: number | null } | null>(null);
  const picked = useRef<Pick | null>(null);
  const hover = useRef<Pick | null>(null);
  const shown = useRef<SwipeSide | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fill = useRef(new Animated.Value(0)).current;
  // The page moved under the finger during this drag (see the top): set by the touch listeners below.
  const pageMoved = useRef(false);
  const dropped = useRef(false);
  const touch0 = useRef<{ id: number; sx: number; cx: number } | null>(null);
  const [dbg, setDbg] = useState<string | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const start = (e: TouchEvent) => {
      const f = e.touches[0];
      if (!f || e.touches.length > 1) return;
      touch0.current = { id: f.identifier, sx: f.screenX, cx: f.clientX };
      pageMoved.current = false;
      dropped.current = false;
      if (DRAG_DEBUG) setDbg(null);
    };
    const move = (e: TouchEvent) => {
      const s0 = touch0.current;
      const f = s0 ? Array.from(e.touches).find((x) => x.identifier === s0.id) : null;
      if (!s0 || !f) return;
      const onScreen = f.screenX - s0.sx;
      const onPage = f.clientX - s0.cx;
      // Opposite ways by more than a wobble. Same way at a different scale (screens that count in device
      // pixels) is not the page moving, so it never stops a normal swipe.
      if (Math.abs(onScreen) > 24 && Math.abs(onPage) > 24 && Math.sign(onScreen) !== Math.sign(onPage)) pageMoved.current = true;
      if (DRAG_DEBUG) setDbg(`finger ${Math.round(onScreen)} · page ${Math.round(onPage)}${pageMoved.current ? ' · page moved, no vote' : ''}`);
    };
    const opts = { capture: true, passive: true } as const;
    window.addEventListener('touchstart', start, opts);
    window.addEventListener('touchmove', move, opts);
    return () => {
      window.removeEventListener('touchstart', start, opts);
      window.removeEventListener('touchmove', move, opts);
    };
  }, []);
  const cb = useRef({ onSwipe, onGone, reasons, blocked, onBlocked, onGrab });
  cb.current = { onSwipe, onGone, reasons, blocked, onBlocked, onGrab };

  useEffect(() => {
    dragX?.setValue(0);
    const id = pos.x.addListener(({ value }) => dragX?.setValue(value));
    if (enterFrom) {
      pos.setValue({ x: (enterFrom === 'right' ? 1 : -1) * w * 1.2, y: 30 });
      Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 8, tension: 50, useNativeDriver: false }).start();
    }
    return () => pos.x.removeListener(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, dragX]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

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
    hover.current = null;
    shown.current = null;
    if (timer.current) clearTimeout(timer.current);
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
  // Keyboard (3 Dec, Arpit: "arrow keys to pick the reason too"): ← / → leans the card that way and shows
  // that side's reasons; ↓ / ↑ move through them (↑ past the first: no reason); the same arrow again or
  // Enter votes; the other arrow or Esc puts the card back.
  const peek = (side: SwipeSide) => {
    box.current?.measureInWindow((x: number, y: number, bw: number, bh: number) => {
      frame.current = { x, y, w: bw, h: bh };
      bandNow.current = bandOf(frame.current);
      setBand(bandNow.current);
    });
    picked.current = null;
    hover.current = null;
    shown.current = side;
    fill.setValue(1);
    setPick({ side, idx: -1, hover: null });
    Animated.spring(pos, { toValue: { x: (side === 'right' ? 1 : -1) * far * 0.6, y: 0 }, friction: 8, tension: 70, useNativeDriver: false }).start();
  };
  const key = (k: SwipeKey): boolean => {
    if (gone.current) return false;
    const open = shown.current;
    const rs = cb.current.reasons;
    if (!open) {
      if (k !== 'left' && k !== 'right') return false;
      if (!rs) {
        decide(k);
        return true;
      }
      peek(k);
      return true;
    }
    if (k === 'enter' || k === open) {
      decide(open);
      return true;
    }
    if (k === 'escape' || k === 'left' || k === 'right') {
      spring();
      return true;
    }
    const n = rs ? rs[open].length : 0;
    const cur = picked.current?.side === open ? picked.current.idx : -1;
    const next = k === 'down' ? Math.min(n - 1, cur + 1) : Math.max(-1, cur - 1);
    picked.current = next < 0 ? null : { side: open, idx: next };
    hover.current = next < 0 ? null : { side: open, idx: next };
    setPick({ side: open, idx: next, hover: next < 0 ? null : next });
    return true;
  };
  const nudge = () => {
    if (gone.current || shown.current) return;
    Animated.sequence([
      Animated.timing(pos, { toValue: { x: far * 0.45, y: 0 }, duration: 260, useNativeDriver: false }),
      Animated.timing(pos, { toValue: { x: -far * 0.35, y: 0 }, duration: 340, useNativeDriver: false }),
      Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, tension: 70, useNativeDriver: false }),
    ]).start();
  };
  if (ctl)
    ctl.current = {
      swipe: (side) => {
        buzz();
        decide(side);
      },
      key,
      nudge,
    };

  // Where the reasons go, measured from the card's top: the whole card on the deck; on a tall card, the part
  // of it that's on screen (under the header, above the opinion box).
  const [band, setBand] = useState({ top: 0, h: height ?? 0 });
  const bandOf = (f: { y: number; h: number }) => {
    if (!tall) return { top: 0, h: f.h };
    const top = Math.max(f.y, 72);
    const bottom = Math.min(f.y + f.h, winH - 96);
    return { top: top - f.y, h: Math.max(220, bottom - top) };
  };
  const bandNow = useRef(band);
  // The reason at the finger's height, if it's on one.
  const onTarget = (moveY: number, n: number): number | null => {
    const f = frame.current;
    const y = moveY - f.y;
    const b = bandNow.current;
    for (let i = 0; i < n; i++) if (Math.abs(b.top + railY(i, n, b.h) - y) <= 24) return i;
    return null;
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
          cb.current.onGrab?.();
          pos.stopAnimation();
          box.current?.measureInWindow((x: number, y: number, bw: number, bh: number) => {
            frame.current = { x, y, w: bw, h: bh };
            bandNow.current = bandOf(frame.current);
            setBand(bandNow.current);
          });
        },
        onPanResponderMove: (_, g) => {
          if (pageMoved.current) {
            // Once: back to the middle, reasons away; the rest of this drag is ignored.
            if (!dropped.current) spring();
            dropped.current = true;
            return;
          }
          pos.setValue({ x: g.dx, y: g.dy * 0.3 });
          movedAt.current = Date.now();
          const past = Math.abs(g.dx) > far;
          if (past && !buzzed.current) buzz();
          buzzed.current = past;
          const rs = cb.current.reasons;
          if (!rs) return;
          const side: SwipeSide = g.dx > 0 ? 'right' : 'left';
          if (Math.abs(g.dx) < far * 0.4) {
            if (shown.current) clear();
            return;
          }
          const fresh = shown.current !== side;
          shown.current = side;
          if (picked.current && picked.current.side !== side) picked.current = null;
          const target = onTarget(g.moveY, rs[side].length);
          const was = hover.current?.side === side ? hover.current.idx : null;
          if (!fresh && target === was) return;
          hover.current = target === null ? null : { side, idx: target };
          // The reason under the finger is picked at once (4 Dec, Arpit: "instant"; the card only goes when you
          // let go, so a reason you've dragged to is meant). It stays picked until another one or the middle.
          if (target !== null && !(picked.current?.side === side && picked.current.idx === target)) {
            picked.current = { side, idx: target };
            buzz();
          }
          fill.setValue(1);
          setPick({ side, idx: picked.current?.side === side ? picked.current.idx : -1, hover: target });
        },
        onPanResponderRelease: (_, g) => {
          movedAt.current = Date.now();
          if (pageMoved.current) {
            pageMoved.current = false;
            return spring();
          }
          // Letting go with the finger on a reason votes, however far the card is (Arpit, 1 Dec); the reason
          // counts only if it was locked.
          const side = shown.current;
          if (side && (picked.current?.side === side || hover.current?.side === side)) return decide(side, g.dy);
          // A flick counts only if it's still out that way (dragging back to the middle and letting go doesn't).
          if (g.dx > far || (g.vx > 0.8 && g.dx > far * 0.25)) decide('right', g.dy);
          else if (g.dx < -far || (g.vx < -0.8 && g.dx < -far * 0.25)) decide('left', g.dy);
          else spring();
        },
        onPanResponderTerminate: () => {
          pageMoved.current = false;
          spring();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [far],
  );

  // A tall card turns less: it pivots on its middle, far below the part on screen.
  const tilt = tall ? 4 : 12;
  const rotate = pos.x.interpolate({ inputRange: [-w, 0, w], outputRange: [`-${tilt}deg`, '0deg', `${tilt}deg`] });
  const clamp = 'clamp' as const;
  const tintYes = pos.x.interpolate({ inputRange: [0, far], outputRange: [0, 0.22], extrapolate: clamp });
  const tintNo = pos.x.interpolate({ inputRange: [-far, 0], outputRange: [0.22, 0], extrapolate: clamp });
  const stampYes = pos.x.interpolate({ inputRange: [far * 0.15, far * 0.7], outputRange: [0, 1], extrapolate: clamp });
  const stampNo = pos.x.interpolate({ inputRange: [-far * 0.7, -far * 0.15], outputRange: [1, 0], extrapolate: clamp });
  const landYes = pos.x.interpolate({ inputRange: [0, far], outputRange: [1.6, 1], extrapolate: clamp });
  const landNo = pos.x.interpolate({ inputRange: [-far, 0], outputRange: [1, 1.6], extrapolate: clamp });

  // The stamp under the thumb repeats the locked reason, since the thumb may cover the pill.
  const stamp = (side: SwipeSide) => {
    const yes = side === 'right';
    const color = yes ? M.yes : M.no;
    const locked = pick?.side === side && pick.idx >= 0 ? pick.idx : null;
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          s.stamp,
          { top: band.top + 26 },
          yes ? s.stampYes : s.stampNo,
          { opacity: yes ? stampYes : stampNo, transform: [{ rotate: yes ? '-14deg' : '14deg' }, { scale: yes ? landYes : landNo }] },
        ]}
      >
        <Text style={[s.stampT, { color }]}>{t(yes ? 'card.yes' : 'card.no')}</Text>
        {locked !== null && reasons ? (
          <Text style={[s.stampR, { color }]} testID="reason-picked">
            ✓ {reasons[side][locked]}
          </Text>
        ) : null}
      </Animated.View>
    );
  };

  return (
    <>
      <Animated.View
        {...responder.panHandlers}
        testID={testID}
        style={[s.card, height != null ? { height } : null, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}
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
      {/* The reasons stay still down the edge while the card moves under them. */}
      <View ref={box} pointerEvents="none" style={[s.over, height != null ? { height } : { bottom: 0 }]}>
        {pick && reasons ? <Rail pick={pick} labels={reasons[pick.side]} fw={frame.current.w} top={band.top} h={band.h} fill={fill} /> : null}
        {DRAG_DEBUG && dbg ? (
          <Text style={s.dbg} testID="drag-debug">
            {dbg}
          </Text>
        ) : null}
      </View>
    </>
  );
}

/** Rail slots run from below the stamp (which can show a two-line reason) to just above the buttons. */
const railY = (i: number, n: number, h: number) => h * (0.42 + (0.46 * i) / Math.max(1, n - 1));

function Rail({ pick, labels, fw, top, h, fill }: { pick: { side: SwipeSide; idx: number; hover: number | null }; labels: string[]; fw: number; top: number; h: number; fill: Animated.Value }) {
  const yes = pick.side === 'right';
  const n = labels.length;
  const W = 224;
  const color = yes ? M.yes : M.no;
  return (
    <>
      {labels.map((label, i) => {
        const on = i === pick.idx;
        const filling = !on && pick.hover === i;
        return (
          // A fixed-width slot (for placing), the pill inside sized to its words so none gets cut.
          <View key={label} style={[s.slot, { left: yes ? fw - W - 6 : 6, top: top + railY(i, n, h) - 22, width: W, alignItems: yes ? 'flex-end' : 'flex-start' }]}>
            <View
              testID={on ? 'reason-locked' : filling ? 'reason-filling' : undefined}
              style={[
                s.pill,
                { borderColor: color },
                on ? { backgroundColor: color, transform: [{ scale: 1.06 }] } : null,
                filling ? { transform: [{ scale: 1.04 }], borderWidth: 3 } : null,
              ]}
            >
              {filling ? (
                <Animated.View
                  style={[StyleSheet.absoluteFill, { backgroundColor: yes ? M.yesContainer : M.noContainer, width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
                />
              ) : null}
              <Text style={[s.pillT, { color: on ? '#FFFFFF' : yes ? M.onYesContainer : M.onNoContainer }]}>
                {on ? '✓ ' : ''}
                {label}
              </Text>
            </View>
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
  dbg: { position: 'absolute', top: 6, left: 8, right: 8, padding: 6, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.75)', color: '#fff', fontSize: 13, textAlign: 'center' },
  stamp: { position: 'absolute', top: 26, alignItems: 'center', maxWidth: 168, borderWidth: 4, borderRadius: R.sm, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,0.94)' },
  stampYes: { left: 20, borderColor: M.yes },
  stampNo: { right: 20, borderColor: M.no },
  stampT: { ...T.headline, fontWeight: '900', letterSpacing: 0.5 },
  stampR: { ...T.labelLarge, fontWeight: '800', textAlign: 'center' }, // narrow, so a long reason wraps instead of leaving the screen
  slot: { position: 'absolute', height: 44, justifyContent: 'center' },
  pill: { height: 44, maxWidth: '100%', borderRadius: R.full, borderWidth: 2, backgroundColor: M.surfaceContainerLowest, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, overflow: 'hidden', ...E[2] },
  pillT: { ...T.labelLarge, fontWeight: '700' },
});
