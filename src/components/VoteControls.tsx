import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { timeLeft, verdictText } from '../lib/format';
import { useT, type Key } from '../lib/i18n';
import { REASONS, type ReasonCount, type VoteReason } from '../lib/reasons';
import { M, R, T } from '../lib/theme';
import { track } from '../lib/track';
import type { FeedItem, Verdict } from '../lib/types';
import { Check, Undo2, X } from './Icon';
import { ReasonBtn, VoteResults } from './RequestCard';
import { Button } from './ui';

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
 * "Why buy it?" / "Why skip it?" in that side's colour. `floating`: slides up over the bottom of the deck
 * card. Otherwise it sits in the page under the buttons.
 */
export function ReasonSheet({ side, onPick, onUndo, floating }: { side: Side; onPick: (code: VoteReason) => void; onUndo: () => void; floating?: boolean }) {
  const { t } = useT();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 220, useNativeDriver: false }).start();
  }, [a]);
  const yes = side === 'right';
  const fg = yes ? M.onYesContainer : M.onNoContainer;
  return (
    <Animated.View
      testID="deck-why"
      style={[
        s.sheet,
        floating ? s.floating : s.inline,
        { backgroundColor: yes ? M.yesContainer : M.noContainer, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [floating ? 90 : 16, 0] }) }] },
      ]}
    >
      <Text style={[s.sheetT, { color: fg }]}>{t(yes ? 'reason.whyYes' : 'reason.whyNo')}</Text>
      <View style={s.grid}>
        {REASONS[yes ? 'approve' : 'reject'].map((code) => (
          <View key={code} style={s.cell}>
            <ReasonBtn
              label={t(`reason.${code}` as Key)}
              c={{ bg: M.surfaceContainerLowest, fg, solid: yes ? M.yes : M.no }}
              onPress={() => onPick(code)}
              testID={`reason-${code}`}
            />
          </View>
        ))}
      </View>
      <Button label={t('deck.undo')} icon={Undo2} variant="text" colors={{ bg: 'transparent', fg }} onPress={onUndo} testID="deck-undo" />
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
  const canVote = !(!!meId && r.user_id === meId) && !!left;
  const pick = (side: Side) => {
    if (picking !== side) track('vote_open', { side: side === 'right' ? 'yes' : 'no' });
    setPicking((p) => (p === side ? null : side));
  };
  // The asker, a closed arzi: the result and the time left, as before.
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
  return (
    <View style={{ gap: 12 }}>
      <View style={s.trio} testID="vote-row">
        <RoundVote side="left" size={60} label chosen={r.my_vote === 'reject'} onPress={() => pick('left')} testID="vote-no" />
        <View style={s.mid}>{share}</View>
        <RoundVote side="right" size={60} label chosen={r.my_vote === 'approve'} onPress={() => pick('right')} testID="vote-yes" />
      </View>
      {picking ? (
        <ReasonSheet
          side={picking}
          onPick={(code) => {
            setPicking(null);
            onVote(r.id, picking === 'right' ? 'approve' : 'reject', code);
          }}
          onUndo={() => setPicking(null)}
        />
      ) : null}
      {r.my_vote ? <VoteResults r={r} meId={meId} reasons={reasons} /> : null}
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
  sheet: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6, gap: 10 },
  floating: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl },
  inline: { borderRadius: R.xl },
  sheetT: { ...T.titleLarge, fontWeight: '800', paddingHorizontal: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '48%', flexGrow: 1 },
});
