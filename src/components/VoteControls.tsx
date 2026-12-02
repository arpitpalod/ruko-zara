import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { timeLeft, verdictText } from '../lib/format';
import { useT, type Key } from '../lib/i18n';
import { REASONS, type ReasonCount, type VoteReason } from '../lib/reasons';
import { M, R, T } from '../lib/theme';
import { track } from '../lib/track';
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
  const scale = dragX?.interpolate(
    yes ? { inputRange: [0, far], outputRange: [1, 1.2], extrapolate: clamp } : { inputRange: [-far, 0], outputRange: [1.2, 1], extrapolate: clamp },
  );
  const opacity = dragX?.interpolate(
    yes ? { inputRange: [-far, 0], outputRange: [0.3, 1], extrapolate: clamp } : { inputRange: [0, far], outputRange: [1, 0.3], extrapolate: clamp },
  );
  const text = t(yes ? 'card.yes' : 'card.no');
  const color = yes ? M.yes : M.no;
  const I = yes ? Check : X;
  return (
    <Animated.View style={[s.wrap, dragX ? { opacity, transform: [{ scale: scale! }] } : null]}>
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
        <I size={Math.round(size * (light ? 0.5 : 0.46))} color={light ? color : '#FFFFFF'} strokeWidth={light ? 3.2 : 3} />
      </Pressable>
      {label ? <Text style={[s.label, { color }]}>{text}</Text> : null}
    </Animated.View>
  );
}

/**
 * The arzi page's reasons, in the vote row itself (2 Dec, Arpit: no scrolling down to them). Tap ✕: the
 * row becomes ✕ + Skip it's reasons beside it; tap ✓: Buy it's reasons + ✓. A tap on a reason votes; a
 * second tap on ✕ / ✓ puts the row back.
 */
function SideReasons({ side, onPick }: { side: Side; onPick: (code: VoteReason) => void }) {
  const { t } = useT();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 200, useNativeDriver: false }).start();
  }, [a]);
  const yes = side === 'right';
  const color = yes ? M.yes : M.no;
  return (
    <Animated.View
      testID="deck-why"
      style={[
        s.grid,
        { justifyContent: yes ? 'flex-end' : 'flex-start', opacity: a, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [yes ? 24 : -24, 0] }) }] },
      ]}
    >
      {REASONS[yes ? 'approve' : 'reject'].map((code) => (
        <Pressable
          key={code}
          onPress={() => onPick(code)}
          accessibilityRole="button"
          testID={`reason-${code}`}
          style={({ pressed }) => [s.pill, { borderColor: color }, pressed ? { backgroundColor: color } : null]}
        >
          {({ pressed }) => (
            <Text style={[s.pillT, { color: pressed ? '#FFFFFF' : yes ? M.onYesContainer : M.onNoContainer }]} numberOfLines={2}>
              {t(`reason.${code}` as Key)}
            </Text>
          )}
        </Pressable>
      ))}
    </Animated.View>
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
}: {
  r: FeedItem;
  meId: string;
  onVote: (id: string, v: Verdict, reason: VoteReason) => void;
  reasons: ReasonCount[];
  /** The WhatsApp button: sits between ✕ and ✓ (2 Dec, Arpit: no separate box, WhatsApp higher up). */
  share?: React.ReactNode;
}) {
  const { t } = useT();
  const [picking, setPicking] = useState<Side | null>(null);
  const left = timeLeft(r.closes_at, t);
  const mine = !!meId && r.user_id === meId;
  const canVote = !!left; // the asker too (2 Dec): their vote counts like anyone's
  const pick = (side: Side) => {
    if (picking !== side) track('vote_open', { side: side === 'right' ? 'yes' : 'no' });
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
      <View style={s.trio} testID="vote-row">
        {picking === 'right' ? null : (
          <RoundVote side="left" size={60} label chosen={r.my_vote === 'reject' || picking === 'left'} onPress={() => pick('left')} testID="vote-no" />
        )}
        {picking ? (
          <SideReasons
            key={picking}
            side={picking}
            onPick={(code) => {
              setPicking(null);
              onVote(r.id, picking === 'right' ? 'approve' : 'reject', code);
            }}
          />
        ) : (
          <View style={s.mid}>{share}</View>
        )}
        {picking === 'left' ? null : (
          <RoundVote side="right" size={60} label chosen={r.my_vote === 'approve' || picking === 'right'} onPress={() => pick('right')} testID="vote-yes" />
        )}
      </View>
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
  grid: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { width: '47%', flexGrow: 1, maxWidth: '50%', minHeight: 44, borderRadius: R.lg, borderWidth: 2, backgroundColor: M.surfaceContainerLowest, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 4, boxShadow: '0px 2px 6px rgba(50,30,15,0.12)' },
  pillT: { ...T.labelLarge, fontSize: 13, lineHeight: 17, fontWeight: '700', textAlign: 'center' },
});
