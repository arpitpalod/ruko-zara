import { useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
 * How a deck card lays out a picture and the text (1 Dec, tried on dev: ?photo=over|tight). `stack`: the
 * picture on top, then boxes. `over`: the picture fills the card and the key lines sit on a dark fade at its
 * bottom (like Bumble). `tight`: the same picture, then item and price on one line and "Why" / "Cheaper"
 * as clamped lines that open on a tap. Read once at start from the link.
 */
export type CardLayout = 'stack' | 'over' | 'tight';
export const cardLayoutFromLink: CardLayout = (() => {
  try {
    const q = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search).get('photo') : null;
    return q === 'over' || q === 'tight' ? q : 'stack';
  } catch {
    return 'stack';
  }
})();

export function ArziView({
  r,
  photoH,
  opinions,
  onOpinions,
  photoOpensShop,
  showVotes = true,
  showAsker = false,
  layout = 'stack',
  fillH = 0,
  footer,
}: {
  r: FeedItem;
  photoH: number;
  /** The latest opinions to show (deck). Leave out on the arzi page, which lists them all. */
  opinions?: Comment[] | null;
  /** "Read all and add yours": opens the arzi page. */
  onOpinions?: () => void;
  photoOpensShop?: boolean;
  /** "50 votes · Vote to see what people said" (the arzi page shows its own results instead). */
  showVotes?: boolean;
  /** "Asked by <random name>": on the arzi page, where Report and Block point at it. The deck leaves it
   *  out to give the arzi the space (Arpit, 1 Dec). */
  showAsker?: boolean;
  /** Deck cards only (see CardLayout); `fillH` is the card's height, for `over`. */
  layout?: CardLayout;
  fillH?: number;
  footer?: ReactNode;
}) {
  const { t } = useT();
  const { photo, broken } = usePhoto(r);
  const justDragged = useJustDragged(); // on the deck, letting go of a drag isn't a tap
  const tap = (f: () => void) => () => {
    if (!justDragged()) f();
  };
  const total = r.preview && r.vote_total != null ? r.vote_total : r.approve_count + r.reject_count + (r.demo_approve ?? 0) + (r.demo_reject ?? 0);
  const n = r.comment_count;
  const [open, setOpen] = useState(false); // `over` / `tight`: Why and Cheaper shown in full
  const votesLine = total === 0 ? t('card.firstVote') : `${t('card.votes', { n: total })}${r.my_vote ? '' : ` · ${t('card.hidden')}`}`;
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
  const lines = (dark: boolean) => (
    <Pressable onPress={tap(() => setOpen((o) => !o))} style={{ gap: 4 }} testID="arzi-lines">
      <Text style={[s.line, dark ? s.lineDark : null]} numberOfLines={open ? undefined : 2}>
        <Text style={[s.lineL, dark ? s.lineDark : null]}>{t('arzi.whyShort')} </Text>
        {r.reason}
      </Text>
      {r.alternative ? (
        <Text style={[s.line, dark ? s.lineDark : null]} numberOfLines={open ? undefined : 1}>
          <Text style={[s.lineL, dark ? s.lineDark : null]}>{t('arzi.cheaperShort')} </Text>
          {r.alternative}
        </Text>
      ) : null}
    </Pressable>
  );

  // The picture fills the card; item, price, Why and Cheaper sit on a dark fade at its bottom.
  if (layout === 'over' && photo && fillH) {
    return (
      <View>
        <View style={{ height: fillH, backgroundColor: '#FFFFFF' }} testID="photo">
          <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={broken} accessibilityLabel={t('card.photo', { item: r.item })} />
          <Fade />
          <View style={s.overText}>
            <Text style={s.overMeta} numberOfLines={1}>
              {catLabel(r.category, t)} · {ago(r.created_at, t)} · {votesLine}
            </Text>
            <Text style={s.overItem} numberOfLines={2}>
              {r.item}
            </Text>
            <Text style={s.overPrice}>{inr(r.price_inr)}</Text>
            {lines(true)}
          </View>
        </View>
        <View style={s.blocks}>{rest}</View>
      </View>
    );
  }

  // Same picture; tighter text so Why and Cheaper fit above the buttons.
  if (layout === 'tight') {
    return (
      <View>
        {photo ? (
          <View style={[s.hero, { height: photoH }]} testID="photo">
            <Image source={{ uri: photo }} style={s.fill} resizeMode="contain" onError={broken} accessibilityLabel={t('card.photo', { item: r.item })} />
          </View>
        ) : null}
        <View style={s.tHead}>
          <View style={s.metaRow}>
            {photo ? null : <CatIcon category={r.category} size={32} />}
            <Text style={s.small} numberOfLines={1}>
              {catLabel(r.category, t)} · {ago(r.created_at, t)} · {votesLine}
            </Text>
          </View>
          <View style={s.tRow}>
            <Text style={s.tItem} numberOfLines={2}>
              {r.item}
            </Text>
            <Text style={s.tPrice}>{inr(r.price_inr)}</Text>
          </View>
          {lines(false)}
        </View>
        <View style={[s.blocks, { paddingTop: 4 }]}>{rest}</View>
      </View>
    );
  }

  return (
    <View>
      {photo ? (
        <Pressable
          onPress={photoOpensShop && r.link ? tap(() => openLink(r.link!)) : undefined}
          disabled={!(photoOpensShop && r.link)}
          style={[s.hero, { height: photoH }]}
          testID="photo"
        >
          <Image
            source={{ uri: photo }}
            style={s.fill}
            resizeMode="contain"
            onError={broken}
            accessibilityLabel={t('card.photo', { item: r.item })}
            accessibilityIgnoresInvertColors
          />
        </Pressable>
      ) : null}
      <View style={s.head}>
        <View style={s.metaRow}>
          {photo ? null : <CatIcon category={r.category} size={40} />}
          <Text style={s.meta} numberOfLines={1}>
            {catLabel(r.category, t)} · {ago(r.created_at, t)}
          </Text>
        </View>
        <Text style={s.item}>{r.item}</Text>
        <Text style={s.price}>{inr(r.price_inr)}</Text>
        {showVotes ? (
          <Text style={s.small}>
            {total === 0 ? t('card.firstVote') : `${t('card.votes', { n: total })}${r.my_vote ? '' : ` · ${t('card.hidden')}`}`}
          </Text>
        ) : null}
      </View>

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
        {showAsker ? (
          <Block label={t('arzi.asked')}>
            <Text style={s.body}>{r.handle}</Text>
          </Block>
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

/** A dark fade up from the bottom of the picture, from stacked bands (no extra library). */
function Fade() {
  const bands = 40;
  return (
    <View pointerEvents="none" style={s.fade}>
      {Array.from({ length: bands }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: `rgba(20,14,12,${(0.9 * Math.pow((i + 1) / bands, 1.25)).toFixed(3)})` }} />
      ))}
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

const s = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '78%' },
  overText: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingBottom: 58, gap: 4 },
  overMeta: { ...T.labelMedium, color: 'rgba(255,255,255,0.85)' },
  overItem: { ...T.headline, color: '#FFFFFF' },
  overPrice: { ...T.display, fontSize: 30, lineHeight: 36, fontWeight: '800', color: '#FFD9C7', marginBottom: 4 },
  line: { ...T.body, color: M.onSurface },
  lineDark: { color: '#FFFFFF' },
  lineL: { ...T.body, fontWeight: '800', color: M.onSurfaceVariant },
  tHead: { paddingHorizontal: 18, paddingTop: 12, gap: 8 },
  tRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  tItem: { ...T.titleLarge, color: M.onSurface, flex: 1 },
  tPrice: { ...T.titleLarge, fontWeight: '800', color: M.primary },
  hero: { backgroundColor: '#FFFFFF', padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: M.outlineVariant },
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
