import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { timeLeft, verdictText } from '../lib/format';
import { useT, type Key } from '../lib/i18n';
import { REASONS, type ReasonCount, type VoteReason } from '../lib/reasons';
import { E, M, R, T } from '../lib/theme';
import { noteVote, track } from '../lib/track';
import type { FeedItem, Verdict } from '../lib/types';
import { Check, X } from './Icon';
import { VoteResults } from './RequestCard';

/**
 * The two vote controls shared by the deck and the arzi page (1 Dec), so voting looks the same everywhere:
 * round ✕ Skip it on the left, ✓ Buy it on the right, then that side's reasons in its colour.
 */
export type Side = 'right' | 'left';

/** ✕ / ✓. On the deck it grows as the card is dragged its way and fades the other way (`dragX`). */
export function RoundVote({
  side,
  onPress,
  dragX,
  far = 1,
  size = 64,
  label,
  chosen,
  light,
  testID,
}: {
  side: Side;
  onPress: () => void;
  dragX?: Animated.Value;
  far?: number;
  size?: number;
  /** Shown under the button (arzi page). */
  label?: boolean;
  /** Your vote (arzi page): a ring around it. */
  chosen?: boolean;
  /** Tinder-style (deck, 1 Dec): white button, coloured icon. */
  light?: boolean;
  testID: string;
}) {
  const { t } = useT();
  const yes = side === 'right';
  const clamp = 'clamp' as const;
  // Dragging towards this button (3 Dec, Arpit, from Tinder): it grows and fills with its colour; the
  // other one fades away.
  const toward = dragX?.interpolate(yes ? { inputRange: [0, far], outputRange: [0, 1], extrapolate: clamp } : { inputRange: [-far, 0], outputRange: [1, 0], extrapolate: clamp });
  const away = dragX?.interpolate(yes ? { inputRange: [-far, 0], outputRange: [0.15, 1], extrapolate: clamp } : { inputRange: [0, far], outputRange: [1, 0.15], extrapolate: clamp });
  // 4 Dec, Arpit: "enlarge even more" (was 1.3×). The arzi page's buttons sit at the screen edges, so they
  // stop at 1.45× to stay on screen.
  const scale = toward?.interpolate({ inputRange: [0, 1], outputRange: [1, label ? 1.45 : 1.6] });
  const text = t(yes ? 'card.yes' : 'card.no');
  const color = yes ? M.yes : M.no;
  const I = yes ? Check : X;
  const iconSize = Math.round(size * (light ? 0.5 : 0.46));
  return (
    <Animated.View style={[s.wrap, dragX ? { opacity: away, transform: [{ scale: scale! }] } : null]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={text}
        accessibilityState={{ selected: !!chosen }}
        testID={testID}
        style={({ pressed }) => [
          s.round,
          { width: size, height: size, backgroundColor: light ? M.surfaceContainerLowest : color, transform: [{ scale: pressed ? 0.92 : 1 }] },
          light ? s.light : null,
          chosen ? { borderWidth: 4, borderColor: yes ? M.yesContainer : M.noContainer } : null,
        ]}
      >
        {light && toward ? (
          <>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: color, opacity: toward }]} testID={`${testID}-fill`} />
            <Animated.View style={{ opacity: toward.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
              <I size={iconSize} color={color} strokeWidth={3.2} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={{ position: 'absolute', opacity: toward }}>
              <I size={iconSize} color="#FFFFFF" strokeWidth={3.2} />
            </Animated.View>
          </>
        ) : (
          <I size={iconSize} color={light ? color : '#FFFFFF'} strokeWidth={light ? 3.2 : 3} />
        )}
      </Pressable>
      {label ? <Text style={[s.label, { color }]}>{text}</Text> : null}
    </Animated.View>
  );
}

/**
 * The arzi page's reasons, like the deck's (2 Dec, Arpit): tap ✕ / ✓ and that side's reasons slide in
 * from that edge of the screen, stacked just above the vote row (below it if there's no room above), over
 * a light shade, so the button you tapped stays visible. Always in view, nothing to scroll to. A tap on one
 * votes; a tap anywhere else closes them.
 */
function EdgeReasons({ side, anchor, onPick, onClose }: { side: Side; anchor: { top: number; bottom: number } | null; onPick: (code: VoteReason) => void; onClose: () => void }) {
  const { t } = useT();
  const { width, height } = useWindowDimensions();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 180, useNativeDriver: false }).start();
  }, [a]);
  const yes = side === 'right';
  const color = yes ? M.yes : M.no;
  const codes = REASONS[yes ? 'approve' : 'reject'];
  const W = Math.min(260, width - 24);
  const STEP = 54; // pill 44 + gap 10
  const room = (anchor?.top ?? height * 0.6) - 70; // below the header
  const up = room >= codes.length * STEP;
  // Top of pill i: stacked upward ending just above the row, or downward starting just below it.
  const top = (i: number) =>
    up ? (anchor?.top ?? height * 0.6) - 10 - (codes.length - i) * STEP + 10 : (anchor?.bottom ?? height * 0.4) + 10 + i * STEP;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <Pressable style={s.shade} onPress={onClose} accessibilityLabel={t('deck.close')} testID="reasons-close" />
      <Animated.View
        testID="deck-why"
        pointerEvents="box-none"
        style={[StyleSheet.absoluteFill, { opacity: a, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [yes ? 40 : -40, 0] }) }] }]}
      >
        {codes.map((code, i) => (
          <View
            key={code}
            pointerEvents="box-none"
            style={[s.slot, { width: W, left: yes ? width - W - 12 : 12, top: top(i), alignItems: yes ? 'flex-end' : 'flex-start' }]}
          >
            <Pressable
              onPress={() => onPick(code)}
              accessibilityRole="button"
              testID={`reason-${code}`}
              style={({ pressed }) => [s.pill, { borderColor: color }, pressed ? { backgroundColor: color } : null]}
            >
              {({ pressed }) => (
                <Text style={[s.pillT, { color: pressed ? '#FFFFFF' : yes ? M.onYesContainer : M.onNoContainer }]} numberOfLines={1}>
                  {t(`reason.${code}` as Key)}
                </Text>
              )}
            </Pressable>
          </View>
        ))}
      </Animated.View>
    </Modal>
  );
}

/**
 * The arzi page's voting, the same as the deck's: ✕ Skip it / ✓ Buy it, then one tap for the reason; then
 * the crowd's answer. Your vote gets a ring and can be changed while voting is open.
 */
export function VotePanel({
  r,
  meId,
  onVote,
  reasons,
  share,
  dragX,
}: {
  r: FeedItem;
  meId: string;
  onVote: (id: string, v: Verdict, reason: VoteReason | null) => void;
  /** The card's drag (3 Dec): the button on that side grows and lights up, like Tinder's. */
  dragX?: Animated.Value;
  reasons: ReasonCount[];
  /** The WhatsApp button: sits between ✕ and ✓ (2 Dec, Arpit: no separate box, WhatsApp higher up). */
  share?: React.ReactNode;
}) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const far = Math.min(width, 520) / 3;
  const [picking, setPicking] = useState<Side | null>(null);
  const row = useRef<React.ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<{ top: number; bottom: number } | null>(null);
  const left = timeLeft(r.closes_at, t);
  const mine = !!meId && r.user_id === meId;
  const canVote = !!left; // the asker too (2 Dec): their vote counts like anyone's
  const pick = (side: Side) => {
    if (picking !== side) track('vote_open', { side: side === 'right' ? 'yes' : 'no' });
    row.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => setAnchor({ top: y, bottom: y + h }));
    setPicking((p) => (p === side ? null : side));
  };
  // A closed arzi: the result.
  if (!canVote)
    return (
      <View style={s.panel}>
        <View>
          <VoteResults r={r} meId={meId} reasons={reasons} />
        </View>
        <Text style={s.when}>{left ?? verdictText(r, t)}</Text>
      </View>
    );
  // A voter: ✕ [WhatsApp] ✓, nothing else until they vote (2 Dec, Arpit: no vote count, no time left).
  // The asker also sees the result and time left (they always have).
  return (
    <View style={{ gap: 12 }}>
      <View ref={row} style={s.trio} testID="vote-row">
        <RoundVote side="left" size={60} label chosen={r.my_vote === 'reject' || picking === 'left'} onPress={() => pick('left')} dragX={dragX} far={far} testID="vote-no" />
        <View style={s.mid}>{share}</View>
        <RoundVote side="right" size={60} label chosen={r.my_vote === 'approve' || picking === 'right'} onPress={() => pick('right')} dragX={dragX} far={far} testID="vote-yes" />
      </View>
      {picking ? (
        <EdgeReasons
          key={picking}
          side={picking}
          anchor={anchor}
          onClose={() => setPicking(null)}
          onPick={(code) => {
            setPicking(null);
            noteVote({ via: 'arzi_tap' });
            onVote(r.id, picking === 'right' ? 'approve' : 'reject', code);
          }}
        />
      ) : null}
      {r.my_vote || mine ? <VoteResults r={r} meId={meId} reasons={reasons} /> : null}
      {/* The asker keeps seeing how long voting stays open. */}
      {mine ? <Text style={s.when}>{left}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: M.surfaceContainerLowest, borderRadius: R.xl, padding: 18, gap: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: M.outlineVariant },
  pair: { flexDirection: 'row', justifyContent: 'space-evenly', paddingTop: 4 },
  trio: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: 4 },
  mid: { flex: 1, minWidth: 0, minHeight: 60, justifyContent: 'center' },
  when: { ...T.bodySmall, color: M.onSurfaceVariant },
  wrap: { alignItems: 'center', gap: 6 },
  round: { borderRadius: R.full, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 8px rgba(35,26,22,0.25)' },
  label: { ...T.labelLarge, fontWeight: '700' },
  light: { borderWidth: 1, borderColor: M.outlineVariant, boxShadow: '0px 4px 12px rgba(35,26,22,0.14)' },
  // The deck rail's pills (SwipeCard), placed on the screen's edge.
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(35,26,22,0.28)' },
  slot: { position: 'absolute', height: 44, justifyContent: 'center' },
  pill: { height: 44, maxWidth: '100%', borderRadius: R.full, borderWidth: 2, backgroundColor: M.surfaceContainerLowest, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, ...E[2] },
  pillT: { ...T.labelLarge, fontWeight: '700' },
});
