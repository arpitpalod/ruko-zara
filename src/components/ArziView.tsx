import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { ago, catLabel, domainOf, inr } from '../lib/format';
import { useT } from '../lib/i18n';
import { openLink } from '../lib/legal';
import { photoUrl } from '../lib/photo';
import { M, R, T } from '../lib/theme';
import type { Comment, FeedItem } from '../lib/types';
import { ArrowUpRight, Dumbbell, MessageCircle, Package, Plane, Shirt, Smartphone, Sofa, Sparkles, Ticket, Utensils, type LucideIcon } from './Icon';
import { useJustDragged } from './SwipeCard';

/**
 * One arzi as a profile (1 Dec, Arpit: "like Bumble"), the same on the deck card and the arzi page: the
 * shop photo big on top (or, without one, a small icon of the category), what and how much, then blocks
 * you scroll through: why they want it, the cheaper option, the shop, who asked, and opinions.
 */
const CAT: Record<string, { icon: LucideIcon; bg: string; fg: string }> = {
  Gadgets: { icon: Smartphone, bg: '#DCE6FF', fg: '#1B3A7A' },
  Fashion: { icon: Shirt, bg: '#FFDDEA', fg: '#7A1F47' },
  Khana: { icon: Utensils, bg: '#FFE6BF', fg: '#663A00' },
  Beauty: { icon: Sparkles, bg: '#F8DDF4', fg: '#661C5E' },
  Ghar: { icon: Sofa, bg: '#CFEFE8', fg: '#0E4D43' },
  Travel: { icon: Plane, bg: '#D3ECFA', fg: '#0C4767' },
  Fun: { icon: Ticket, bg: '#E5DFFF', fg: '#3E2A8A' },
  Health: { icon: Dumbbell, bg: '#DCF2D3', fg: '#235112' },
  Other: { icon: Package, bg: '#F1DFD9', fg: '#3A2B25' },
};
const catOf = (c: string) => CAT[c] ?? CAT.Other;

/** The category's icon in its colour: the small stand-in when the shop gave no photo. */
export function CatIcon({ category, size = 44 }: { category: string; size?: number }) {
  const c = catOf(category);
  const I = c.icon;
  return (
    <View style={[s.cat, { width: size, height: size, backgroundColor: c.bg }]}>
      <I size={Math.round(size * 0.5)} color={c.fg} strokeWidth={2.2} />
    </View>
  );
}

export function usePhoto(r: FeedItem) {
  const [broken, setBroken] = useState(false);
  return { photo: broken ? null : photoUrl(r.photo), broken: () => setBroken(true) };
}

/**
 * `deck`: the deck card (1 Dec, Arpit's choice after trying three): item and price on one line on top,
 * then the picture as is, then "Why:" and "Cheaper:" as short lines that open on a tap; nothing else up
 * front (no category, time or vote count). The arzi page keeps the full layout.
 */
export function ArziView({
  r,
  photoH,
  opinions,
  onOpinions,
  deck = false,
  onOpen,
  footer,
  fitH,
}: {
  r: FeedItem;
  photoH: number;
  /** Deck: the room inside the card, so a card without a photo can grow its text to fill it. */
  fitH?: number;
  /** The latest opinions to show (deck). Leave out on the arzi page, which lists them all. */
  opinions?: Comment[] | null;
  /** "Read all and add yours": opens the arzi page. */
  onOpinions?: () => void;
  deck?: boolean;
  /** Deck: a tap on the card opens the arzi page. */
  onOpen?: () => void;
  footer?: ReactNode;
}) {
  const { t } = useT();
  const { photo, broken } = usePhoto(r);
  const justDragged = useJustDragged(); // on the deck, letting go of a drag isn't a tap
  const tap = (f: () => void) => () => {
    if (!justDragged()) f();
  };
  const n = r.comment_count;
  const [open, setOpen] = useState(false); // `over` / `tight`: Why and Cheaper shown in full
  // Opinions not loaded yet (the deck loads them for the top card only) get their room kept free, so the
  // text doesn't have to shrink again when they arrive.
  const later = opinions == null && n > 0 ? Math.min(n, 2) * 72 : 0;
  const fit = useFitText(deck && !photo && !!fitH, (fitH ?? 0) - later, r.id);
  const rest = (
    <>
      {r.link ? (
        <Pressable onPress={tap(() => openLink(r.link!))} style={s.shop} accessibilityRole="link" hitSlop={6}>
          <Text style={s.shopT}>{domainOf(r.link)}</Text>
          <ArrowUpRight size={16} color={M.primary} strokeWidth={2.25} />
        </Pressable>
      ) : null}
      {onOpinions ? (
        <Block label={t('arzi.opinions', { n })}>
          {(opinions ?? []).map((c) => (
            <View key={c.id} style={s.opinion}>
              <Text style={s.small}>{c.handle}</Text>
              <Text style={s.body} numberOfLines={4}>
                {c.body}
              </Text>
            </View>
          ))}
          <Pressable onPress={tap(onOpinions)} style={s.more} accessibilityRole="button" testID="deck-open">
            <MessageCircle size={16} color={M.primary} strokeWidth={2.25} />
            <Text style={s.moreT}>{t(n > 0 ? 'arzi.readAll' : 'arzi.addFirst')}</Text>
          </Pressable>
        </Block>
      ) : null}
    </>
  );
  // Why and Cheaper as short lines. On the deck a tap opens the arzi page (full text there).
  const lines = (toggle = true) => (
    <Pressable onPress={toggle ? tap(() => setOpen((o) => !o)) : undefined} disabled={!toggle} style={{ gap: 4 }} testID="arzi-lines">
      {/* On the deck the whole text shows (3 Dec, Arpit: "show the full arzi, using scroll"); the card scrolls. */}
      <Text style={s.line} numberOfLines={toggle && !open ? 2 : undefined}>
        <Text style={s.lineL}>{t('arzi.whyShort')} </Text>
        {r.reason}
      </Text>
      {r.alternative ? (
        <Text style={s.line} numberOfLines={toggle && !open ? 1 : undefined}>
          <Text style={s.lineL}>{t('arzi.cheaperShort')} </Text>
          {r.alternative}
        </Text>
      ) : null}
    </Pressable>
  );

  if (deck) {
    const big = fit.k === 1 ? s.why : [s.why, { fontSize: 17 * fit.k, lineHeight: 25 * fit.k }];
    return (
      <Pressable
        onPress={onOpen ? tap(onOpen) : undefined}
        disabled={!onOpen}
        accessibilityHint={onOpen ? t('deck.open') : undefined}
        onLayout={fit.onLayout}
        style={fit.shown ? undefined : { opacity: 0 }}
        testID="deck-open-card"
      >
        <View style={s.tRow}>
          {photo ? null : <CatIcon category={r.category} size={32} />}
          <Text style={s.tItem} numberOfLines={2}>
            {r.item}
          </Text>
          <Text style={s.tPrice}>{inr(r.price_inr)}</Text>
        </View>
        {photo ? (
          <View style={[s.hero, { height: photoH, borderBottomWidth: 0 }]} testID="photo">
            <Image source={{ uri: photo }} style={s.fill} resizeMode="contain" onError={broken} accessibilityLabel={t('card.photo', { item: r.item })} />
          </View>
        ) : null}
        {photo ? (
          <>
            <View style={s.tHead}>{lines(false)}</View>
            <View style={[s.blocks, { paddingTop: 4 }]}>{rest}</View>
          </>
        ) : (
          // No photo: the card has the room, so the whole Why and Cheaper in large type, like the arzi
          // page (2 Dec, Arpit: short lines left half the card empty).
          <View style={s.blocks} testID="arzi-full">
            <Block label={t('arzi.why')}>
              <Text style={big}>{r.reason}</Text>
            </Block>
            {r.alternative ? (
              <Block label={t('arzi.cheaper')}>
                <Text style={big}>{r.alternative}</Text>
              </Block>
            ) : null}
            {rest}
          </View>
        )}
      </Pressable>
    );
  }

  // The arzi page (2 Dec, Arpit: nothing that isn't the arzi): item and price on top like the deck card,
  // no category, time, asker or vote count, no lines.
  return (
    <View>
      <View style={s.tRow}>
        {photo ? null : <CatIcon category={r.category} size={32} />}
        <Text style={s.tItem}>{r.item}</Text>
        <Text style={s.tPrice}>{inr(r.price_inr)}</Text>
      </View>
      {photo ? (
        // Just the picture: a tap does nothing (2 Dec, Arpit). The shop link has its own button below.
        <View style={[s.hero, { height: photoH, borderBottomWidth: 0 }]} testID="photo">
          <Image
            source={{ uri: photo }}
            style={s.fill}
            resizeMode="contain"
            onError={broken}
            accessibilityLabel={t('card.photo', { item: r.item })}
            accessibilityIgnoresInvertColors
          />
        </View>
      ) : null}
      <View style={s.blocks}>
        <Block label={t('arzi.why')}>
          <Text style={s.why}>{r.reason}</Text>
        </Block>
        {r.alternative ? (
          <Block label={t('arzi.cheaper')}>
            <Text style={s.body}>{r.alternative}</Text>
          </Block>
        ) : null}
        {r.link ? (
          <Pressable onPress={tap(() => openLink(r.link!))} style={s.shop} accessibilityRole="link" hitSlop={6}>
            <Text style={s.shopT}>{domainOf(r.link)}</Text>
            <ArrowUpRight size={16} color={M.primary} strokeWidth={2.25} />
          </Pressable>
        ) : null}
        {onOpinions ? (
          <Block label={t('arzi.opinions', { n })}>
            {(opinions ?? []).map((c) => (
              <View key={c.id} style={s.opinion}>
                <Text style={s.small}>{c.handle}</Text>
                <Text style={s.body} numberOfLines={4}>
                  {c.body}
                </Text>
              </View>
            ))}
            <Pressable onPress={tap(onOpinions)} style={s.more} accessibilityRole="button" testID="deck-open">
              <MessageCircle size={16} color={M.primary} strokeWidth={2.25} />
              <Text style={s.moreT}>{t(n > 0 ? 'arzi.readAll' : 'arzi.addFirst')}</Text>
            </Pressable>
          </Block>
        ) : null}
        {footer}
      </View>
    </View>
  );
}

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={s.block}>
      <Text style={s.label}>{label}</Text>
      {children}
    </View>
  );
}

/**
 * Deck cards without a photo (4 Dec, Arpit, from an Android photo: "empty space at the bottom"): Why and
 * Cheaper grow until the card is full, in three fixed sizes only (Arpit: normal, 1.25×, 1.5×), so cards
 * don't look randomly different. Tried largest first while the card is hidden (it's usually still behind
 * the top card); never more than 0.6 s hidden. A card that's full at normal size stays as it is and scrolls.
 */
const FIT_STEPS = [1.5, 1.25, 1];
function useFitText(on: boolean, room: number, id: string) {
  const st = useRef({ id, i: 0, done: !on });
  const [k, setK] = useState(on ? FIT_STEPS[0] : 1);
  const [shown, setShown] = useState(!on);
  const roomNow = useRef(room);
  roomNow.current = room;
  useEffect(() => {
    if (!on) return;
    if (st.current.id !== id) {
      st.current = { id, i: 0, done: false };
      setK(FIT_STEPS[0]);
      setShown(false);
    }
    const t = setTimeout(() => {
      if (st.current.done) return;
      st.current.done = true; // never stay hidden: fall back to normal size
      setK(1);
      setShown(true);
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, id]);
  const onLayout = (e: LayoutChangeEvent) => {
    const c = st.current;
    if (c.done) return;
    if (e.nativeEvent.layout.height <= roomNow.current || c.i >= FIT_STEPS.length - 1) {
      c.done = true;
      setShown(true);
      return;
    }
    c.i += 1;
    setK(FIT_STEPS[c.i]);
  };
  return { k: on ? k : 1, shown: on ? shown : true, onLayout: on ? onLayout : undefined };
}

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  line: { ...T.body, color: M.onSurface },
  lineL: { ...T.body, fontWeight: '800', color: M.onSurfaceVariant },
  tHead: { paddingHorizontal: 18, paddingTop: 12, gap: 8 },
  tRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12 },
  tItem: { ...T.titleLarge, color: M.onSurface, flex: 1 },
  tPrice: { ...T.titleLarge, fontWeight: '800', color: M.primary },
  hero: { backgroundColor: M.photoBg, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: M.outlineVariant },
  cat: { borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  head: { paddingHorizontal: 20, paddingTop: 16, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  meta: { ...T.labelLarge, color: M.onSurfaceVariant, flexShrink: 1 },
  item: { ...T.headline, color: M.onSurface },
  price: { ...T.display, fontSize: 30, lineHeight: 38, fontWeight: '800', color: M.primary },
  blocks: { padding: 14, paddingTop: 12, gap: 10 },
  block: { backgroundColor: M.surfaceContainerLow, borderRadius: R.lg, padding: 14, gap: 6 },
  label: { ...T.labelLarge, color: M.onSurfaceVariant },
  why: { ...T.bodyLarge, fontSize: 17, lineHeight: 25, color: M.onSurface },
  body: { ...T.bodyLarge, color: M.onSurface },
  small: { ...T.bodySmall, color: M.onSurfaceVariant },
  shop: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, borderRadius: R.full, borderWidth: 1, borderColor: M.outlineVariant },
  shopT: { ...T.labelLarge, color: M.primary },
  opinion: { gap: 2, paddingVertical: 4 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  moreT: { ...T.labelLarge, color: M.primary },
});
